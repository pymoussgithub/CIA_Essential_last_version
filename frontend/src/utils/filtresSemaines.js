const STORAGE_KEY = 'filtresSemaines'

export const SEMAINES_GESTION_MIN = 24
export const SEMAINES_GESTION_MAX = 40

export function numerosSemainesGestion() {
  return Array.from(
    { length: SEMAINES_GESTION_MAX - SEMAINES_GESTION_MIN + 1 },
    (_, i) => String(SEMAINES_GESTION_MIN + i),
  )
}

export function libelleSemaineParNumero(numero) {
  return `Semaine ${String(numero).trim()}`
}

export function defaultFiltresSemaines() {
  const filtres = {}
  numerosSemainesGestion().forEach((numero) => {
    filtres[numero] = true
  })
  return filtres
}

export function loadFiltresSemaines() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return JSON.parse(saved)
  } catch {
    /* ignore */
  }
  return defaultFiltresSemaines()
}

export function saveFiltresSemaines(filtres) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtres))
}

export function setFiltreSemaine(filtres, numero, actif) {
  const key = String(numero)
  const updated = { ...filtres, [key]: actif }
  saveFiltresSemaines(updated)
  return updated
}

export function isSemaineVisible(filtres, numeroSemaine) {
  const key = String(numeroSemaine ?? '').trim()
  if (!key) return false
  if (key in (filtres || {})) return filtres[key] !== false
  const n = Number(key)
  if (Number.isFinite(n) && n >= SEMAINES_GESTION_MIN && n <= SEMAINES_GESTION_MAX) {
    return true
  }
  return false
}

export function dedupeSemainesParNumero(semaines) {
  const parNumero = new Map()
  ;(semaines || []).forEach((semaine) => {
    const key = String(semaine?.numero_semaine ?? '').trim()
    if (!key) return
    const existante = parNumero.get(key)
    if (!existante || Number(semaine.id) < Number(existante.id)) {
      parNumero.set(key, semaine)
    }
  })
  return Array.from(parNumero.values()).sort(
    (a, b) => Number(a.numero_semaine) - Number(b.numero_semaine),
  )
}

export function filterSemainesPourAffichage(semaines, filtres) {
  return dedupeSemainesParNumero(semaines).filter((s) =>
    isSemaineVisible(filtres, s.numero_semaine),
  )
}
