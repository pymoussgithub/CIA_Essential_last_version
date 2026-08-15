export const colors = {
  // Couleurs principales
  pageBg: '#f0f4ff',           // Fond principal bleu très pâle
  cardBg: '#FFFFFF',           // Blanc pur
  headerBg: '#1E3A5F',         // Bleu marine foncé (headers)
  headerText: '#FFFFFF',       // Blanc pour texte sur header
  accent: '#2563EB',           // Bleu moyen (boutons principaux)

  // Couleurs d'état (succès/erreur)
  success: '#15803D',          // Vert foncé
  successBg: '#DCFCE7',        // Vert très clair (fond succès)
  successHover: '#BBF7D0',     // Vert hover
  error: '#DC2626',            // Rouge
  errorBg: '#FEE2E2',          // Rouge très clair (fond erreur)
  errorHover: '#FECACA',       // Rouge hover
  warning: '#D97706',          // Orange/ambre

  // Couleurs neutres (texte et bordures)
  textPrimary: '#1E293B',      // Gris très foncé
  textSecondary: '#64748B',    // Gris moyen
  grey: '#94A3B8',             // Gris moyen
  greyDark: '#64748B',         // Gris foncé
  border: '#e1e5e9',           // Bordures subtiles
  sidebarBg: '#f2f6fb',        // Bleu très clair sidebar

  // Couleurs spécifiques interface
  buttonPrimary: '#89B8E3',    // Bouton principal
  buttonHover: '#A1C9F1',      // Bouton hover

  // Couleurs d'écoles
  ecoles: {
    ecole_a: { color: '#3b82f6', bg: '#eff6ff' },
    ecole_b: { color: '#10b981', bg: '#f0fdf4' },
    ecole_c_cs: { color: '#f59e0b', bg: '#fffbeb' },
    ecole_c_ci: { color: '#8b5cf6', bg: '#f3e8ff' },
    morning: { color: '#ef4444', bg: '#fef2f2' },
    premium_cs: { color: '#06b6d4', bg: '#ecfeff' },
    premium_cs_2: { color: '#0d9488', bg: '#f0fdfa' },
    premium_ci: { color: '#f97316', bg: '#fff7ed' },
  },

  // Couleurs niveaux pédagogiques (fonds clairs)
  niveaux: [
    '#E8F2FA', '#E1EDF8', '#DAE8F6', '#E8F0E8', '#E1F0E6',
    '#D1EDEA', '#FFF4E0', '#FFF0D1', '#FFEBCC', '#FCE8E8',
    '#F0E6F2', '#E8DCE8', '#E4F2F0', '#DDE5EA', '#FCE4EC'
  ]
}

export const fonts = {
  family: 'Segoe UI, Arial, sans-serif',
  sizes: {
    tiny: '9px',
    small: '11px',
    normal: '12px',
    medium: '13px',
    large: '14px',
    title: '18px',
    titleLarge: '24px'
  },
  weights: {
    normal: 'normal',
    bold: 'bold'
  }
}

export const radius = {
  none: '0',
  small: '6px',
  medium: '8px',
  large: '10px',
  xl: '15px'
}

export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '16px',
  lg: '20px',
  xl: '24px'
}

export const shadows = {
  none: 'none',
  small: '0 1px 3px rgba(0, 0, 0, 0.1)',
  medium: '0 2px 4px rgba(0, 0, 0, 0.1)',
  large: '0 4px 6px rgba(0, 0, 0, 0.1)'
}

export const transitions = {
  fast: 'all 0.15s ease',
  normal: 'all 0.2s ease',
  slow: 'all 0.3s ease'
}