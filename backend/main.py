from fastapi import FastAPI, HTTPException, UploadFile, File, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse, FileResponse
from starlette.background import BackgroundTask
from pydantic import BaseModel, Field
from typing import Optional
from database import get_db, migrate_schema_sync, DATABASE_URL
import base64
import io
import zipfile
import openpyxl
from datetime import datetime
import sqlite3
import sys

from license_check import LICENSE_MESSAGE, is_license_valid, license_status

app = FastAPI(title="School Management API")


@app.get("/license/status")
async def get_license_status():
    """Accessible même si la licence est invalide (contrôle frontend / Electron)."""
    return license_status()

MAX_ELEVES_PAR_CLASSE = 17


def _patch_openpyxl_biltin_id_typo() -> None:
    """Some Matrix exports use biltinId instead of builtinId in cellStyle XML."""
    from openpyxl.styles.named_styles import _NamedCellStyle

    if getattr(_NamedCellStyle, "_cia_biltin_patch", False):
        return
    _orig_from_tree = _NamedCellStyle.from_tree

    @classmethod
    def _from_tree(cls, node):
        if "biltinId" in node.attrib:
            node.attrib["builtinId"] = node.attrib["biltinId"]
            del node.attrib["biltinId"]
        return _orig_from_tree.__func__(cls, node)

    _NamedCellStyle.from_tree = _from_tree
    _NamedCellStyle._cia_biltin_patch = True


_patch_openpyxl_biltin_id_typo()


def _sanitize_xlsx_bytes(file_bytes: bytes) -> bytes:
    """Fix malformed OOXML attrs (e.g. biltinId) that break openpyxl style parsing."""
    in_buf = io.BytesIO(file_bytes)
    if not zipfile.is_zipfile(in_buf):
        return file_bytes
    in_buf.seek(0)
    changed = False
    out_buf = io.BytesIO()
    with zipfile.ZipFile(in_buf, "r") as zin, zipfile.ZipFile(out_buf, "w") as zout:
        for info in zin.infolist():
            data = zin.read(info.filename)
            if b"biltinId" in data:
                data = data.replace(b"biltinId", b"builtinId")
                changed = True
            zout.writestr(info, data)
    return out_buf.getvalue() if changed else file_bytes


async def _assert_classe_has_room(db, classe_id: int, eleve_id: int) -> None:
    """Refuse l'ajout si la classe est pleine (limite listes PDF). Déjà affecté → OK."""
    cursor = await db.execute(
        "SELECT 1 FROM classe_eleve WHERE classe_id = ? AND eleve_id = ? LIMIT 1",
        (classe_id, eleve_id),
    )
    if await cursor.fetchone():
        return
    cursor = await db.execute(
        "SELECT COUNT(*) FROM classe_eleve WHERE classe_id = ?",
        (classe_id,),
    )
    n = (await cursor.fetchone())[0] or 0
    if n >= MAX_ELEVES_PAR_CLASSE:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Cette classe est complète : maximum {MAX_ELEVES_PAR_CLASSE} élèves "
                "(limite des listes PDF)."
            ),
        )


def _migrate_eleves_classe_columns_away(conn: sqlite3.Connection) -> None:
    """Ancienne modèle: eleves.classe_id / classe_ci_id (global). Source de vérité: classe_eleve par semaine."""
    cur = conn.execute("PRAGMA table_info(eleves)")
    cols = [r[1] for r in cur.fetchall()]
    if "classe_id" in cols:
        try:
            conn.execute(
                """
                INSERT OR IGNORE INTO classe_eleve (classe_id, eleve_id)
                SELECT e.classe_id, e.id FROM eleves e WHERE e.classe_id IS NOT NULL
                """
            )
        except Exception as ex:
            print("migrate eleves.classe_id → classe_eleve:", ex)
    if "classe_ci_id" in cols:
        try:
            conn.execute(
                """
                INSERT OR IGNORE INTO classe_eleve (classe_id, eleve_id)
                SELECT e.classe_ci_id, e.id FROM eleves e WHERE e.classe_ci_id IS NOT NULL
                """
            )
        except Exception as ex:
            print("migrate eleves.classe_ci_id → classe_eleve:", ex)
    conn.commit()
    cur = conn.execute("PRAGMA table_info(eleves)")
    cols = [r[1] for r in cur.fetchall()]
    for col in ("classe_id", "classe_ci_id"):
        if col in cols:
            try:
                conn.execute(f"ALTER TABLE eleves DROP COLUMN {col}")
                conn.commit()
                print(f"Dropped obsolete column eleves.{col}")
            except Exception as ex:
                print(f"Could not DROP COLUMN eleves.{col} (SQLite ≥ 3.35 requis): {ex}")


@app.middleware("http")
async def license_middleware(request, call_next):
    if request.url.path == "/license/status":
        return await call_next(request)
    if not is_license_valid():
        return JSONResponse(status_code=403, content={"detail": LICENSE_MESSAGE})
    return await call_next(request)


# CORS en dernier = enveloppe toutes les réponses (y compris 403 licence).
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",      # au cas où
    "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    """Initialise la base de données au démarrage"""
    if not is_license_valid():
        print(LICENSE_MESSAGE, file=sys.stderr)

    from database import create_database
    import sqlite3
    await create_database()

    print(f"DB PATH: {DATABASE_URL}")
    print("=== DATABASE SCHEMA DIAGNOSTIC ===")
    conn = sqlite3.connect(DATABASE_URL)
    migrate_schema_sync(conn)
    _migrate_eleves_classe_columns_away(conn)

    # Migrer les anciennes valeurs : libellé Matrix vs clé technique (ecoles.cle)
    try:
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE eleves_semaine
            SET cours_standard_ecole_technique_cle = cours_standard_ecole_cle
            WHERE cours_standard_ecole_cle IS NOT NULL
              AND cours_standard_ecole_cle IN (SELECT cle FROM ecoles)
              AND (cours_standard_ecole_technique_cle IS NULL OR cours_standard_ecole_technique_cle = '')
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine SET cours_standard_ecole_cle = NULL
            WHERE cours_standard_ecole_cle IN (SELECT cle FROM ecoles)
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine
            SET cours_standard_campus = cours_standard_ecole_cle
            WHERE cours_standard_ecole_cle IS NOT NULL
              AND cours_standard_ecole_cle NOT IN (SELECT cle FROM ecoles)
              AND (cours_standard_campus IS NULL OR cours_standard_campus = '')
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine
            SET cours_standard_ecole_cle = NULL
            WHERE cours_standard_ecole_cle IS NOT NULL
              AND cours_standard_ecole_cle NOT IN (SELECT cle FROM ecoles)
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine
            SET cours_intensif_ecole_technique_cle = cours_intensif_ecole_cle
            WHERE cours_intensif_ecole_cle IS NOT NULL
              AND cours_intensif_ecole_cle IN (SELECT cle FROM ecoles)
              AND (cours_intensif_ecole_technique_cle IS NULL OR cours_intensif_ecole_technique_cle = '')
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine SET cours_intensif_ecole_cle = NULL
            WHERE cours_intensif_ecole_cle IN (SELECT cle FROM ecoles)
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine
            SET cours_intensif_campus = cours_intensif_ecole_cle
            WHERE cours_intensif_ecole_cle IS NOT NULL
              AND cours_intensif_ecole_cle NOT IN (SELECT cle FROM ecoles)
              AND (cours_intensif_campus IS NULL OR cours_intensif_campus = '')
            """
        )
        cur.execute(
            """
            UPDATE eleves_semaine
            SET cours_intensif_ecole_cle = NULL
            WHERE cours_intensif_ecole_cle IS NOT NULL
              AND cours_intensif_ecole_cle NOT IN (SELECT cle FROM ecoles)
            """
        )
        conn.commit()
        print("=== eleves_semaine campus / technique migration OK ===")
    except Exception as ex:
        print("=== eleves_semaine migration warning:", ex)

    conn.close()
    print("=== SCHEMA DIAGNOSTIC COMPLETE ===")

class ClasseCreate(BaseModel):
    nom_salle: str
    niveau_code: str

class MatrixImportRequest(BaseModel):
    file_base64: str
    mode: str = "add"  # 'add' | 'reset'

class EleveUpdateRequest(BaseModel):
    niveau_id: Optional[int] = None

class EleveCreateRequest(BaseModel):
    nom: str
    age: Optional[int] = None
    sexe: Optional[str] = None
    pays: Optional[str] = None
    niveau_id: Optional[int] = None
    a_cours_intensif: Optional[int] = 0
    cours_standard_debut: Optional[str] = None
    cours_standard_fin: Optional[str] = None
    cours_intensif_debut: Optional[str] = None
    cours_intensif_fin: Optional[str] = None
    cours_standard_campus: Optional[str] = None
    cours_intensif_campus: Optional[str] = None

class ClasseUpdateRequest(BaseModel):
    classe_id: Optional[int] = None
    semaine_id: Optional[int] = Field(
        None,
        description="Obligatoire si classe_id est null : semaine dont on retire l'affectation CS ou CI.",
    )

class ClasseNiveauUpdate(BaseModel):
    niveau_code: Optional[str] = None

class CIUpdateRequest(BaseModel):
    a_cours_intensif: int  # 0 or 1

class CoursStandardUpdateRequest(BaseModel):
    debut: Optional[str] = None
    fin: Optional[str] = None

class CoursIntensifUpdateRequest(BaseModel):
    debut: Optional[str] = None
    fin: Optional[str] = None

class ClasseProfesseurUpdate(BaseModel):
    personnel_id: Optional[int] = None

class ClasseAnimateurUpdate(BaseModel):
    personnel_id: Optional[int] = None

class ClasseSalleUpdate(BaseModel):
    nom_salle: str

class CampusUpdateRequest(BaseModel):
    semaine_id: int
    campus: Optional[str] = None
    ecole_technique_cle: Optional[str] = None

class PresenceUpdateRequest(BaseModel):
    jour: str
    present: bool

class SemaineCreate(BaseModel):
    numero_semaine: str
    libelle: Optional[str] = None

@app.get("/")
async def root():
    """Route racine qui retourne le statut"""
    return {"status": "ok"}

@app.get("/semaines")
async def get_semaines():
    """Retourne la liste des semaines"""
    async with get_db() as db:
        cursor = await db.execute("SELECT id, cle_dossier, numero_semaine, libelle FROM semaines ORDER BY numero_semaine")
        rows = await cursor.fetchall()

        semaines = []
        for row in rows:
            semaines.append({
                "id": row[0],
                "cle_dossier": row[1],
                "numero_semaine": row[2],
                "libelle": row[3]
            })

        return {"semaines": semaines}

@app.post("/semaines")
async def create_semaine(body: SemaineCreate):
    """Ajoute une nouvelle semaine au référentiel."""
    numero = body.numero_semaine.strip()
    if not numero:
        raise HTTPException(status_code=400, detail="Le numéro de semaine est obligatoire.")

    libelle = (body.libelle or f"Semaine {numero}").strip()

    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id FROM semaines WHERE numero_semaine = ? OR libelle = ?",
            (numero, libelle),
        )
        if await cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail="Une semaine avec ce numéro ou ce libellé existe déjà.",
            )

        cursor = await db.execute("SELECT cle_dossier FROM semaines")
        max_n = 0
        for (cle_dossier,) in await cursor.fetchall():
            if cle_dossier and cle_dossier.startswith("semaine_"):
                try:
                    max_n = max(max_n, int(cle_dossier.split("_", 1)[1]))
                except ValueError:
                    pass
        cle_dossier = f"semaine_{max_n + 1}"

        cursor = await db.execute(
            """
            INSERT INTO semaines (cle_dossier, numero_semaine, libelle)
            VALUES (?, ?, ?)
            """,
            (cle_dossier, numero, libelle),
        )
        await db.commit()
        new_id = cursor.lastrowid

    return {
        "id": new_id,
        "cle_dossier": cle_dossier,
        "numero_semaine": numero,
        "libelle": libelle,
    }

@app.get("/ecoles")
async def get_ecoles():
    """Retourne la liste des écoles (référentiel global)."""
    async with get_db() as db:
        cursor = await db.execute("""
            SELECT id, nom, cle, couleur, bg_couleur, type_cours
            FROM ecoles
            ORDER BY
              CASE cle
                WHEN 'ecole_a' THEN 1
                WHEN 'ecole_b' THEN 2
                WHEN 'ECOLE_C_cours_standard' THEN 3
                WHEN 'ECOLE_C_cours_intensif' THEN 4
                WHEN 'MORNING' THEN 5
                WHEN 'ECOLE_PREMIUM_cours_standard' THEN 6
                WHEN 'ECOLE_PREMIUM_cours_standard_2' THEN 7
                WHEN 'ECOLE_PREMIUM_cours_intensifs' THEN 8
                ELSE 99
              END,
              id
        """)
        rows = await cursor.fetchall()

        ecoles = []
        for row in rows:
            ecole_id = row[0]
            cursor = await db.execute("""
                SELECT MIN(heure_debut), MAX(heure_fin)
                FROM horaires
                WHERE ecole_id = ? AND type = 'cours'
            """, (ecole_id,))
            horaire_row = await cursor.fetchone()
            horaire = (
                f"{horaire_row[0]} à {horaire_row[1]}"
                if horaire_row and horaire_row[0]
                else "Non défini"
            )

            cursor = await db.execute(
                "SELECT COUNT(*) FROM classes WHERE ecole_id = ?",
                (ecole_id,),
            )
            nb_classes = (await cursor.fetchone())[0] or 0

            ecoles.append({
                "id": ecole_id,
                "nom": row[1],
                "cle": row[2],
                "couleur": row[3],
                "bg_couleur": row[4],
                "type_cours": row[5],
                "horaire": horaire,
                "nb_classes": nb_classes,
            })

        return {"ecoles": ecoles}

@app.delete("/ecoles/{ecole_cle}")
async def delete_ecole(ecole_cle: str):
    """Supprime une école du référentiel (classes et horaires en cascade)."""
    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id, nom FROM ecoles WHERE cle = ?",
            (ecole_cle,),
        )
        row = await cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="École introuvable.")

        ecole_id, nom = row[0], row[1]

        cursor = await db.execute(
            "SELECT COUNT(*) FROM classes WHERE ecole_id = ?",
            (ecole_id,),
        )
        nb_classes = (await cursor.fetchone())[0] or 0

        await db.execute(
            """
            UPDATE eleves_semaine
            SET cours_standard_ecole_technique_cle = NULL
            WHERE cours_standard_ecole_technique_cle = ?
            """,
            (ecole_cle,),
        )
        await db.execute(
            """
            UPDATE eleves_semaine
            SET cours_intensif_ecole_technique_cle = NULL
            WHERE cours_intensif_ecole_technique_cle = ?
            """,
            (ecole_cle,),
        )
        await db.execute(
            """
            UPDATE eleves_semaine
            SET cours_standard_ecole_cle = NULL
            WHERE cours_standard_ecole_cle = ?
            """,
            (ecole_cle,),
        )
        await db.execute(
            """
            UPDATE eleves_semaine
            SET cours_intensif_ecole_cle = NULL
            WHERE cours_intensif_ecole_cle = ?
            """,
            (ecole_cle,),
        )
        await db.execute("DELETE FROM horaires WHERE ecole_id = ?", (ecole_id,))
        await db.execute("DELETE FROM ecoles WHERE id = ?", (ecole_id,))
        await db.commit()

    return {
        "deleted": True,
        "cle": ecole_cle,
        "nom": nom,
        "nb_classes_supprimees": nb_classes,
    }

@app.get("/niveaux")
async def get_niveaux():
    """Retourne la liste des niveaux"""
    async with get_db() as db:
        cursor = await db.execute("SELECT id, code, libelle, couleur_bg FROM niveaux ORDER BY code")
        rows = await cursor.fetchall()

        niveaux = []
        for row in rows:
            niveaux.append({
                "id": row[0],
                "code": row[1],
                "libelle": row[2],
                "couleur_bg": row[3]
            })

        return {"niveaux": niveaux}

@app.get("/personnel")
async def get_personnel(type: str = None, semaine_id: int = None):
    async with get_db() as db:
        if semaine_id:
            query = """
                SELECT p.id, p.nom, p.type FROM personnel p
                JOIN semaine_personnel sp ON sp.personnel_id = p.id
                WHERE sp.semaine_id = ?
            """
            params = [semaine_id]
            if type:
                query += " AND p.type = ?"
                params.append(type)
            query += " ORDER BY p.nom"
        else:
            query = "SELECT id, nom, type FROM personnel"
            params = []
            if type:
                query += " WHERE type = ?"
                params.append(type)
            query += " ORDER BY nom"
        cursor = await db.execute(query, params)
        rows = await cursor.fetchall()
        return [{"id": r[0], "nom": r[1], "type": r[2]} for r in rows]

@app.get("/semaines/{semaine_id}/stats")
async def get_semaine_stats(semaine_id: int):
    """Retourne les statistiques d'une semaine"""
    async with get_db() as db:
        # Indique si une Matrix a déjà été importée pour cette semaine, même si elle est vide
        cursor = await db.execute(
            "SELECT valeur FROM preferences WHERE cle = ?",
            (f"matrix_imported_week_{semaine_id}",)
        )
        matrix_pref = await cursor.fetchone()
        matrix_present = bool(matrix_pref)

        # Total élèves inscrits cette semaine
        cursor = await db.execute("""
            SELECT COUNT(*) FROM eleves_semaine WHERE semaine_id = ?
        """, (semaine_id,))
        total_eleves_row = await cursor.fetchone()
        total_eleves = total_eleves_row[0] if total_eleves_row[0] else 0
        # Compat: si des élèves existent, la matrix est forcément présente
        if total_eleves > 0:
            matrix_present = True

        # Élèves sans classe = élèves de cette semaine pas encore dans une classe
        cursor = await db.execute("""
            SELECT COUNT(*) FROM eleves_semaine es
            WHERE es.semaine_id = ?
            AND es.eleve_id NOT IN (
                SELECT ce.eleve_id
                FROM classe_eleve ce
                JOIN classes c ON ce.classe_id = c.id
                WHERE c.semaine_id = ?
            )
        """, (semaine_id, semaine_id))
        sans_classe_row = await cursor.fetchone()
        sans_classe = sans_classe_row[0] if sans_classe_row[0] else 0

        # Élèves sans niveau
        cursor = await db.execute("""
            SELECT COUNT(*) FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            WHERE es.semaine_id = ? AND e.niveau_id IS NULL
        """, (semaine_id,))
        sans_niveau_row = await cursor.fetchone()
        sans_niveau = sans_niveau_row[0] if sans_niveau_row[0] else 0

        # Avec classe (c'est total_eleves)
        avec_classe = total_eleves

        return {
            "matrix_present": matrix_present,
            "total_eleves": total_eleves,
            "sans_classe": sans_classe,
            "sans_niveau": sans_niveau,
            "avec_classe": avec_classe
        }

@app.get("/semaines/{semaine_id}/ecoles")
async def get_semaine_ecoles(semaine_id: int):
    """Retourne les écoles avec leurs classes pour une semaine"""
    async with get_db() as db:
        # Récupérer toutes les écoles
        cursor = await db.execute("""
            SELECT id, nom, cle, couleur, type_cours
            FROM ecoles
            ORDER BY
              CASE cle
                WHEN 'ecole_a' THEN 1
                WHEN 'ecole_b' THEN 2
                WHEN 'ECOLE_C_cours_standard' THEN 3
                WHEN 'ECOLE_C_cours_intensif' THEN 4
                WHEN 'MORNING' THEN 5
                WHEN 'ECOLE_PREMIUM_cours_standard' THEN 6
                WHEN 'ECOLE_PREMIUM_cours_standard_2' THEN 7
                WHEN 'ECOLE_PREMIUM_cours_intensifs' THEN 8
                ELSE 99
              END,
              id
        """
        )
        ecoles_rows = await cursor.fetchall()

        result = []

        for ecole_row in ecoles_rows:
            ecole_id = ecole_row[0]
            ecole_nom = ecole_row[1]
            ecole_cle = ecole_row[2]
            ecole_couleur = ecole_row[3]
            type_cours = ecole_row[4]

            # Récupérer l'horaire de l'école
            cursor = await db.execute("""
                SELECT MIN(heure_debut), MAX(heure_fin)
                FROM horaires
                WHERE ecole_id = ? AND type = 'cours'
                ORDER BY ordre
            """, (ecole_id,))
            horaire_row = await cursor.fetchone()
            horaire_total = f"{horaire_row[0]} à {horaire_row[1]}" if horaire_row else "Non défini"

            # Récupérer les classes de cette école pour cette semaine
            cursor = await db.execute("""
                SELECT c.id, c.nom_salle, n.code as niveau
                FROM classes c
                LEFT JOIN niveaux n ON c.niveau_id = n.id
                WHERE c.semaine_id = ? AND c.ecole_id = ?
            """, (semaine_id, ecole_id))
            classes_rows = await cursor.fetchall()

            classes = []
            total_eleves_ecole = 0

            for classe_row in classes_rows:
                classe_id = classe_row[0]
                nom_salle = classe_row[1]
                niveau = classe_row[2]

                # Professeur de la classe
                cursor = await db.execute("""
                    SELECT p.nom FROM classe_personnel cp
                    JOIN personnel p ON cp.personnel_id = p.id
                    WHERE cp.classe_id = ? AND cp.role = 'professeur'
                    LIMIT 1
                """, (classe_id,))
                prof_row = await cursor.fetchone()
                professeur = prof_row[0] if prof_row else None

                # Animateur de la classe
                cursor = await db.execute("""
                    SELECT p.nom FROM classe_personnel cp
                    JOIN personnel p ON cp.personnel_id = p.id
                    WHERE cp.classe_id = ? AND cp.role = 'animateur'
                    LIMIT 1
                """, (classe_id,))
                anim_row = await cursor.fetchone()
                animateur = anim_row[0] if anim_row else None

                # Nombre d'élèves
                cursor = await db.execute("""
                    SELECT COUNT(*) FROM classe_eleve
                    WHERE classe_id = ?
                """, (classe_id,))
                nb_eleves_row = await cursor.fetchone()
                nb_eleves = nb_eleves_row[0] if nb_eleves_row else 0

                total_eleves_ecole += nb_eleves

                classes.append({
                    "id": classe_id,
                    "nom_salle": str(nom_salle),
                    "niveau": niveau,
                    "professeur": professeur,
                    "animateur": animateur,
                    "nb_eleves": nb_eleves
                })

            result.append({
                "cle": ecole_cle,
                "nom": ecole_nom,
                "couleur": ecole_couleur,
                "type_cours": type_cours,
                "horaire": horaire_total,
                "total_eleves": total_eleves_ecole,
                "total_classes": len(classes),
                "classes": classes
            })

        return result

@app.get("/semaines/{semaine_id}/stats/details")
async def get_semaine_stats_details(semaine_id: int):
    """Retourne les statistiques détaillées d'une semaine pour le modal de tableau de bord"""
    async with get_db() as db:
        # Total élèves
        cursor = await db.execute(
            "SELECT COUNT(*) FROM eleves_semaine WHERE semaine_id = ?", (semaine_id,))
        total_eleves = (await cursor.fetchone())[0] or 0

        # Sans classe
        cursor = await db.execute("""
            SELECT COUNT(*) FROM eleves_semaine es
            WHERE es.semaine_id = ?
            AND es.eleve_id NOT IN (
                SELECT ce.eleve_id FROM classe_eleve ce
                JOIN classes c ON ce.classe_id = c.id
                WHERE c.semaine_id = ?
            )
        """, (semaine_id, semaine_id))
        sans_classe = (await cursor.fetchone())[0] or 0

        # Sans niveau
        cursor = await db.execute("""
            SELECT COUNT(*) FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            WHERE es.semaine_id = ? AND e.niveau_id IS NULL
        """, (semaine_id,))
        sans_niveau = (await cursor.fetchone())[0] or 0

        # Cours intensifs
        cursor = await db.execute(
            "SELECT COUNT(*) FROM eleves_semaine WHERE semaine_id = ? AND a_cours_intensif = 1",
            (semaine_id,))
        intensifs = (await cursor.fetchone())[0] or 0

        # Répartition par niveau (élèves)
        cursor = await db.execute("""
            SELECT n.code, COUNT(e.id)
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            JOIN niveaux n ON e.niveau_id = n.id
            WHERE es.semaine_id = ?
            GROUP BY n.code ORDER BY n.code
        """, (semaine_id,))
        par_niveau = {r[0]: r[1] for r in await cursor.fetchall()}

        # Répartition par niveau (classes)
        cursor = await db.execute("""
            SELECT n.code, COUNT(c.id)
            FROM classes c
            JOIN niveaux n ON c.niveau_id = n.id
            WHERE c.semaine_id = ?
            GROUP BY n.code ORDER BY n.code
        """, (semaine_id,))
        par_niveau_classes = {r[0]: r[1] for r in await cursor.fetchall()}

        # Nb profs distincts cette semaine
        cursor = await db.execute("""
            SELECT COUNT(DISTINCT cp.personnel_id) FROM classe_personnel cp
            JOIN classes c ON cp.classe_id = c.id
            WHERE c.semaine_id = ? AND cp.role = 'professeur'
        """, (semaine_id,))
        nb_profs = (await cursor.fetchone())[0] or 0

        # Nb animateurs distincts cette semaine
        cursor = await db.execute("""
            SELECT COUNT(DISTINCT cp.personnel_id) FROM classe_personnel cp
            JOIN classes c ON cp.classe_id = c.id
            WHERE c.semaine_id = ? AND cp.role = 'animateur'
        """, (semaine_id,))
        nb_animateurs = (await cursor.fetchone())[0] or 0

        # Nb classes total
        cursor = await db.execute(
            "SELECT COUNT(*) FROM classes WHERE semaine_id = ?", (semaine_id,))
        nb_classes = (await cursor.fetchone())[0] or 0

        # Nb écoles actives (avec au moins une classe)
        cursor = await db.execute("""
            SELECT COUNT(DISTINCT ecole_id) FROM classes WHERE semaine_id = ?
        """, (semaine_id,))
        nb_ecoles = (await cursor.fetchone())[0] or 0

        # Élèves sans classe (liste noms)
        cursor = await db.execute("""
            SELECT e.id, e.nom, e.age, e.sexe, n.code AS niveau_code
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            LEFT JOIN niveaux n ON e.niveau_id = n.id
            WHERE es.semaine_id = ?
            AND es.eleve_id NOT IN (
                SELECT ce.eleve_id FROM classe_eleve ce
                JOIN classes c ON ce.classe_id = c.id
                WHERE c.semaine_id = ?
            )
            ORDER BY e.nom
        """, (semaine_id, semaine_id))
        eleves_sans_classe = [
            {"id": r[0], "nom": r[1], "age": r[2], "sexe": r[3], "niveau_code": r[4]}
            for r in await cursor.fetchall()
        ]

        # Élèves sans niveau (liste noms)
        cursor = await db.execute("""
            SELECT e.id, e.nom, e.age, e.sexe
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            WHERE es.semaine_id = ? AND e.niveau_id IS NULL
            ORDER BY e.nom
        """, (semaine_id,))
        eleves_sans_niveau = [
            {"id": r[0], "nom": r[1], "age": r[2], "sexe": r[3]}
            for r in await cursor.fetchall()
        ]

        # Élèves en cours intensifs (liste)
        cursor = await db.execute("""
            SELECT e.id, e.nom, e.age, es.cours_intensif_debut, es.cours_intensif_fin, es.cours_intensif_ecole_cle, n.code AS niveau_code
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            LEFT JOIN niveaux n ON e.niveau_id = n.id
            WHERE es.semaine_id = ? AND es.a_cours_intensif = 1
            ORDER BY e.nom
        """, (semaine_id,))
        eleves_intensifs = [
            {"id": r[0], "nom": r[1], "age": r[2], "debut": r[3], "fin": r[4], "ecole_cle": r[5], "niveau_code": r[6]}
            for r in await cursor.fetchall()
        ]

        # Répartition des classes par type d'école (pour les cartes par tranche d'âge)
        cursor = await db.execute("""
            SELECT ec.cle, COUNT(c.id)
            FROM classes c
            JOIN ecoles ec ON c.ecole_id = ec.id
            WHERE c.semaine_id = ?
            GROUP BY ec.cle
        """, (semaine_id,))
        classes_par_ecole = {r[0]: r[1] for r in await cursor.fetchall()}

        nb_classes_morning  = classes_par_ecole.get('MORNING', 0)
        nb_classes_ci       = (classes_par_ecole.get('ECOLE_C_cours_intensif', 0)
                                + classes_par_ecole.get('ECOLE_PREMIUM_cours_intensifs', 0))
        CI_KEYS = {'MORNING', 'ECOLE_C_cours_intensif', 'ECOLE_PREMIUM_cours_intensifs'}
        nb_classes_standard = sum(v for k, v in classes_par_ecole.items() if k not in CI_KEYS)

        # Répartition par tranche d'âge
        cursor = await db.execute("""
            SELECT
                CASE
                    WHEN e.age >= 3 AND e.age <= 7 THEN '3-7'
                    WHEN e.age >= 8 AND e.age <= 11 THEN '8-11'
                    WHEN e.age >= 12 THEN '12-17+'
                    ELSE 'autre'
                END AS tranche,
                COUNT(e.id) AS nb
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            WHERE es.semaine_id = ?
            GROUP BY tranche
        """, (semaine_id,))
        par_tranche_age = {r[0]: r[1] for r in await cursor.fetchall()}

        # Répartition par niveau ET tranche d'âge (pour ne pas mélanger les âges)
        cursor = await db.execute("""
            SELECT n.code,
                   CASE
                       WHEN e.age >= 3 AND e.age <= 7 THEN '3-7'
                       WHEN e.age >= 8 AND e.age <= 11 THEN '8-11'
                       WHEN e.age >= 12 THEN '12-17+'
                       ELSE 'autre'
                   END AS tranche,
                   COUNT(e.id) AS nb
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            JOIN niveaux n ON e.niveau_id = n.id
            WHERE es.semaine_id = ?
            GROUP BY n.code, tranche
            ORDER BY n.code, tranche
        """, (semaine_id,))
        par_niveau_tranche_raw = await cursor.fetchall()
        par_niveau_tranche = {}
        for code, tranche, nb in par_niveau_tranche_raw:
            if code not in par_niveau_tranche:
                par_niveau_tranche[code] = {}
            par_niveau_tranche[code][tranche] = nb

        # Classes détaillées pour l'optimisation
        cursor = await db.execute("""
            SELECT c.id, c.nom_salle, n.code AS niveau, ec.nom AS ecole_nom, ec.couleur AS ecole_couleur,
                   COUNT(ce.eleve_id) AS nb_eleves
            FROM classes c
            LEFT JOIN niveaux n ON c.niveau_id = n.id
            LEFT JOIN ecoles ec ON c.ecole_id = ec.id
            LEFT JOIN classe_eleve ce ON c.id = ce.classe_id
            WHERE c.semaine_id = ?
            GROUP BY c.id
            ORDER BY nb_eleves DESC
        """, (semaine_id,))
        classes_detail = [
            {"id": r[0], "nom_salle": r[1], "niveau": r[2], "ecole_nom": r[3], "ecole_couleur": r[4], "nb_eleves": r[5]}
            for r in await cursor.fetchall()
        ]

        return {
            "total_eleves": total_eleves,
            "sans_classe": sans_classe,
            "sans_niveau": sans_niveau,
            "intensifs": intensifs,
            "par_niveau": par_niveau,
            "par_niveau_classes": par_niveau_classes,
            "par_niveau_tranche": par_niveau_tranche,
            "nb_profs": nb_profs,
            "nb_animateurs": nb_animateurs,
            "nb_classes": nb_classes,
            "nb_ecoles": nb_ecoles,
            "eleves_sans_classe": eleves_sans_classe,
            "eleves_sans_niveau": eleves_sans_niveau,
            "eleves_intensifs": eleves_intensifs,
            "classes_detail": classes_detail,
            "par_tranche_age": par_tranche_age,
            "nb_classes_morning": nb_classes_morning,
            "nb_classes_ci": nb_classes_ci,
            "nb_classes_standard": nb_classes_standard,
        }

@app.get("/semaines/{semaine_id}/classes-disponibles")
async def get_classes_disponibles(semaine_id: int):
    async with get_db() as db:
        cursor = await db.execute("""
            SELECT c.id, c.nom_salle, e.nom as ecole_nom, e.couleur as ecole_couleur
            FROM classes c JOIN ecoles e ON e.id = c.ecole_id
            WHERE c.semaine_id = ?
            ORDER BY c.nom_salle
        """, (semaine_id,))
        rows = await cursor.fetchall()
        
        classes = []
        for row in rows:
            classes.append({
                "id": row[0],
                "nom_salle": row[1],
                "ecole_nom": row[2],
                "ecole_couleur": row[3]
            })
        return classes

@app.get("/semaines/{semaine_id}/intervenants")
async def get_semaine_intervenants(semaine_id: int):
    """Retourne la liste des professeurs et animateurs avec leurs classes pour une semaine"""
    async with get_db() as db:
        professeurs_data = []
        animateurs_data = []

        # Récupérer les professeurs
        cursor_profs = await db.execute("""
            SELECT DISTINCT p.id, p.nom
            FROM personnel p
            JOIN semaine_personnel sp ON p.id = sp.personnel_id
            WHERE p.type = 'professeur' AND sp.semaine_id = ?
            ORDER BY p.nom
        """, (semaine_id,))
        profs_rows = await cursor_profs.fetchall()

        for prof_row in profs_rows:
            prof_id = prof_row[0]
            prof_nom = prof_row[1]
            prof_classes = []

            cursor_classes = await db.execute("""
                SELECT c.id, c.nom_salle, n.code as niveau, e.nom as ecole_nom, e.couleur as ecole_couleur
                FROM classes c
                JOIN classe_personnel cp ON c.id = cp.classe_id
                LEFT JOIN niveaux n ON c.niveau_id = n.id
                JOIN ecoles e ON c.ecole_id = e.id
                WHERE cp.personnel_id = ? AND c.semaine_id = ? AND cp.role = 'professeur'
                ORDER BY c.nom_salle
            """, (prof_id, semaine_id))
            classes_rows = await cursor_classes.fetchall()

            for classe_row in classes_rows:
                prof_classes.append({
                    "id": classe_row[0],
                    "nom_salle": classe_row[1],
                    "niveau": classe_row[2],
                    "ecole_nom": classe_row[3],
                    "ecole_couleur": classe_row[4]
                })
            professeurs_data.append({"id": prof_id, "nom": prof_nom, "classes": prof_classes})

        # Récupérer les animateurs
        cursor_anim = await db.execute("""
            SELECT DISTINCT p.id, p.nom
            FROM personnel p
            JOIN semaine_personnel sp ON p.id = sp.personnel_id
            WHERE p.type = 'animateur' AND sp.semaine_id = ?
            ORDER BY p.nom
        """, (semaine_id,))
        anim_rows = await cursor_anim.fetchall()

        for anim_row in anim_rows:
            anim_id = anim_row[0]
            anim_nom = anim_row[1]
            anim_classes = []

            cursor_classes = await db.execute("""
                SELECT c.id, c.nom_salle, n.code as niveau, e.nom as ecole_nom, e.couleur as ecole_couleur
                FROM classes c
                JOIN classe_personnel cp ON c.id = cp.classe_id
                LEFT JOIN niveaux n ON c.niveau_id = n.id
                JOIN ecoles e ON c.ecole_id = e.id
                WHERE cp.personnel_id = ? AND c.semaine_id = ? AND cp.role = 'animateur'
                ORDER BY c.nom_salle
            """, (anim_id, semaine_id))
            classes_rows = await cursor_classes.fetchall()

            for classe_row in classes_rows:
                anim_classes.append({
                    "id": classe_row[0],
                    "nom_salle": classe_row[1],
                    "niveau": classe_row[2],
                    "ecole_nom": classe_row[3],
                    "ecole_couleur": classe_row[4]
                })
            animateurs_data.append({"id": anim_id, "nom": anim_nom, "classes": anim_classes})

        return {"professeurs": professeurs_data, "animateurs": animateurs_data}

@app.get("/semaines/{semaine_id}/ecoles/{ecole_cle}/classes")
async def get_classes_for_ecole(semaine_id: int, ecole_cle: str):
    """Retourne la liste des classes pour une école et une semaine spécifiques"""
    async with get_db() as db:
        # Vérifier que l'école existe
        cursor = await db.execute("SELECT id FROM ecoles WHERE cle = ?", (ecole_cle,))
        ecole = await cursor.fetchone()
        if not ecole:
            raise HTTPException(status_code=404, detail="École non trouvée")
        ecole_id = ecole[0]

        # Récupérer les classes
        cursor = await db.execute("""
            SELECT c.id, c.nom_salle, n.code as niveau
            FROM classes c
            LEFT JOIN niveaux n ON c.niveau_id = n.id
            WHERE c.semaine_id = ? AND c.ecole_id = ?
            ORDER BY c.nom_salle
        """, (semaine_id, ecole_id))

        classes = []
        async for row in cursor:
            classes.append({
                "id": row[0],
                "nom_salle": str(row[1]),
                "niveau": row[2]
            })

        return classes

@app.post("/semaines/{semaine_id}/ecoles/{ecole_cle}/classes")
async def create_classe(semaine_id: int, ecole_cle: str, classe: ClasseCreate):
    print(f"Reçu: nom_salle={classe.nom_salle}, niveau_code={classe.niveau_code}")
    async with get_db() as db:
        # Récupérer l'école
        cursor = await db.execute("SELECT id FROM ecoles WHERE cle = ?", (ecole_cle,))
        ecole = await cursor.fetchone()
        if not ecole:
            raise HTTPException(status_code=404, detail="École non trouvée")
        ecole_id = ecole[0]

        # Récupérer le niveau
        cursor = await db.execute("SELECT id FROM niveaux WHERE code = ?", (classe.niveau_code,))
        niveau = await cursor.fetchone()
        print(f"Niveau trouvé: {niveau}")
        niveau_id = niveau[0] if niveau else None

        # Si une classe existe déjà (même école, même semaine, même nom de salle) : réutiliser son id (import / synchro)
        cursor = await db.execute("""
            SELECT id FROM classes
            WHERE semaine_id = ? AND ecole_id = ? AND LOWER(TRIM(nom_salle)) = LOWER(TRIM(?))
        """, (semaine_id, ecole_id, classe.nom_salle))
        existing_class = await cursor.fetchone()

        if existing_class:
            existing_id = existing_class[0]
            cursor = await db.execute("""
                SELECT c.nom_salle, n.code FROM classes c
                LEFT JOIN niveaux n ON c.niveau_id = n.id
                WHERE c.id = ?
            """, (existing_id,))
            r = await cursor.fetchone()
            nom_db = str(r[0]) if r and r[0] is not None else classe.nom_salle
            code_db = r[1] if r and r[1] else classe.niveau_code
            return {"id": existing_id, "nom_salle": nom_db, "niveau_code": code_db, "existing": True}

        try:
            # Créer la classe
            cursor = await db.execute("""
                INSERT INTO classes (semaine_id, ecole_id, nom_salle, niveau_id)
                VALUES (?, ?, ?, ?)
            """, (semaine_id, ecole_id, classe.nom_salle, niveau_id))
            await db.commit()

            return {"id": cursor.lastrowid, "nom_salle": classe.nom_salle, "niveau_code": classe.niveau_code}
        except sqlite3.IntegrityError as e:
            raise HTTPException(status_code=500,                 detail="Erreur d'intégrité des données")

class IntervenantCreate(BaseModel):
    nom: str
    type: str
    classe_ids: list[int] = []

@app.post("/semaines/{semaine_id}/intervenants")
async def create_intervenants(semaine_id: int, intervenant_data: IntervenantCreate):
    async with get_db() as db:
        # 1. INSERT OR IGNORE INTO personnel (nom, type) VALUES (?, ?)
        await db.execute(
            "INSERT OR IGNORE INTO personnel (nom, type) VALUES (?, ?)",
            (intervenant_data.nom, intervenant_data.type)
        )

        # 2. SELECT id FROM personnel WHERE nom = ? AND type = ?
        cursor = await db.execute(
            "SELECT id FROM personnel WHERE nom = ? AND type = ?",
            (intervenant_data.nom, intervenant_data.type)
        )
        personnel_id_row = await cursor.fetchone()
        if not personnel_id_row:
            raise HTTPException(status_code=500, detail="Erreur lors de la récupération de l'ID du personnel")
        personnel_id = personnel_id_row[0]

        await db.execute(
            "INSERT OR IGNORE INTO semaine_personnel (semaine_id, personnel_id) VALUES (?, ?)",
            (semaine_id, personnel_id)
        )

        # 3. Pour chaque classe_id:
        for classe_id in intervenant_data.classe_ids:
            await db.execute(
                "INSERT OR IGNORE INTO classe_personnel (classe_id, personnel_id, role) VALUES (?, ?, ?)",
                (classe_id, personnel_id, intervenant_data.type)
            )
        
        # 4. db.commit()
        await db.commit()

        # 5. return { "success": True, "personnel_id": personnel_id }
        return { "success": True, "personnel_id": personnel_id }

@app.delete("/semaines/{semaine_id}/intervenants/{personnel_id}")
async def delete_intervenant(semaine_id: int, personnel_id: int):
    async with get_db() as db:
        # Retirer de semaine_personnel (suffit à le faire disparaître de la liste)
        await db.execute(
            "DELETE FROM semaine_personnel WHERE semaine_id = ? AND personnel_id = ?",
            (semaine_id, personnel_id)
        )
        # Retirer aussi des classes de cette semaine
        await db.execute("""
            DELETE FROM classe_personnel
            WHERE personnel_id = ?
            AND classe_id IN (SELECT id FROM classes WHERE semaine_id = ?)
        """, (personnel_id, semaine_id))
        await db.commit()
    return {"success": True}

@app.get("/semaines/{semaine_id}/classes/{classe_id}")
async def get_classe_details(semaine_id: int, classe_id: int):
    """Retourne les détails d'une classe spécifique"""
    async with get_db() as db:
        # Récupérer les informations de la classe
        cursor = await db.execute("""
            SELECT c.id, c.nom_salle, n.code as niveau, e.nom as ecole_nom,
            e.couleur, h.heure_debut, h.heure_fin, e.cle as ecole_cle
            FROM classes c
            LEFT JOIN niveaux n ON c.niveau_id = n.id
            JOIN ecoles e ON c.ecole_id = e.id
            LEFT JOIN horaires h ON e.horaire_id = h.id AND h.type = 'cours'
            WHERE c.id = ? AND c.semaine_id = ?
        """, (classe_id, semaine_id))

        classe_row = await cursor.fetchone()
        if not classe_row:
            raise HTTPException(status_code=404, detail="Classe non trouvée")

        # Récupérer le professeur
        cursor = await db.execute("""
            SELECT p.nom FROM classe_personnel cp
            JOIN personnel p ON cp.personnel_id = p.id
            WHERE cp.classe_id = ? AND cp.role = 'professeur'
            LIMIT 1
        """, (classe_id,))
        prof_row = await cursor.fetchone()
        professeur = prof_row[0] if prof_row else None

        # Récupérer l'animateur
        cursor = await db.execute("""
            SELECT p.nom FROM classe_personnel cp
            JOIN personnel p ON cp.personnel_id = p.id
            WHERE cp.classe_id = ? AND cp.role = 'animateur'
            LIMIT 1
        """, (classe_id,))
        anim_row = await cursor.fetchone()
        animateur = anim_row[0] if anim_row else None

        # Construire l'horaire
        horaire_debut = classe_row[5]
        horaire_fin = classe_row[6]
        horaire = f"{horaire_debut} à {horaire_fin}" if horaire_debut and horaire_fin else "Non défini"

        return {
            "classe": {
                "id": classe_row[0],
                "nom_salle": str(classe_row[1]),
                "niveau": classe_row[2],
                "professeur": professeur,
                "animateur": animateur,
                "nom": classe_row[3],
                "couleur": classe_row[4],
                "horaire": horaire,
                "ecole_cle": classe_row[7]
            }
        }

@app.get("/semaines/{semaine_id}/classes/{classe_id}/eleves")
async def get_classe_eleves(semaine_id: int, classe_id: int):
    """Retourne la liste des élèves d'une classe spécifique"""
    try:
        async with get_db() as db:
            # Vérifier que la classe existe et appartient à la semaine
            cursor = await db.execute("""
                SELECT id FROM classes
                WHERE id = ? AND semaine_id = ?
            """, (classe_id, semaine_id))
            classe = await cursor.fetchone()
            if not classe:
                raise HTTPException(status_code=404, detail="Classe non trouvée")

            # Récupérer les élèves de cette classe
            cursor = await db.execute("""
                SELECT e.id, e.nom, n.code as niveau
                FROM eleves e
                JOIN classe_eleve ce ON e.id = ce.eleve_id
                LEFT JOIN niveaux n ON e.niveau_id = n.id
                WHERE ce.classe_id = ?
                ORDER BY e.nom
            """, (classe_id,))

            rows = await cursor.fetchall()
            eleves = []
            for row in rows:
                # Split nom to get first and last name if needed
                full_name = row[1] or ""
                name_parts = full_name.split(" ", 1)
                nom = name_parts[0] if name_parts else ""
                prenom = name_parts[1] if len(name_parts) > 1 else ""

                eleves.append({
                    "id": row[0],
                    "nom": nom,
                    "prenom": prenom,
                    "niveau": row[2]
                })

            return {"eleves": eleves}
    except Exception as e:
        print(f"Error in get_classe_eleves: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur interne: {str(e)}")

@app.post("/semaines/{semaine_id}/import-matrix")
async def import_matrix(semaine_id: int, data: MatrixImportRequest):
    try:
        file_bytes = _sanitize_xlsx_bytes(base64.b64decode(data.file_base64))
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        ws = wb.active

        # Lire les headers
        headers = [cell.value for cell in ws[1]]

        def col(row, name):
            try:
                idx = headers.index(name)
                val = row[idx].value
                return val
            except (ValueError, IndexError):
                return None

        def parse_date(val):
            if val is None:
                return None
            if isinstance(val, datetime):
                return val.strftime('%Y-%m-%d')
            if isinstance(val, str) and val.strip():
                return val.strip()
            return None

        async with get_db() as db:
            cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
            if not await cursor.fetchone():
                raise HTTPException(status_code=404, detail="Semaine non trouvée")

            if data.mode == "reset":
                await db.execute("""
                    DELETE FROM classe_eleve
                    WHERE classe_id IN (SELECT id FROM classes WHERE semaine_id = ?)
                """, (semaine_id,))
                await db.execute("DELETE FROM eleves_semaine WHERE semaine_id = ?", (semaine_id,))
                await db.execute("DELETE FROM classes WHERE semaine_id = ?", (semaine_id,))
                await db.commit()

            # Traiter tous les élèves du fichier
            processed_students = set()
            for row in ws.iter_rows(min_row=2):
                nom_raw = col(row, 'Stagiaire')
                if nom_raw is None:
                    continue
                nom = str(nom_raw).strip()
                if not nom:
                    continue

                processed_students.add(nom)

                age = col(row, 'Age')
                sexe = col(row, 'Sexe')
                pays = col(row, 'Pays')

                cours1_du = parse_date(col(row, 'Cours 1 Du'))
                cours1_au = parse_date(col(row, 'Cours 1 Au'))
                cours1_ecole = col(row, 'Cours 1 Ecole')

                cours2 = col(row, 'Cours 2')
                cours2_str = str(cours2).strip() if cours2 is not None else ""
                cours2_lower = cours2_str.lower()
                a_cours_intensif = 1 if 'intensif' in cours2_lower else 0
                a_prestige = 1 if 'prestige' in cours2_lower else 0
                cours2_du = parse_date(col(row, 'Cours 2 Du')) 
                cours2_au = parse_date(col(row, 'Cours 2 Au')) 
                cours2_ecole = col(row, 'Cours 2 Ecole')

                # 1. Upsert the student identity into eleves (INSERT or UPDATE only: nom, age, sexe, pays)
                cursor = await db.execute(
                    "SELECT id FROM eleves WHERE nom = ?", (nom,)
                )
                existing = await cursor.fetchone()

                if existing:
                    eleve_id = existing[0]
                    await db.execute(
                        "UPDATE eleves SET age=?, sexe=?, pays=? WHERE id=?",
                        (age, sexe, pays, eleve_id)
                    )
                else:
                    insert_cursor = await db.execute(
                        "INSERT INTO eleves (nom, age, sexe, pays) VALUES (?, ?, ?, ?)",
                        (nom, age, sexe, pays)
                    )
                    eleve_id = insert_cursor.lastrowid

                # 2. Upsert the per-week data into eleves_semaine (INSERT OR REPLACE)
                await db.execute("""
                    INSERT INTO eleves_semaine
                        (eleve_id, semaine_id, a_cours_intensif, a_prestige,
                         cours_standard_debut, cours_standard_fin,
                         cours_intensif_debut, cours_intensif_fin,
                         cours_standard_campus, cours_intensif_campus,
                         cours_standard_ecole_technique_cle, cours_intensif_ecole_technique_cle)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)
                    ON CONFLICT(eleve_id, semaine_id) DO UPDATE SET
                        a_cours_intensif         = excluded.a_cours_intensif,
                        a_prestige               = excluded.a_prestige,
                        cours_standard_debut     = excluded.cours_standard_debut,
                        cours_standard_fin       = excluded.cours_standard_fin,
                        cours_intensif_debut     = excluded.cours_intensif_debut,
                        cours_intensif_fin       = excluded.cours_intensif_fin,
                        cours_standard_campus    = excluded.cours_standard_campus,
                        cours_intensif_campus    = excluded.cours_intensif_campus,
                        cours_standard_ecole_technique_cle = excluded.cours_standard_ecole_technique_cle,
                        cours_intensif_ecole_technique_cle = excluded.cours_intensif_ecole_technique_cle
                """, (eleve_id, semaine_id, a_cours_intensif, a_prestige,
                      cours1_du, cours1_au, cours2_du, cours2_au,
                      cours1_ecole, cours2_ecole))

            await db.commit()

            # Compter les élèves effectivement assignés à cette semaine
            cursor = await db.execute("""
                SELECT COUNT(*) FROM eleves_semaine WHERE semaine_id = ?
            """, (semaine_id,))
            total_assigned = (await cursor.fetchone())[0]

            # Marquer la Matrix comme "présente" pour cette semaine (même si aucun élève n'a été importé)
            await db.execute(
                """
                INSERT INTO preferences (cle, valeur)
                VALUES (?, ?)
                ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur
                """,
                (f"matrix_imported_week_{semaine_id}", datetime.now().isoformat(timespec="seconds"))
            )
            await db.commit()

        return {"inserted": len(processed_students), "updated": 0}

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        msg = str(e)
        if "foreign key constraint failed" in msg.lower():
            raise HTTPException(
                status_code=500,
                detail=(
                    "La base de données n'est pas synchronisée avec l'application. "
                    "Fermez complètement le logiciel, relancez-le, puis réessayez l'import Matrix."
                ),
            )
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/eleves")
async def get_eleves():
    """Retourne tous les élèves de la base (pour admin)"""
    async with get_db() as db:
        cursor = await db.execute("""
            SELECT id, nom, age, sexe, pays,
                   cours_standard_debut, cours_standard_fin,
                   a_cours_intensif, cours_intensif_debut, cours_intensif_fin
            FROM eleves LIMIT 50
        """)
        rows = await cursor.fetchall()
        return [{
            "id": r[0], "nom": r[1], "age": r[2], "sexe": r[3], "pays": r[4],
            "cours_standard_debut": r[5], "cours_standard_fin": r[6],
            "a_cours_intensif": r[7],
            "cours_intensif_debut": r[8], "cours_intensif_fin": r[9]
        } for r in rows]

@app.patch("/eleves/{eleve_id}")
async def update_eleve(eleve_id: int, update_data: EleveUpdateRequest):
    """Met à jour un élève (niveau_id)"""
    async with get_db() as db:
        # Vérifier que l'élève existe
        cursor = await db.execute("SELECT id FROM eleves WHERE id = ?", (eleve_id,))
        eleve = await cursor.fetchone()
        if not eleve:
            raise HTTPException(status_code=404, detail="Élève non trouvé")

        # Mettre à jour le niveau_id
        await db.execute(
            "UPDATE eleves SET niveau_id = ? WHERE id = ?",
            (update_data.niveau_id, eleve_id)
        )
        await db.commit()

        return {"message": "Élève mis à jour avec succès"}

@app.put("/eleves/{eleve_id}/niveau")
async def update_eleve_niveau(eleve_id: int, update_data: EleveUpdateRequest):
    """Met à jour le niveau d'un élève"""
    async with get_db() as db:
        # Vérifier que l'élève existe
        cursor = await db.execute("SELECT id FROM eleves WHERE id = ?", (eleve_id,))
        eleve = await cursor.fetchone()
        if not eleve:
            raise HTTPException(status_code=404, detail="Élève non trouvé")

        # Mettre à jour le niveau_id
        await db.execute(
            "UPDATE eleves SET niveau_id = ? WHERE id = ?",
            (update_data.niveau_id, eleve_id)
        )
        await db.commit()

        return {"success": True}

@app.put("/eleves/{eleve_id}/classe")
async def update_eleve_classe(eleve_id: int, update_data: ClasseUpdateRequest):
    """Affectation cours standard par semaine (classe_eleve uniquement)."""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM eleves WHERE id = ?", (eleve_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Élève non trouvé")

        classe_id = update_data.classe_id

        if classe_id is not None:
            cursor = await db.execute(
                """
                SELECT c.semaine_id, ec.type_cours
                FROM classes c JOIN ecoles ec ON ec.id = c.ecole_id
                WHERE c.id = ?
                """,
                (classe_id,),
            )
            row = await cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Classe non trouvée")
            semaine_id_target, type_cours = row[0], row[1]
            if type_cours != "standard":
                raise HTTPException(
                    status_code=400,
                    detail="Cette classe n'est pas un cours standard",
                )
            await db.execute(
                """
                DELETE FROM classe_eleve WHERE eleve_id = ?
                  AND classe_id IN (
                    SELECT c2.id FROM classes c2
                    JOIN ecoles e2 ON e2.id = c2.ecole_id
                    WHERE c2.semaine_id = ? AND e2.type_cours = 'standard'
                  )
                """,
                (eleve_id, semaine_id_target),
            )
            await _assert_classe_has_room(db, classe_id, eleve_id)
            await db.execute(
                "INSERT OR IGNORE INTO classe_eleve (classe_id, eleve_id) VALUES (?, ?)",
                (classe_id, eleve_id),
            )
        else:
            if update_data.semaine_id is None:
                raise HTTPException(
                    status_code=400,
                    detail="semaine_id est requis pour retirer un élève de sa classe standard",
                )
            await db.execute(
                """
                DELETE FROM classe_eleve WHERE eleve_id = ?
                  AND classe_id IN (
                    SELECT c2.id FROM classes c2
                    JOIN ecoles e2 ON e2.id = c2.ecole_id
                    WHERE c2.semaine_id = ? AND e2.type_cours = 'standard'
                  )
                """,
                (eleve_id, update_data.semaine_id),
            )

        await db.commit()
        return {"success": True}

@app.put("/eleves/{eleve_id}/classe-ci")
async def update_eleve_classe_ci(eleve_id: int, update_data: ClasseUpdateRequest):
    """Affectation cours intensif par semaine (classe_eleve uniquement)."""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM eleves WHERE id = ?", (eleve_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Élève non trouvé")

        classe_id = update_data.classe_id

        if classe_id is not None:
            cursor = await db.execute(
                """
                SELECT c.semaine_id, ec.type_cours
                FROM classes c JOIN ecoles ec ON ec.id = c.ecole_id
                WHERE c.id = ?
                """,
                (classe_id,),
            )
            row = await cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Classe non trouvée")
            semaine_id_target, type_cours = row[0], row[1]
            if type_cours != "intensif":
                raise HTTPException(
                    status_code=400,
                    detail="Cette classe n'est pas un cours intensif",
                )
            await db.execute(
                """
                DELETE FROM classe_eleve WHERE eleve_id = ?
                  AND classe_id IN (
                    SELECT c2.id FROM classes c2
                    JOIN ecoles e2 ON e2.id = c2.ecole_id
                    WHERE c2.semaine_id = ? AND e2.type_cours = 'intensif'
                  )
                """,
                (eleve_id, semaine_id_target),
            )
            await _assert_classe_has_room(db, classe_id, eleve_id)
            await db.execute(
                "INSERT OR IGNORE INTO classe_eleve (classe_id, eleve_id) VALUES (?, ?)",
                (classe_id, eleve_id),
            )
        else:
            if update_data.semaine_id is None:
                raise HTTPException(
                    status_code=400,
                    detail="semaine_id est requis pour retirer un élève de sa classe CI",
                )
            await db.execute(
                """
                DELETE FROM classe_eleve WHERE eleve_id = ?
                  AND classe_id IN (
                    SELECT c2.id FROM classes c2
                    JOIN ecoles e2 ON e2.id = c2.ecole_id
                    WHERE c2.semaine_id = ? AND e2.type_cours = 'intensif'
                  )
                """,
                (eleve_id, update_data.semaine_id),
            )

        await db.commit()
        return {"success": True}

@app.put("/eleves/{eleve_id}/ci")
async def update_eleve_ci(eleve_id: int, semaine_id: int, update_data: CIUpdateRequest):
    """Met à jour le statut cours intensif d'un élève pour une semaine donnée"""
    async with get_db() as db:
        # Mettre à jour a_cours_intensif dans eleves_semaine
        await db.execute("""
            UPDATE eleves_semaine
            SET a_cours_intensif = ?
            WHERE eleve_id = ? AND semaine_id = ?
        """, (update_data.a_cours_intensif, eleve_id, semaine_id))

        if update_data.a_cours_intensif == 0:
            await db.execute(
                """
                DELETE FROM classe_eleve WHERE eleve_id = ?
                  AND classe_id IN (
                    SELECT c2.id FROM classes c2
                    JOIN ecoles e2 ON e2.id = c2.ecole_id
                    WHERE c2.semaine_id = ? AND e2.type_cours = 'intensif'
                  )
                """,
                (eleve_id, semaine_id),
            )

        await db.commit()
        return {"success": True}

@app.put("/eleves/{eleve_id}/cours-standard")
async def update_eleve_cours_standard(eleve_id: int, semaine_id: int, update_data: CoursStandardUpdateRequest):
    """Met à jour les dates de cours standard d'un élève pour une semaine donnée"""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM eleves WHERE id = ?", (eleve_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Élève non trouvé")
        cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Semaine non trouvée")

        await db.execute("""
            INSERT INTO eleves_semaine (eleve_id, semaine_id, cours_standard_debut, cours_standard_fin)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(eleve_id, semaine_id) DO UPDATE SET
                cours_standard_debut = excluded.cours_standard_debut,
                cours_standard_fin   = excluded.cours_standard_fin
        """, (eleve_id, semaine_id, update_data.debut, update_data.fin))
        await db.commit()
        return {"success": True}

@app.put("/eleves/{eleve_id}/cours-intensif")
async def update_eleve_cours_intensif(eleve_id: int, semaine_id: int, update_data: CoursIntensifUpdateRequest):
    """Met à jour les dates de cours intensif d'un élève pour une semaine donnée"""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM eleves WHERE id = ?", (eleve_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Élève non trouvé")
        cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Semaine non trouvée")

        await db.execute("""
            INSERT INTO eleves_semaine (eleve_id, semaine_id, cours_intensif_debut, cours_intensif_fin)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(eleve_id, semaine_id) DO UPDATE SET
                cours_intensif_debut = excluded.cours_intensif_debut,
                cours_intensif_fin   = excluded.cours_intensif_fin
        """, (eleve_id, semaine_id, update_data.debut, update_data.fin))
        await db.commit()
        return {"success": True}

@app.get("/semaines/{semaine_id}/eleves")
async def get_eleves_semaine_by_id(semaine_id: int, sans_niveau: bool = False, sans_classe: bool = False):
    """Retourne les élèves inscrits dans une semaine spécifique sans doublons"""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
        semaine_row = await cursor.fetchone()
        if not semaine_row:
            raise HTTPException(status_code=404, detail="Semaine non trouvée")

        where_conditions = ["es.semaine_id = ?"]
        # Params : WHERE es.semaine_id [, sans_classe NOT EXISTS]
        params: list = [semaine_id]

        if sans_niveau:
            where_conditions.append("e.niveau_id IS NULL")
        if sans_classe:
            where_conditions.append(
                """NOT EXISTS (
                    SELECT 1 FROM classe_eleve ce_x
                    JOIN classes cl_x ON ce_x.classe_id = cl_x.id
                    JOIN ecoles eo_x ON eo_x.id = cl_x.ecole_id
                    WHERE ce_x.eleve_id = e.id AND cl_x.semaine_id = ?
                      AND eo_x.type_cours = 'standard'
                )"""
            )
            params.append(semaine_id)

        where_clause = " AND ".join(where_conditions)

        # Sous-requêtes par élève : évite les produits cartésiens (ex. plusieurs profs) qui
        # faisaient diverger MAX(c_std.id) et MAX(c_int.id) / mélangeaient CS et CI en liste.
        cursor = await db.execute(f"""
            SELECT e.id, e.nom, e.age, e.sexe, e.pays,
                   e.niveau_id, n.code as niveau_code, n.couleur_bg as niveau_couleur_bg,
                   (SELECT c.id FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'standard'
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as classe_id,
                   (SELECT c.nom_salle FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'standard'
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as classe_nom_salle,
                   (SELECT p.nom FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'standard'
                    LEFT JOIN classe_personnel cp ON cp.classe_id = c.id AND cp.role = 'professeur'
                    LEFT JOIN personnel p ON p.id = cp.personnel_id
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as professeur,
                   es.cours_standard_debut, es.cours_standard_fin,
                   es.a_cours_intensif, es.a_prestige, es.cours_intensif_debut, es.cours_intensif_fin,
                   (SELECT c.id FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'intensif'
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as classe_ci_id,
                   (SELECT c.nom_salle FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'intensif'
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as classe_ci_nom_salle,
                   es.cours_standard_campus, es.cours_intensif_campus,
                   es.cours_standard_ecole_technique_cle, es.cours_intensif_ecole_technique_cle,
                   es.cours_standard_ecole_cle, es.cours_intensif_ecole_cle,
                   (SELECT ec.cle FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'standard'
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as classe_ecole_cle,
                   (SELECT ec.cle FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'intensif'
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as classe_ci_ecole_cle,
                   (SELECT p.nom FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'intensif'
                    LEFT JOIN classe_personnel cp ON cp.classe_id = c.id AND cp.role = 'professeur'
                    LEFT JOIN personnel p ON p.id = cp.personnel_id
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as professeur_ci,
                   (SELECT p.nom FROM classe_eleve ce
                    INNER JOIN classes c ON c.id = ce.classe_id AND c.semaine_id = es.semaine_id
                    INNER JOIN ecoles ec ON ec.id = c.ecole_id AND ec.type_cours = 'standard'
                    LEFT JOIN classe_personnel cp ON cp.classe_id = c.id AND cp.role = 'animateur'
                    LEFT JOIN personnel p ON p.id = cp.personnel_id
                    WHERE ce.eleve_id = e.id
                    ORDER BY c.id LIMIT 1) as animateur
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            LEFT JOIN niveaux n ON e.niveau_id = n.id
            WHERE {where_clause}
            ORDER BY e.nom
        """, params)

        rows = await cursor.fetchall()

        return [{
            "id": r[0],
            "nom": r[1],
            "age": r[2],
            "niveau_id": r[5],
            "niveau_code": r[6],
            "niveau_couleur_bg": r[7],
            "classe_id": r[8],
            "classe_nom_salle": r[9],
            "professeur": r[10],
            "cours_standard_debut": r[11],
            "cours_standard_fin": r[12],
            "a_cours_intensif": r[13],
            "a_prestige": r[14],
            "cours_intensif_debut": r[15],
            "cours_intensif_fin": r[16],
            "classe_ci_id": r[17],
            "classe_ci_nom_salle": r[18],
            "cours_standard_campus": r[19],
            "cours_intensif_campus": r[20],
            "cours_standard_ecole_technique_cle": r[21],
            "cours_intensif_ecole_technique_cle": r[22],
            "cours_standard_ecole_cle": r[23],
            "cours_intensif_ecole_cle": r[24],
            "classe_ecole_cle": r[25],
            "classe_ci_ecole_cle": r[26],
            "professeur_ci": r[27],
            "animateur": r[28],
        } for r in rows]

@app.post("/semaines/{semaine_id}/eleves")
async def create_eleve_semaine(semaine_id: int, body: EleveCreateRequest):
    """Ajoute un élève à la semaine (création ou rattachement)."""
    nom = (body.nom or "").strip()
    if not nom:
        raise HTTPException(status_code=400, detail="Le nom est obligatoire")

    sexe = (body.sexe or "").strip().upper() or None
    if sexe and sexe not in ("M", "F"):
        raise HTTPException(status_code=400, detail="Le sexe doit être M ou F")

    age = body.age
    if age is not None and (age < 0 or age > 120):
        raise HTTPException(status_code=400, detail="L'âge doit être entre 0 et 120")

    pays = (body.pays or "").strip() or None
    niveau_id = body.niveau_id
    a_cours_intensif = 1 if body.a_cours_intensif else 0

    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Semaine non trouvée")

        if niveau_id is not None:
            cursor = await db.execute("SELECT id FROM niveaux WHERE id = ?", (niveau_id,))
            if not await cursor.fetchone():
                raise HTTPException(status_code=400, detail="Niveau invalide")

        cursor = await db.execute("SELECT id FROM eleves WHERE nom = ?", (nom,))
        existing = await cursor.fetchone()
        if existing:
            eleve_id = existing[0]
            await db.execute(
                "UPDATE eleves SET age=?, sexe=?, pays=?, niveau_id=? WHERE id=?",
                (age, sexe, pays, niveau_id, eleve_id),
            )
        else:
            insert_cursor = await db.execute(
                "INSERT INTO eleves (nom, age, sexe, pays, niveau_id) VALUES (?, ?, ?, ?, ?)",
                (nom, age, sexe, pays, niveau_id),
            )
            eleve_id = insert_cursor.lastrowid

        await db.execute(
            """
            INSERT INTO eleves_semaine
                (eleve_id, semaine_id, a_cours_intensif,
                 cours_standard_debut, cours_standard_fin,
                 cours_intensif_debut, cours_intensif_fin,
                 cours_standard_campus, cours_intensif_campus)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(eleve_id, semaine_id) DO UPDATE SET
                a_cours_intensif         = excluded.a_cours_intensif,
                cours_standard_debut     = excluded.cours_standard_debut,
                cours_standard_fin       = excluded.cours_standard_fin,
                cours_intensif_debut     = excluded.cours_intensif_debut,
                cours_intensif_fin       = excluded.cours_intensif_fin,
                cours_standard_campus    = excluded.cours_standard_campus,
                cours_intensif_campus    = excluded.cours_intensif_campus
            """,
            (
                eleve_id,
                semaine_id,
                a_cours_intensif,
                body.cours_standard_debut,
                body.cours_standard_fin,
                body.cours_intensif_debut,
                body.cours_intensif_fin,
                body.cours_standard_campus,
                body.cours_intensif_campus,
            ),
        )
        await db.commit()

    return {"id": eleve_id, "nom": nom}

@app.delete("/eleves/{eleve_id}")
async def delete_eleve_permanently(eleve_id: int):
    """Supprime définitivement un élève de la base (toutes semaines et classes)."""
    async with get_db() as db:
        cursor = await db.execute("SELECT id, nom FROM eleves WHERE id = ?", (eleve_id,))
        eleve = await cursor.fetchone()
        if not eleve:
            raise HTTPException(status_code=404, detail="Élève non trouvé")

        cursor = await db.execute(
            """
            SELECT c.nom_salle, ec.type_cours, s.libelle
            FROM classe_eleve ce
            JOIN classes c ON c.id = ce.classe_id
            JOIN ecoles ec ON ec.id = c.ecole_id
            JOIN semaines s ON s.id = c.semaine_id
            WHERE ce.eleve_id = ?
            ORDER BY s.libelle, c.nom_salle
            """,
            (eleve_id,),
        )
        classes_rows = await cursor.fetchall()
        if classes_rows:
            details = []
            for nom_salle, type_cours, libelle in classes_rows:
                type_label = "CI" if type_cours == "intensif" else "CS"
                details.append(f"{nom_salle} ({type_label}, {libelle})")
            raise HTTPException(
                status_code=409,
                detail=(
                    "Cet élève est encore assigné à une ou plusieurs classes : "
                    + ", ".join(details)
                    + ". Retirez-le de ses classes avant de le supprimer."
                ),
            )

        await db.execute("DELETE FROM eleves WHERE id = ?", (eleve_id,))
        await db.commit()

    return {"ok": True, "id": eleve_id, "nom": eleve[1]}

@app.delete("/semaines/{semaine_id}/eleves/{eleve_id}")
async def remove_eleve_from_semaine(semaine_id: int, eleve_id: int):
    """Retire un élève de la semaine (classes de la semaine + inscription semaine)."""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Semaine non trouvée")

        cursor = await db.execute(
            "SELECT 1 FROM eleves_semaine WHERE eleve_id = ? AND semaine_id = ?",
            (eleve_id, semaine_id),
        )
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Élève non inscrit dans cette semaine")

        await db.execute(
            """
            DELETE FROM classe_eleve
            WHERE eleve_id = ? AND classe_id IN (
                SELECT id FROM classes WHERE semaine_id = ?
            )
            """,
            (eleve_id, semaine_id),
        )
        await db.execute(
            "DELETE FROM eleves_semaine WHERE eleve_id = ? AND semaine_id = ?",
            (eleve_id, semaine_id),
        )
        await db.commit()

    return {"ok": True}

@app.get("/semaines/{cle_semaine}/eleves")
async def get_eleves_semaine(cle_semaine: str):
    """Retourne les élèves inscrits dans une semaine spécifique"""
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM semaines WHERE cle_dossier = ?", (cle_semaine,))
        semaine_row = await cursor.fetchone()
        if not semaine_row:
            raise HTTPException(status_code=404, detail="Semaine non trouvée")
        semaine_id = semaine_row[0]

        cursor = await db.execute("""
            SELECT e.id, e.nom, e.age, e.sexe, e.pays,
                   es.cours_standard_debut, es.cours_standard_fin,
                   es.a_cours_intensif, es.cours_intensif_debut, es.cours_intensif_fin,
                   es.cours_standard_campus, es.cours_intensif_campus,
                   es.cours_standard_ecole_technique_cle, es.cours_intensif_ecole_technique_cle,
                   es.cours_standard_ecole_cle, es.cours_intensif_ecole_cle
            FROM eleves e
            JOIN eleves_semaine es ON e.id = es.eleve_id
            WHERE es.semaine_id = ?
            ORDER BY e.nom
        """, (semaine_id,))
        rows = await cursor.fetchall()
        return [{
            "id": r[0], "nom": r[1], "age": r[2], "sexe": r[3], "pays": r[4],
            "cours_standard_debut": r[5], "cours_standard_fin": r[6],
            "a_cours_intensif": r[7],
            "cours_intensif_debut": r[8], "cours_intensif_fin": r[9],
            "cours_standard_campus": r[10],
            "cours_intensif_campus": r[11],
            "cours_standard_ecole_technique_cle": r[12],
            "cours_intensif_ecole_technique_cle": r[13],
            "cours_standard_ecole_cle": r[14], "cours_intensif_ecole_cle": r[15]
        } for r in rows]

@app.delete("/semaines/{semaine_id}/clear")
async def clear_semaine(semaine_id: int):
    """Vide une semaine spécifique proprement"""
    async with get_db() as db:
        try:
            # 1. On retire les élèves des classes de cette semaine (liaisons)
            await db.execute("""
                DELETE FROM classe_eleve 
                WHERE classe_id IN (SELECT id FROM classes WHERE semaine_id = ?)
            """, (semaine_id,))

            # 2. On supprime les liaisons élèves-semaine
            await db.execute("DELETE FROM eleves_semaine WHERE semaine_id = ?", (semaine_id,))

            # 3. On supprime les classes de cette semaine
            await db.execute("DELETE FROM classes WHERE semaine_id = ?", (semaine_id,))

            # 4. Matrix non importée pour cette semaine
            await db.execute(
                "DELETE FROM preferences WHERE cle = ?",
                (f"matrix_imported_week_{semaine_id}",),
            )

            await db.commit()
            return {"success": True, "message": "Semaine vidée avec succès"}
        except Exception as e:
            await db.rollback()
            print(f"Erreur lors du clear: {e}")
            raise HTTPException(status_code=500, detail=str(e))


@app.get("/admin/export-database")
async def export_database():
    """Exporte une copie cohérente de la base SQLite (backup natif)."""
    import os
    import tempfile

    fd, tmp_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    try:
        src = sqlite3.connect(DATABASE_URL)
        dst = sqlite3.connect(tmp_path)
        try:
            src.backup(dst)
        finally:
            dst.close()
            src.close()
    except Exception as e:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise HTTPException(status_code=500, detail=str(e))

    filename = f"cia-essentiel-{datetime.now().strftime('%Y%m%d')}.db"
    return FileResponse(
        tmp_path,
        media_type="application/x-sqlite3",
        filename=filename,
        background=BackgroundTask(
            lambda: os.unlink(tmp_path) if os.path.exists(tmp_path) else None
        ),
    )


@app.delete("/admin/clear-database")
async def clear_database():
    """Supprime toutes les données puis réinjecte les données de référence (semaines, écoles, niveaux, horaires)."""
    from database import create_database
    async with get_db() as db:
        try:
            # SQLite peut bloquer sur des FK circulaires (ex: ecoles.horaire_id <-> horaires.ecole_id).
            # On désactive temporairement les FK le temps de purger, puis on les réactive.
            await db.execute("PRAGMA foreign_keys = OFF;")

            await db.execute("DELETE FROM classe_eleve")
            await db.execute("DELETE FROM classe_personnel")
            await db.execute("DELETE FROM presence")
            await db.execute("DELETE FROM eleves_semaine")
            await db.execute("DELETE FROM semaine_personnel")

            await db.execute("DELETE FROM classes")
            await db.execute("DELETE FROM emargement")

            await db.execute("DELETE FROM eleves")
            await db.execute("DELETE FROM personnel")
            await db.execute("DELETE FROM horaires")

            await db.execute("DELETE FROM niveaux")
            await db.execute("DELETE FROM ecoles")
            await db.execute("DELETE FROM semaines")

            await db.execute("DELETE FROM preferences")

            await db.commit()
        except Exception as e:
            await db.rollback()
            raise HTTPException(status_code=500, detail=f"Erreur lors de la suppression: {str(e)}")
        finally:
            try:
                await db.execute("PRAGMA foreign_keys = ON;")
            except Exception:
                pass

    await create_database()
    return {"message": "Base de données réinitialisée avec succès"}

@app.get("/semaines/{semaine_id}/intervenants")
async def get_intervenants_semaine(semaine_id: int):
    async with get_db() as db:
        cursor = await db.execute(
            """
            SELECT
                p.id,
                p.nom,
                p.type,
                c.id as classe_id,
                c.nom_salle,
                n.code as niveau,
                e.nom as ecole_nom,
                e.couleur as ecole_couleur
            FROM personnel p
            JOIN semaine_personnel sp ON sp.personnel_id = p.id
            LEFT JOIN classe_personnel cp ON cp.personnel_id = p.id
            LEFT JOIN classes c ON c.id = cp.classe_id AND c.semaine_id = ?
            LEFT JOIN ecoles e ON e.id = c.ecole_id
            LEFT JOIN niveaux n ON n.id = c.niveau_id
            WHERE sp.semaine_id = ?
            ORDER BY p.nom
            """,
            (semaine_id, semaine_id)
        )
        rows = await cursor.fetchall()

    profs = {}
    animateurs = {}
    for row in rows:
        pid, nom, role = row[0], row[1], row[2]
        if role == "professeur":
            if pid not in profs:
                profs[pid] = {"id": pid, "nom": nom, "classes": []}
            if row[3] is not None:
                profs[pid]["classes"].append({
                    "id": row[3],
                    "nom_salle": row[4],
                    "niveau": row[5] or "Non spécifié",
                    "ecole_nom": row[6],
                    "ecole_couleur": row[7],
                })
        elif role == "animateur":
            if pid not in animateurs:
                animateurs[pid] = {"id": pid, "nom": nom, "classes": []}
            if row[3] is not None:
                animateurs[pid]["classes"].append({
                    "id": row[3],
                    "nom_salle": row[4],
                    "niveau": row[5] or "Non spécifié",
                    "ecole_nom": row[6],
                    "ecole_couleur": row[7],
                })
    return {
        "professeurs": list(profs.values()),
        "animateurs": list(animateurs.values()),
    }

@app.patch("/semaines/{semaine_id}/classes/{classe_id}/niveau")
async def update_classe_niveau(semaine_id: int, classe_id: int, body: ClasseNiveauUpdate):
    async with get_db() as db:
        if body.niveau_code:
            cursor = await db.execute("SELECT id FROM niveaux WHERE code = ?", (body.niveau_code,))
            row = await cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Niveau non trouvé")
            niveau_id = row[0]
        else:
            niveau_id = None
        await db.execute(
            "UPDATE classes SET niveau_id = ? WHERE id = ? AND semaine_id = ?",
            (niveau_id, classe_id, semaine_id)
        )
        await db.commit()
    return {"success": True}

@app.patch("/semaines/{semaine_id}/classes/{classe_id}/professeur")
async def update_classe_professeur(semaine_id: int, classe_id: int, body: ClasseProfesseurUpdate):
    async with get_db() as db:
        # Supprimer l'ancien professeur de la classe
        await db.execute(
            "DELETE FROM classe_personnel WHERE classe_id = ? AND role = 'professeur'",
            (classe_id,)
        )
        # Assigner le nouveau si fourni
        if body.personnel_id is not None:
            cursor = await db.execute("SELECT id FROM personnel WHERE id = ? AND type = 'professeur'", (body.personnel_id,))
            row = await cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Professeur non trouvé")
            await db.execute(
                "INSERT INTO classe_personnel (classe_id, personnel_id, role) VALUES (?, ?, 'professeur')",
                (classe_id, body.personnel_id)
            )
        await db.commit()
    return {"success": True}

@app.patch("/semaines/{semaine_id}/classes/{classe_id}/animateur")
async def update_classe_animateur(semaine_id: int, classe_id: int, body: ClasseAnimateurUpdate):
    async with get_db() as db:
        await db.execute(
            "DELETE FROM classe_personnel WHERE classe_id = ? AND role = 'animateur'",
            (classe_id,)
        )
        if body.personnel_id is not None:
            cursor = await db.execute(
                "SELECT id FROM personnel WHERE id = ? AND type = 'animateur'",
                (body.personnel_id,)
            )
            row = await cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Animateur non trouvé")
            await db.execute(
                "INSERT INTO classe_personnel (classe_id, personnel_id, role) VALUES (?, ?, 'animateur')",
                (classe_id, body.personnel_id)
            )
        await db.commit()
    return {"success": True}

@app.patch("/semaines/{semaine_id}/classes/{classe_id}/salle")
async def update_classe_salle(semaine_id: int, classe_id: int, body: ClasseSalleUpdate):
    nom = body.nom_salle.strip()
    if not nom:
        raise HTTPException(status_code=422, detail="Le nom de salle ne peut pas être vide")
    async with get_db() as db:
        cursor = await db.execute(
            "SELECT ecole_id FROM classes WHERE id = ? AND semaine_id = ?",
            (classe_id, semaine_id)
        )
        row = await cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Classe introuvable")
        ecole_id = row[0]

        cursor = await db.execute(
            """SELECT id FROM classes
               WHERE semaine_id = ? AND ecole_id = ? AND id != ? AND LOWER(TRIM(nom_salle)) = LOWER(TRIM(?))""",
            (semaine_id, ecole_id, classe_id, nom)
        )
        if await cursor.fetchone():
            raise HTTPException(status_code=409, detail="Une classe avec ce numéro de salle existe déjà pour cette école")
        await db.execute(
            "UPDATE classes SET nom_salle = ? WHERE id = ? AND semaine_id = ?",
            (nom, classe_id, semaine_id)
        )
        await db.commit()
    return {"success": True, "nom_salle": nom}

@app.delete("/semaines/{semaine_id}/classes/{classe_id}")
async def delete_classe(semaine_id: int, classe_id: int):
    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id FROM classes WHERE id = ? AND semaine_id = ?",
            (classe_id, semaine_id)
        )
        if not await cursor.fetchone():
            raise HTTPException(status_code=404, detail="Classe introuvable")

        await db.execute("DELETE FROM classe_eleve WHERE classe_id = ?", (classe_id,))
        await db.execute("DELETE FROM classe_personnel WHERE classe_id = ?", (classe_id,))
        await db.execute("DELETE FROM classes WHERE id = ? AND semaine_id = ?", (classe_id, semaine_id))
        await db.commit()
    return {"success": True}

@app.put("/eleves/{eleve_id}/campus-standard")
async def update_eleve_campus_standard(eleve_id: int, update_data: CampusUpdateRequest):
    """Met à jour le libellé campus Matrix et/ou la clé technique d'école (cours standard)."""
    async with get_db() as db:
        sets = []
        vals = []
        if update_data.campus is not None:
            sets.append("cours_standard_campus = ?")
            vals.append(update_data.campus)
        if update_data.ecole_technique_cle is not None:
            sets.append("cours_standard_ecole_technique_cle = ?")
            vals.append(update_data.ecole_technique_cle)
        if not sets:
            raise HTTPException(status_code=400, detail="Rien à mettre à jour")
        vals.extend([eleve_id, update_data.semaine_id])
        await db.execute(f"""
            UPDATE eleves_semaine
            SET {", ".join(sets)}
            WHERE eleve_id = ? AND semaine_id = ?
        """, vals)
        await db.commit()
        return {"success": True}

@app.put("/eleves/{eleve_id}/campus-intensif")
async def update_eleve_campus_intensif(eleve_id: int, update_data: CampusUpdateRequest):
    """Met à jour le libellé campus Matrix et/ou la clé technique d'école (cours intensif)."""
    async with get_db() as db:
        sets = []
        vals = []
        if update_data.campus is not None:
            sets.append("cours_intensif_campus = ?")
            vals.append(update_data.campus)
        if update_data.ecole_technique_cle is not None:
            sets.append("cours_intensif_ecole_technique_cle = ?")
            vals.append(update_data.ecole_technique_cle)
        if not sets:
            raise HTTPException(status_code=400, detail="Rien à mettre à jour")
        vals.extend([eleve_id, update_data.semaine_id])
        await db.execute(f"""
            UPDATE eleves_semaine
            SET {", ".join(sets)}
            WHERE eleve_id = ? AND semaine_id = ?
        """, vals)
        await db.commit()
        return {"success": True}

def _compute_heures_par_jour(ecole_cles_set):
    """Calcule le volume horaire. Utilise des 0.0 au lieu de None pour éviter les crashs."""
    # On vérifie avec underscore _ et tiret - pour être sûr
    has_a = "ecole_a" in ecole_cles_set or "ecole-a" in ecole_cles_set
    has_b = "ecole_b" in ecole_cles_set or "ecole-b" in ecole_cles_set

    if has_a and has_b:
        return 6.5
    if has_a or has_b:
        return 3.25
    
    # Si c'est une autre école, on peut mettre une valeur par défaut (ex: 4h) 
    # ou 0.0 pour éviter le crash
    return 0.0

@app.get("/semaines/{semaine_id}/emargement")
async def get_emargement(semaine_id: int):
    """Retourne les présences lun–ven, classes et heures/j de chaque intervenant."""
    async with get_db() as db:
        cursor = await db.execute("""
            SELECT p.id, p.nom, p.type
            FROM personnel p
            JOIN semaine_personnel sp ON sp.personnel_id = p.id
            WHERE sp.semaine_id = ?
            ORDER BY p.type, p.nom
        """, (semaine_id,))
        personnel_rows = await cursor.fetchall()

        professeurs = []
        animateurs  = []

        for pid, nom, ptype in personnel_rows:
            presence = {j: False for j in ('lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi')}

            cur2 = await db.execute(
                "SELECT id FROM emargement WHERE personnel_id = ? AND semaine_id = ?",
                (pid, semaine_id)
            )
            emarg_row = await cur2.fetchone()
            if emarg_row:
                cur3 = await db.execute(
                    "SELECT jour, present FROM presence WHERE emargement_id = ?",
                    (emarg_row[0],)
                )
                for jour, present in await cur3.fetchall():
                    if jour in presence:
                        presence[jour] = bool(present)

            role = 'professeur' if ptype == 'professeur' else 'animateur'
            cur4 = await db.execute("""
                SELECT c.id, c.nom_salle, n.code, e.nom, e.cle, e.couleur
                FROM classes c
                JOIN classe_personnel cp ON c.id = cp.classe_id
                LEFT JOIN niveaux n ON c.niveau_id = n.id
                JOIN ecoles e ON c.ecole_id = e.id
                WHERE cp.personnel_id = ? AND c.semaine_id = ? AND cp.role = ?
                ORDER BY c.nom_salle
            """, (pid, semaine_id, role))
            classes_rows = await cur4.fetchall()

            classes = [
                {"id": r[0], "nom_salle": r[1], "niveau": r[2],
                 "ecole_nom": r[3], "ecole_cle": r[4], "ecole_couleur": r[5]}
                for r in classes_rows
            ]
            ecole_cles_set = {r[4] for r in classes_rows}
            heures_par_jour = _compute_heures_par_jour(ecole_cles_set)

            person = {
                "id": pid, "nom": nom, "presence": presence,
                "classes": classes, "heures_par_jour": heures_par_jour,
            }
            if ptype == "professeur":
                professeurs.append(person)
            else:
                animateurs.append(person)

        return {"professeurs": professeurs, "animateurs": animateurs}


@app.put("/semaines/{semaine_id}/emargement/{personnel_id}/presence")
async def update_presence(semaine_id: int, personnel_id: int, body: PresenceUpdateRequest):
    """Met à jour la présence d'un intervenant pour un jour donné"""
    jours_valides = ('lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi')
    if body.jour not in jours_valides:
        raise HTTPException(status_code=422, detail=f"Jour invalide. Valeurs acceptées : {jours_valides}")

    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id FROM emargement WHERE personnel_id = ? AND semaine_id = ?",
            (personnel_id, semaine_id)
        )
        emarg_row = await cursor.fetchone()

        if emarg_row:
            emarg_id = emarg_row[0]
        else:
            cursor = await db.execute(
                "INSERT INTO emargement (personnel_id, semaine_id) VALUES (?, ?)",
                (personnel_id, semaine_id)
            )
            emarg_id = cursor.lastrowid

        await db.execute("""
            INSERT INTO presence (emargement_id, jour, present) VALUES (?, ?, ?)
            ON CONFLICT(emargement_id, jour) DO UPDATE SET present = excluded.present
        """, (emarg_id, body.jour, 1 if body.present else 0))

        await db.commit()
    return {"success": True}

@app.post("/semaines/{semaine_id}/emargement/pdf")
async def generate_emargement_pdf(semaine_id: int, payload: dict = Body(...)):
    """Génère un PDF d'émargement propre et tabulaire (Style M. PETIT)."""
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas as rl_canvas
    from reportlab.lib.utils import simpleSplit
    from reportlab.platypus import Table, TableStyle
    from reportlab.lib import colors
    import os as _os
    import io
    from datetime import datetime

    personnel_ids = payload.get("personnel_ids", [])

    async with get_db() as db:
        cur = await db.execute("SELECT libelle FROM semaines WHERE id = ?", (semaine_id,))
        row = await cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Semaine non trouvée")
        semaine_libelle = row[0]

        # Récupération du personnel
        if personnel_ids:
            placeholders = ",".join("?" * len(personnel_ids))
            cur = await db.execute(
                f"SELECT p.id, p.nom, p.type FROM personnel p WHERE p.id IN ({placeholders}) ORDER BY p.type, p.nom",
                personnel_ids,
            )
        else:
            cur = await db.execute("""
                SELECT p.id, p.nom, p.type FROM personnel p
                JOIN semaine_personnel sp ON sp.personnel_id = p.id
                WHERE sp.semaine_id = ? ORDER BY p.type, p.nom
            """, (semaine_id,))
        personnel_list = await cur.fetchall()

        pages = []
        for pid, nom, ptype in personnel_list:
            # 1. Présences
            presence = {j: False for j in ("lundi", "mardi", "mercredi", "jeudi", "vendredi")}
            cur2 = await db.execute(
                "SELECT id FROM emargement WHERE personnel_id = ? AND semaine_id = ?", (pid, semaine_id)
            )
            emarg_row = await cur2.fetchone()
            if emarg_row:
                cur3 = await db.execute(
                    "SELECT jour, present FROM presence WHERE emargement_id = ?", (emarg_row[0],)
                )
                for j, p in await cur3.fetchall():
                    if j in presence: presence[j] = bool(p)

            # 2. Écoles, Salles, Niveaux
            role = "professeur" if ptype == "professeur" else "animateur"
            cur4 = await db.execute("""
                SELECT c.nom_salle, n.code, e.nom, e.cle
                FROM classes c
                JOIN classe_personnel cp ON c.id = cp.classe_id
                LEFT JOIN niveaux n ON c.niveau_id = n.id
                JOIN ecoles e ON c.ecole_id = e.id
                WHERE cp.personnel_id = ? AND c.semaine_id = ? AND cp.role = ?
                ORDER BY c.nom_salle
            """, (pid, semaine_id, role))
            classes_rows = await cur4.fetchall()

            ecole_cles_set = {r[3] for r in classes_rows}
            # Note: _compute_heures_par_jour doit être définie dans votre fichier
            heures = _compute_heures_par_jour(ecole_cles_set) 

            pages.append({
                "nom": nom,
                "role": "Professeur" if ptype == "professeur" else "Animateur",
                "presence": presence,
                "classes": classes_rows,
                "ecole_cles": ecole_cles_set,
                "heures": heures,
                "semaine_libelle": semaine_libelle,
            })

    width, height = A4
    buf = io.BytesIO()
    c = rl_canvas.Canvas(buf, pagesize=A4)
    
    MARGIN_X = 50
    JOURS_KEYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi"]
    JOURS_LABELS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"]

    for pd_ in pages:
        # --- TITRE PRINCIPAL ---
        c.setFont("Helvetica-Bold", 18)
        c.drawCentredString(width/2, height - 50, "FICHE D'ÉMARGEMENT")
        
        c.setFont("Helvetica-Bold", 12)
        c.drawCentredString(width/2, height - 70, f"{pd_['semaine_libelle']} - {pd_['nom']}")

        # --- BLOC INFOS GÉNÉRALES ---
        y = height - 110
        ecoles_str = ", ".join(list(set([r[2] for r in pd_["classes"]])))
        salles_str = ", ".join(list(set([str(r[0]) for r in pd_["classes"]])))
        
        info_data = [
            ["Professeur :", pd_["nom"]],
            ["Semaine :", pd_["semaine_libelle"]],
            ["École(s) :", ecoles_str or "Non spécifié"],
            ["Salle(s) :", salles_str or "-"],
            ["Heures / Jour :", f"{pd_['heures']} h"]
        ]
        
        t_info = Table(info_data, colWidths=[100, 350])
        t_info.setStyle(TableStyle([
            ('FONTNAME', (0,0), (0,-1), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 11),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ]))
        t_info.wrapOn(c, width, height)
        t_info.drawOn(c, MARGIN_X, y - 100)

        # --- TABLEAU DÉTAIL DE PRÉSENCE ---
        y -= 140
        c.setFont("Helvetica-Bold", 12)
        c.drawString(MARGIN_X, y, "Détail de présence")
        
        y -= 15
        header = ["Jour", "Statut", "Heures effectuées"]
        rows = [header]
        pres_count = 0
        for i, key in enumerate(JOURS_KEYS):
            is_p = pd_["presence"][key]
            status = "✓ Présent" if is_p else "✗ Absent"
            h_faites = f"{pd_['heures']} h" if is_p else "0 h"
            if is_p: pres_count += 1
            rows.append([JOURS_LABELS[i], status, h_faites])

        t_detail = Table(rows, colWidths=[165, 165, 165])
        t_detail.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F3F4F6')),
            ('GRID', (0,0), (-1,-1), 0.5, colors.grey),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('ALIGN', (1,0), (2,-1), 'CENTER'),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 10),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
            ('TOPPADDING', (0,0), (-1,-1), 8),
        ]))
        t_detail.wrapOn(c, width, height)
        t_detail.drawOn(c, MARGIN_X, y - 135)

        # --- RÉSUMÉ DE LA SEMAINE ---
        y -= 180
        # Bandeau Gris
        c.setFillColor(colors.HexColor('#F3F4F6'))
        c.rect(MARGIN_X, y, 495, 22, fill=1, stroke=0)
        c.setFillColor(colors.black)
        c.setFont("Helvetica-Bold", 10)
        c.drawCentredString(width/2, y + 7, "RÉSUMÉ DE LA SEMAINE")

        # Données du résumé
        y -= 20
        h_par_jour = pd_["heures"] if pd_["heures"] is not None else 0.0
        total_h = pres_count * pd_["heures"]
        theo_h = 5 * pd_["heures"]
        taux = (pres_count / 5 * 100) if theo_h > 0 else 0

        resume_data = [
            ["Jours de présence", f"{pres_count}/5"],
            ["Jours d'absence", f"{5 - pres_count}/5"],
            ["Heures effectuées", f"{total_h} h"],
            ["Heures théoriques", f"{theo_h} h"],
            ["Taux de présence", f"{int(taux)}%"]
        ]
        
        t_resume = Table(resume_data, colWidths=[350, 145])
        t_resume.setStyle(TableStyle([
            ('LINEBELOW', (0,0), (-1,-1), 0.2, colors.lightgrey),
            ('ALIGN', (1,0), (1,-1), 'RIGHT'),
            ('FONTNAME', (0,0), (0,-1), 'Helvetica'),
            ('FONTNAME', (1,0), (1,-1), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 10),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ]))
        t_resume.wrapOn(c, width, height)
        t_resume.drawOn(c, MARGIN_X, y - 100)

        # --- SIGNATURES ---
        y_sig = 120
        c.setFont("Helvetica-Bold", 10)
        c.drawString(MARGIN_X, y_sig, "Signature du Professeur")
        c.drawRightString(width - MARGIN_X, y_sig, "Visa du Responsable")
        
        # --- FOOTER ---
        c.setFont("Helvetica", 8)
        c.setFillColor(colors.grey)
        now = datetime.now().strftime("%d/%m/%Y à %H:%M")
        c.drawCentredString(width/2, 30, f"Document généré le {now}")

        c.showPage()

    c.save()
    buf.seek(0)
    safe = semaine_libelle.replace(" ", "_")
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Emargement_{safe}.pdf"},
    )

def _resolve_pdf_logo_path():
    import os
    import sys

    base = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(base, "assets", "logo_listes.png"),
        os.path.join(base, "..", "frontend", "public", "logo_listes.png"),
        os.path.join(base, "..", "logo_listes.png"),
    ]
    if getattr(sys, "frozen", False):
        exe_dir = os.path.dirname(sys.executable)
        candidates[:0] = [
            os.path.join(sys._MEIPASS, "assets", "logo_listes.png"),
            os.path.join(sys._MEIPASS, "logo_listes.png"),
            os.path.join(exe_dir, "logo_listes.png"),
        ]
    for path in candidates:
        norm = os.path.normpath(path)
        if os.path.isfile(norm):
            return norm
    return None


@app.post("/generate-pdf")
async def generate_pdf(payload: dict = Body(...)):
    import re
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.utils import simpleSplit
    from reportlab.pdfgen import canvas as rl_canvas

    semaine_id = payload.get("semaine_id")
    ecole_cles = payload.get("ecole_cles", [])

    if not semaine_id or not ecole_cles:
        raise HTTPException(status_code=400, detail="Données manquantes")

    def fmt_date(d):
        if not d:
            return ""
        try:
            return datetime.strptime(str(d), "%Y-%m-%d").strftime("%d/%m/%Y")
        except Exception:
            return str(d)

    def strip_h(t):
        """'08h15' → '8h15'  (remove leading zero before hour digit)"""
        return re.sub(r"^0(\d)h", r"\1h", str(t))

    # ── Gather data ──────────────────────────────────────────────────
    async with get_db() as db:
        cur = await db.execute("SELECT libelle FROM semaines WHERE id = ?", (semaine_id,))
        row = await cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Semaine non trouvée")
        semaine_libelle = row[0]

        pages = []

        for cle in ecole_cles:
            cur = await db.execute(
                "SELECT id, nom, couleur, type_cours FROM ecoles WHERE cle = ?", (cle,)
            )
            ecole_row = await cur.fetchone()
            if not ecole_row:
                continue
            ecole_id, ecole_nom, ecole_couleur, type_cours = ecole_row

            cur = await db.execute(
                "SELECT heure_debut, heure_fin, type FROM horaires WHERE ecole_id = ? ORDER BY ordre",
                (ecole_id,),
            )
            # Deduplicate horaires (INSERT OR IGNORE on autoincrement table can create duplicates on restart)
            _seen_h = set()
            horaires = []
            for r in await cur.fetchall():
                key = (r[0], r[1], r[2])
                if key not in _seen_h:
                    _seen_h.add(key)
                    horaires.append({"debut": r[0], "fin": r[1], "type": r[2]})

            cur = await db.execute(
                """SELECT c.id, c.nom_salle, n.code
                   FROM classes c LEFT JOIN niveaux n ON c.niveau_id = n.id
                   WHERE c.semaine_id = ? AND c.ecole_id = ?
                   ORDER BY c.nom_salle""",
                (semaine_id, ecole_id),
            )
            classes = await cur.fetchall()

            for classe_id, nom_salle, niveau in classes:
                cur = await db.execute(
                    """SELECT p.nom FROM classe_personnel cp
                       JOIN personnel p ON cp.personnel_id = p.id
                       WHERE cp.classe_id = ? AND cp.role = 'professeur' LIMIT 1""",
                    (classe_id,),
                )
                r = await cur.fetchone()
                professeur = r[0] if r else ""

                cur = await db.execute(
                    """SELECT p.nom FROM classe_personnel cp
                       JOIN personnel p ON cp.personnel_id = p.id
                       WHERE cp.classe_id = ? AND cp.role = 'animateur' LIMIT 1""",
                    (classe_id,),
                )
                r = await cur.fetchone()
                animateur = r[0] if r else ""

                cur = await db.execute(
                    """SELECT e.nom,
                              es.cours_standard_debut, es.cours_standard_fin,
                              es.cours_intensif_debut,  es.cours_intensif_fin,
                              es.a_cours_intensif
                       FROM eleves e
                       JOIN classe_eleve ce ON e.id = ce.eleve_id
                       JOIN eleves_semaine es ON e.id = es.eleve_id AND es.semaine_id = ?
                       WHERE ce.classe_id = ?
                       ORDER BY e.nom""",
                    (semaine_id, classe_id),
                )
                eleves = []
                for er in await cur.fetchall():
                    is_ci_school = type_cours == "intensif"
                    debut = er[3] if is_ci_school else er[1]
                    fin   = er[4] if is_ci_school else er[2]
                    eleves.append({
                        "nom":   er[0] or "",
                        "debut": debut,
                        "fin":   fin,
                        "ci":    bool(er[5]),
                    })

                pages.append({
                    "semaine_libelle": semaine_libelle,
                    "ecole_nom":       ecole_nom,
                    "ecole_cle":       cle,
                    "horaires":        horaires,
                    "niveau":          niveau or "",
                    "professeur":      professeur,
                    "animateur":       animateur,
                    "nom_salle":       str(nom_salle),
                    "eleves":          eleves,
                    "type_cours":      type_cours,
                })

    if not pages:
        raise HTTPException(
            status_code=400,
            detail="Il faut qu'au moins 1 classe soit créée pour générer les listes.",
        )

    # ── PDF generation ───────────────────────────────────────────────
    # A4 dimensions in points: 595.3 × 841.9
    width, height = A4

    PLANNING_LEFT  = 21        # left margin for horaires / labels
    GROSSE_POLICE  = 18        # large font for values (prof name, niveau, salle)
    TABLE_LEFT     = 21
    ROW_HEIGHT     = 30
    COL_WIDTHS     = [30, 270, 100, 100, 60]   # N° | NOM | arr. | dep. | CI  → 560 pt total
    TOTAL_ROWS     = 18        # grid rows below header (up to 17 élèves + 1 vide)
    SALLE_X        = width - 200   # x position of "Salle :" / "SALLE :" label
    TEXT_DROP_AFTER_PAUSE = 10     # décalage vers le bas du texte sous la pause (tableau inchangé)
    TABLE_GAP_AFTER_PAUSE_AB = 50  # distance fixe pause → tableau (écoles A/B)

    buf = io.BytesIO()
    c = rl_canvas.Canvas(buf, pagesize=A4)
    c.setTitle(f"Listes Classes — {semaine_libelle}")
    logo_path = _resolve_pdf_logo_path()
    LOGO_W, LOGO_H = 260, 160
    LOGO_TOP_MARGIN = 2

    for pd_ in pages:
        is_ab = pd_["ecole_cle"] in ("ecole_a", "ecole_b")
        horaires = pd_["horaires"]

        def fmt_slot(h):
            return f"{strip_h(h['debut'])} à {strip_h(h['fin'])}"

        def draw_horaire_line(label, valeur, y):
            if not label:
                return y
            c.setFont("Helvetica-Bold", 14)
            c.drawString(PLANNING_LEFT, y, label)
            label_w = c.stringWidth(label, "Helvetica-Bold", 14)
            c.setFont("Helvetica-Bold", GROSSE_POLICE)
            c.drawString(PLANNING_LEFT + label_w + 10, y, valeur or "")
            return y - 25

        def draw_separator(y, gap=12, lift=8):
            line_y = y + lift
            c.line(PLANNING_LEFT, line_y, width - 50, line_y)
            return y - gap

        def draw_pause_block(label, valeur, y, zone_h=37, sep_lift=8, after_gap=12):
            """Pause centrée verticalement entre deux traits horizontaux."""
            top_line_y = y + sep_lift
            bottom_line_y = top_line_y - zone_h
            c.line(PLANNING_LEFT, top_line_y, width - 50, top_line_y)
            c.line(PLANNING_LEFT, bottom_line_y, width - 50, bottom_line_y)

            text_center_y = (top_line_y + bottom_line_y) / 2
            text_y = text_center_y - GROSSE_POLICE * 0.35

            c.setFont("Helvetica-Bold", 14)
            c.drawString(PLANNING_LEFT, text_y, label)
            label_w = c.stringWidth(label, "Helvetica-Bold", 14)
            c.setFont("Helvetica-Bold", GROSSE_POLICE)
            c.drawString(PLANNING_LEFT + label_w + 10, text_y, valeur or "")

            return bottom_line_y - after_gap

        def draw_personnel_line(left_label, name, right_label, right_value, y):
            c.setFont("Helvetica-Bold", 14)
            c.drawString(PLANNING_LEFT, y, left_label)
            lw = c.stringWidth(left_label, "Helvetica-Bold", 14)
            c.setFont("Helvetica-Bold", GROSSE_POLICE)
            c.drawString(PLANNING_LEFT + lw + 8, y, name or "")
            c.setFont("Helvetica-Bold", 14)
            c.drawString(SALLE_X, y, right_label)
            c.setFont("Helvetica-Bold", GROSSE_POLICE)
            c.drawString(SALLE_X + 70, y, right_value or "")
            return y - 30

        # ── NIVEAU (aligné sur PLANNING_LEFT, comme « Cours ») ────────
        c.setFillColorRGB(0, 0, 0)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(PLANNING_LEFT, height - 40, "NIVEAU :")
        niveau_label_w = c.stringWidth("NIVEAU :", "Helvetica-Bold", 14)
        c.setFont("Helvetica-Bold", GROSSE_POLICE)
        c.drawString(PLANNING_LEFT + niveau_label_w + 10, height - 40, pd_["niveau"])

        # ── Semaine (top-right, Bold 16) ──────────────────────────────
        c.setFont("Helvetica-Bold", 16)
        c.drawRightString(width - 50, height - 30, pd_["semaine_libelle"])

        # ── Logo ────────────
        if logo_path:
            logo_x = (width - LOGO_W) / 2
            logo_y = height - LOGO_H - LOGO_TOP_MARGIN
            c.drawImage(
                logo_path, logo_x, logo_y,
                width=LOGO_W, height=LOGO_H,
                preserveAspectRatio=True, mask="auto",
            )

        # ── Planning : Cours → Prof/Salle → ─ Pause → ─ AO/Intervenant
        planning_top = height - 100
        y_current = planning_top

        if is_ab:
            cours_blocks = [h for h in horaires if h["type"] == "cours"]
            pause_blocks = [h for h in horaires if h["type"] != "cours"]
            # École B : AO en premier dans la BDD, mais affichage Cours puis AO
            if pd_["ecole_cle"] == "ecole_b" and len(cours_blocks) >= 2:
                cours_block, ao_block = cours_blocks[1], cours_blocks[0]
            else:
                cours_block = cours_blocks[0] if cours_blocks else None
                ao_block = cours_blocks[1] if len(cours_blocks) > 1 else None
            cours_str = fmt_slot(cours_block) if cours_block else ""
            ao_str = fmt_slot(ao_block) if ao_block else ""
            pause_str = " / ".join(fmt_slot(h) for h in pause_blocks)

            y_current = draw_horaire_line("Cours :", cours_str, y_current)
            y_current = draw_personnel_line(
                "Professeur :", pd_["professeur"], "Salle :", pd_["nom_salle"], y_current
            )
            y_after_pause = draw_pause_block("Pause:", pause_str, y_current)
            y_below_pause = y_after_pause - TEXT_DROP_AFTER_PAUSE
            y_below_pause = draw_horaire_line("Activités Orales :", ao_str, y_below_pause)
            draw_personnel_line(
                "Intervenant :", pd_["animateur"], "Salle :", "", y_below_pause
            )
            y_current = y_after_pause - TABLE_GAP_AFTER_PAUSE_AB
        else:
            cours_debut = cours_fin = None
            pauses = []
            for h in horaires:
                if h["type"] == "cours":
                    if cours_debut is None:
                        cours_debut = strip_h(h["debut"])
                    cours_fin = strip_h(h["fin"])
                else:
                    pauses.append(fmt_slot(h))
            cours_str = f"{cours_debut} à {cours_fin}" if cours_debut and cours_fin else ""
            pause_str = " / ".join(pauses)

            y_current = draw_horaire_line("Cours :", cours_str, y_current)
            y_current = draw_personnel_line(
                "Professeur :", pd_["professeur"], "Salle :", pd_["nom_salle"], y_current
            )
            y_current = draw_pause_block("Pause:", pause_str, y_current)

        # ── Student table ─────────────────────────────────────────────
        table_top = y_current - (0 if is_ab else 8)

        c.setFillColorRGB(0, 0, 0)

        # Horizontal grid lines
        for i in range(TOTAL_ROWS + 1):
            y_line = table_top - i * ROW_HEIGHT
            c.line(TABLE_LEFT, y_line, TABLE_LEFT + sum(COL_WIDTHS), y_line)

        # Vertical grid lines
        x_col = TABLE_LEFT
        for w in COL_WIDTHS:
            c.line(x_col, table_top, x_col, table_top - ROW_HEIGHT * TOTAL_ROWS)
            x_col += w
        c.line(TABLE_LEFT + sum(COL_WIDTHS), table_top,
               TABLE_LEFT + sum(COL_WIDTHS), table_top - ROW_HEIGHT * TOTAL_ROWS)

        # Header row (row 0)
        c.setFont("Helvetica-Bold", 14)
        col_titles = ["N°", "NOM", "Date arrivée", "Date départ", "CI"]
        x_pos = TABLE_LEFT
        for i, title in enumerate(col_titles):
            cw = COL_WIDTHS[i]
            c.drawCentredString(x_pos + cw / 2, table_top - ROW_HEIGHT / 2 - 4, title)
            x_pos += cw

        # Student rows (rows 1–17, ligne 18 reste vide si besoin)
        for i in range(17):
            y_base        = table_top - (i + 2) * ROW_HEIGHT
            cell_y_center = y_base + ROW_HEIGHT / 2 - 5

            # N° — always drawn, centered
            c.setFont("Helvetica", 14)
            c.drawCentredString(TABLE_LEFT + COL_WIDTHS[0] / 2, cell_y_center, str(i + 1))

            if i < len(pd_["eleves"]):
                e = pd_["eleves"][i]
                valeurs = [
                    e["nom"],
                    fmt_date(e["debut"]),
                    fmt_date(e["fin"]),
                    "Oui" if e["ci"] else "",
                ]
                x_text = TABLE_LEFT + COL_WIDTHS[0]
                for j, val in enumerate(valeurs):
                    cw = COL_WIDTHS[j + 1]
                    lines = simpleSplit(str(val), "Helvetica", 14, cw - 6)
                    total_h = len(lines) * 10
                    start_y = y_base + (ROW_HEIGHT - total_h) / 2 + 2
                    for k, line in enumerate(lines):
                        tw = c.stringWidth(line, "Helvetica", 14)
                        c.drawString(
                            x_text + (cw - tw) / 2,
                            start_y + (len(lines) - 1 - k) * 10,
                            line,
                        )
                    x_text += cw

        table_bottom = table_top - ROW_HEIGHT * TOTAL_ROWS

        # Pied de page : CIA à gauche, nom d'école à droite (même ligne)
        footer_y = table_bottom - 22
        c.setFont("Helvetica", 11)
        c.drawString(PLANNING_LEFT, footer_y, "Centre International d'Antibes")
        c.drawRightString(width - 50, footer_y, pd_["ecole_nom"])

        c.showPage()

    c.save()
    buf.seek(0)

    safe_name = semaine_libelle.replace(" ", "_")
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Listes_{safe_name}.pdf"},
    )
    