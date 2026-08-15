/**
 * Ordre d'affichage des écoles (header tableau de bord, cartes, fenêtre élèves…).
 * Aligné sur backend/main.py (get_semaine_ecoles).
 */
const CLES_ORDRE = [
  'ecole_a',
  'ecole_b',
  'ECOLE_C_cours_standard',
  'ECOLE_C_cours_intensif',
  'MORNING',
  'ECOLE_PREMIUM_cours_standard',
  'ECOLE_PREMIUM_cours_standard_2',
  'ECOLE_PREMIUM_cours_intensifs',
]

function indexCle(cle) {
  const i = CLES_ORDRE.indexOf(String(cle || '').trim())
  return i === -1 ? 999 : i
}

export function sortEcolesPourAffichage(ecoles) {
  if (!Array.isArray(ecoles)) return []
  return [...ecoles].sort((a, b) => {
    const d = indexCle(a?.cle) - indexCle(b?.cle)
    if (d !== 0) return d
    return String(a?.nom || '').localeCompare(String(b?.nom || ''), 'fr', { sensitivity: 'base' })
  })
}
