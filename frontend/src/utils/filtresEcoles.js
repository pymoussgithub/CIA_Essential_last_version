const STORAGE_KEY_USER = 'filtresEcoles'
const STORAGE_KEY_ADMIN = 'ecolesDisponiblesAdmin'

function loadFromStorage(key) {
  try {
    const saved = localStorage.getItem(key)
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

function saveToStorage(key, filtres) {
  localStorage.setItem(key, JSON.stringify(filtres))
}

function mergeAvecEcoles(filtres, ecoles) {
  const merged = { ...(filtres || {}) }
  let changed = false
  ;(ecoles || []).forEach((e) => {
    if (e?.cle && !(e.cle in merged)) {
      merged[e.cle] = true
      changed = true
    }
  })
  return { merged, changed }
}

/** Préférences utilisateur : écoles actives dans le header / cartes du dashboard */
export function loadFiltresEcoles() {
  return loadFromStorage(STORAGE_KEY_USER)
}

export function saveFiltresEcoles(filtres) {
  saveToStorage(STORAGE_KEY_USER, filtres)
}

export function mergeFiltresAvecEcoles(filtres, ecoles) {
  return mergeAvecEcoles(filtres, ecoles)
}

export function toggleFiltreEcole(filtres, cle) {
  const actif = filtres[cle] !== false
  const updated = { ...filtres, [cle]: !actif }
  saveFiltresEcoles(updated)
  return updated
}

export function setFiltreEcole(filtres, cle, actif) {
  const updated = { ...filtres, [cle]: actif }
  saveFiltresEcoles(updated)
  return updated
}

export function isEcoleActiveUser(filtres, cle) {
  if (cle in (filtres || {})) return filtres[cle] !== false
  return true
}

/** Réglage admin (GestionModal) : écoles proposées dans le header */
export function loadEcolesDisponiblesAdmin() {
  return loadFromStorage(STORAGE_KEY_ADMIN)
}

export function saveEcolesDisponiblesAdmin(filtres) {
  saveToStorage(STORAGE_KEY_ADMIN, filtres)
}

export function mergeEcolesDisponiblesAvecEcoles(filtres, ecoles) {
  return mergeAvecEcoles(filtres, ecoles)
}

export function setEcoleDisponibleAdmin(filtres, cle, actif) {
  const updated = { ...filtres, [cle]: actif }
  saveEcolesDisponiblesAdmin(updated)
  return updated
}

export function isEcoleDisponibleAdmin(filtres, cle) {
  if (cle in (filtres || {})) return filtres[cle] !== false
  return true
}
