# Design System - Application de Gestion Scolaire

Ce document décrit le design system complet de l'application : palette de couleurs, typographie, composants et espacements utilisés.

## 1. Palette de Couleurs

### Couleurs Principales (Variables Globales)

```python
# Palette principale (emargement.py)
COL_BG           = "#F1F5F9"  # Fond gris très clair
COL_WHITE        = "#FFFFFF"  # Blanc pur
COL_HEADER       = "#1E3A5F"  # Bleu marine foncé (headers)
COL_HEADER_TEXT  = "#FFFFFF"  # Blanc pour texte sur header
COL_ACCENT       = "#2563EB"  # Bleu moyen (boutons principaux)
```

### Couleurs d'État (Succès/Erreur)

```python
COL_GREEN        = "#15803D"  # Vert foncé (succès)
COL_GREEN_BG     = "#DCFCE7"  # Vert très clair (fond succès)
COL_GREEN_HOV    = "#BBF7D0"  # Vert hover
COL_GREEN_PILL   = "#16A34A"  # Vert pilule (statistiques)

COL_RED          = "#DC2626"  # Rouge (erreur)
COL_RED_BG       = "#FEE2E2"  # Rouge très clair (fond erreur)
COL_RED_HOV      = "#FECACA"  # Rouge hover

COL_AMBER        = "#D97706"  # Orange/ambre
```

### Couleurs Neutres (Texte et Bordures)

```python
COL_GREY         = "#94A3B8"  # Gris moyen
COL_GREY_DARK    = "#64748B"  # Gris foncé
COL_ARCHIVED_BG  = "#E9EEF4"  # Fond archivé (gris bleu clair)
COL_BORDER       = "#E2E8F0"  # Bordures subtiles
```

### Couleurs PDF (reportlab)

```python
C_DARK   = HexColor("#1E3A5F")  # Bleu marine foncé
C_BLUE   = HexColor("#2563EB")  # Bleu moyen
C_GREEN  = HexColor("#16A34A")  # Vert succès
C_RED    = HexColor("#DC2626")  # Rouge erreur
C_GREEN_L= HexColor("#DCFCE7")  # Vert clair
C_RED_L  = HexColor("#FEE2E2")  # Rouge clair
C_BLUE_L = HexColor("#EFF6FF")  # Bleu clair
C_GREY_L = HexColor("#F8FAFC")  # Gris très clair
```

### Couleurs d'Écoles (Spécifiques par École)

```python
SCHOOL_COLORS = {
    "ecole_a":                      "#3b82f6",  # Bleu
    "ecole_b":                      "#10b981",  # Vert
    "ECOLE_C_cours_standard":       "#f59e0b",  # Ambre
    "ECOLE_C_cours_intensif":       "#8b5cf6",  # Violet
    "MORNING":                      "#ef4444",  # Rouge
    "ECOLE_PREMIUM_cours_standard": "#06b6d4",  # Cyan
    "ECOLE_PREMIUM_cours_intensifs":"#f97316",  # Orange
}
```

### Couleurs d'Interface Fenêtre Principale

```python
# Sidebar
sidebar_bg = "#f2f6fb"           # Bleu très clair
logo_border = "#e1e5e9"          # Gris clair pour bordure logo

# Menu d'actions
menu_bg = "white"
menu_border = "#d0d7e2"          # Gris bleu clair
menu_button = "#89B8E3"          # Bleu moyen
menu_hover = "#A1C9F1"           # Bleu clair

# Compteurs header
warning_orange = "#ffd4a3"       # Orange clair (avertissement)
success_green = "#86efac"        # Vert clair (succès)
error_pink = "#ffb3ba"           # Rose clair (erreur)
```

### Couleurs d'Assignation Niveaux

```python
# Fonds par niveau (très clairs)
NIVEAU_COLORS = [
    "#E8F2FA", "#E1EDF8", "#DAE8F6", "#E8F0E8", "#E1F0E6",
    "#D1EDEA", "#FFF4E0", "#FFF0D1", "#FFEBCC", "#FCE8E8",
    "#F0E6F2", "#E8DCE8", "#E4F2F0", "#DDE5EA", "#FCE4EC"
]
```

---

## 2. Typographie

### Polices Utilisées

**Segoe UI** (Police principale Windows, moderne et lisible)
- Utilisée dans 90% de l'interface
- Bonne lisibilité à toutes les tailles

**Arial** (Police de secours)
- Utilisée principalement dans fenetre_principale.py
- Police système universelle

**Inter** (Police moderne)
- Utilisée dans fenetre_prof.py et ajouter_classes.py
- Police Google Fonts, très lisible

**Calibri** (Police Excel/PDF)
- Utilisée uniquement dans les exports Excel et PDFs
- Police standard Microsoft Office

### Tailles de Police (par Rôle)

```python
# Titres principaux
FONT_TITLE = ("Segoe UI", 18, "bold")      # Titres de fenêtres
FONT_TITLE_LARGE = ("Segoe UI", 24)       # Grands titres

# Corps de texte
FONT_BODY = ("Segoe UI", 12, "bold")      # Texte principal
FONT_NORMAL = ("Segoe UI", 12)            # Texte normal

# Boutons et labels
FONT_BUTTON = ("Segoe UI", 13, "bold")    # Boutons principaux
FONT_SMALL = ("Segoe UI", 10)             # Texte secondaire
FONT_TINY = ("Segoe UI", 9)               # Détails minuscules

# Interfaces spécifiques
FONT_BTN_DAY = ("Segoe UI", 11, "bold")   # Boutons jours émargement
FONT_HDR = ("Segoe UI", 10, "bold")       # Headers de colonnes
```

### Hiérarchie Typographique

```python
# Niveau 1 - Titres principaux
("Segoe UI", 18, "bold")     # Titres de fenêtres
("Segoe UI", 24)            # Titres héros

# Niveau 2 - Sous-titres
("Segoe UI", 16, "bold")     # Sous-titres
("Segoe UI", 14, "bold")     # Labels importants

# Niveau 3 - Corps principal
("Segoe UI", 12, "bold")     # Texte principal en gras
("Segoe UI", 12)            # Texte normal
("Segoe UI", 11, "bold")     # Boutons et actions

# Niveau 4 - Détails
("Segoe UI", 10, "bold")     # Labels secondaires
("Segoe UI", 10)            # Texte d'aide
("Segoe UI", 9)             # Micro-textes
```

---

## 3. Composants Récurrents

### Boutons Principaux

```python
# Bouton standard
bouton = ctk.CTkButton(
    parent,
    text="Texte",
    fg_color=COL_ACCENT,           # "#2563EB"
    hover_color="#1D4ED8",         # Bleu plus foncé
    text_color="white",
    font=FONT_BUTTON,              # ("Segoe UI", 13, "bold")
    height=38,
    corner_radius=8
)
```

### Cartes d'Élèves/Professeurs

```python
# Carte de base
card = ctk.CTkFrame(
    parent,
    fg_color=COL_WHITE,            # "#FFFFFF"
    corner_radius=6,
    height=100
)

# Avec accent coloré (écoles)
accent_bar = ctk.CTkFrame(
    card,
    fg_color=school_color,         # Couleur de l'école
    width=5,
    corner_radius=0
)
```

### Champs de Formulaire

```python
# Entry standard
entry = ctk.CTkEntry(
    parent,
    placeholder_text="Placeholder",
    height=38,
    corner_radius=8,
    fg_color="#F3F4F6",            # Gris très clair
    border_width=0
)
```

### Labels de Section

```python
# Label principal
label = ctk.CTkLabel(
    parent,
    text="TITRE SECTION",
    font=("Segoe UI", 14, "bold"),
    text_color="#1E293B"            # Gris foncé
)
```

### Popups et Modales

```python
# Popup standard
popup = ctk.CTkToplevel()
popup.title("Titre")
popup.geometry("450x350")
popup.configure(fg_color="white")
popup.attributes("-topmost", True)
```

### Tableaux et Listes

```python
# Scrollable frame
scroll_frame = ctk.CTkScrollableFrame(
    parent,
    fg_color=COL_BG,               # "#F1F5F9"
    scrollbar_button_color="#CBD5E1",
    scrollbar_button_hover_color=COL_ACCENT
)
```

---

## 4. Espacements Récurrents

### Padding/Margin Standards

```python
# Conteneurs principaux
padx=20, pady=20                    # Marges externes grandes
padx=16, pady=16                    # Marges internes moyennes

# Éléments individuels
padx=10, pady=10                    # Espacement éléments
padx=5, pady=5                      # Espacement serré

# Listes et grilles
padx=8, pady=4                      # Items de liste
padx=3, pady=3                      # Espacement boutons grille
```

### Border Radius (Coins Arrondis)

```python
corner_radius=0                     # Rectangles parfaits (headers)
corner_radius=6                     # Léger arrondi (cartes)
corner_radius=8                     # Arrondi moyen (boutons)
corner_radius=10                    # Arrondi fort (modales)
corner_radius=15                    # Très arrondi (logos)
corner_radius=25                    # Extrêmement arrondi
```

### Dimensions Standard

```python
# Hauteurs
height=30                           # Petits éléments
height=35                           # Boutons moyens
height=38                           # Boutons principaux
height=45                           # Grandes lignes (tableau)
height=72                           # Headers principaux
height=100                          # Cartes complètes

# Largeurs
width=80                            # Boutons étroits
width=120                           # Boutons moyens
width=250                           # Grandes zones

# Frames fixes
height=36                           # Headers de colonnes
height=46                           # Footers
```

### Espacement Vertical dans Cartes

```python
# Structure verticale typique d'une carte
card.pack(fill="x", pady=(6, 0))    # Espacement entre cartes

# Intérieur carte
accent_bar.pack(side="left", fill="y")                    # Barre gauche
left_frame.pack(side="left", padx=(12, 6), fill="y")     # Contenu gauche

# Centrage vertical
spacer_top.pack(expand=True, fill="both")                # Pousse vers le centre
content.pack(fill="x", pady=(0, 5))                      # Contenu centré
spacer_bottom.pack(expand=True, fill="both")             # Équilibre
```

---

## 5. Couleurs Spécifiques par Module/École

### Émargement (emargement.py)

```python
# Fonds spécifiques
COL_BG = "#F1F5F9"                  # Fond principal
COL_WHITE = "#FFFFFF"               # Blanc
COL_HEADER = "#1E3A5F"              # Header bleu marine
top_bar_bg = "#334155"              # Header secondaire gris foncé

# Couleurs jours
presence_green = "#F0FDF4"          # Fond vert présence
absence_red = "#FEF2F2"             # Fond rouge absence
neutral_bg = "#FFFBEB"              # Fond jaune neutre
```

### Fenêtre Principale (fenetre_principale.py)

```python
# Sidebar
sidebar_bg = "#f2f6fb"              # Bleu très pâle
logo_border = "#e1e5e9"             # Gris subtil

# Menu actions
menu_bg = "white"
menu_border = "#d0d7e2"
button_primary = "#89B8E3"          # Bleu moyen
button_hover = "#A1C9F1"            # Bleu clair

# Compteurs
success_bg = "#86efac"              # Vert succès
warning_bg = "#ffd4a3"              # Orange avertissement
error_bg = "#ffb3ba"                # Rose erreur
```

### Gestion Personnel (fenetre_prof.py)

```python
# Thème Inter moderne
button_primary = "#3B82F6"          # Bleu standard
text_primary = "#1E293B"            # Gris foncé
text_secondary = "#6B7280"          # Gris moyen
bg_light = "#F9FAFB"                # Fond très clair
```

### Classes et Écoles (classes_details.py, ajouter_classes.py)

```python
# Popups
popup_bg = "white"
form_bg = "#F3F4F6"                 # Fond de formulaire gris clair
border_subtle = "#E5E7EB"           # Bordures subtiles
```

### Assignation Niveaux (Assignation des Niveaux.py)

```python
# Grands fonds clairs par niveau
level_backgrounds = [
    "#E8F2FA", "#E1EDF8", "#DAE8F6",  # Bleus dégradés
    "#E8F0E8", "#E1F0E6", "#D1EDEA",  #Verts dégradés
    "#FFF4E0", "#FFF0D1", "#FFEBCC",  # Beiges/orange
    "#FCE8E8", "#F0E6F2", "#E8DCE8",  # Roses/violets
    "#E4F2F0", "#DDE5EA", "#FCE4EC"   # Cyans/gris
]

# Interface
header_blue = "#2c3e50"             # Bleu foncé headers
filter_green = "#27ae60"            # Vert filtres
```

---

## Exemples d'Implémentation

### Carte Professeur Émargement

```python
def create_professor_card(parent, prof_data):
    # Carte principale
    card = ctk.CTkFrame(parent, fg_color=COL_WHITE, corner_radius=6, height=100)
    card.pack(fill="x", pady=(6, 0))

    # Barre d'accent école
    school_color = SCHOOL_COLORS.get(prof_data['school'], COL_GREY)
    accent = ctk.CTkFrame(card, fg_color=school_color, width=5, corner_radius=0)
    accent.pack(side="left", fill="y")

    # Nom professeur
    name_label = ctk.CTkLabel(
        card, text=prof_data['name'],
        font=FONT_BODY, text_color=COL_HEADER
    )
    name_label.pack(side="left", padx=(12, 6), pady=10)

    # Boutons jours
    days_frame = ctk.CTkFrame(card, fg_color="transparent")
    days_frame.pack(side="left", padx=8)

    for day in ['L', 'M', 'M', 'J', 'V']:
        btn = ctk.CTkButton(
            days_frame, text=f"{day}\n✓",
            width=64, height=76,
            fg_color=COL_GREEN_BG,
            text_color=COL_GREEN,
            font=FONT_BTN_DAY,
            corner_radius=8
        )
        btn.pack(side="left", padx=3)

    # PDF button
    pdf_btn = ctk.CTkButton(
        card, text="📄\nPDF",
        width=54, height=76,
        fg_color="#EFF6FF",
        text_color=COL_ACCENT,
        corner_radius=8
    )
    pdf_btn.pack(side="right", padx=(6, 8))
```

### Bouton d'Action Standard

```python
def create_action_button(parent, text, command):
    return ctk.CTkButton(
        parent,
        text=text,
        fg_color="#2563EB",          # COL_ACCENT
        hover_color="#1D4ED8",       # Plus foncé
        text_color="white",
        font=("Segoe UI", 13, "bold"),  # FONT_BUTTON
        height=38,
        corner_radius=8,
        command=command
    )
```

### Popup de Confirmation

```python
def show_confirmation_popup(parent, title, message):
    popup = ctk.CTkToplevel(parent)
    popup.title(title)
    popup.geometry("400x200")
    popup.configure(fg_color="white")
    popup.attributes("-topmost", True)
    popup.resizable(False, False)

    # Message
    msg_label = ctk.CTkLabel(
        popup, text=message,
        font=("Segoe UI", 12),
        text_color="#1E293B",
        wraplength=350
    )
    msg_label.pack(pady=20, padx=20)

    # Boutons
    btn_frame = ctk.CTkFrame(popup, fg_color="transparent")
    btn_frame.pack(fill="x", padx=20, pady=(0, 20))

    ctk.CTkButton(
        btn_frame, text="Annuler",
        fg_color="#6B7280", hover_color="#4B5563",
        command=popup.destroy
    ).pack(side="left", padx=(0, 10))

    ctk.CTkButton(
        btn_frame, text="Confirmer",
        fg_color="#DC2626", hover_color="#B91C1C",  # COL_RED
        command=lambda: [confirm_action(), popup.destroy()]
    ).pack(side="right")

    return popup
```

---

## Cohérence Générale

- **Palette limitée** : ~15 couleurs principales, toutes définies dans des constantes
- **Typographie cohérente** : Segoe UI comme police principale, tailles standardisées
- **Composants modulaires** : Boutons, cartes, popups réutilisables
- **Espacement systématique** : Multiples de 4px (4, 8, 12, 16, 20, 24...)
- **Couleurs par école** : Système cohérent pour différencier visuellement les écoles
- **Thème global** : Clair/modern avec accents de couleur pour l'interaction

Ce design system assure une expérience utilisateur cohérente tout en permettant la différenciation visuelle par école et par fonctionnalité.