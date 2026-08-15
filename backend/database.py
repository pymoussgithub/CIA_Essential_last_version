import aiosqlite
import asyncio
import os
from contextlib import asynccontextmanager

DATABASE_URL = os.environ.get(
    "CIA_DB_PATH",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "school_management.db"),
)

_db_init_lock = asyncio.Lock()

# Migrations de colonnes pour bases créées avant l'ajout des champs campus / école
SCHEMA_COLUMN_MIGRATIONS = [
    ("eleves", "cours_intensif_debut", "ALTER TABLE eleves ADD COLUMN cours_intensif_debut TEXT"),
    ("eleves", "cours_intensif_fin", "ALTER TABLE eleves ADD COLUMN cours_intensif_fin TEXT"),
    ("eleves_semaine", "a_cours_intensif", "ALTER TABLE eleves_semaine ADD COLUMN a_cours_intensif INTEGER NOT NULL DEFAULT 0"),
    ("eleves_semaine", "a_prestige", "ALTER TABLE eleves_semaine ADD COLUMN a_prestige INTEGER NOT NULL DEFAULT 0"),
    ("eleves_semaine", "cours_standard_debut", "ALTER TABLE eleves_semaine ADD COLUMN cours_standard_debut TEXT"),
    ("eleves_semaine", "cours_standard_fin", "ALTER TABLE eleves_semaine ADD COLUMN cours_standard_fin TEXT"),
    ("eleves_semaine", "cours_intensif_debut", "ALTER TABLE eleves_semaine ADD COLUMN cours_intensif_debut TEXT"),
    ("eleves_semaine", "cours_intensif_fin", "ALTER TABLE eleves_semaine ADD COLUMN cours_intensif_fin TEXT"),
    ("eleves_semaine", "cours_standard_ecole_cle", "ALTER TABLE eleves_semaine ADD COLUMN cours_standard_ecole_cle TEXT"),
    ("eleves_semaine", "cours_intensif_ecole_cle", "ALTER TABLE eleves_semaine ADD COLUMN cours_intensif_ecole_cle TEXT"),
    ("eleves_semaine", "cours_standard_campus", "ALTER TABLE eleves_semaine ADD COLUMN cours_standard_campus TEXT"),
    ("eleves_semaine", "cours_intensif_campus", "ALTER TABLE eleves_semaine ADD COLUMN cours_intensif_campus TEXT"),
    ("eleves_semaine", "cours_standard_ecole_technique_cle", "ALTER TABLE eleves_semaine ADD COLUMN cours_standard_ecole_technique_cle TEXT"),
    ("eleves_semaine", "cours_intensif_ecole_technique_cle", "ALTER TABLE eleves_semaine ADD COLUMN cours_intensif_ecole_technique_cle TEXT"),
]


def migrate_schema_sync(conn) -> None:
    """Applique les migrations de colonnes manquantes (connexion sqlite3 synchrone)."""
    import sqlite3
    for table, col, sql in SCHEMA_COLUMN_MIGRATIONS:
        cols = [r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
        if col in cols:
            continue
        try:
            conn.execute(sql)
            print(f"Added column {table}.{col}")
        except sqlite3.OperationalError as exc:
            if "duplicate column" not in str(exc).lower():
                raise
    conn.commit()


async def migrate_schema_async(db) -> None:
    """Applique les migrations de colonnes manquantes (connexion aiosqlite)."""
    for table, col, sql in SCHEMA_COLUMN_MIGRATIONS:
        cur = await db.execute(f"PRAGMA table_info({table})")
        cols = [r[1] for r in await cur.fetchall()]
        if col in cols:
            continue
        try:
            await db.execute(sql)
            print(f"Added column {table}.{col}")
        except Exception as exc:
            if "duplicate column" not in str(exc).lower():
                raise
    await db.commit()

    # --- Migrations de données (référentiels) ---
    # Écoles Premium (restauration / mise à jour)
    await db.execute(
        "UPDATE ecoles SET nom = ? WHERE cle = ?",
        ("Premium/CS 1", "ECOLE_PREMIUM_cours_standard"),
    )
    for nom, cle, couleur, bg, type_cours in (
        ("Premium/CS 1", "ECOLE_PREMIUM_cours_standard", "#06b6d4", "#ecfeff", "standard"),
        ("Premium/CS 2", "ECOLE_PREMIUM_cours_standard_2", "#0d9488", "#f0fdfa", "standard"),
        ("Premium/CI", "ECOLE_PREMIUM_cours_intensifs", "#f97316", "#fff7ed", "intensif"),
    ):
        await db.execute(
            """
            INSERT OR IGNORE INTO ecoles (nom, cle, couleur, bg_couleur, type_cours)
            VALUES (?, ?, ?, ?, ?)
            """,
            (nom, cle, couleur, bg, type_cours),
        )

    _premium_horaires = (
        ("ECOLE_PREMIUM_cours_standard", "09h00", "10h30", "cours", 1),
        ("ECOLE_PREMIUM_cours_standard", "10h30", "10h50", "pause", 2),
        ("ECOLE_PREMIUM_cours_standard", "10h50", "12h20", "cours", 3),
        ("ECOLE_PREMIUM_cours_standard_2", "08h45", "10h15", "cours", 1),
        ("ECOLE_PREMIUM_cours_standard_2", "10h15", "10h35", "pause", 2),
        ("ECOLE_PREMIUM_cours_standard_2", "10h35", "12h05", "cours", 3),
        ("ECOLE_PREMIUM_cours_intensifs", "13h30", "14h45", "cours", 1),
        ("ECOLE_PREMIUM_cours_intensifs", "14h45", "15h00", "pause", 2),
        ("ECOLE_PREMIUM_cours_intensifs", "15h00", "16h00", "cours", 3),
    )
    for cle, debut, fin, typ, ordre in _premium_horaires:
        await db.execute(
            """
            INSERT INTO horaires (ecole_id, heure_debut, heure_fin, type, ordre)
            SELECT e.id, ?, ?, ?, ?
            FROM ecoles e
            WHERE e.cle = ?
              AND NOT EXISTS (
                SELECT 1 FROM horaires h
                WHERE h.ecole_id = e.id
                  AND h.heure_debut = ? AND h.heure_fin = ? AND h.type = ? AND h.ordre = ?
              )
            """,
            (debut, fin, typ, ordre, cle, debut, fin, typ, ordre),
        )

    await db.commit()


async def init_db():
    """Initialise la base de données avec toutes les tables"""
    async with aiosqlite.connect(DATABASE_URL) as db:
        # Activer les clés étrangères
        await db.execute("PRAGMA foreign_keys = ON;")

        # Créer les tables
        await db.execute("""
            CREATE TABLE IF NOT EXISTS ecoles (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                nom         TEXT NOT NULL,
                cle         TEXT NOT NULL UNIQUE,
                couleur     TEXT NOT NULL,
                bg_couleur  TEXT NOT NULL,
                type_cours  TEXT NOT NULL
                            CHECK(type_cours IN ('standard', 'intensif')),
                horaire_id  INTEGER REFERENCES horaires(id) ON DELETE RESTRICT
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS horaires (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                ecole_id    INTEGER NOT NULL REFERENCES ecoles(id) ON DELETE CASCADE,
                heure_debut TEXT NOT NULL,
                heure_fin   TEXT NOT NULL,
                type        TEXT NOT NULL
                            CHECK(type IN ('cours', 'pause')),
                ordre       INTEGER NOT NULL
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS niveaux (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                code        TEXT NOT NULL UNIQUE,
                libelle     TEXT,
                couleur_bg  TEXT NOT NULL
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS semaines (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                cle_dossier     TEXT NOT NULL UNIQUE,
                numero_semaine  TEXT NOT NULL,
                libelle         TEXT NOT NULL
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS personnel (
                id      INTEGER PRIMARY KEY AUTOINCREMENT,
                nom     TEXT NOT NULL UNIQUE,
                type    TEXT NOT NULL
                        CHECK(type IN ('professeur', 'animateur'))
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS eleves (
                id                      INTEGER PRIMARY KEY AUTOINCREMENT,
                nom                     TEXT NOT NULL,
                age                     INTEGER,
                sexe                    TEXT CHECK(sexe IN ('M', 'F', NULL)),
                pays                    TEXT,
                niveau_id               INTEGER REFERENCES niveaux(id) ON DELETE SET NULL,

                cours_standard_debut    DATE,
                cours_standard_fin      DATE,

                a_cours_intensif        INTEGER NOT NULL DEFAULT 0,
                cours_intensif_debut    DATE,
                cours_intensif_fin      DATE,

                -- CHECK constraints for ISO date format (YYYY-MM-DD)
                CHECK(cours_standard_debut IS NULL OR cours_standard_debut GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
                CHECK(cours_standard_fin IS NULL OR cours_standard_fin GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
                CHECK(cours_intensif_debut IS NULL OR cours_intensif_debut GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
                CHECK(cours_intensif_fin IS NULL OR cours_intensif_fin GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
                CHECK(cours_standard_debut IS NULL OR cours_standard_fin IS NULL OR cours_standard_debut <= cours_standard_fin),
                CHECK(cours_intensif_debut IS NULL OR cours_intensif_fin IS NULL OR cours_intensif_debut <= cours_intensif_fin)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS classes (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                semaine_id  INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
                ecole_id    INTEGER NOT NULL REFERENCES ecoles(id) ON DELETE CASCADE,
                nom_salle   TEXT NOT NULL,
                niveau_id   INTEGER REFERENCES niveaux(id) ON DELETE SET NULL
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS classe_eleve (
                classe_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
                eleve_id    INTEGER NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
                PRIMARY KEY (classe_id, eleve_id)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS classe_personnel (
                classe_id       INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
                personnel_id    INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE,
                role            TEXT NOT NULL
                                CHECK(role IN ('professeur', 'animateur')),
                PRIMARY KEY (classe_id, personnel_id)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS semaine_personnel (
                semaine_id      INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
                personnel_id    INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE,
                PRIMARY KEY (semaine_id, personnel_id)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS emargement (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                personnel_id    INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE,
                semaine_id      INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
                heures_par_jour REAL NOT NULL DEFAULT 0.0,
                archived        INTEGER NOT NULL DEFAULT 0,
                UNIQUE(personnel_id, semaine_id)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS eleves_semaine (
                eleve_id                            INTEGER NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
                semaine_id                          INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
                a_cours_intensif                    INTEGER NOT NULL DEFAULT 0,
                a_prestige                          INTEGER NOT NULL DEFAULT 0,
                cours_standard_debut                TEXT,
                cours_standard_fin                  TEXT,
                cours_intensif_debut                TEXT,
                cours_intensif_fin                  TEXT,
                cours_standard_ecole_cle            TEXT,
                cours_intensif_ecole_cle            TEXT,
                cours_standard_campus               TEXT,
                cours_intensif_campus               TEXT,
                cours_standard_ecole_technique_cle  TEXT,
                cours_intensif_ecole_technique_cle  TEXT,
                PRIMARY KEY (eleve_id, semaine_id)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS presence (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                emargement_id   INTEGER NOT NULL REFERENCES emargement(id) ON DELETE CASCADE,
                jour            TEXT NOT NULL
                                CHECK(jour IN ('lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi')),
                present         INTEGER NOT NULL DEFAULT 1,
                UNIQUE(emargement_id, jour)
            );
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS preferences (
                id      INTEGER PRIMARY KEY AUTOINCREMENT,
                cle     TEXT NOT NULL UNIQUE,
                valeur  TEXT NOT NULL
            );
        """)

        # Créer les indexes
        await db.execute("CREATE INDEX IF NOT EXISTS idx_eleves_niveau ON eleves(niveau_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_classes_semaine ON classes(semaine_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_classes_ecole ON classes(ecole_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_classe_eleve ON classe_eleve(classe_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_classe_personnel ON classe_personnel(classe_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_emargement_semaine ON emargement(semaine_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_emargement_personnel ON emargement(personnel_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_presence_emargement ON presence(emargement_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_eleves_semaine_eleve ON eleves_semaine(eleve_id);")
        await db.execute("CREATE INDEX IF NOT EXISTS idx_eleves_semaine_semaine ON eleves_semaine(semaine_id);")

        # Semaines 24 à 40 (référentiel gestion / sidebar)
        for n in range(24, 41):
            numero = str(n)
            libelle = f"Semaine {n}"
            await db.execute(
                """
                INSERT INTO semaines (cle_dossier, numero_semaine, libelle)
                SELECT ?, ?, ?
                WHERE NOT EXISTS (
                    SELECT 1 FROM semaines WHERE numero_semaine = ?
                )
                """,
                (f"semaine_{numero}", numero, libelle, numero),
            )

        await db.execute("""
            INSERT OR IGNORE INTO ecoles (nom, cle, couleur, bg_couleur, type_cours) VALUES
            ('École A',       'ecole_a',                      '#3b82f6', '#eff6ff', 'standard'),
            ('École B',       'ecole_b',                      '#10b981', '#f0fdf4', 'standard'),
            ('École C/CS',    'ECOLE_C_cours_standard',        '#f59e0b', '#fffbeb', 'standard'),
            ('École C/CI',    'ECOLE_C_cours_intensif',        '#8b5cf6', '#f3e8ff', 'intensif'),
            ('Morning',       'MORNING',                       '#ef4444', '#fef2f2', 'standard'),
            ('Premium/CS 1',  'ECOLE_PREMIUM_cours_standard',  '#06b6d4', '#ecfeff', 'standard'),
            ('Premium/CS 2',  'ECOLE_PREMIUM_cours_standard_2','#0d9488', '#f0fdfa', 'standard'),
            ('Premium/CI',    'ECOLE_PREMIUM_cours_intensifs', '#f97316', '#fff7ed', 'intensif');
        """)

        await db.execute(
            "UPDATE ecoles SET nom = ? WHERE cle = ?",
            ("Premium/CS 1", "ECOLE_PREMIUM_cours_standard"),
        )

        await db.execute("""
            INSERT OR IGNORE INTO horaires (ecole_id, heure_debut, heure_fin, type, ordre) VALUES
                -- École A
                ((SELECT id FROM ecoles WHERE cle='ecole_a'), '08h15', '10h15', 'cours',  1),
                ((SELECT id FROM ecoles WHERE cle='ecole_a'), '10h15', '10h30', 'pause',  2),
                ((SELECT id FROM ecoles WHERE cle='ecole_a'), '10h30', '11h30', 'cours',  3),

                -- École B
                ((SELECT id FROM ecoles WHERE cle='ecole_b'), '09h15', '10h15', 'cours',  1),
                ((SELECT id FROM ecoles WHERE cle='ecole_b'), '10h15', '10h30', 'pause',  2),
                ((SELECT id FROM ecoles WHERE cle='ecole_b'), '10h30', '12h30', 'cours',  3),

                -- École C/CS
                ((SELECT id FROM ecoles WHERE cle='ECOLE_C_cours_standard'), '08h30', '10h15', 'cours', 1),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_C_cours_standard'), '10h15', '10h30', 'pause', 2),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_C_cours_standard'), '10h30', '11h50', 'cours', 3),

                -- École C/CI
                ((SELECT id FROM ecoles WHERE cle='ECOLE_C_cours_intensif'), '11h50', '12h35', 'cours', 1),

                -- Morning
                ((SELECT id FROM ecoles WHERE cle='MORNING'), '09h00', '10h00', 'cours', 1),
                ((SELECT id FROM ecoles WHERE cle='MORNING'), '10h00', '10h10', 'pause', 2),
                ((SELECT id FROM ecoles WHERE cle='MORNING'), '10h10', '11h10', 'cours', 3),
                ((SELECT id FROM ecoles WHERE cle='MORNING'), '11h10', '11h20', 'pause', 4),
                ((SELECT id FROM ecoles WHERE cle='MORNING'), '11h20', '12h20', 'cours', 5),

                -- Premium/CS 1
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard'), '09h00', '10h30', 'cours', 1),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard'), '10h30', '10h50', 'pause', 2),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard'), '10h50', '12h20', 'cours', 3),

                -- Premium/CS 2
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard_2'), '08h45', '10h15', 'cours', 1),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard_2'), '10h15', '10h35', 'pause', 2),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard_2'), '10h35', '12h05', 'cours', 3),

                -- Premium/CI
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_intensifs'), '13h30', '14h45', 'cours', 1),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_intensifs'), '14h45', '15h00', 'pause', 2),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_intensifs'), '15h00', '16h00', 'cours', 3);
        """)

        await db.execute("""
            INSERT OR IGNORE INTO niveaux (code, libelle, couleur_bg) VALUES
                ('A0',          'Grand débutant',           '#E8F2FA'),
                ('A0/A0+',      'Débutant plus',            '#E1EDF8'),
                ('Pré-A1',      'Pré-débutant',             '#DAE8F6'),
                ('Pré-A1/A1',   'Pré-débutant/Débutant',    '#DAE8F6'),
                ('A1',          'Débutant',                 '#E8F0E8'),
                ('A1.2',        'Débutant intermédiaire',   '#E1F0E6'),
                ('A1.2/A2',     'Débutant/Élémentaire',     '#E1F0E6'),
                ('A2',          'Élémentaire',              '#D1EDEA'),
                ('A2/A2.2',     'Élémentaire avancé',       '#FFF4E0'),
                ('A2.2',        'Élémentaire plus',         '#FFF4E0'),
                ('A2.2/B1',     'Élémentaire/Intermédiaire','#FFF0D1'),
                ('B1',          'Intermédiaire',            '#FFF0D1'),
                ('B1.2',        'Intermédiaire avancé',     '#FFEBCC'),
                ('B2',          'Avancé',                   '#FCE8E8'),
                ('Pitchoun',    'Pitchoun',                 '#FCE4EC'),
                ('Non Spécifié','Non Spécifié',             '#F1F5F9');
        """)

        await db.commit()

        await db.execute("""
            INSERT OR IGNORE INTO semaine_personnel (semaine_id, personnel_id)
            SELECT DISTINCT c.semaine_id, cp.personnel_id
            FROM classe_personnel cp
            JOIN classes c ON c.id = cp.classe_id
        """)

        await db.commit()

        await db.execute("""
            INSERT OR IGNORE INTO semaine_personnel (semaine_id, personnel_id)
            SELECT DISTINCT c.semaine_id, cp.personnel_id
            FROM classe_personnel cp
            JOIN classes c ON c.id = cp.classe_id
        """)

        await db.commit()

        await migrate_schema_async(db)


SEMAINES_GESTION_MIN = 24
SEMAINES_GESTION_MAX = 40


async def dedupe_semaines_par_numero(db) -> None:
    """Supprime les doublons de numero_semaine (conserve la ligne la plus ancienne)."""
    await db.execute(
        """
        DELETE FROM semaines
        WHERE id IN (
            SELECT s1.id FROM semaines s1
            INNER JOIN semaines s2
              ON s2.numero_semaine = s1.numero_semaine AND s2.id < s1.id
        )
        """
    )
    await db.commit()


async def ensure_semaines_gestion(db) -> None:
    """Garantit l'existence des semaines 24–40 avec libellé « Semaine N »."""
    await dedupe_semaines_par_numero(db)
    for n in range(SEMAINES_GESTION_MIN, SEMAINES_GESTION_MAX + 1):
        numero = str(n)
        libelle = f"Semaine {n}"
        cur = await db.execute(
            "SELECT id, libelle FROM semaines WHERE numero_semaine = ?",
            (numero,),
        )
        row = await cur.fetchone()
        if row is None:
            await db.execute(
                "INSERT INTO semaines (cle_dossier, numero_semaine, libelle) VALUES (?, ?, ?)",
                (f"semaine_{numero}", numero, libelle),
            )
        elif not (row[1] or "").strip():
            await db.execute(
                "UPDATE semaines SET libelle = ? WHERE id = ?",
                (libelle, row[0]),
            )
    await db.commit()


async def ensure_db_initialized() -> None:
    """Si le fichier SQLite a été recréé vide (ex. supprimé pendant l'exécution), réapplique le schéma."""
    async with _db_init_lock:
        async with aiosqlite.connect(DATABASE_URL) as db:
            cur = await db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='semaines' LIMIT 1"
            )
            ok = await cur.fetchone()
        if ok is not None:
            return
        await init_db()


@asynccontextmanager
async def get_db():
    """Retourne une connexion à la base de données SQLite"""
    await ensure_db_initialized()
    async with aiosqlite.connect(DATABASE_URL) as db:
        await db.execute("PRAGMA foreign_keys = ON;")
        await migrate_schema_async(db)
        await ensure_semaines_gestion(db)
        yield db


# Fonction pour initialiser la DB au démarrage de l'application
async def create_database():
    await init_db()