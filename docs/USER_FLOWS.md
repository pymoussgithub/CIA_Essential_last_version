# Flux Utilisateurs - Application de Gestion Scolaire

Ce document décrit les flux utilisateurs principaux pour chaque module de l'application.

---

## Module 1: Navigation & Layout (fenetre_principale.py)

### Flux Principal: Navigation et Gestion de Semaine

**Point d'entrée**: Lancement de l'application après connexion réussie (main.py → open_main_window)

**Étape 1: Initialisation de l'interface**
- **Action utilisateur**: Application démarre automatiquement
- **Arrière-plan**:
  - Chargement des préférences utilisateur (user_preferences.json)
  - Chargement du logo et configuration de la fenêtre
  - Initialisation des filtres d'écoles avec valeurs par défaut
  - Calcul et affichage des dimensions d'écran optimisées

**Étape 2: Sélection de semaine**
- **Action utilisateur**: Clic sur un bouton "Semaine X" (1-9) dans la colonne gauche
- **Arrière-plan**:
  - Vérification de l'existence du dossier semaine_X
  - Chargement des données de la semaine sélectionnée
  - Analyse automatique des fichiers Excel des écoles
  - Calcul des statistiques élèves (total, sans classe, sans niveau)
  - Restauration de la position de scroll sauvegardée
  - Mise à jour des compteurs dans le header

**Étape 3: Navigation dans le dashboard**
- **Action utilisateur**: Utilisation des filtres d'écoles (cases à cocher)
- **Arrière-plan**:
  - Filtrage en temps réel des écoles affichées
  - Sauvegarde automatique des préférences utilisateur
  - Recalcul des statistiques visibles

**Étape 4: Actions sur les écoles**
- **Action utilisateur**: Clic sur menu d'actions (bouton invisible) → choix d'une action
- **Arrière-plan**:
  - Animation d'ouverture du menu déroulant
  - Redirection vers le module approprié selon l'action choisie

**Point de sortie**: Clic sur bouton de menu d'actions → redirection vers sous-module, OU fermeture de l'application

---

## Module 2: Gestion du Personnel (fenetre_prof.py)

### Flux Principal: Administration du Personnel

**Point d'entrée**: Depuis fenêtre principale → Menu "Professeurs" ou "Animateurs"

**Étape 1: Ouverture de l'interface**
- **Action utilisateur**: Sélection "Professeurs" ou "Animateurs" dans le menu d'actions
- **Arrière-plan**:
  - Chargement de personnel.json pour la semaine sélectionnée
  - Migration automatique du format de données si nécessaire
  - Comptage du nombre de personnes par type
  - Initialisation de l'interface avec liste vide

**Étape 2: Chargement différé des données**
- **Action utilisateur**: Interface s'affiche (pas d'action immédiate requise)
- **Arrière-plan**:
  - Chargement effectif des données après 100ms (optimisation performance)
  - Rafraîchissement automatique de la liste du personnel
  - Mise à jour des compteurs et statistiques

**Étape 3: Recherche et filtrage**
- **Action utilisateur**: Saisie dans le champ de recherche en haut
- **Arrière-plan**:
  - Filtrage en temps réel de la liste selon le texte saisi
  - Mise à jour automatique de l'affichage
  - Conservation des actions disponibles sur chaque élément

**Étape 4: Ajout d'une personne**
- **Action utilisateur**: Clic sur bouton "+" en haut à droite
- **Arrière-plan**:
  - Ouverture d'une popup de saisie
  - Validation en temps réel (unicité du nom, champ non vide)
  - Sauvegarde dans personnel.json
  - Synchronisation automatique avec emargement.json (ajout avec présence par défaut)

**Étape 5: Modification d'une personne**
- **Action utilisateur**: Clic sur bouton "Modifier" d'une personne dans la liste
- **Arrière-plan**:
  - Ouverture popup pré-remplie avec données actuelles
  - Validation des modifications (unicité, format)
  - Mise à jour dans personnel.json
  - Synchronisation avec emargement.json

**Étape 6: Suppression d'une personne**
- **Action utilisateur**: Clic sur bouton "Supprimer" (rouge) d'une personne
- **Arrière-plan**:
  - Confirmation par boîte de dialogue
  - Suppression physique de personnel.json
  - Archivage automatique dans emargement.json (préservation historique)
  - Recalcul automatique des heures et statistiques

**Point de sortie**: Clic sur "Fermer" → sauvegarde automatique et retour à la fenêtre principale

---

## Module 3: Gestion des Classes & Écoles

### Flux Principal: Gestion d'une Classe Existante

**Point d'entrée**: Depuis fenêtre principale → Clic sur bouton détails d'une école

**Étape 1: Sélection d'une école et classe**
- **Action utilisateur**: Clic sur bouton détails d'une école colorée
- **Arrière-plan**:
  - Analyse du fichier Excel de l'école sélectionnée
  - Extraction de toutes les classes disponibles pour cette école
  - Affichage en liste avec informations résumées

**Étape 2: Consultation des détails d'une classe**
- **Action utilisateur**: Sélection d'une classe dans la liste
- **Arrière-plan**:
  - Lecture détaillée de la classe dans le fichier Excel
  - Extraction des élèves, professeur, animateur, horaires
  - Calcul automatique du nombre d'élèves
  - Affichage formaté avec sections organisées

**Étape 3: Modification du professeur/animateur**
- **Action utilisateur**: Clic sur bouton "Changer intervenant"
- **Arrière-plan**:
  - Liste déroulante avec personnel disponible depuis personnel.json
  - Validation de l'unicité (un intervenant = une classe)
  - Mise à jour dans le fichier Excel de l'école
  - Synchronisation automatique avec personnel.json
  - Recalcul automatique des heures dans emargement.json

**Étape 4: Gestion des élèves**
- **Action utilisateur**: Clic sur "Ajouter élève" ou "Supprimer élève"
- **Arrière-plan**:
  - Pour ajout: liste des élèves disponibles dans matrix.xlsx
  - Pour suppression: confirmation avec impact sur statistiques
  - Mise à jour du fichier Excel de l'école
  - Synchronisation automatique avec matrix.xlsx (champ Classe)
  - Recalcul des statistiques élèves (compteurs header)

**Étape 5: Modification du nom de classe**
- **Action utilisateur**: Bouton "Renommer la classe"
- **Arrière-plan**:
  - Saisie du nouveau nom avec validation unicité
  - Mise à jour dans le fichier Excel de l'école
  - Synchronisation avec personnel.json (références des intervenants)
  - Recalcul automatique de emargement.json

### Flux Secondaire: Création d'une Nouvelle Classe

**Point d'entrée**: Depuis fenêtre principale → Clic sur "+ Classe" d'une école

**Étape 1: Saisie des informations**
- **Action utilisateur**: Remplissage du formulaire (nom salle + niveau)
- **Arrière-plan**:
  - Validation en temps réel (champs obligatoires, unicité nom/horaire)
  - Vérification de l'existence de l'école dans horaires.json
  - Préparation de la structure de données

**Étape 2: Validation et création**
- **Action utilisateur**: Clic sur "Créer la classe"
- **Arrière-plan**:
  - Insertion dans le fichier Excel de l'école approprié
  - Création de l'onglet horaire si nécessaire
  - Structure vide prête pour ajout d'élèves
  - Mise à jour automatique du dashboard principal

**Point de sortie**: Validation réussie → retour au dashboard, OU annulation → retour sans modification

---

## Module 4: Émargement & Présences (emargement.py)

### Flux Principal: Suivi des Présences

**Point d'entrée**: Depuis fenêtre principale → Menu "Émargement"

**Étape 1: Chargement des données**
- **Action utilisateur**: Sélection "Émargement" dans le menu d'actions
- **Arrière-plan**:
  - Synchronisation automatique avec personnel.json
  - Calcul automatique des heures pour chaque professeur
  - Archivage automatique des professeurs supprimés
  - Tri par statut (actifs d'abord, archivés ensuite)

**Étape 2: Consultation des présences**
- **Action utilisateur**: Défilement dans la liste des professeurs
- **Arrière-plan**:
  - Affichage des cartes colorées par école
  - Statistiques en temps réel (heures/jour, jours présents, heures effectuées)
  - Boutons de présence colorés (vert=présent, rouge=absent)

**Étape 3: Modification des présences**
- **Action utilisateur**: Clic sur un bouton jour (Lun, Mar, Mer, Jeu, Ven)
- **Arrière-plan**:
  - Basculement présence/absence pour ce jour
  - Recalcul automatique des statistiques (jours présents, heures effectuées)
  - Sauvegarde automatique dans emargement.json
  - Mise à jour des couleurs et compteurs en temps réel

**Étape 4: Actualisation des données**
- **Action utilisateur**: Clic sur bouton "↻ Actualiser"
- **Arrière-plan**:
  - Resynchronisation complète avec personnel.json
  - Recalcul de toutes les heures et écoles
  - Rafraîchissement de l'interface avec données à jour

**Étape 5: Export Excel**
- **Action utilisateur**: Clic sur "📊 Export Excel"
- **Arrière-plan**:
  - Génération automatique de emargement.xlsx
  - Formatage avec couleurs, bordures, statistiques
  - Tri par statut (actifs en premier)
  - Ouverture automatique du fichier généré

**Étape 6: Génération PDFs**
- **Action utilisateur**: Clic sur "📄 Tous les PDF" ou bouton PDF individuel
- **Arrière-plan**:
  - Pour PDFs groupés: génération de tous les professeurs actifs
  - Pour PDF individuel: génération du professeur sélectionné
  - Utilisation de reportlab pour mise en page professionnelle
  - Ouverture automatique du dossier contenant les PDFs

**Point de sortie**: Clic sur "✕ Fermer" → sauvegarde automatique et retour à la fenêtre principale

---

## Module 5: Rapports & Documents

### Flux Principal: Génération de Listes PDF

**Point d'entrée**: Depuis fenêtre principale → Menu "Listes"

**Étape 1: Sélection des écoles**
- **Action utilisateur**: Clic sur "Listes" dans le menu d'actions
- **Arrière-plan**:
  - Analyse automatique de toutes les écoles disponibles
  - Vérification de la présence de données dans chaque école
  - Affichage de la popup de sélection avec écoles actives

**Étape 2: Configuration de la génération**
- **Action utilisateur**: Cases à cocher pour sélectionner les écoles souhaitées
- **Arrière-plan**:
  - Validation que au moins une école est sélectionnée
  - Préparation de la liste des écoles à traiter
  - Calcul du nombre total de classes à générer

**Étape 3: Génération des PDFs**
- **Action utilisateur**: Clic sur "Générer" dans la popup
- **Arrière-plan**:
  - Analyse de tous les fichiers Excel des écoles sélectionnées
  - Extraction des données élèves depuis matrix.xlsx
  - Calcul automatique des informations manquantes (dates CI, etc.)
  - Génération d'une page PDF par classe avec mise en page formatée

**Étape 4: Consultation des résultats**
- **Action utilisateur**: Clic sur boutons "Voir listes" ou "Exporter"
- **Arrière-plan**:
  - Ouverture automatique du PDF dans le navigateur
  - Option d'export vers un autre dossier
  - Affichage des statistiques de génération (classes, élèves)

### Flux Secondaire: Assignation des Niveaux

**Point d'entrée**: Depuis fenêtre principale → Menu "Élèves"

**Étape 1: Chargement des données élèves**
- **Action utilisateur**: Sélection "Élèves" dans le menu d'actions
- **Arrière-plan**:
  - Lecture complète de matrix.xlsx
  - Comptage des élèves par niveau, âge, statut CI
  - Initialisation du tableau interactif

**Étape 2: Filtrage et navigation**
- **Action utilisateur**: Utilisation des filtres (niveau, âge, CI) et cases "Sans niveau"
- **Arrière-plan**:
  - Filtrage en temps réel du tableau
  - Mise à jour des compteurs visibles
  - Conservation de la position de scroll

**Étape 3: Assignation des niveaux**
- **Action utilisateur**: Double-clic sur une cellule niveau ou sélection dans la liste
- **Arrière-plan**:
  - Validation du niveau sélectionné (liste prédéfinie)
  - Mise à jour en temps réel dans le tableau
  - Marquage visuel des modifications non sauvegardées

**Étape 4: Sauvegarde des modifications**
- **Action utilisateur**: Clic sur bouton "Sauvegarder"
- **Arrière-plan**:
  - Écriture en masse dans matrix.xlsx
  - Mise à jour des colonnes niveau pour tous les élèves modifiés
  - Recalcul automatique des statistiques dans la fenêtre principale

**Point de sortie**: Sauvegarde réussie → retour à la fenêtre principale avec données actualisées

---

## Flux Transversaux

### Gestion des Erreurs
**À travers tous les modules**:
- **Détection**: Erreur de fichier manquant ou corrompu
- **Arrière-plan**: Messages informatifs plutôt que crash
- **Récupération**: Continuation avec données par défaut ou mode dégradé

### Synchronisation Automatique
**Déclencheur**: Modification dans un module affectant les autres
- **Personnel modifié** → Recalcul automatique de emargement.json
- **Classe modifiée** → Synchronisation avec matrix.xlsx
- **Matrix importé** → Régénération complète des fichiers écoles

### Persistance des Préférences
**Déclencheur**: Tout changement de configuration utilisateur
- **Filtres écoles** → Sauvegarde automatique dans user_preferences.json
- **Position scroll** → Mémorisation par semaine
- **Taille fenêtre** → Adaptation automatique

---

## Points d'Intégration Entre Modules

### Depuis Navigation Principale
- **Menu d'actions** → Redirection vers module approprié
- **Compteurs header** → Mise à jour automatique après modifications
- **Filtres écoles** → Impact visuel immédiat sur tous les affichages

### Synchronisation Inter-Modules
- **Personnel** ↔ **Émargement** : Modification d'un professeur impacte ses heures
- **Classes** ↔ **Matrix** : Changement d'élève dans classe met à jour matrix.xlsx
- **Classes** ↔ **Personnel** : Assignation intervenant synchronise personnel.json
- **Rapports** ↔ **Tous modules** : Utilise les données de tous les autres modules

### États Partagés
- **Semaine active** : Tous les modules travaillent sur la même semaine
- **Préférences utilisateur** : Partagées entre modules (filtres écoles)
- **Données élèves** : matrix.xlsx comme source unique de vérité