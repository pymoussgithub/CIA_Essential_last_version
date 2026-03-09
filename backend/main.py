from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from database import get_db
import base64
import io
import openpyxl
from datetime import datetime
import sqlite3

app = FastAPI(title="School Management API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    """Initialise la base de données au démarrage"""
    from database import create_database
    await create_database()

class ClasseCreate(BaseModel):
    nom_salle: str
    niveau_code: str

class MatrixImportRequest(BaseModel):
    file_base64: str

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

@app.get("/semaines/{semaine_id}/stats")
async def get_semaine_stats(semaine_id: int):
    """Retourne les statistiques d'une semaine"""
    async with get_db() as db:
        # Total élèves inscrits cette semaine
        cursor = await db.execute("""
            SELECT COUNT(*) FROM eleves_semaine WHERE semaine_id = ?
        """, (semaine_id,))
        total_eleves_row = await cursor.fetchone()
        total_eleves = total_eleves_row[0] if total_eleves_row[0] else 0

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
            ORDER BY id
        """)
        ecoles_rows = await cursor.fetchall()

        result = []

        for ecole_row in ecoles_rows:
            ecole_id = ecole_row[0]
            ecole_nom = ecole_row[1]
            ecole_cle = ecole_row[2]
            ecole_couleur = ecole_row[3]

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
                "horaire": horaire_total,
                "total_eleves": total_eleves_ecole,
                "total_classes": len(classes),
                "classes": classes
            })

        return result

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

        # Check for duplicate nom_salle in the same school and week
        cursor = await db.execute("""
            SELECT id FROM classes
            WHERE semaine_id = ? AND ecole_id = ? AND LOWER(TRIM(nom_salle)) = LOWER(TRIM(?))
        """, (semaine_id, ecole_id, classe.nom_salle))
        existing_class = await cursor.fetchone()

        if existing_class:
            raise HTTPException(
                status_code=409,
                detail="Une classe avec ce numéro de salle existe déjà dans cette école."
            )

        try:
            # Créer la classe
            cursor = await db.execute("""
                INSERT INTO classes (semaine_id, ecole_id, nom_salle, niveau_id)
                VALUES (?, ?, ?, ?)
            """, (semaine_id, ecole_id, classe.nom_salle, niveau_id))
            await db.commit()

            return {"id": cursor.lastrowid, "nom_salle": classe.nom_salle, "niveau_code": classe.niveau_code}
        except sqlite3.IntegrityError as e:
            raise HTTPException(status_code=500, detail="Erreur d'intégrité des données")

@app.post("/semaines/{semaine_id}/import-matrix")
async def import_matrix(semaine_id: int, data: MatrixImportRequest):
    try:
        file_bytes = base64.b64decode(data.file_base64)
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
            # Nettoyer les élèves de cette semaine avant l'import
            await db.execute("DELETE FROM eleves_semaine WHERE semaine_id = ?", (semaine_id,))

            # Traiter tous les élèves du fichier
            processed_students = set()
            for row in ws.iter_rows(min_row=2):
                nom = col(row, 'Stagiaire')
                if not nom:
                    continue

                processed_students.add(str(nom))

                age = col(row, 'Age')
                sexe = col(row, 'Sexe')
                pays = col(row, 'Pays')

                cours1_du = parse_date(col(row, 'Cours 1 Du'))
                cours1_au = parse_date(col(row, 'Cours 1 Au'))

                cours2 = col(row, 'Cours 2')
                a_cours_intensif = 1 if cours2 == 'Cours intensifs' else 0
                cours2_du = parse_date(col(row, 'Cours 2 Du')) if a_cours_intensif else None
                cours2_au = parse_date(col(row, 'Cours 2 Au')) if a_cours_intensif else None

                # Upsert élève
                cursor = await db.execute(
                    "SELECT id FROM eleves WHERE nom = ?", (str(nom),)
                )
                existing = await cursor.fetchone()

                if existing:
                    eleve_id = existing[0]
                else:
                    insert_cursor = await db.execute("""
                        INSERT INTO eleves
                            (nom, age, sexe, pays,
                             cours_standard_debut, cours_standard_fin,
                             a_cours_intensif, cours_intensif_debut, cours_intensif_fin)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (str(nom), age, sexe, pays, cours1_du, cours1_au,
                          a_cours_intensif, cours2_du, cours2_au))
                    eleve_id = insert_cursor.lastrowid

                # Lier l'élève à la semaine
                await db.execute("""
                    INSERT OR IGNORE INTO eleves_semaine (eleve_id, semaine_id)
                    VALUES (?, ?)
                """, (eleve_id, semaine_id))

            await db.commit()

            # Compter les élèves effectivement assignés à cette semaine
            cursor = await db.execute("""
                SELECT COUNT(*) FROM eleves_semaine WHERE semaine_id = ?
            """, (semaine_id,))
            total_assigned = (await cursor.fetchone())[0]

        return {"inserted": len(processed_students), "updated": 0}

    except Exception as e:
        import traceback
        print(traceback.format_exc())  # ← ajoute ça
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

@app.get("/semaines/{cle_semaine}/eleves")
async def get_eleves_semaine(cle_semaine: str):
    """Retourne les élèves inscrits dans une semaine spécifique"""
    async with get_db() as db:
        # Récupérer l'ID de la semaine à partir de sa clé
        cursor = await db.execute("SELECT id FROM semaines WHERE cle_dossier = ?", (cle_semaine,))
        semaine_row = await cursor.fetchone()
        if not semaine_row:
            raise HTTPException(status_code=404, detail="Semaine non trouvée")
        semaine_id = semaine_row[0]

        cursor = await db.execute("""
            SELECT e.id, e.nom, e.age, e.sexe, e.pays,
                   e.cours_standard_debut, e.cours_standard_fin,
                   e.a_cours_intensif, e.cours_intensif_debut, e.cours_intensif_fin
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
            "cours_intensif_debut": r[8], "cours_intensif_fin": r[9]
        } for r in rows]

@app.delete("/semaines/{semaine_id}/clear")
async def clear_semaine(semaine_id: int):
    """Vide une semaine spécifique : supprime tous les élèves et classes de cette semaine"""
    async with get_db() as db:
        try:
            # Vérifier que la semaine existe
            cursor = await db.execute("SELECT id FROM semaines WHERE id = ?", (semaine_id,))
            semaine = await cursor.fetchone()
            if not semaine:
                raise HTTPException(status_code=404, detail="Semaine non trouvée")

            # Compter les éléments avant suppression
            cursor = await db.execute("""
                SELECT COUNT(*) FROM classe_eleve
                WHERE classe_id IN (SELECT id FROM classes WHERE semaine_id = ?)
            """, (semaine_id,))
            eleves_semaine_count = (await cursor.fetchone())[0]

            cursor = await db.execute("SELECT COUNT(*) FROM classes WHERE semaine_id = ?", (semaine_id,))
            classes_count = (await cursor.fetchone())[0]

            # Supprimer dans l'ordre des dépendances pour respecter les FK
            await db.execute("""
                DELETE FROM classe_eleve
                WHERE classe_id IN (SELECT id FROM classes WHERE semaine_id = ?)
            """, (semaine_id,))

            await db.execute("""
                DELETE FROM classe_personnel
                WHERE classe_id IN (SELECT id FROM classes WHERE semaine_id = ?)
            """, (semaine_id,))

            await db.execute("DELETE FROM eleves_semaine WHERE semaine_id = ?", (semaine_id,))
            await db.execute("DELETE FROM classes WHERE semaine_id = ?", (semaine_id,))

            await db.commit()

            return {
                "deleted": {
                    "eleves_semaine": eleves_semaine_count,
                    "classes": classes_count
                }
            }

        except Exception as e:
            await db.rollback()
            raise HTTPException(status_code=500, detail=f"Erreur lors de la suppression: {str(e)}")

@app.delete("/admin/clear-db")
async def clear_database():
    """Supprime toutes les données de la base de données dans le bon ordre pour éviter les contraintes de clés étrangères"""
    async with get_db() as db:
        try:
            # Supprimer dans l'ordre des dépendances pour éviter les erreurs de contraintes
            # 1. Tables qui dépendent d'autres tables (enfant -> parent)
            await db.execute("DELETE FROM classe_eleve")
            await db.execute("DELETE FROM classe_personnel")
            await db.execute("DELETE FROM presence")
            await db.execute("DELETE FROM eleves_semaine")

            # 2. Tables intermédiaires
            await db.execute("DELETE FROM classes")
            await db.execute("DELETE FROM emargement")

            # 3. Tables de données principales
            await db.execute("DELETE FROM eleves")
            await db.execute("DELETE FROM personnel")
            await db.execute("DELETE FROM horaires")

            # 4. Tables de référence (niveaux, écoles, semaines)
            await db.execute("DELETE FROM niveaux")
            await db.execute("DELETE FROM ecoles")
            await db.execute("DELETE FROM semaines")

            # 5. Table de préférences
            await db.execute("DELETE FROM preferences")

            await db.commit()

            return {"message": "Base de données vidée avec succès"}

        except Exception as e:
            await db.rollback()
            raise HTTPException(status_code=500, detail=f"Erreur lors de la suppression: {str(e)}")