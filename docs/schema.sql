-- ============================================================
-- SCHEMA SQLite - Application de Gestion Scolaire
-- ============================================================
-- Remplace : matrix.xlsx, ecole_*.xlsx, personnel.json,
--            emargement.json, horaires.json, semaines.json,
--            user_preferences.json
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- RÉFÉRENTIEL FIXE
-- ============================================================

-- Écoles
CREATE TABLE ecoles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nom         TEXT NOT NULL,              -- "École A"
    cle         TEXT NOT NULL UNIQUE,       -- "ecole_a"
    couleur     TEXT NOT NULL,              -- "#3b82f6"
    bg_couleur  TEXT NOT NULL,             -- "#eff6ff"
    type_cours  TEXT NOT NULL,             -- "standard" | "intensif"
                CHECK(type_cours IN ('standard', 'intensif')),
    horaire_id  INTEGER REFERENCES horaires(id) ON DELETE RESTRICT
);

-- Horaires par école (avec pauses)
CREATE TABLE horaires (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ecole_id    INTEGER NOT NULL REFERENCES ecoles(id) ON DELETE CASCADE,
    heure_debut TEXT NOT NULL,              -- "08h15"
    heure_fin   TEXT NOT NULL,             -- "10h15"
    type        TEXT NOT NULL              -- "cours" | "pause"
                CHECK(type IN ('cours', 'pause')),
    ordre       INTEGER NOT NULL           -- ordre d'affichage dans la journée
);

-- Niveaux pédagogiques
CREATE TABLE niveaux (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    code        TEXT NOT NULL UNIQUE,       -- "A1", "B2", "Pré-A1"
    libelle     TEXT,                       -- "Débutant", "Intermédiaire"
    couleur_bg  TEXT NOT NULL              -- "#E8F2FA"
);

-- Semaines scolaires
CREATE TABLE semaines (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    cle_dossier     TEXT NOT NULL UNIQUE,   -- "semaine_1"
    numero_semaine  TEXT NOT NULL,          -- "37"
    libelle         TEXT NOT NULL          -- "Semaine 37"
);

-- ============================================================
-- PERSONNEL
-- ============================================================

CREATE TABLE personnel (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    nom     TEXT NOT NULL UNIQUE,           -- "M. ROUXIE"
    type    TEXT NOT NULL                  -- "professeur" | "animateur"
            CHECK(type IN ('professeur', 'animateur'))
);

-- ============================================================
-- ÉLÈVES
-- ============================================================

CREATE TABLE eleves (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    nom                     TEXT NOT NULL,
    age                     INTEGER,
    sexe                    TEXT CHECK(sexe IN ('M', 'F', NULL)),
    pays                    TEXT,
    niveau_id               INTEGER REFERENCES niveaux(id) ON DELETE SET NULL,

    -- Cours standard (toujours présent)
    cours_standard_debut    DATE,
    cours_standard_fin      DATE,

    -- Cours intensif (optionnel)
    -- Le type est porté par l'école, pas par l'élève
    -- Un élève peut être dans 2 écoles : 1 standard + 1 intensive
    a_cours_intensif        INTEGER NOT NULL DEFAULT 0,  -- boolean (0/1)
    cours_intensif_debut    DATE,                        -- nullable
    cours_intensif_fin      DATE,                        -- nullable

    -- CHECK constraints for ISO date format (YYYY-MM-DD)
    CHECK(cours_standard_debut IS NULL OR cours_standard_debut GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    CHECK(cours_standard_fin IS NULL OR cours_standard_fin GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    CHECK(cours_intensif_debut IS NULL OR cours_intensif_debut GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    CHECK(cours_intensif_fin IS NULL OR cours_intensif_fin GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    CHECK(cours_standard_debut IS NULL OR cours_standard_fin IS NULL OR cours_standard_debut <= cours_standard_fin),
    CHECK(cours_intensif_debut IS NULL OR cours_intensif_fin IS NULL OR cours_intensif_debut <= cours_intensif_fin)
);

-- ============================================================
-- CLASSES (par semaine)
-- ============================================================

CREATE TABLE classes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    semaine_id  INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
    ecole_id    INTEGER NOT NULL REFERENCES ecoles(id) ON DELETE CASCADE,
    nom_salle   TEXT NOT NULL,              -- "3", "12A"
    niveau_id   INTEGER REFERENCES niveaux(id) ON DELETE SET NULL
);

-- Élèves dans une classe (table pivot)
CREATE TABLE classe_eleve (
    classe_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    eleve_id    INTEGER NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
    PRIMARY KEY (classe_id, eleve_id)
);

-- Personnel dans une classe (table pivot)
CREATE TABLE classe_personnel (
    classe_id       INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    personnel_id    INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE,
    role            TEXT NOT NULL           -- "professeur" | "animateur"
                    CHECK(role IN ('professeur', 'animateur')),
    PRIMARY KEY (classe_id, personnel_id)
);

-- ============================================================
-- ÉMARGEMENT
-- ============================================================

CREATE TABLE emargement (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    personnel_id    INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE,
    semaine_id      INTEGER NOT NULL REFERENCES semaines(id) ON DELETE CASCADE,
    heures_par_jour REAL NOT NULL DEFAULT 0.0,
    archived        INTEGER NOT NULL DEFAULT 0,  -- boolean (0/1)
    UNIQUE(personnel_id, semaine_id)
);

-- Présence jour par jour
CREATE TABLE presence (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    emargement_id   INTEGER NOT NULL REFERENCES emargement(id) ON DELETE CASCADE,
    jour            TEXT NOT NULL
                    CHECK(jour IN ('lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi')),
    present         INTEGER NOT NULL DEFAULT 1,  -- boolean (0/1)
    UNIQUE(emargement_id, jour)
);

-- ============================================================
-- PRÉFÉRENCES UTILISATEUR
-- ============================================================

CREATE TABLE preferences (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    cle     TEXT NOT NULL UNIQUE,           -- "filtre_ecole_A"
    valeur  TEXT NOT NULL                  -- "true" | "false"
);

-- ============================================================
-- INDEX (performances)
-- ============================================================

-- Recherche élèves par niveau
CREATE INDEX idx_eleves_niveau ON eleves(niveau_id);

-- Recherche classes par semaine/école
CREATE INDEX idx_classes_semaine ON classes(semaine_id);
CREATE INDEX idx_classes_ecole ON classes(ecole_id);

-- Recherche élèves d'une classe
CREATE INDEX idx_classe_eleve ON classe_eleve(classe_id);

-- Recherche personnel d'une classe
CREATE INDEX idx_classe_personnel ON classe_personnel(classe_id);

-- Recherche émargement par semaine
CREATE INDEX idx_emargement_semaine ON emargement(semaine_id);
CREATE INDEX idx_emargement_personnel ON emargement(personnel_id);

-- Recherche présence par émargement
CREATE INDEX idx_presence_emargement ON presence(emargement_id);

-- ============================================================
-- DONNÉES INITIALES
-- ============================================================

-- Écoles
INSERT INTO ecoles (nom, cle, couleur, bg_couleur, type_cours) VALUES
    ('École A',             'ecole_a',                       '#3b82f6', '#eff6ff', 'standard'),
    ('École B',             'ecole_b',                       '#10b981', '#f0fdf4', 'standard'),
    ('École C/CS',          'ECOLE_C_cours_standard',        '#f59e0b', '#fffbeb', 'standard'),
    ('École C/CI',          'ECOLE_C_cours_intensif',        '#8b5cf6', '#f3e8ff', 'intensif'),
    ('Morning',             'MORNING',                       '#ef4444', '#fef2f2', 'standard'),
    ('Premium/CS',          'ECOLE_PREMIUM_cours_standard',  '#06b6d4', '#ecfeff', 'standard'),
    ('Premium/CI',          'ECOLE_PREMIUM_cours_intensifs', '#f97316', '#fff7ed', 'intensif');

-- Niveaux pédagogiques
INSERT INTO niveaux (code, libelle, couleur_bg) VALUES
    ('A0',      'Grand débutant',   '#E8F2FA'),
    ('A0/A0+',  'Débutant plus',    '#E1EDF8'),
    ('Pré-A1',  'Pré-débutant',     '#DAE8F6'),
    ('A1',      'Débutant',         '#E8F0E8'),
    ('A1+',     'Débutant avancé',  '#E1F0E6'),
    ('A2',      'Élémentaire',      '#D1EDEA'),
    ('A2+',     'Élémentaire avancé','#FFF4E0'),
    ('B1',      'Intermédiaire',    '#FFF0D1'),
    ('B1+',     'Intermédiaire avancé','#FFEBCC'),
    ('B2',      'Avancé',           '#FCE8E8'),
    ('B2+',     'Avancé plus',      '#F0E6F2'),
    ('C1',      'Autonome',         '#E8DCE8'),
    ('C2',      'Maîtrise',         '#E4F2F0');

-- Semaines
INSERT INTO semaines (cle_dossier, numero_semaine, libelle) VALUES
    ('semaine_1', '37', 'Semaine 37'),
    ('semaine_2', '38', 'Semaine 38'),
    ('semaine_3', '39', 'Semaine 39'),
    ('semaine_4', '40', 'Semaine 40'),
    ('semaine_5', '41', 'Semaine 41'),
    ('semaine_6', '42', 'Semaine 42'),
    ('semaine_7', '43', 'Semaine 43'),
    ('semaine_8', '44', 'Semaine 44'),
    ('semaine_9', '45', 'Semaine 45');

-- Préférences par défaut (filtres écoles)
INSERT INTO preferences (cle, valeur) VALUES
    ('filtre_ecole_A',          'true'),
    ('filtre_ecole_B',          'true'),
    ('filtre_ecole_C_CS',       'true'),
    ('filtre_ecole_C_CI',       'true'),
    ('filtre_ecole_Morning',    'true'),
    ('filtre_ecole_Premium_CS', 'false'),
    ('filtre_ecole_Premium_CI', 'false');