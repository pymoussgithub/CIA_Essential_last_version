# Contexte de l'Application de Gestion Scolaire

Ce document décrit en langage naturel ce que fait chaque fichier, chaque fonction principale et chaque bouton/élément d'interface visible dans l'application.

## Vue d'ensemble de l'application

Il s'agit d'une application de gestion d'école de langues qui permet :
- D'organiser les classes par semaine et par école
- De gérer les professeurs et animateurs
- De suivre les présences et calculer les heures
- De générer des rapports et listes PDF
- D'assigner des niveaux pédagogiques aux élèves

L'application fonctionne avec des fichiers Excel par école et un fichier matrix central pour les données des élèves.

---

## Description des fichiers

### main.py - Système d'authentification
Le fichier principal qui gère la connexion à l'application. Il affiche un écran de splash avec le logo, puis une fenêtre de login où l'utilisateur entre son nom d'utilisateur et mot de passe. Après connexion réussie, il ouvre la fenêtre principale de l'application. Il gère aussi la création de nouveaux comptes utilisateur avec validation par mot de passe administrateur.

### fenetre_principale.py - Interface principale et navigation
Le cœur de l'application. C'est la grande fenêtre qui s'ouvre après la connexion. Elle est divisée en deux colonnes :
- À gauche : un menu vertical avec les 9 boutons "Semaine 1" à "Semaine 9"
- À droite : un tableau de bord qui affiche les écoles de la semaine sélectionnée

Chaque école est représentée par une section colorée avec des boutons d'action. Le haut de la fenêtre montre des compteurs (total d'élèves, élèves sans classe, élèves sans niveau).

### fenetre_prof.py - Gestion du personnel
Une fenêtre popup qui s'ouvre quand on clique sur "Professeurs" ou "Animateurs" dans le menu d'actions. Elle permet d'ajouter, modifier ou supprimer des professeurs ou animateurs pour une semaine donnée. Elle affiche une liste des membres du personnel avec des boutons d'action pour chaque personne.

### classes_details.py - Gestion détaillée des classes
La fenêtre qui s'ouvre quand on clique sur le bouton détails d'une école ou sur "+ Classe". Elle montre tous les détails d'une classe : liste des élèves, professeur, horaires, niveau. On peut y ajouter ou supprimer des élèves de la classe, et voir toutes les informations de la classe.

### ajouter_classes.py - Création de nouvelles classes
Une petite fenêtre popup qui apparaît quand on clique sur "+ Classe". Elle contient un formulaire simple avec deux champs : le numéro de la salle et le niveau de la classe. Après validation, elle crée la nouvelle classe dans le fichier Excel de l'école appropriée.

### ecoles.py - Génération des fichiers écoles
Un script utilitaire qui crée les 5 fichiers Excel vides pour les différentes écoles (École C standard, École C intensif, Morning, Premium standard, Premium intensif). Chaque fichier a une structure prédéfinie avec des colonnes pour les classes, niveaux, intervenants, etc.

### emargement.py - Suivi des présences professeurs
Une grande fenêtre qui s'ouvre quand on clique sur "Émargement" dans le menu d'actions. Elle affiche tous les professeurs de la semaine sous forme de cartes, avec pour chaque professeur des boutons pour chaque jour de la semaine (Lundi à Vendredi). On peut cliquer sur ces boutons pour marquer la présence ou absence. En bas, il y a des boutons pour exporter en Excel ou générer des PDFs individuels.

### generate_list.py - Génération des listes PDF
Le système qui crée les listes de classes en PDF. Quand on clique sur "Listes" dans le menu d'actions, il analyse tous les fichiers Excel des écoles, récupère les informations des élèves depuis le fichier matrix, et génère un PDF avec une page par classe contenant tous les détails (élèves, horaires, professeur, etc.).

### Assignation des Niveaux.py - Interface d'assignation pédagogique
Une application complète qui s'ouvre quand on clique sur "Élèves" dans le menu d'actions. C'est un grand tableau interactif qui affiche tous les élèves avec leurs informations actuelles. On peut filtrer par âge, niveau, ou statut CI (Cours Intensif). L'interface permet d'assigner ou modifier les niveaux pédagogiques des élèves directement dans le tableau.

---

## Fonctions principales par fichier

### main.py
- `hash_password()` : Transforme un mot de passe en code secret (hash) pour le stocker en sécurité
- `load_users()` : Charge la liste des utilisateurs depuis le fichier users.json
- `save_users()` : Enregistre les utilisateurs dans users.json
- `show_splash()` : Affiche l'écran d'accueil avec le logo pendant 2 secondes
- `LoginApp.__init__()` : Crée la fenêtre de connexion avec les champs utilisateur/mot de passe
- `open_create_account_dialog()` : Ouvre une popup pour créer un nouveau compte utilisateur
- `check_login()` : Vérifie si le nom d'utilisateur et mot de passe sont corrects
- `fade_in()` : Animation qui fait apparaître progressivement la fenêtre de connexion

### fenetre_principale.py
- `open_main_window()` : Crée et affiche la fenêtre principale après connexion réussie
- `open_actions_menu()` : Affiche le menu déroulant avec les 7 options d'actions
- `handle_action()` : Traite le clic sur une option du menu d'actions
- `_augment_matrix_file()` : Ajoute des colonnes supplémentaires au fichier matrix.xlsx
- `analyze_school_classes()` : Analyse tous les fichiers Excel des écoles pour extraire les classes
- `analyze_matrix_assignments()` : Lit le fichier matrix pour connaître les assignations des élèves
- `analyze_matrix_file()` : Analyse les statistiques des élèves (total, sans classe, etc.)
- `clear_all_school_files()` : Vide toutes les classes de tous les fichiers écoles
- `update_school_files_with_assignments()` : Met à jour les fichiers écoles avec les élèves assignés
- `show_students_without_assignment()` : Affiche une popup avec les élèves sans classe ou niveau
- `show_loading_popup()` : Affiche une fenêtre de chargement avec message
- `save_dashboard_scroll_position()` / `restore_dashboard_scroll_position()` : Mémorise la position de défilement

### fenetre_prof.py
- `PersonnelManager.__init__()` : Crée la fenêtre de gestion du personnel (professeurs ou animateurs)
- `_build_ui_structure()` : Construit l'interface vide (cadres, boutons) avant de charger les données
- `_late_initialization()` : Charge les données et rafraîchit l'affichage après l'ouverture
- `_load_data()` : Charge la liste du personnel depuis personnel.json
- `_migrate_data_format()` : Convertit l'ancien format de données vers le nouveau
- `_save_data()` : Enregistre les modifications dans personnel.json
- `_refresh_list()` : Met à jour l'affichage de la liste du personnel
- `_add_person()` : Ajoute une nouvelle personne au personnel
- `_edit_person()` : Modifie les informations d'une personne existante
- `_delete_person()` : Supprime une personne du personnel
- `_search_changed()` : Filtre la liste selon le texte saisi dans la barre de recherche

### classes_details.py
- `check_class_name_exists()` : Vérifie si une classe avec ce nom existe déjà dans cette école/horaire
- `load_personnel_lists()` : Charge les listes de professeurs et animateurs
- `open_classe_details()` : Ouvre la fenêtre détaillée d'une classe spécifique
- `show_loading_window_for_deletion()` : Affiche une fenêtre de chargement pendant la suppression
- `delete_class_from_excel()` : Supprime une classe des fichiers Excel
- `confirm_delete_class()` : Affiche une confirmation avant suppression de classe
- `update_matrix_after_class_deletion()` : Met à jour matrix.xlsx après suppression
- `update_personnel_after_class_deletion()` : Nettoie les références dans personnel.json

### ajouter_classes.py
- `open_add_class_dialog()` : Ouvre la popup pour ajouter une nouvelle classe
- `save_class()` : Valide et enregistre la nouvelle classe dans le fichier Excel approprié

### ecoles.py
- `generate_individual_school_files()` : Crée les 5 fichiers Excel vides pour les écoles

### emargement.py
- `open_emargement_window()` : Ouvre la fenêtre d'émargement pour une semaine donnée
- `calculate_professor_daily_hours()` : Calcule les heures de travail d'un professeur
- `find_professor_schools()` : Détermine dans quelles écoles travaille un professeur
- `find_professor_classes_info()` : Trouve les classes et horaires d'un professeur
- `load_emargement_data()` / `save_emargement_data()` : Charge/sauvegarde les données d'émargement
- `get_or_create_emargement_data()` : Initialise ou récupère les données d'émargement
- `export_emargement_to_excel()` : Crée un fichier Excel avec toutes les présences
- `generate_professor_pdf()` : Crée un PDF individuel pour un professeur
- `toggle_presence()` : Change le statut présence/absence d'un professeur pour un jour
- `refresh_stats_row()` : Recalcule et met à jour les statistiques d'un professeur
- `build_rows()` : Construit l'affichage des cartes professeurs

### generate_list.py
- `get_students_info_from_matrix()` : Récupère les dates et infos des élèves depuis matrix
- `analyze_school_classes_filtered()` : Analyse les classes selon les filtres d'écoles
- `clean_horaire_name()` : Nettoie le nom des feuilles horaires
- `generate_pdf_from_classes()` : Crée le PDF avec une page par classe
- `generate_pdf_lists()` : Fonction principale de génération des listes PDF
- `show_school_selection_dialog()` : Affiche la popup de sélection des écoles
- `show_lists_generation_dialog()` : Affiche la confirmation de génération
- `wrap_text()` : Coupe intelligemment le texte pour tenir dans les cellules PDF

### Assignation des Niveaux.py
- `AppPedagogique.__init__()` : Crée l'interface principale d'assignation des niveaux
- `load_students_data()` : Charge les données des élèves depuis matrix.xlsx
- `create_main_table()` : Crée le grand tableau interactif des élèves
- `apply_filters()` : Applique les filtres (niveau, âge, CI) sur l'affichage
- `save_assignments()` : Enregistre les modifications de niveaux dans matrix.xlsx
- `show_import_success_dialog()` : Affiche le succès d'import des élèves
- `open_add_student_dialog()` / `open_remove_student_dialog()` : Gestion ajout/suppression élèves

---

## Éléments d'interface visibles (boutons, champs, menus)

### Fenêtre de connexion (main.py)
- **Champ "Nom d'utilisateur"** : Zone de texte pour saisir le nom d'utilisateur
- **Champ "Mot de passe"** : Zone de texte masquée pour le mot de passe
- **Case "Se souvenir du nom d'utilisateur"** : Case à cocher pour mémoriser le nom
- **Bouton "Connexion"** : Bouton principal bleu qui valide la connexion
- **Menu "Comptes" > "Créer un compte"** : Option menu pour créer un nouveau compte
- **Bouton "Créer"** (dans popup création compte) : Valide la création du nouveau compte
- **Bouton "Annuler"** (dans popup création compte) : Annule la création

### Fenêtre principale (fenetre_principale.py)
- **9 boutons "Semaine 1" à "Semaine 9"** : Dans la colonne gauche, permettent de changer de semaine
- **Logo** : Image en haut de la colonne gauche
- **Titre "Semaines"** : Texte au-dessus des boutons de semaine
- **Compteurs header** : "Total", "Sans Cl.", "Sans Niv." - boutons colorés en haut à droite
- **Menu d'actions** : Bouton invisible qui déclenche le menu déroulant (7 options)
- **Bouton "+ Classe"** : Pour chaque école, bouton pour ajouter une nouvelle classe
- **Bouton détails** : Pour chaque école, bouton pour voir les détails des classes
- **Filtres écoles** : Cases à cocher pour chaque type d'école (A, B, C/CS, etc.)

### Menu d'actions déroulant (fenetre_principale.py)
- **"Importer fichier matrix"** : Importe un nouveau fichier matrix.xlsx
- **"Ouvrir fichier matrix"** : Ouvre le fichier matrix actuel dans l'explorateur
- **"Élèves"** : Ouvre l'interface d'assignation des niveaux pédagogiques
- **"Professeurs"** : Ouvre la gestion des professeurs
- **"Animateurs"** : Ouvre la gestion des animateurs
- **"Listes"** : Lance la génération des listes PDF
- **"Émargement"** : Ouvre l'interface de suivi des présences

### Fenêtre gestion personnel (fenetre_prof.py)
- **Champ de recherche** : Zone de texte pour filtrer la liste du personnel
- **Bouton "+"** : Ajoute un nouveau membre du personnel
- **Bouton "Modifier"** : Pour chaque personne, bouton pour éditer ses informations
- **Bouton "Supprimer"** : Pour chaque personne, bouton rouge pour la supprimer
- **Bouton "Fermer"** : Ferme la fenêtre

### Fenêtre détails classe (classes_details.py)
- **Liste des élèves** : Tableau montrant tous les élèves de la classe
- **Bouton "Ajouter élève"** : Ajoute un élève à la classe
- **Bouton "Supprimer élève"** : Enlève un élève de la classe (pour chaque élève)
- **Informations classe** : Affiche le nom, niveau, professeur, horaires
- **Bouton "Fermer"** : Ferme la fenêtre

### Popup ajout classe (ajouter_classes.py)
- **Champ "NUMERO DE LA SALLE"** : Zone de texte pour le nom de la classe
- **Menu "NIVEAU"** : Liste déroulante avec les niveaux pédagogiques
- **Bouton "Créer la classe"** : Valide la création de la nouvelle classe

### Fenêtre émargement (emargement.py)
- **5 boutons par professeur** : Un pour chaque jour (Lun, Mar, Mer, Jeu, Ven)
- **Carte statistiques** : Pour chaque professeur, affiche heures/jour, présence, heures effectuées
- **Bouton "PDF"** : Pour chaque professeur, génère son PDF individuel
- **Bouton "↻ Actualiser"** : En bas, rafraîchit les données
- **Bouton "📊 Export Excel"** : Exporte toutes les présences en Excel
- **Bouton "📄 Tous les PDF"** : Génère les PDFs pour tous les professeurs
- **Bouton "✕ Fermer"** : Ferme la fenêtre

### Interface assignation niveaux (Assignation des Niveaux.py)
- **Tableau principal** : Grand tableau avec tous les élèves et leurs informations
- **Filtres niveau** : Cases à cocher pour chaque niveau pédagogique
- **Filtres âge** : Cases à cocher "3-7", "8-11", "12-17+"
- **Filtres CI** : Cases "Avec CI", "Sans CI"
- **Filtre "Sans niveau"** : Case pour montrer seulement les élèves sans niveau
- **Bouton "Sauvegarder"** : Enregistre les modifications dans matrix.xlsx
- **Bouton "Importer élèves"** : Importe des élèves depuis un fichier
- **Bouton "Ajouter élève"** : Ajoute manuellement un élève
- **Bouton "Supprimer élève"** : Supprime un élève sélectionné

### Popups de confirmation et messages
- **Bouton "Oui" / "Non"** : Dans les boîtes de dialogue de confirmation
- **Bouton "OK"** : Dans les messages d'information
- **Bouton "Voir listes"** : Dans la popup de succès de génération PDF
- **Bouton "Exporter"** : Pour sauvegarder le PDF ailleurs
- **Bouton "Fermer"** : Ferme les popups de succès

---

## Fichiers de données et configuration

### users.json
Stocke les comptes utilisateurs avec mots de passe hashés

### semaines.json
Configuration des semaines disponibles

### user_preferences.json
Préférences utilisateur (filtres écoles, etc.)

### remember.txt
Mémorise le dernier nom d'utilisateur connecté

### personnel.json (par semaine)
Liste des professeurs et animateurs pour chaque semaine

### emargement.json (par semaine)
Données de présence/absence des professeurs

### matrix.xlsx (par semaine)
Fichier principal avec tous les élèves et leurs informations

### [Nom_école].xlsx (par semaine)
Fichiers Excel pour chaque école contenant les classes

---

## Flux de travail typique

1. **Connexion** : Utilisateur se connecte via main.py
2. **Navigation** : Choisit une semaine dans fenetre_principale.py
3. **Organisation** : Importe matrix.xlsx et organise les classes
4. **Gestion** : Ajoute professeurs, animateurs, crée des classes
5. **Assignation** : Assigne les niveaux pédagogiques aux élèves
6. **Émargement** : Suit les présences et génère les rapports
7. **Rapports** : Génère les listes PDF finales

Cette structure permet de gérer complètement une école de langues de la planification à la génération des documents administratifs.