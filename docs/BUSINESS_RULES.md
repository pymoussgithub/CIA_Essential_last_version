# Règles Métier - Application de Gestion Scolaire

Ce document décrit toutes les règles métier identifiées dans l'application : validations, calculs automatiques, contraintes et comportements automatiques.

---

## 1. Règles de Validation

### Unicité et Existence

**Règle : Unicité des noms de personnel**
- **Description** : Les noms des professeurs et animateurs doivent être uniques dans `personnel.json`
- **Implémentation** : Vérifié lors de l'ajout/modification dans `fenetre_prof.py`
- **Conséquence** : Refus de l'ajout si nom déjà existant

**Règle : Existence des écoles dans horaires.json**
- **Description** : Toute école référencée doit exister dans `horaires.json`
- **Implémentation** : Vérifié dans `emargement.py` lors du calcul des heures
- **Conséquence** : Erreur si école inconnue

**Règle : Existence des classes dans fichiers Excel**
- **Description** : Les classes assignées dans `personnel.json` doivent exister dans les fichiers écoles correspondants
- **Implémentation** : Vérifié lors de la synchronisation `emargement.json`
- **Conséquence** : Classes orphelines ignorées

**Règle : Unicité des classes par horaire/école**
- **Description** : Une classe ne peut pas exister deux fois dans la même école au même horaire
- **Implémentation** : `check_class_name_exists()` dans `classes_details.py`
- **Conséquence** : Refus de création si classe déjà existante

### Format et Contenu

**Règle : Format des horaires "HhMM"**
- **Description** : Les horaires doivent respecter le format "08h15", "11h30", etc.
- **Implémentation** : Fonction `_parse_time_to_minutes()` dans `emargement.py`
- **Conséquence** : Valeur 0 si format invalide

**Règle : Champs obligatoires pour classes**
- **Description** : Une classe doit avoir un nom et un niveau
- **Implémentation** : Validation dans `ajouter_classes.py`
- **Conséquence** : Refus de création si champs vides

**Règle : Format des noms d'utilisateurs**
- **Description** : Les noms d'utilisateurs ne peuvent pas contenir le caractère ":"
- **Implémentation** : Validation dans `main.py` lors de la création de compte
- **Conséquence** : Refus de création si caractère interdit

### Cohérence des Données

**Règle : Présence limitée à lundi-vendredi**
- **Description** : La présence n'est trackée que pour les 5 jours ouvrés
- **Implémentation** : Constantes `JOURS_KEYS` dans `emargement.py`
- **Conséquence** : Interface limitée à 5 boutons par professeur

**Règle : Niveaux pédagogiques prédéfinis**
- **Description** : Les niveaux sont limités à une liste prédéfinie (A0, A1, B1, etc.)
- **Implémentation** : Liste `NIVEAUX` dans `Assignation des Niveaux.py`
- **Conséquence** : Menu déroulant limité aux valeurs autorisées

---

## 2. Calculs Automatiques

### Calcul des Heures de Travail

**Règle : Calcul heures par créneau horaire**
```
Durée = Heure_fin - Heure_début (en minutes)
Heures = Durée / 60 (arrondi à 2 décimales)
```
- **Implémentation** : `_parse_horaire_duration()` dans `emargement.py`
- **Exemple** : "08h15 à 11h30" = 4.25 heures

**Règle : Somme des heures par professeur**
- **Description** : Total des heures = Somme de tous les créneaux horaires du professeur
- **Implémentation** : `calculate_professor_daily_hours()` dans `emargement.py`
- **Fallback** : Utilise `horaires.json` si parsing échoue

**Règle : Calcul des statistiques hebdomadaires**
```
Heures_réelles = Jours_présents × Heures_par_jour
Heures_théoriques = 5 × Heures_par_jour
Taux_présence = (Jours_présents / 5) × 100%
```
- **Implémentation** : `refresh_stats_row()` dans `emargement.py`

### Calculs des Métriques Élèves

**Règle : Comptage automatique des élèves**
```
Total_élèves = Nombre total dans matrix.xlsx
Sans_classe = Élèves avec champ "Classe" vide
Sans_niveau = Élèves avec champ "Niveau" vide
Avec_classe = Total - Sans_classe
```
- **Implémentation** : `analyze_matrix_file()` dans `fenetre_principale.py`
- **Affichage** : Compteurs dans l'interface principale

**Règle : Répartition par niveau**
- **Description** : Comptage automatique des élèves par niveau pédagogique
- **Implémentation** : `analyze_matrix_assignments()` dans `fenetre_principale.py`
- **Usage** : Statistiques et rapports

### Calculs des Présences

**Règle : Jours de présence par professeur**
```
Jours_présents = Nombre de jours où presence[jour] = true
Statut = "ARCHIVÉ" | "Complet" | "{Jours_présents}/5 jours"
```
- **Implémentation** : Calcul dans les exports Excel et PDF

---

## 3. Contraintes et Limitations

### Contraintes de Personnel

**Règle : Maximum 1 professeur par classe**
- **Description** : Une classe ne peut avoir qu'un seul professeur assigné
- **Implémentation** : Structure des fichiers Excel (colonne unique "Intervenant")
- **Conséquence** : Interface ne permet qu'un seul professeur par classe

**Règle : Maximum 1 animateur par classe**
- **Description** : Une classe ne peut avoir qu'un seul animateur assigné
- **Implémentation** : Structure des fichiers Excel (colonne unique "Animateur")
- **Conséquence** : Interface ne permet qu'un seul animateur par classe

### Contraintes d'Assignation

**Règle : Un élève = une seule école active**
- **Description** : Un élève ne peut être assigné qu'à une seule école à la fois
- **Implémentation** : Champ unique "Ecole" dans matrix.xlsx
- **Conséquence** : Interface d'assignation écrase les valeurs précédentes

**Règle : Un élève = une seule classe active**
- **Description** : Un élève ne peut être dans qu'une seule classe à la fois
- **Implémentation** : Champ unique "Classe" dans matrix.xlsx
- **Conséquence** : Réassignation automatique lors des changements

### Contraintes Techniques

**Règle : Limitation à 7 écoles**
- **Description** : Maximum 7 écoles supportées (A, B, C/CS, C/CI, Morning, Premium/CS, Premium/CI)
- **Implémentation** : Dictionnaire `SCHOOL_COLORS` limité
- **Conséquence** : Filtres d'école limités à ces 7 valeurs

**Règle : Maximum 5 jours de présence**
- **Description** : Le suivi de présence est limité aux jours ouvrés (lundi-vendredi)
- **Implémentation** : Constante `JOURS_KEYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi"]`
- **Conséquence** : Interface limitée à 5 boutons par professeur

### Contraintes de Format

**Règle : Noms de fichiers Excel limités à 31 caractères**
- **Description** : Les noms d'onglets Excel ne peuvent pas dépasser 31 caractères
- **Implémentation** : Tronquage automatique dans `ecoles.py`
- **Conséquence** : Noms d'horaires longs sont coupés

---

## 4. Comportements Automatiques

### Synchronisations Automatiques

**Règle : Synchronisation emargement ↔ personnel**
- **Déclencheur** : Modification de `personnel.json`
- **Action** : Recalcul automatique de `emargement.json`
- **Implémentation** : `get_or_create_emargement_data()` appelé automatiquement

**Règle : Archivage automatique des professeurs supprimés**
- **Déclencheur** : Suppression d'un professeur dans `personnel.json`
- **Action** : Marquage `archived: true` dans `emargement.json` (conservation historique)
- **Implémentation** : Comparaison automatique lors de la synchronisation

**Règle : Ajout automatique de nouveaux professeurs**
- **Déclencheur** : Ajout dans `personnel.json`
- **Action** : Création automatique d'entrée dans `emargement.json` avec présence par défaut
- **Implémentation** : Synchronisation bidirectionnelle

### Mise à Jour Automatique des Données

**Règle : Régénération automatique des fichiers écoles**
- **Déclencheur** : Import d'un nouveau `matrix.xlsx`
- **Action** : Recréation complète de tous les fichiers Excel d'écoles
- **Implémentation** : `update_school_files_with_assignments()` dans `fenetre_principale.py`

**Règle : Nettoyage automatique des références**
- **Déclencheur** : Suppression d'une classe
- **Action** : Suppression automatique des références dans `personnel.json`
- **Implémentation** : `update_personnel_after_class_deletion()`

**Règle : Mise à jour automatique de matrix.xlsx**
- **Déclencheur** : Modification d'une classe (ajout/suppression élève)
- **Action** : Synchronisation automatique avec `matrix.xlsx`
- **Implémentation** : `update_matrix_after_class_deletion()`

### Comportements d'Interface Automatiques

**Règle : Sauvegarde automatique des préférences**
- **Déclencheur** : Changement de filtres d'école
- **Action** : Sauvegarde immédiate dans `user_preferences.json`
- **Implémentation** : Appelé automatiquement lors des changements

**Règle : Sauvegarde automatique de la position scroll**
- **Déclencheur** : Changement de semaine
- **Action** : Mémorisation automatique de la position de défilement
- **Implémentation** : `save_dashboard_scroll_position()` / `restore_dashboard_scroll_position()`

**Règle : Surveillance automatique des modifications**
- **Déclencheur** : Timer toutes les 2 secondes
- **Action** : Vérification des changements dans `matrix.xlsx` et mise à jour des compteurs
- **Implémentation** : `matrix_watch_job` dans `fenetre_principale.py`

### Exports Automatiques

**Règle : Génération automatique des PDFs**
- **Déclencheur** : Clic sur boutons d'export dans émargement
- **Action** : Création automatique des PDFs individuels et groupés
- **Implémentation** : `generate_professor_pdf()` et boutons d'action

**Règle : Export automatique Excel**
- **Déclencheur** : Clic sur "Export Excel" dans émargement
- **Action** : Génération automatique de `emargement.xlsx` avec formatage
- **Implémentation** : `export_emargement_to_excel()`

### Migrations Automatiques

**Règle : Migration automatique du format personnel.json**
- **Déclencheur** : Chargement de `personnel.json`
- **Action** : Conversion automatique ancien format (liste) vers nouveau (dict avec classes)
- **Implémentation** : `_migrate_data_format()` dans `fenetre_prof.py`

**Règle : Ajout automatique de colonnes dans matrix.xlsx**
- **Déclencheur** : Import de matrix.xlsx
- **Action** : Ajout automatique des colonnes 'Niveau', 'Ecole', 'Classe', 'Prof', 'Animateur', 'Classe CI', 'Prof CI'
- **Implémentation** : `_augment_matrix_file()` dans `fenetre_principale.py`

---

## Règles Métier par Module

### Module Authentification (main.py)
- **Validation** : Noms d'utilisateurs sans ":"
- **Comportement** : Pré-remplissage du dernier utilisateur connecté
- **Calcul** : Hashage SHA-256 automatique des mots de passe

### Module Navigation (fenetre_principale.py)
- **Validation** : Existence de matrix.xlsx et colonnes requises
- **Comportement** : Surveillance automatique des modifications
- **Calcul** : Comptage automatique des élèves (total, sans classe, sans niveau)

### Module Personnel (fenetre_prof.py)
- **Validation** : Noms uniques, champs non vides
- **Comportement** : Migration automatique de format de données
- **Contrainte** : Maximum 1 professeur et 1 animateur par classe

### Module Classes (classes_details.py, ajouter_classes.py)
- **Validation** : Unicité classe/horaire/école, existence des écoles
- **Comportement** : Synchronisation automatique avec matrix.xlsx
- **Calcul** : Comptage automatique des élèves par classe

### Module Émargement (emargement.py)
- **Validation** : Existence écoles dans horaires.json
- **Calcul** : Heures automatiques, statistiques présence
- **Comportement** : Synchronisation automatique avec personnel.json
- **Contrainte** : Présence limitée à 5 jours ouvrés

### Module Rapports (generate_list.py, Assignation des Niveaux.py)
- **Validation** : Existence des fichiers requis
- **Calcul** : Analyse automatique des classes et élèves
- **Comportement** : Génération automatique des PDFs avec formatage

---

## Exceptions et Gestion d'Erreurs

**Règle : Gestion gracieuse des fichiers manquants**
- **Description** : L'application continue de fonctionner même si certains fichiers sont absents
- **Implémentation** : Vérifications `if os.path.exists()` partout
- **Conséquence** : Messages d'erreur informatifs plutôt que crashes

**Règle : Fallback sur horaires.json**
- **Description** : Si le parsing des horaires échoue, utilisation de horaires.json comme fallback
- **Implémentation** : Dans `calculate_professor_daily_hours()`
- **Conséquence** : Robustesse face aux formats horaires invalides

**Règle : Valeurs par défaut pour données manquantes**
- **Description** : Utilisation de valeurs par défaut quand des données sont absentes
- **Implémentation** : `return {name: {'niveau': '', 'age': 'N/A', 'ci': False} for name in student_names}`
- **Conséquence** : L'application reste fonctionnelle même avec des données incomplètes

---

## Évolution des Règles Métier

### Règles Souples (modifiables)
- Liste des niveaux pédagogiques (dans Assignation des Niveaux.py)
- Configuration des horaires par école (horaires.json)
- Couleurs des écoles (SCHOOL_COLORS)
- Formats de noms de fichiers

### Règles Rigides (structurelles)
- Unicité des noms de personnel
- Format des horaires "HhMM"
- Structure des fichiers JSON
- Maximum 5 jours de présence

Ces règles métier assurent la cohérence et l'intégrité des données tout en permettant la flexibilité nécessaire pour l'adaptation aux besoins pédagogiques.