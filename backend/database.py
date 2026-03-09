import aiosqlite
import asyncio
from contextlib import asynccontextmanager

DATABASE_URL = "school_management.db"

@asynccontextmanager
async def get_db():
    """Retourne une connexion à la base de données SQLite"""
    async with aiosqlite.connect(DATABASE_URL) as db:
        await db.execute("PRAGMA foreign_keys = ON;")
        yield db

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
                eleve_id    INTEGER NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
                semaine_id  INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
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

        # Insérer les données initiales (seulement si les tables sont vides)
        await db.execute("""
            INSERT OR IGNORE INTO semaines (cle_dossier, numero_semaine, libelle) VALUES
            ('semaine_1', '37', 'Semaine 37'),
            ('semaine_2', '38', 'Semaine 38'),
            ('semaine_3', '39', 'Semaine 39'),
            ('semaine_4', '40', 'Semaine 40'),
            ('semaine_5', '41', 'Semaine 41'),
            ('semaine_6', '42', 'Semaine 42'),
            ('semaine_7', '43', 'Semaine 43'),
            ('semaine_8', '44', 'Semaine 44'),
            ('semaine_9', '45', 'Semaine 45');
        """)

        await db.execute("""
            INSERT OR IGNORE INTO ecoles (nom, cle, couleur, bg_couleur, type_cours) VALUES
            ('École A',       'ecole_a',                      '#3b82f6', '#eff6ff', 'standard'),
            ('École B',       'ecole_b',                      '#10b981', '#f0fdf4', 'standard'),
            ('École C/CS',    'ECOLE_C_cours_standard',        '#f59e0b', '#fffbeb', 'standard'),
            ('École C/CI',    'ECOLE_C_cours_intensif',        '#8b5cf6', '#f3e8ff', 'intensif'),
            ('Morning',       'MORNING',                       '#ef4444', '#fef2f2', 'standard'),
            ('Premium/CS',    'ECOLE_PREMIUM_cours_standard',  '#06b6d4', '#ecfeff', 'standard'),
            ('Premium/CI',    'ECOLE_PREMIUM_cours_intensifs', '#f97316', '#fff7ed', 'intensif');
        """)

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

                -- Premium/CS
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard'), '09h00', '10h30', 'cours', 1),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard'), '10h30', '10h50', 'pause', 2),
                ((SELECT id FROM ecoles WHERE cle='ECOLE_PREMIUM_cours_standard'), '10h50', '12h20', 'cours', 3),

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

# Fonction pour initialiser la DB au démarrage de l'application
async def create_database():
    await init_db()