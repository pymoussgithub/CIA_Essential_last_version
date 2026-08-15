import os
import pandas as pd
import webbrowser
import shutil
from tkinter import filedialog, messagebox
import customtkinter as ctk
from typing import Dict, List, Tuple
from datetime import datetime
from ast import literal_eval

# reportlab will be imported only when needed in the PDF generation function

# Variable globale pour la date du jour
today_str = datetime.now().strftime("%d/%m/%Y")

def wrap_text(text, font_name, font_size, max_width, canvas_obj):
    """Fonction pour diviser le texte en lignes selon la largeur maximale"""
    try:
        from reportlab.lib.utils import simpleSplit  # type: ignore
        return simpleSplit(text, font_name, font_size, max_width)
    except ImportError:
        # Fallback simple si reportlab n'est pas disponible
        return [text] if len(text) <= max_width // 8 else [text[:max_width // 8] + "..."]

def get_students_info_from_matrix(matrix_path, student_names, ecole=None):
    """
    Récupère les informations complètes des élèves depuis matrix.xlsx
    """
    if not os.path.exists(matrix_path) or not student_names:
        return {name: {'cours1_du': '', 'cours1_au': '', 'cours2': '', 'cours2_du': ''} for name in student_names}

    try:
        df = pd.read_excel(matrix_path, engine='openpyxl')

        # Normaliser les noms d'élèves pour la recherche
        student_names_normalized = {name.lower().strip(): name for name in student_names}

        # Créer un dictionnaire des informations des élèves
        students_info = {}

        for _, row in df.iterrows():
            nom_brut = str(row.get('Stagiaire', '')).strip()
            nom_normalized = nom_brut.lower().strip()

            # Chercher si ce nom correspond à un élève recherché
            original_name = None
            for search_name_norm, search_name_orig in student_names_normalized.items():
                if search_name_norm in nom_normalized or nom_normalized in search_name_norm:
                    original_name = search_name_orig
                    break

            if original_name:
                # Récupérer les informations selon l'école
                if ecole == "C/CI":
                    # Pour C/CI, utiliser Cours 2 pour les dates
                    date_arrivee = str(row.get('Cours 2 Du', '')).strip()
                    date_depart = str(row.get('Cours 2 Au', '')).strip()
                else:
                    # Pour les autres écoles, utiliser Cours 1
                    date_arrivee = str(row.get('Cours 1 Du', '')).strip()
                    date_depart = str(row.get('Cours 1 Au', '')).strip()

                # Pour toutes les écoles : récupérer Cours 2 et Cours 2 Du pour déterminer CI
                cours2 = str(row.get('Cours 2', '')).strip()
                cours2_du = str(row.get('Cours 2 Du', '')).strip()

                students_info[original_name] = {
                    'cours1_du': date_arrivee,
                    'cours1_au': date_depart,
                    'cours2': cours2,
                    'cours2_du': cours2_du
                }

        # Pour les élèves non trouvés, utiliser des valeurs par défaut
        for name in student_names:
            if name not in students_info:
                students_info[name] = {'cours1_du': '', 'cours1_au': '', 'cours2': '', 'cours2_du': ''}

        return students_info

    except Exception as e:
        print(f"Erreur lors de la récupération des informations élèves depuis matrix: {e}")
        return {name: {'cours1_du': '', 'cours1_au': '', 'cours2': ''} for name in student_names}

def analyze_school_classes_filtered(week_folder: str, school_filters: Dict[str, bool]):
    """
    Analyse les fichiers Excel des écoles filtrées et retourne un DataFrame avec toutes les classes.

    Args:
        week_folder (str): Chemin du dossier de la semaine
        school_filters (dict): Filtres d'école actifs {nom_ecole: actif}

    Returns:
        pd.DataFrame: DataFrame avec colonnes ['niveau', 'classe', 'ecole', 'eleves', 'professeur', 'horaire']
    """
    # Mapping des écoles vers les fichiers Excel
    school_file_mapping = {
        'A': 'ecole_a.xlsx',
        'B': 'ecole_b.xlsx',
        'C/CS': 'ECOLE_C_cours_standard.xlsx',
        'C/CI': 'ECOLE_C_cours_intensif.xlsx',
        'Morning': 'MORNING.xlsx',
        'Premium/CS 1': 'ECOLE_PREMIUM_cours_standard.xlsx',
        'Premium/CS 2': 'ECOLE_PREMIUM_cours_standard_2.xlsx',
        'Premium/CI': 'ECOLE_PREMIUM_cours_intensifs.xlsx'
    }

    all_classes_data = []

    for school_name, is_active in school_filters.items():
        if not is_active:
            continue

        if school_name not in school_file_mapping:
            continue

        excel_filename = school_file_mapping[school_name]
        excel_path = os.path.join(week_folder, excel_filename)

        if not os.path.exists(excel_path):
            continue

        try:
            # Lire toutes les feuilles du fichier
            xl_file = pd.ExcelFile(excel_path)
            sheet_names = xl_file.sheet_names

            for sheet_name in sheet_names:
                try:
                    df = pd.read_excel(excel_path, sheet_name=sheet_name, engine='openpyxl')

                    if df.empty:
                        continue

                    # Analyser le nom de la feuille pour déterminer l'horaire
                    horaire = clean_horaire_name(sheet_name)

                    # Chercher les colonnes d'intervenants (professeur et animateur)
                    professeur_col = None
                    animateur_col = None
                    intervenant_col = None  # Pour compatibilité avec les anciens formats

                    for col in df.columns:
                        col_lower = str(col).lower()
                        if 'animateur' in col_lower:
                            animateur_col = col
                        elif 'professeur' in col_lower or 'enseignant' in col_lower:
                            professeur_col = col
                        elif 'intervenant' in col_lower:
                            intervenant_col = col


                    # Chercher les colonnes de classes, d'élèves, de niveau et de liste d'élèves
                    classe_cols = []
                    eleve_cols = []
                    niveau_cols = []
                    liste_eleves_cols = []

                    for col in df.columns:
                        col_lower = str(col).lower()

                        # Vérifier d'abord les colonnes de liste d'élèves (plus spécifique)
                        if 'liste' in col_lower or 'élèves' in col_lower or 'eleves' in col_lower or 'noms' in col_lower:
                            liste_eleves_cols.append(col)
                        elif any(keyword in col_lower for keyword in ['classe', 'groupe', 'section']):
                            classe_cols.append(col)
                        elif any(keyword in col_lower for keyword in ['élève', 'eleve', 'effectif', 'nombre']):
                            # Éviter les colonnes qui contiennent "liste des élèves"
                            if not ('liste' in col_lower):
                                eleve_cols.append(col)
                        elif any(keyword in col_lower for keyword in ['niveau', 'level']):
                            niveau_cols.append(col)

                    # Extraire les classes
                    for _, row in df.iterrows():
                        classe_nom = None
                        niveau = ""
                        eleves_list = []
                        professeur = "Non spécifié"
                        animateur = ""

                        # Chercher le nom de la classe
                        for col in classe_cols:
                            val = str(row.get(col, '')).strip()
                            if val and val.lower() not in ['', 'nan', 'none']:
                                classe_nom = val
                                break

                        # Chercher le niveau
                        for col in niveau_cols:
                            val = str(row.get(col, '')).strip()
                            if val and val.lower() not in ['', 'nan', 'none']:
                                niveau = val
                                break

                        # Chercher les intervenants
                        # Pour les écoles A et B : Intervenant = Professeur, Animateur = Animateur
                        # Pour les autres écoles : Intervenant = Professeur, pas d'animateur
                        if animateur_col:
                            anim_val = str(row.get(animateur_col, '')).strip()
                            if anim_val and anim_val.lower() not in ['', 'nan', 'none']:
                                animateur = anim_val

                        if intervenant_col:
                            intervenant_val = str(row.get(intervenant_col, '')).strip()
                            if intervenant_val and intervenant_val.lower() not in ['', 'nan', 'none']:
                                professeur = intervenant_val

                        # Pour compatibilité si colonne professeur existe
                        if professeur_col:
                            prof_val = str(row.get(professeur_col, '')).strip()
                            if prof_val and prof_val.lower() not in ['', 'nan', 'none']:
                                professeur = prof_val

                        # Chercher la liste des élèves
                        for col in liste_eleves_cols:
                            val = str(row.get(col, '')).strip()
                            if val and val.lower() not in ['', 'nan', 'none', 'liste des élèves...']:
                                # Parser la liste des élèves (séparés par des virgules, points-virgules, ou retours à la ligne)
                                import re
                                # Diviser par virgules, points-virgules, ou nouvelles lignes
                                eleves_raw = re.split(r'[;,|\n\r]+', val)
                                student_names = []
                                for eleve_nom in eleves_raw:
                                    eleve_nom = eleve_nom.strip()
                                    if eleve_nom and eleve_nom.lower() not in ['', 'nan', 'none']:
                                        student_names.append(eleve_nom)

                                eleves_list = student_names
                                break

                        # Si on a trouvé une classe avec des élèves, l'ajouter au DataFrame
                        if classe_nom and eleves_list:
                            all_classes_data.append({
                                'niveau': niveau,
                                'classe': classe_nom,
                                'ecole': school_name,
                                'eleves': eleves_list,  # Liste des noms d'élèves
                                'professeur': professeur,
                                'animateur': animateur,
                                'horaire': horaire
                            })

                except Exception as e:
                    print(f"Erreur lors de l'analyse de la feuille '{sheet_name}' dans {excel_path}: {e}")
                    continue

        except Exception as e:
            print(f"Erreur lors de l'analyse du fichier {excel_path}: {e}")
            continue

    return pd.DataFrame(all_classes_data)

def clean_horaire_name(sheet_name):
    """Nettoie le nom de la feuille pour extraire le nom d'horaire."""
    sheet_lower = sheet_name.lower()
    words_to_remove = [
        "animateur", "Animateur", "anim", "Anim",
        "professeur", "Professeur", "prof", "Prof",
        "Rôle", "rôle", "role", "Role"
    ]

    horaire = sheet_name
    for word in words_to_remove:
        horaire = horaire.replace(word, "")

    horaire = " ".join(horaire.split()).strip()
    return horaire or sheet_name

def generate_pdf_from_classes(classes_df, selected_schools, matrix_path, pdf_output, logo_path, week_number):
    """
    Génère un PDF avec une page par classe en s'inspirant du modèle fourni.

    Args:
        classes_df (pd.DataFrame): DataFrame avec les classes
        matrix_path (str): Chemin vers matrix.xlsx
        pdf_output (str): Chemin du fichier PDF de sortie
        logo_path (str): Chemin vers le logo
        week_number (str): Numéro de la semaine
    """
    try:
        from reportlab.pdfgen import canvas  # type: ignore
        from reportlab.lib.pagesizes import A4  # type: ignore
    except ImportError:
        raise ImportError("La bibliothèque 'reportlab' n'est pas installée. Installez-la avec: pip install reportlab")

    c = canvas.Canvas(pdf_output, pagesize=A4)
    width, height = A4

    # Filtrer les écoles sélectionnées
    if selected_schools:
        selected_school_names = [school for school, selected in selected_schools.items() if selected]
        classes_df = classes_df[classes_df['ecole'].isin(selected_school_names)]

    for index, row in classes_df.iterrows():
        niveau = row["niveau"]
        num_classe = row["classe"]
        ecole = row["ecole"]
        eleves = row["eleves"]  # Liste des noms d'élèves
        professeur = row["professeur"]
        animateur = row.get("animateur", "")

        # Logo
        logo_width = 100
        logo_height = 100
        c.drawImage(logo_path, 50, height - 110, width=logo_width, height=logo_height, preserveAspectRatio=True)

        # Semaine en haut à droite (au lieu de la date)
        c.setFont("Helvetica-Bold", 16)
        c.drawRightString(width - 50, height - 30, f"Semaine {week_number}")

        # === TITRES ===
        c.setFillColorRGB(0, 0, 0)  # Noir
        c.setFont("Helvetica-Bold", 16)
        if ecole == "Morning":
            c.drawCentredString(width / 2, height - 50, f"École Morning")
        else:
            c.drawCentredString(width / 2, height - 50, f"École {ecole}")
        c.setFillColorRGB(0, 0, 0)  # Retour au noir

        # === PLANNING SIMPLIFIÉ ===
        c.setFillColorRGB(0, 0, 0)  # Noir pour le reste
        c.setFont("Helvetica", 14)
        planning_top = height - 100
        planning_left = 21

        grosse_police = 22

        # Configuration des horaires par école
        if ecole == "A":
            # École A: Cours -> Pause -> Activités Orales
            horaires_config = [
                ("Cours :", "8h15 à 10h15"),
                ("Pause:", "10h15 à 10h30"),
                ("Activités Orales :", "10h30 à 12h30")
            ]
        elif ecole == "B":
            # École B: Activités Orales -> Pause -> Cours
            horaires_config = [
                ("Activités Orales :", "9h15 à 10h15"),
                ("Pause:", "10h15 à 10h30"),
                ("Cours:", "10h30 à 12h30")
            ]
        else:
            # Autres écoles: format classique avec les horaires existants
            horaires_par_ecole = {
                "C/CS": "De 8h30 à 11h50",
                "C/CI": "De 8h30 à 11h50",
                "Morning": "De 9h00 à 12h20",
                "Premium/CS 1": "De 9h00 à 12h20",
                "Premium/CS 2": "De 8h45 à 12h05",
                "Premium/CI": "De 13h30 à 16h00",
            }
            pauses_par_ecole = {
                "C/CS": "10h30 à 10h50",
                "C/CI": "10h30 à 10h50",
                "Morning": "10h00 à 10h11 / 11h10 à 11h20",
                "Premium/CS 1": "10h30 à 10h50",
                "Premium/CS 2": "10h15 à 10h35",
                "Premium/CI": "14h45 à 15h00",
            }
            horaires_config = [
                ("Cours :", horaires_par_ecole.get(ecole, "De 8h30 à 11h50")),
                ("Pause:", pauses_par_ecole.get(ecole, "10h30 à 10h50")),
                ("", "")  # Ligne vide pour garder la structure
            ]

        # Afficher les horaires ligne par ligne
        y_current = planning_top
        for label, horaire in horaires_config:
            if label:  # Si le label n'est pas vide
                c.setFont("Helvetica-Bold", 14)
                c.drawString(planning_left, y_current, label)
                c.setFont("Helvetica", 14)
                # Calculer la position du texte en fonction de la longueur du label
                label_width = c.stringWidth(label, "Helvetica-Bold", 14)
                c.drawString(planning_left + label_width + 10, y_current, horaire)
            y_current -= 25

        # NIVEAU sur la droite (aligné avec la première ligne)
        c.setFillColorRGB(0, 0, 0)  # Noir
        c.setFont("Helvetica-Bold", 14)  # Police normale pour le label
        c.drawString(width - 200, planning_top, "NIVEAU :")
        c.setFont("Helvetica-Bold", grosse_police)  # Grosse police pour la valeur
        c.drawString(width - 120, planning_top, niveau)

        # Ligne PROFESSEUR et SALLE (après les horaires)
        c.setFillColorRGB(0, 0, 0)  # Noir
        c.setFont("Helvetica-Bold", 14)
        y_prof_salle = y_current - 15  # Petit espace après les horaires

        if ecole in ["A", "B"]:
            # Pour écoles A et B: format Prof/Anim
            # Première ligne: Prof et Salle
            c.drawString(planning_left, y_prof_salle, "Prof:")
            c.setFont("Helvetica-Bold", grosse_police)
            prof_display = professeur if professeur and professeur != "Non spécifié" else ""
            c.drawString(planning_left + 50, y_prof_salle, prof_display)

            # Salle sur la même ligne, à droite
            c.setFont("Helvetica-Bold", 14)
            salle_label_x = width - 200
            c.drawString(salle_label_x, y_prof_salle, "Salle :")
            c.setFont("Helvetica-Bold", grosse_police)
            c.drawString(salle_label_x + 70, y_prof_salle, num_classe)

            # Deuxième ligne: Anim et Salle vide
            y_anim = y_prof_salle - 30
            c.setFont("Helvetica-Bold", 14)
            c.drawString(planning_left, y_anim, "Anim:")
            c.setFont("Helvetica-Bold", grosse_police)
            c.drawString(planning_left + 50, y_anim, animateur)

            # Salle vide sur la même ligne, à droite
            c.setFont("Helvetica-Bold", 14)
            c.drawString(salle_label_x, y_anim, "Salle :")
            # Laisser vide
        else:
            # Pour autres écoles: format classique Professeur/Salle
            c.drawString(planning_left, y_prof_salle, "PROFESSEUR :")

            # Nom du professeur (valeur en 28, 2x plus gros)
            c.setFont("Helvetica-Bold", grosse_police)
            prof_display = professeur if professeur and professeur != "Non spécifié" else ""
            c.drawString(planning_left + 110, y_prof_salle, prof_display)

            # SALLE sur la même ligne, à droite
            c.setFont("Helvetica-Bold", 14)
            salle_label_x = width - 200  # Position pour le label SALLE
            c.drawString(salle_label_x, y_prof_salle, "SALLE :")
            c.setFont("Helvetica-Bold", grosse_police)
            c.drawString(salle_label_x + 70, y_prof_salle, num_classe)

        # === GRAND TABLEAU ===
        table_left = 21
        # Ajuster la position selon l'école (plus d'espace pour A et B qui ont 2 lignes d'intervenants)
        if ecole in ["A", "B"]:
            table_top = height - 250  # Plus bas pour les écoles A et B
        else:
            table_top = height - 230  # Plus bas aussi pour les autres écoles (espace après la ligne prof)

        row_height = 30
        col_widths = [30, 270, 100, 100, 60]
        total_rows = 18

        # Assurer que tout le contenu du tableau soit en noir
        c.setFillColorRGB(0, 0, 0)  # Noir pour tout le tableau

        # Lignes horizontales
        for i in range(total_rows + 1):
            y = table_top - i * row_height
            c.line(table_left, y, table_left + sum(col_widths), y)

        # Lignes verticales
        x = table_left
        for w in col_widths:
            c.line(x, table_top, x, table_top - row_height * total_rows)
            x += w
        c.line(table_left + sum(col_widths), table_top, table_left + sum(col_widths), table_top - row_height * total_rows)

        # Titres colonnes centrés
        c.setFont("Helvetica-Bold", 14)
        column_titles = ["N°", "NOM", "Date arrivée", "Date départ", "CI"]
        x_pos = table_left
        for i, title in enumerate(column_titles):
            col_width = col_widths[i]
            text_width = c.stringWidth(title, "Helvetica-Bold", 14)
            x_centered = x_pos + col_width / 2
            y_centered = table_top - row_height / 2 - 4
            c.drawCentredString(x_centered, y_centered, title)
            x_pos += col_width

        # Contenu élèves
        c.setFont("Helvetica", 14)

        # Récupérer les informations des élèves depuis matrix
        students_info = get_students_info_from_matrix(matrix_path, eleves, ecole)

        for i in range(17):  # Maximum 17 élèves par page (2 lignes de réserve dans le modèle)
            y_base = table_top - (i + 2) * row_height
            cell_y_center = y_base + row_height / 2 - 5
            c.setFont("Helvetica", 14)
            c.drawCentredString(table_left + col_widths[0] / 2, cell_y_center, str(i + 1))

            if i < len(eleves):
                nom = eleves[i]
                info = students_info.get(nom, {'cours1_du': '', 'cours1_au': '', 'cours2': '', 'cours2_du': ''})

                # Formater les dates
                sem_arr = info['cours1_du']
                sem_dep = info['cours1_au']
                if sem_arr and pd.notna(pd.to_datetime(sem_arr, errors='coerce')):
                    try:
                        sem_arr = pd.to_datetime(sem_arr).date().strftime("%d/%m/%Y")
                    except:
                        sem_arr = str(sem_arr)
                else:
                    sem_arr = ""

                if sem_dep and pd.notna(pd.to_datetime(sem_dep, errors='coerce')):
                    try:
                        sem_dep = pd.to_datetime(sem_dep).date().strftime("%d/%m/%Y")
                    except:
                        sem_dep = str(sem_dep)
                else:
                    sem_dep = ""

                # Déterminer si CI - Pour toutes les écoles : OUI seulement si "Cours 2" = "Cours intensifs" exactement
                cours2_value = str(info.get('cours2', '')).strip()
                ci_val = "Oui" if cours2_value == "Cours intensifs" else ""


                valeurs = [nom, sem_arr, sem_dep, ci_val]
                x_text = table_left + col_widths[0]
                for j, val in enumerate(valeurs):
                    cell_x = x_text
                    cell_width = col_widths[j + 1]

                    # Centrage horizontal et vertical
                    lines = wrap_text(str(val), "Helvetica", 14, cell_width - 6, c)
                    total_text_height = len(lines) * 10
                    start_y = y_base + (row_height - total_text_height) / 2 + 2

                    for k, line in enumerate(lines):
                        text_width = c.stringWidth(line, "Helvetica", 14)
                        c.drawString(cell_x + (cell_width - text_width) / 2, start_y + (len(lines) - 1 - k) * 10, line)

                    x_text += cell_width

        c.showPage()

    c.save()

def generate_pdf_lists(week_folder: str, school_filters: Dict[str, bool], selected_schools: Dict[str, bool] = None, parent_window=None, week_number: str = "1") -> None:
    """
    Génère des listes PDF organisées par classes pour les écoles filtrées.

    Args:
        week_folder (str): Chemin du dossier de la semaine
        school_filters (dict): Filtres d'école actifs {nom_ecole: actif}
        parent_window: Fenêtre parente pour les dialogues
    """

    # Vérifier que le dossier semaine existe
    if not os.path.exists(week_folder):
        messagebox.showerror("Erreur", f"Le dossier semaine {week_folder} n'existe pas.", parent=parent_window)
        return

    # Chemins des fichiers
    matrix_path = os.path.join(week_folder, "matrix.xlsx")
    if not os.path.exists(matrix_path):
        messagebox.showerror("Erreur", "Fichier matrix.xlsx introuvable.", parent=parent_window)
        return

    # Chemin du logo (chercher dans le dossier du script)
    script_dir = os.path.dirname(os.path.abspath(__file__))
    logo_path = os.path.join(script_dir, "2.png")  # Supposant que le logo s'appelle 2.png
    if not os.path.exists(logo_path):
        logo_path = os.path.join(script_dir, "logo.png")  # Essayer logo.png
        if not os.path.exists(logo_path):
            messagebox.showerror("Erreur", "Logo introuvable (2.png ou logo.png).", parent=parent_window)
            return

    try:
        # 1) Analyser les écoles filtrées et créer le DataFrame des classes
        print("Analyse des écoles filtrées...")
        classes_df = analyze_school_classes_filtered(week_folder, school_filters)

        if classes_df.empty:
            messagebox.showwarning("Aucune classe trouvée",
                                 "Aucune classe avec des élèves n'a été trouvée dans les écoles sélectionnées.",
                                 parent=parent_window)
            return

        # 2) Générer le PDF avec une page par classe
        pdf_output = os.path.join(week_folder, "listes_classes.pdf")
        print(f"Génération du PDF: {pdf_output}")
        generate_pdf_from_classes(classes_df, selected_schools, matrix_path, pdf_output, logo_path, week_number)

        # Calculer les statistiques
        total_classes = len(classes_df)
        total_students = sum(len(row['eleves']) for _, row in classes_df.iterrows())

        # Statistiques par école
        school_stats = {}
        for _, row in classes_df.iterrows():
            ecole = row['ecole']
            if ecole not in school_stats:
                school_stats[ecole] = {'classes': 0, 'students': 0}
            school_stats[ecole]['classes'] += 1
            school_stats[ecole]['students'] += len(row['eleves'])

        # Créer une fenêtre de succès personnalisée au premier plan
        success_window = ctk.CTkToplevel(parent_window)
        success_window.title("Génération des listesréussie")
        success_window.geometry("1100x550")
        success_window.resizable(False, False)
        success_window.attributes("-topmost", True)  # Au premier plan

        # Centrer la fenêtre sur l'écran avec la taille fixe
        screen_width = success_window.winfo_screenwidth()
        screen_height = success_window.winfo_screenheight()

        x = (screen_width // 2) - (1100 // 2)
        y = (screen_height // 2) - (550 // 2)
        success_window.geometry(f"1100x550+{x}+{y}")

        # Contenu de la fenêtre
        main_frame = ctk.CTkFrame(success_window, fg_color="white")
        main_frame.pack(fill="both", expand=True, padx=20, pady=20)

        # Titre
        title_label = ctk.CTkLabel(
            main_frame,
            text="✅ Génération réussie",
            font=ctk.CTkFont(size=20, weight="bold"),
            text_color="#10b981"
        )
        title_label.pack(pady=(20, 15))

        # Cadre central avec scroll
        cards_frame = ctk.CTkScrollableFrame(
            main_frame,
            fg_color="#F8FAFC",
            corner_radius=10
        )
        cards_frame.pack(fill="both", expand=True, padx=20, pady=(0, 20))

        # Fonction pour créer une card
        def create_card(parent, title, value, subtitle="", color="#FFFFFF"):
            card = ctk.CTkFrame(parent, fg_color=color, corner_radius=8)
            card.pack(fill="x", padx=10, pady=5)

            title_label = ctk.CTkLabel(
                card,
                text=title,
                font=ctk.CTkFont(size=14, weight="bold"),
                text_color="#1E293B"
            )
            title_label.pack(pady=(10, 2))

            value_label = ctk.CTkLabel(
                card,
                text=str(value),
                font=ctk.CTkFont(size=24, weight="bold"),
                text_color="#3B82F6"
            )
            value_label.pack(pady=(0, 2))

            if subtitle:
                subtitle_label = ctk.CTkLabel(
                    card,
                    text=subtitle,
                    font=ctk.CTkFont(size=12),
                    text_color="#64748B"
                )
                subtitle_label.pack(pady=(0, 10))

            return card

        # Cards générales - 3 cards sur la même ligne
        general_cards_frame = ctk.CTkFrame(cards_frame, fg_color="transparent")
        general_cards_frame.pack(fill="x", padx=10, pady=5)

        # Card Total Élèves
        eleves_card = ctk.CTkFrame(general_cards_frame, fg_color="#FFFFFF", corner_radius=8)
        eleves_card.pack(side="left", fill="both", expand=True, padx=(0, 5))

        ctk.CTkLabel(
            eleves_card,
            text="Total Élèves",
            font=ctk.CTkFont(size=14, weight="bold"),
            text_color="#1E293B"
        ).pack(pady=(10, 2))

        ctk.CTkLabel(
            eleves_card,
            text=str(total_students),
            font=ctk.CTkFont(size=24, weight="bold"),
            text_color="#3B82F6"
        ).pack(pady=(0, 2))

        ctk.CTkLabel(
            eleves_card,
            text="Nombre total d'élèves",
            font=ctk.CTkFont(size=12),
            text_color="#64748B"
        ).pack(pady=(0, 10))

        # Card Total Classes
        classes_card = ctk.CTkFrame(general_cards_frame, fg_color="#FFFFFF", corner_radius=8)
        classes_card.pack(side="left", fill="both", expand=True, padx=(5, 5))

        ctk.CTkLabel(
            classes_card,
            text="Total Classes",
            font=ctk.CTkFont(size=14, weight="bold"),
            text_color="#1E293B"
        ).pack(pady=(10, 2))

        ctk.CTkLabel(
            classes_card,
            text=str(total_classes),
            font=ctk.CTkFont(size=24, weight="bold"),
            text_color="#3B82F6"
        ).pack(pady=(0, 2))

        ctk.CTkLabel(
            classes_card,
            text="Nombre total de classes",
            font=ctk.CTkFont(size=12),
            text_color="#64748B"
        ).pack(pady=(0, 10))

        # Card Total Écoles
        ecoles_card = ctk.CTkFrame(general_cards_frame, fg_color="#FFFFFF", corner_radius=8)
        ecoles_card.pack(side="left", fill="both", expand=True, padx=(5, 0))

        ctk.CTkLabel(
            ecoles_card,
            text="Total Écoles",
            font=ctk.CTkFont(size=14, weight="bold"),
            text_color="#1E293B"
        ).pack(pady=(10, 2))

        ctk.CTkLabel(
            ecoles_card,
            text=str(len(school_stats)),
            font=ctk.CTkFont(size=24, weight="bold"),
            text_color="#3B82F6"
        ).pack(pady=(0, 2))

        ctk.CTkLabel(
            ecoles_card,
            text="Nombre total d'écoles",
            font=ctk.CTkFont(size=12),
            text_color="#64748B"
        ).pack(pady=(0, 10))

        # Cards par école
        if school_stats:
            # Couleurs pour chaque type d'école (mêmes que dans fenetre_principale.py)
            school_colors = {
                "A": "#3b82f6",      # Bleu
                "B": "#10b981",      # Vert
                "C/CS": "#f59e0b",   # Orange
                "C/CI": "#8b5cf6",   # Violet
                "Morning": "#ef4444", # Rouge
                "Premium/CS 1": "#06b6d4", # Cyan
                "Premium/CS 2": "#0d9488", # Teal
                "Premium/CI": "#f97316"  # Orange foncé
            }

            # Fonction pour créer une version plus douce de la couleur
            def soften_color(color, factor=0.6):
                """Rend une couleur plus douce/claire."""
                if color.startswith('#'):
                    # Convertir hex vers RGB
                    r = int(color[1:3], 16)
                    g = int(color[3:5], 16)
                    b = int(color[5:7], 16)

                    # Appliquer le facteur d'adoucissement
                    r = int(r + (255 - r) * (1 - factor))
                    g = int(g + (255 - g) * (1 - factor))
                    b = int(b + (255 - b) * (1 - factor))

                    # Reconvertir vers hex
                    return f"#{r:02x}{g:02x}{b:02x}"
                return color

            # Container pour les écoles sur la même ligne
            schools_container = ctk.CTkFrame(cards_frame, fg_color="transparent")
            schools_container.pack(fill="x", padx=10, pady=(10, 5))

            # Configuration pour 5 écoles sur une ligne
            schools_order = ["A", "B", "C/CS", "C/CI", "Morning"]
            for i in range(5):
                schools_container.grid_columnconfigure(i, weight=1)

            # Créer les cards d'écoles dans l'ordre spécifique
            # Filtrer seulement les écoles demandées et dans l'ordre spécifié

            for idx, ecole in enumerate(schools_order):
                # Vérifier si l'école a des statistiques
                if ecole not in school_stats:
                    # Créer une card vide pour l'école sans données
                    stats = {'classes': 0, 'students': 0}
                else:
                    stats = school_stats[ecole]

                row = 0  # Tout sur la même ligne
                col = idx

                # Couleur de base pour l'école
                base_color = school_colors.get(ecole, "#6b7280")
                # Version douce pour le fond de la card (même douceur que dans fenetre_principale.py)
                soft_color = soften_color(base_color, 0.5)

                # Frame de la card d'école
                school_card = ctk.CTkFrame(schools_container, fg_color=soft_color, corner_radius=8)
                school_card.grid(row=row, column=col, padx=5, pady=5, sticky="ew")

                # Header avec la couleur principale
                header = ctk.CTkFrame(school_card, fg_color=base_color, corner_radius=8, height=50)
                header.pack(fill="x", padx=0, pady=0)
                header.pack_propagate(False)

                # Nom de l'école dans le header
                school_name_label = ctk.CTkLabel(
                    header,
                    text=f"École {ecole}",
                    font=ctk.CTkFont(size=14, weight="bold"),
                    text_color="white"
                )
                school_name_label.pack(pady=15, padx=15, anchor="w")

                # Contenu de la card
                content = ctk.CTkFrame(school_card, fg_color="transparent")
                content.pack(fill="x", padx=15, pady=10)

                # Nombre de classes
                classes_label = ctk.CTkLabel(
                    content,
                    text=f"{stats['classes']} classes",
                    font=ctk.CTkFont(size=12),
                    text_color="#1e293b"
                )
                classes_label.pack(anchor="w")

                # Nombre d'élèves
                students_label = ctk.CTkLabel(
                    content,
                    text=f"{stats['students']} élèves",
                    font=ctk.CTkFont(size=12, weight="bold"),
                    text_color="#1e293b"
                )
                students_label.pack(anchor="w", pady=(2, 0))

        # Cadre des boutons
        buttons_frame = ctk.CTkFrame(main_frame, fg_color="white")
        buttons_frame.pack(fill="x", padx=20, pady=(0, 20))

        # Fonction pour ouvrir le PDF dans le navigateur
        def open_lists_pdf():
            try:
                pdf_path = os.path.join(week_folder, "listes_classes.pdf")
                if os.path.exists(pdf_path):
                    webbrowser.open(f'file://{pdf_path}')
                else:
                    messagebox.showerror("Erreur", "Le fichier listes_classes.pdf n'a pas été trouvé.", parent=success_window)
            except Exception as e:
                messagebox.showerror("Erreur", f"Impossible d'ouvrir le PDF : {str(e)}", parent=success_window)

        # Fonction pour sauvegarder le PDF ailleurs
        def save_lists_pdf():
            try:
                source_pdf = os.path.join(week_folder, "listes_classes.pdf")
                if not os.path.exists(source_pdf):
                    messagebox.showerror("Erreur", "Le fichier listes_classes.pdf n'a pas été trouvé.", parent=success_window)
                    return

                # Ouvrir la boîte de dialogue de sauvegarde
                destination = filedialog.asksaveasfilename(
                    parent=success_window,
                    title="Enregistrer les listes PDF",
                    defaultextension=".pdf",
                    filetypes=[("Fichiers PDF", "*.pdf"), ("Tous les fichiers", "*.*")],
                    initialfile="listes_classes.pdf"
                )

                if destination:  # Si l'utilisateur n'a pas annulé
                    # Copier le fichier vers la destination choisie
                    shutil.copy2(source_pdf, destination)
                    messagebox.showinfo("Succès", f"Les listes ont été enregistrées avec succès :\n\n{destination}", parent=success_window)

            except Exception as e:
                messagebox.showerror("Erreur", f"Impossible de sauvegarder le PDF : {str(e)}", parent=success_window)

        # Boutons centrés avec largeur adaptée au texte
        buttons_container = ctk.CTkFrame(buttons_frame, fg_color="transparent")
        buttons_container.pack(expand=True)

        # Bouton "Voir listes"
        open_button = ctk.CTkButton(
            buttons_container,
            text="Voir listes",
            command=open_lists_pdf,
            fg_color="#3B82F6",
            hover_color="#2563EB",
            font=ctk.CTkFont(size=16, weight="bold"),
            width=150
        )
        open_button.pack(side="left", padx=(0, 10))

        # Bouton "Enregistrer Ailleurs"
        save_button = ctk.CTkButton(
            buttons_container,
            text="Exporter",
            command=save_lists_pdf,
            fg_color="#10B981",
            hover_color="#059669",
            font=ctk.CTkFont(size=16, weight="bold"),
            width=160
        )
        save_button.pack(side="left", padx=10)

        # Bouton "Fermer"
        close_button = ctk.CTkButton(
            buttons_container,
            text="Fermer",
            command=success_window.destroy,
            fg_color="#6B7280",
            hover_color="#4B5563",
            font=ctk.CTkFont(size=16, weight="bold"),
            width=100
        )
        close_button.pack(side="left", padx=(10, 0))

    except Exception as e:
        messagebox.showerror("Erreur", f"Erreur lors de la génération des listes PDF : {str(e)}", parent=parent_window)


def show_school_selection_dialog(week_folder: str, parent_window=None, week_number: str = "1") -> None:
    """
    Affiche une fenêtre de sélection des écoles à inclure dans les listes PDF.

    Args:
        week_folder (str): Chemin du dossier de la semaine
        parent_window: Fenêtre parente
        week_number (str): Numéro de la semaine
    """
    available_schools = ["A", "B", "C/CS", "C/CI", "Morning", "Premium/CS 1", "Premium/CS 2", "Premium/CI"]

    # Vérifier quelles écoles ont des données
    school_filters = {}
    classes_df = analyze_school_classes_filtered(week_folder, {school: True for school in available_schools})

    schools_with_data = set()
    for _, row in classes_df.iterrows():
        schools_with_data.add(row['ecole'])


    if not schools_with_data:
        messagebox.showwarning("Aucune école trouvée",
                             "Aucune école avec des classes n'a été trouvée.",
                             parent=parent_window)
        return

    # Créer la fenêtre de sélection
    selection_window = ctk.CTkToplevel(parent_window)
    selection_window.title("Sélection des écoles")
    selection_window.geometry("900x300")
    selection_window.resizable(False, False)
    selection_window.attributes("-topmost", True)

    # Centrer la fenêtre
    screen_width = selection_window.winfo_screenwidth()
    screen_height = selection_window.winfo_screenheight()
    x = (screen_width // 2) - (900 // 2)
    y = (screen_height // 2) - (300 // 2)
    selection_window.geometry(f"900x300+{x}+{y}")

    # Frame principal
    main_frame = ctk.CTkFrame(selection_window, fg_color="white")
    main_frame.pack(fill="both", expand=True, padx=20, pady=20)

    # Titre
    title_label = ctk.CTkLabel(
        main_frame,
        text="Sélectionnez les écoles à inclure",
        font=ctk.CTkFont(size=18, weight="bold"),
        text_color="#1e293b"
    )
    title_label.pack(pady=(15, 10))

    # Frame pour les écoles (toutes sur la même ligne)
    schools_frame = ctk.CTkFrame(main_frame, fg_color="#f8fafc", corner_radius=10)
    schools_frame.pack(fill="x", padx=20, pady=(0, 10))

    # Configuration pour 5 écoles sur une ligne
    for i in range(5):
        schools_frame.grid_columnconfigure(i, weight=1)

    # Variables pour les checkboxes
    school_checkboxes = {}

    # Couleurs des écoles
    school_colors = {
        "A": "#3b82f6", "B": "#10b981", "C/CS": "#f59e0b", "C/CI": "#8b5cf6",
        "Morning": "#ef4444", "Premium/CS 1": "#06b6d4", "Premium/CS 2": "#0d9488", "Premium/CI": "#f97316"
    }

    # Fonction pour créer une version plus douce de la couleur
    def soften_color(color, factor=0.5):
        """Rend une couleur plus douce/claire."""
        if color.startswith('#'):
            r = int(color[1:3], 16)
            g = int(color[3:5], 16)
            b = int(color[5:7], 16)

            r = int(r + (255 - r) * (1 - factor))
            g = int(g + (255 - g) * (1 - factor))
            b = int(b + (255 - b) * (1 - factor))

            return f"#{r:02x}{g:02x}{b:02x}"
        return color

    # Créer les cards d'écoles
    for idx, school_name in enumerate(available_schools):
        # Vérifier si l'école a des données
        has_data = school_name in schools_with_data

        # Couleur de base
        base_color = school_colors.get(school_name, "#6b7280")
        soft_color = soften_color(base_color, 0.5)

        # Frame de l'école
        school_card = ctk.CTkFrame(schools_frame, fg_color=soft_color, corner_radius=8)
        school_card.grid(row=0, column=idx, padx=5, pady=5, sticky="ew")

        # Header coloré
        header = ctk.CTkFrame(school_card, fg_color=base_color, corner_radius=8, height=40)
        header.pack(fill="x", padx=0, pady=0)
        header.pack_propagate(False)

        school_title = ctk.CTkLabel(
            header,
            text=f"École {school_name}",
            font=ctk.CTkFont(size=14, weight="bold"),
            text_color="white"
        )
        school_title.pack(pady=10, padx=15, anchor="w")

        # Checkbox
        var = ctk.BooleanVar(value=True)  # Toutes cochées par défaut
        checkbox = ctk.CTkCheckBox(
            school_card,
            text="Inclure",
            variable=var,
            font=ctk.CTkFont(size=12, weight="bold"),
            fg_color=base_color,
            hover_color=base_color
        )
        checkbox.pack(pady=10)

        school_checkboxes[school_name] = var

    # Frame des boutons
    buttons_frame = ctk.CTkFrame(main_frame, fg_color="white")
    buttons_frame.pack(fill="x", padx=20, pady=(10, 15))


    def confirm_selection():
        """Confirme la sélection et lance la génération"""
        selected_schools = {school: var.get() for school, var in school_checkboxes.items()}
        selection_window.destroy()

        if any(selected_schools.values()):
            # Lancer la génération avec les écoles sélectionnées
            show_lists_generation_dialog(week_folder, parent_window, selected_schools, None, week_number)
        else:
            messagebox.showwarning("Aucune école sélectionnée",
                                 "Veuillez sélectionner au moins une école.",
                                 parent=parent_window)

    # Boutons de contrôle
    buttons_container = ctk.CTkFrame(buttons_frame, fg_color="transparent")
    buttons_container.pack(expand=True)


    cancel_btn = ctk.CTkButton(
        buttons_container,
        text="Annuler",
        command=selection_window.destroy,
        fg_color="#ef4444",
        hover_color="#dc2626",
        font=ctk.CTkFont(size=14, weight="bold"),
        width=100
    )
    cancel_btn.pack(side="left", padx=(0, 10))

    confirm_btn = ctk.CTkButton(
        buttons_container,
        text="Générer",
        command=confirm_selection,
        fg_color="#10b981",
        hover_color="#059669",
        font=ctk.CTkFont(size=14, weight="bold"),
        width=100
    )
    confirm_btn.pack(side="left", padx=(10, 10))

    # Fonction pour ouvrir les listes existantes
    def open_existing_lists():
        try:
            pdf_path = os.path.join(week_folder, "listes_classes.pdf")
            if os.path.exists(pdf_path):
                webbrowser.open(f'file://{pdf_path}')
            else:
                messagebox.showinfo(
                    "Fichier non trouvé",
                    "Le fichier 'listes_classes.pdf' n'existe pas.\n\n"
                    "Veuillez d'abord générer les listes en utilisant le bouton 'Générer'.",
                    parent=selection_window
                )
        except Exception as e:
            messagebox.showerror(
                "Erreur d'ouverture",
                f"Impossible d'ouvrir le fichier PDF.\n\nDétail : {e}",
                parent=selection_window
            )

    # Bouton "Ouvrir les listes" en bleu
    open_lists_btn = ctk.CTkButton(
        buttons_container,
        text="Ouvrir les listes",
        command=open_existing_lists,
        fg_color="#3b82f6",
        hover_color="#2563eb",
        font=ctk.CTkFont(size=14, weight="bold"),
        width=140
    )
    open_lists_btn.pack(side="left", padx=(0, 0))

    selection_window.mainloop()


def show_lists_generation_dialog(week_folder: str, parent_window=None, school_filters: Dict[str, bool] = None, selected_schools: Dict[str, bool] = None, week_number: str = "1") -> None:
    """
    Affiche une boîte de dialogue pour confirmer la génération des listes PDF.

    Args:
        week_folder (str): Chemin du dossier de la semaine
        parent_window: Fenêtre parente
        school_filters (dict): Filtres d'école actifs {nom_ecole: actif}
    """
    # Vérifier qu'une semaine est bien sélectionnée
    if not week_folder or not os.path.exists(week_folder):
        messagebox.showerror("Erreur", "Aucune semaine valide sélectionnée.", parent=parent_window)
        return

    # Filtres par défaut si non fournis
    if school_filters is None:
        school_filters = {
            "A": True, "B": True, "C/CS": True, "C/CI": True,
            "Morning": True, "Premium/CS 1": True, "Premium/CS 2": True, "Premium/CI": True
        }

    # Lister les écoles actives
    active_schools = [school for school, active in school_filters.items() if active]
    if not active_schools:
        messagebox.showwarning("Aucune école sélectionnée",
                              "Veuillez activer au moins un filtre d'école dans l'interface principale.",
                              parent=parent_window)
        return

    # Demander confirmation
    schools_text = ", ".join(active_schools)
    result = messagebox.askyesno(
        "Générer les listes PDF",
        f"Cette action va analyser les écoles suivantes : {schools_text} et générer un fichier PDF avec une page par classe.\n\n"

        "Voulez-vous continuer ?",
        parent=parent_window
    )

    if result:
        # Afficher une fenêtre de chargement
        loading_popup = ctk.CTkToplevel(parent_window)
        loading_popup.title("Génération des listes PDF")
        loading_popup.geometry("400x150")
        loading_popup.resizable(False, False)
        loading_popup.attributes("-topmost", True)
        loading_popup.overrideredirect(True)

        # Centrer sur la fenêtre parente
        if parent_window:
            x = parent_window.winfo_rootx() + (parent_window.winfo_width() // 2) - 200
            y = parent_window.winfo_rooty() + (parent_window.winfo_height() // 2) - 75
            loading_popup.geometry(f"400x150+{x}+{y}")

        # Style
        main_frame = ctk.CTkFrame(loading_popup, fg_color="#FFFFFF", corner_radius=15)
        main_frame.pack(fill="both", expand=True, padx=2, pady=2)

        content_frame = ctk.CTkFrame(main_frame, fg_color="#F8FAFC", corner_radius=10)
        content_frame.pack(fill="both", expand=True, padx=8, pady=8)

        message_label = ctk.CTkLabel(
            content_frame,
            text="Génération des listes PDF en cours...",
            font=("Segoe UI", 12),
            text_color="#1E293B",
            wraplength=350
        )
        message_label.pack(pady=(15, 10))

        progress_bar = ctk.CTkProgressBar(
            content_frame,
            width=250,
            height=4,
            corner_radius=10,
            fg_color="#F1F5F9",
            progress_color="#3B82F6",
            mode="indeterminate"
        )
        progress_bar.pack(pady=(0, 15))
        progress_bar.start()

        def perform_generation():
            try:
                generate_pdf_lists(week_folder, school_filters, selected_schools, parent_window, week_number)
            finally:
                # Fermer la fenêtre de chargement
                loading_popup.destroy()

        # Lancer la génération après un court délai
        loading_popup.after(100, perform_generation)

        loading_popup.mainloop()