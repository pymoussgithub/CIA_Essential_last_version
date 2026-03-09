# Schéma des Données - Application de Gestion Scolaire

Ce document décrit la structure complète de tous les fichiers de données utilisés par l'application, leurs relations et leurs types de données.

---

## Fichiers JSON de Configuration Globale

### users.json - Comptes utilisateurs
**Emplacement**: Racine du projet  
**Fréquence**: Créé/modifié à l'ajout de comptes  
**Type**: Configuration globale  

**Structure**:
```json
{
  "username1": "hashed_password_sha256",
  "username2": "hashed_password_sha256",
  "admin": "admin_hash_for_account_creation"
}
```

**Champs**:
- **username** (string): Nom d'utilisateur
- **password** (string): Mot de passe hashé SHA-256

**Relations**:
- Utilisé par `main.py` pour l'authentification
- Lecture seule depuis l'interface

---

### semaines.json - Mapping des semaines
**Emplacement**: Racine du projet  
**Fréquence**: Statique (configuration initiale)  
**Type**: Configuration globale  

**Structure**:
```json
{
  "semaine_1": "Semaine 37",
  "semaine_2": "Semaine 38",
  "semaine_3": "Semaine 39",
  "semaine_4": "Semaine 40",
  "semaine_5": "Semaine 41",
  "semaine_6": "Semaine 42",
  "semaine_7": "Semaine 43",
  "semaine_8": "Semaine 44",
  "semaine_9": "Semaine 45"
}
```

**Champs**:
- **semaine_X** (string): Clé technique du dossier
- **"Semaine NN"** (string): Libellé affiché

**Relations**:
- Utilisé par l'interface pour afficher les numéros de semaine
- Lecture seule

---

### user_preferences.json - Préférences utilisateur
**Emplacement**: Racine du projet  
**Fréquence**: Modifié à chaque changement de filtres  
**Type**: Configuration utilisateur persistante  

**Structure**:
```json
{
  "school_filters": {
    "A": true,
    "B": true,
    "C/CS": true,
    "C/CI": true,
    "Morning": true,
    "Premium/CS": false,
    "Premium/CI": false
  }
}
```

**Champs**:
- **school_filters** (object): État des filtres par école
  - **school_key** (boolean): true=visible, false=masqué

**Relations**:
- Sauvegardé automatiquement lors de changements dans l'interface
- Restauré au démarrage de l'application

---

### horaires.json - Configuration des horaires par école
**Emplacement**: Racine du projet  
**Fréquence**: Statique (configuration métier)  
**Type**: Configuration métier  

**Structure**:
```json
{
  "school_key": {
    "total": "08h15 à 11h30",
    "horaires": [
      {
        "de": "08h15",
        "à": "10h15",
        "intervenant": "professeur"
      },
      {
        "de": "10h15",
        "à": "10h30",
        "type": "pause"
      },
      {
        "de": "10h30",
        "à": "11h30",
        "intervenant": "animateur"
      }
    ]
  }
}
```

**Champs**:
- **school_key** (string): Clé de l'école (ecole_a, ecole_b, etc.)
- **total** (string): Créneau horaire total affiché
- **horaires** (array): Liste des slots horaires
  - **de** (string): Heure de début (format "HhMM")
  - **à** (string): Heure de fin (format "HhMM")
  - **intervenant** (string): "professeur" ou "animateur"
  - **type** (string): "pause" pour les interruptions

**Types de données**:
- Heures: string au format "HhMM" (ex: "08h15", "11h30")
- Intervenants: enum ["professeur", "animateur"]
- Types: enum ["pause"] ou absent

**Relations**:
- Utilisé par `emargement.py` pour calculer les heures de travail
- Référence croisée avec les clés d'écoles dans les fichiers Excel

---

### remember.txt - Mémoire du dernier utilisateur
**Emplacement**: Racine du projet  
**Fréquence**: Modifié à chaque connexion  
**Type**: Cache utilisateur  

**Structure**:
```
username_last_connected
```

**Champs**:
- **username** (string): Nom du dernier utilisateur connecté

**Relations**:
- Pré-remplit le champ login dans `main.py`
- Fichier texte simple, une ligne

---

## Fichiers JSON par Semaine

### personnel.json - Personnel de la semaine
**Emplacement**: `semaine_X/personnel.json`  
**Fréquence**: Modifié lors d'ajouts/suppressions de personnel ou classes  
**Type**: Données opérationnelles hebdomadaires  

**Structure**:
```json
{
  "professeurs": [
    {
      "nom": "M. ROUXIE",
      "classes": [2.0, 5.0]
    },
    {
      "nom": "Mme LEFEBVRE",
      "classes": [3.0]
    }
  ],
  "animateurs": [
    {
      "nom": "Eva",
      "classes": []
    },
    {
      "nom": "Jean",
      "classes": [1.0]
    }
  ]
}
```

**Champs**:
- **professeurs/animateurs** (array): Liste des membres du personnel
  - **nom** (string): Nom complet du personnel
  - **classes** (array): Liste des numéros de classes assignées (float)

**Types de données**:
- **nom**: string (noms avec civilité M./Mme)
- **classes**: array[float] (numéros de classes, souvent .0)

**Relations**:
- Synchronisé avec `emargement.json` pour présence
- Référence les classes des fichiers Excel d'écoles
- Mis à jour lors d'ajouts/suppressions de classes

---

### emargement.json - Données de présence
**Emplacement**: `semaine_X/emargement.json`  
**Fréquence**: Modifié à chaque changement de présence  
**Type**: Données opérationnelles hebdomadaires  

**Structure**:
```json
{
  "created_at": "2026-03-03 22:03:20",
  "updated_at": "2026-03-04 00:51:00",
  "semaine_folder": "semaine_1",
  "professeurs": {
    "M. ROUXIE": {
      "heures_par_jour": 4.08,
      "ecoles": ["ECOLE_C_cours_intensif", "ECOLE_C_cours_standard"],
      "presence": {
        "lundi": true,
        "mardi": true,
        "mercredi": true,
        "jeudi": true,
        "vendredi": true
      },
      "archived": false,
      "salles": ["2"],
      "horaires": ["8h30 à 11h50", "11h50 à 12h35"]
    }
  }
}
```

**Champs**:
- **created_at/updated_at** (string): Timestamps ISO
- **semaine_folder** (string): Nom du dossier semaine
- **professeurs** (object): Dictionnaire par nom de professeur
  - **heures_par_jour** (float): Nombre d'heures travaillées par jour
  - **ecoles** (array[string]): Liste des clés d'écoles où il travaille
  - **presence** (object): Présence par jour
    - **lundi/vendredi** (boolean): true=présent, false=absent
  - **archived** (boolean): true si professeur supprimé de personnel.json
  - **salles** (array[string]): Numéros des salles/classes
  - **horaires** (array[string]): Créneaux horaires formatés

**Types de données**:
- **heures_par_jour**: float (heures décimales)
- **ecoles**: array[string] (clés techniques)
- **presence**: object avec clés string vers boolean
- **salles**: array[string] (numéros sous forme string)
- **horaires**: array[string] (textes formatés)

**Relations**:
- Synchronisé automatiquement avec `personnel.json`
- Calculé à partir de `horaires.json` et des fichiers Excel d'écoles
- Exporté vers `emargement.xlsx` et PDFs individuels

---

## Fichiers Excel

### matrix.xlsx - Données élèves principales
**Emplacement**: `semaine_X/matrix.xlsx`  
**Fréquence**: Importé en début de semaine, modifié lors d'assignations  
**Type**: Données source élèves  

**Colonnes principales** (107 colonnes total):
```
['Stagiaire', 'Niveau', 'Ecole', 'Classe', 'Prof', 'Animateur', 'Classe CI', 'Prof CI',
 'Type', 'Gr.', 'TO', 'Groupe', 'Pays', 'Urgence', 'Age', 'Allergie', 'Maladie', 'Sexe',
 'Niveau.1', 'Arrivée', 'Départ', 'Sem. Arrivée', 'Sem. Départ', 'NB Sem.',
 'Cours 1', 'Cours 1 Du', 'Cours 1 Au', 'Cours 1 Ecole',
 'Cours 2', 'Cours 2 Du', 'Cours 2 Au', 'Cours 2 Ecole',
 'Heb 1'...'Heb 5', 'Sup 1'...'Sup 4', 'Proforma', 'Solde', 'Notes', 'TTC',
 'Date Creation', 'Anciennete', 'Email', 'Opérateur', 'Année', 'Naissance',
 'Bic', 'Iban', 'Banque', 'PassportNum']
```

**Champs clés**:
- **Stagiaire** (string): Nom complet de l'élève
- **Niveau** (string): Niveau pédagogique assigné (A0, A1, B1, etc.)
- **Ecole** (string): École assignée (A, B, C/CS, etc.)
- **Classe** (string): Numéro de salle/classe
- **Prof/Animateur** (string): Noms des intervenants
- **Classe CI/Prof CI** (string): Classe intensive si applicable
- **Cours 1/2** (string): Type de cours ("Cours standard", "Cours intensifs")
- **Cours 1/2 Du/Au** (date): Dates d'arrivée/départ par cours

**Types de données**:
- **Stagiaire**: string (noms complets)
- **Niveau**: string enum (A0, A0/A0+, Pré-A1, etc.)
- **Ecole**: string enum (A, B, C/CS, C/CI, Morning, Premium/CS, Premium/CI)
- **Classe**: string (numéros de salle)
- **Dates**: datetime Excel (converties automatiquement)
- **Cours**: string ("Cours standard", "Cours intensifs", "Morning")

**Relations**:
- Source unique pour toutes les données élèves
- Colonnes ajoutées automatiquement: 'Niveau', 'Ecole', 'Classe', 'Prof', 'Animateur', 'Classe CI', 'Prof CI'
- Utilisé par tous les modules pour récupérer infos élèves
- Export vers fichiers écoles Excel

---

### [École].xlsx - Fichiers par école
**Emplacement**: `semaine_X/ecole_a.xlsx`, `semaine_X/ecole_b.xlsx`, etc.  
**Fréquence**: Générés vides, modifiés lors d'ajouts de classes  
**Type**: Données opérationnelles par école  

**Structure par école**:
```
Fichier: ecole_a.xlsx
├── Feuille: "08h15 à 11h30"
│   ├── Nom de la classe (string): numéro de salle
│   ├── Niveau (string): niveau pédagogique
│   ├── Intervenant (string): nom du professeur
│   ├── Animateur (string): nom de l'animateur
│   └── Liste des élèves (string): noms séparés par virgules

Fichier: ecole_b.xlsx
├── Feuille: "09h15 à 12h30"
│   └── [même structure]

Fichier: ECOLE_C_cours_standard.xlsx
├── Feuille: "8h30 à 11h50"
│   └── [même structure]

Fichier: ECOLE_C_cours_intensif.xlsx
├── Feuille: "11h50 à 12h35"
│   └── [même structure]
```

**Mapping fichiers ↔ écoles**:
```python
SCHOOL_FILE_MAPPING = {
    "ecole_a.xlsx": "ecole_a",
    "ecole_b.xlsx": "ecole_b",
    "ECOLE_C_cours_standard.xlsx": "ECOLE_C_cours_standard",
    "ECOLE_C_cours_intensif.xlsx": "ECOLE_C_cours_intensif",
    "MORNING.xlsx": "MORNING",
    "ECOLE_PREMIUM_cours_standard.xlsx": "ECOLE_PREMIUM_cours_standard",
    "ECOLE_PREMIUM_cours_intensifs.xlsx": "ECOLE_PREMIUM_cours_intensifs",
}
```

**Types de données**:
- **Nom de la classe**: string/float (numéro de salle)
- **Niveau**: string enum (A0, A1, B1, etc.)
- **Intervenant/Animateur**: string (noms du personnel)
- **Liste des élèves**: string (CSV de noms séparés par virgules)

**Relations**:
- Générés vides par `ecoles.py`
- Remplis automatiquement depuis `matrix.xlsx` via `fenetre_principale.py`
- Utilisés par `emargement.py` pour calculer les heures et écoles des professeurs
- Source pour génération des PDFs de listes de classes

---

## Relations Entre Fichiers

### Flux de données principal:
1. **matrix.xlsx** → Source élèves (import manuel)
2. **matrix.xlsx** → Remplit **[École].xlsx** (automatique)
3. **[École].xlsx** → Calcule **emargement.json** (automatique)
4. **personnel.json** → Synchronise **emargement.json** (automatique)
5. **horaires.json** → Calcule heures dans **emargement.json** (référence)

### Dépendances:
- **emargement.json** dépend de `personnel.json` + fichiers écoles + `horaires.json`
- Fichiers écoles dépendent de `matrix.xlsx`
- `personnel.json` mis à jour lors de modifications des classes

### Mise à jour automatique:
- Changement dans `personnel.json` → recacul de `emargement.json`
- Import de `matrix.xlsx` → régénération de tous les fichiers écoles
- Modification de classes → mise à jour de `personnel.json` et `emargement.json`

### Exports générés:
- **emargement.json** → `emargement.xlsx` (Excel formaté)
- **emargement.json** → `emargement_*.pdf` (PDFs individuels)
- Fichiers écoles → `listes_classes.pdf` (PDF classes)

---

## Fichiers Temporaires et Cache

### temp.py (dans dossiers semaine_X)
**Emplacement**: `semaine_X/temp.py`  
**Type**: Scripts utilitaires temporaires  
**Usage**: Renommage des feuilles Excel selon `horaires.json`

### __pycache__/ (dans tous les dossiers)
**Type**: Cache Python généré automatiquement

---

## Règles de validation et contraintes

### Contraintes d'intégrité:
- Noms dans `personnel.json` doivent être uniques
- Classes dans `personnel.json` doivent exister dans les fichiers écoles
- Écoles dans `emargement.json` doivent exister dans `horaires.json`
- Présence limitée à lundi-vendredi

### Formats attendus:
- Dates: format Excel (converties automatiquement)
- Heures: format "HhMM" dans `horaires.json`
- Classes: numéros (int/float convertis en string)
- Niveaux: enum prédéfini (A0, A1, B1, etc.)

### Synchronisation:
- `personnel.json` maître pour les noms de personnel
- `matrix.xlsx` maître pour les données élèves
- `horaires.json` maître pour les créneaux horaires
- `emargement.json` calculé automatiquement à partir des autres