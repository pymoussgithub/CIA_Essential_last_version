import React, { useEffect, useMemo, useRef, useState } from 'react'
import { API_URL } from '../config'
import { sortEcolesPourAffichage } from '../utils/ecolesDisplayOrder'
import { colors, fonts, radius, spacing, shadows, transitions } from '../theme'

/** Demande à la fenêtre principale de recharger le Dashboard (stats / classes) pour la semaine affichée. */
function notifyDashboardRefresh() {
  window.electron?.send?.('refresh-dashboard')
}

const T = {
  bg: '#f8f9fc',
  surface: '#ffffff',
  border: '#e4e8f0',
  primary: '#3b5bdb',
  primaryHov: '#2f4ac5',
  text: '#1a1d23',
  muted: '#6b7280',
  subtle: '#9ca3af',
  radius: '14px',
  radiusSm: '8px',
  shadowMd: '0 8px 40px rgba(0,0,0,0.14)',
}

const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

/** Cercle en tirets / pointillés qui tourne (chargement import). */
const IconSpinnerImport = ({ size = 18, color = '#3b5bdb' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ animation: 'importBulkSpin 0.95s linear infinite', transformOrigin: 'center center' }}
    aria-hidden
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeDasharray="2.2 4.8"
    />
  </svg>
)

const IconTodo = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
    <circle cx="12" cy="12" r="9" />
  </svg>
)

const IconOk = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
)

const IconWarn = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M12 2L2 20h20L12 2z"
      stroke="#d97706"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <path d="M12 9v4" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="17" r="1" fill="#d97706" />
  </svg>
)

const IconErr = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M15 9l-6 6M9 9l6 6" />
  </svg>
)

const Btn = ({ onClick, variant = 'secondary', children, title, disabled = false }) => {
  const styles = {
    primary: { bg: T.primary, color: '#fff', border: 'none' },
    secondary: { bg: '#f4f6fb', color: T.text, border: `1px solid ${T.border}` },
  }
  const s = styles[variant] || styles.secondary
  return (
    <button
      onClick={disabled ? undefined : onClick}
      title={title}
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: '8px 14px',
        borderRadius: T.radiusSm,
        fontSize: 13,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
        transition: 'all 0.15s',
        whiteSpace: 'nowrap',
        background: s.bg,
        color: s.color,
        border: s.border,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
      onMouseEnter={(e) => {
        if (disabled) return
        if (variant === 'primary') e.currentTarget.style.background = T.primaryHov
        if (variant === 'secondary') e.currentTarget.style.background = '#eef2ff'
      }}
      onMouseLeave={(e) => {
        if (disabled) return
        if (variant === 'primary') e.currentTarget.style.background = T.primary
        if (variant === 'secondary') e.currentTarget.style.background = '#f4f6fb'
      }}
    >
      {children}
    </button>
  )
}

function resolveEcoleClePure(ecoles, ecoleCle) {
  const raw = String(ecoleCle || '').trim()
  if (!raw) return null
  const list = Array.isArray(ecoles) ? ecoles : []
  const exact = list.find((e) => String(e?.cle) === raw)
  if (exact?.cle) return String(exact.cle)
  const lower = raw.toLowerCase()
  const hit = list.find((e) => String(e?.cle || '').trim().toLowerCase() === lower)
  return hit?.cle ? String(hit.cle) : null
}

function findClasseSallePure(ecoles, ecoleCle, nomSalle) {
  if (!ecoleCle || !nomSalle) return null
  const resolvedCle = resolveEcoleClePure(ecoles, ecoleCle) || String(ecoleCle || '').trim()
  const school = (Array.isArray(ecoles) ? ecoles : []).find((e) => String(e?.cle) === String(resolvedCle))
  const classes = school?.classes || []
  return (
    (Array.isArray(classes) ? classes : []).find(
      (c) => String(c?.nom_salle || '').trim().toLowerCase() === String(nomSalle).trim().toLowerCase()
    ) || null
  )
}

function ecoleCleCsPure(s) {
  return String(s?.cours_standard_ecole_technique_cle ?? s?.classe_ecole_cle ?? '').trim() || null
}

function ecoleCleCiPure(s) {
  return String(s?.cours_intensif_ecole_technique_cle ?? s?.classe_ci_ecole_cle ?? '').trim() || null
}

function profCiPure(s) {
  return String(s?.professeur_ci ?? s?.professeur ?? '').trim()
}

function ecoleCleSupportsAnimateur(ecoleCle) {
  const c = String(ecoleCle || '').trim().toLowerCase()
  return c === 'ecole_a' || c === 'ecole_b' || c === 'ecole-a' || c === 'ecole-b'
}

function computeBulkImportPreview({ eleves, ecoles, profs, animateurs, niveaux }) {
  const eco = Array.isArray(ecoles) ? ecoles : []
  const profList = Array.isArray(profs) ? profs : []
  const animList = Array.isArray(animateurs) ? animateurs : []
  const nivList = Array.isArray(niveaux) ? niveaux : []
  const list = Array.isArray(eleves) ? eleves : []

  const profExists = (nom) => {
    const c = String(nom || '').trim()
    if (!c) return true
    return profList.some((p) => String(p?.nom || '').trim().toLowerCase() === c.toLowerCase())
  }

  const animExists = (nom) => {
    const c = String(nom || '').trim()
    if (!c) return true
    return animList.some((a) => String(a?.nom || '').trim().toLowerCase() === c.toLowerCase())
  }

  const niveauLabel = (code) => {
    const c = String(code || '').trim()
    if (!c) return '—'
    const n = nivList.find((x) => String(x?.code) === c)
    return n?.libelle ? `${c} — ${n.libelle}` : c
  }

  const classesMissing = new Map()
  /** @type {Map<string, { nom: string, classes: Set<string> }>} */
  const profsMissing = new Map()
  /** @type {Map<string, { nom: string, classes: Set<string> }>} */
  const animateursMissing = new Map()

  const addProfClasse = (nomProf, track, ecoleNom, nomSalle) => {
    const pn = String(nomProf || '').trim()
    if (!pn) return
    const k = pn.toLowerCase()
    const label = `${track} · ${ecoleNom} — salle ${nomSalle}`
    if (!profsMissing.has(k)) profsMissing.set(k, { nom: pn, classes: new Set() })
    profsMissing.get(k).classes.add(label)
  }

  const addAnimClasse = (nomAnim, ecoleNom, nomSalle) => {
    const an = String(nomAnim || '').trim()
    if (!an) return
    const k = an.toLowerCase()
    const label = `Standard · ${ecoleNom} — salle ${nomSalle}`
    if (!animateursMissing.has(k)) animateursMissing.set(k, { nom: an, classes: new Set() })
    animateursMissing.get(k).classes.add(label)
  }

  for (const src of list) {
    const nc = String(src?.niveau_code || '').trim()

    const nomStd = String(src?.classe_nom_salle || '').trim()
    const cleStd = ecoleCleCsPure(src)
    if (nomStd && cleStd) {
      const ex = findClasseSallePure(eco, cleStd, nomStd)
      if (!ex) {
        const resolved = resolveEcoleClePure(eco, cleStd) || cleStd
        const school = eco.find((e) => String(e?.cle) === String(resolved))
        const k = `std|${resolved}|${nomStd.toLowerCase()}`
        if (!classesMissing.has(k)) {
          classesMissing.set(k, {
            key: k,
            track: 'Standard',
            ecoleNom: school?.nom || resolved,
            ecoleCle: resolved,
            nomSalle: nomStd,
            niveauCode: nc,
          })
        }
      }
      const pn = String(src?.professeur || '').trim()
      if (pn && !profExists(pn)) {
        const resolved = resolveEcoleClePure(eco, cleStd) || cleStd
        const school = eco.find((e) => String(e?.cle) === String(resolved))
        const ecoleNom = school?.nom || resolved
        addProfClasse(pn, 'Standard', ecoleNom, nomStd)
      }
      const resolvedAnim = resolveEcoleClePure(eco, cleStd) || cleStd
      const an = String(src?.animateur || '').trim()
      if (an && !animExists(an) && ecoleCleSupportsAnimateur(resolvedAnim)) {
        const school = eco.find((e) => String(e?.cle) === String(resolvedAnim))
        const ecoleNom = school?.nom || resolvedAnim
        addAnimClasse(an, ecoleNom, nomStd)
      }
    }

    const nomCi = String(src?.classe_ci_nom_salle || '').trim()
    const cleCi = ecoleCleCiPure(src)
    if (nomCi && cleCi) {
      const ex = findClasseSallePure(eco, cleCi, nomCi)
      if (!ex) {
        const resolved = resolveEcoleClePure(eco, cleCi) || cleCi
        const school = eco.find((e) => String(e?.cle) === String(resolved))
        const k = `ci|${resolved}|${nomCi.toLowerCase()}`
        if (!classesMissing.has(k)) {
          classesMissing.set(k, {
            key: k,
            track: 'Intensif (C/CI, Premium/CI)',
            ecoleNom: school?.nom || resolved,
            ecoleCle: resolved,
            nomSalle: nomCi,
            niveauCode: nc,
          })
        }
      }
      const pn = profCiPure(src)
      if (pn && !profExists(pn)) {
        const resolved = resolveEcoleClePure(eco, cleCi) || cleCi
        const school = eco.find((e) => String(e?.cle) === String(resolved))
        const ecoleNom = school?.nom || resolved
        addProfClasse(pn, 'Intensif (C/CI, Premium/CI)', ecoleNom, nomCi)
      }
    }
  }

  const classesList = [...classesMissing.values()].sort((a, b) =>
    `${a.ecoleNom} ${a.nomSalle}`.localeCompare(`${b.ecoleNom} ${b.nomSalle}`, 'fr', { sensitivity: 'base' })
  )
  const profsWithClasses = [...profsMissing.values()]
    .map((v) => ({
      nom: v.nom,
      classes: [...v.classes].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })),
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))

  const animateursWithClasses = [...animateursMissing.values()]
    .map((v) => ({
      nom: v.nom,
      classes: [...v.classes].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })),
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))

  return {
    classesList,
    profsWithClasses,
    animateursWithClasses,
    hasSchoolsData: eco.length > 0,
    niveauLabel,
  }
}

function ImportOtherWeekModal({ isOpen, onClose, semaineId, onImportComplete }) {
  const notifyImportEffects = () => {
    notifyDashboardRefresh()
    onImportComplete?.()
  }
  const [semaines, setSemaines] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedSourceWeekId, setSelectedSourceWeekId] = useState('')
  const [statsByWeekId, setStatsByWeekId] = useState({})
  const [statsLoading, setStatsLoading] = useState(false)
  const [currentWeekMatrixImported, setCurrentWeekMatrixImported] = useState(null) // null = inconnu, boolean sinon
  const [needCurrentMatrixPopupOpen, setNeedCurrentMatrixPopupOpen] = useState(false)
  const [overlapPopupOpen, setOverlapPopupOpen] = useState(false)
  const [overlapLoading, setOverlapLoading] = useState(false)
  const [overlapError, setOverlapError] = useState(null)
  const [overlapEleves, setOverlapEleves] = useState([])
  const [currentElevesById, setCurrentElevesById] = useState({})
  const [overlapElevesListExpanded, setOverlapElevesListExpanded] = useState(false)

  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkError, setBulkError] = useState(null)
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 })
  /** @type {{ [eleveId: string]: { status: 'pending' | 'running' | 'ok' | 'warn' | 'error', detail?: string } }} */
  const [bulkStudentUi, setBulkStudentUi] = useState({})
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)
  const [bulkOptCreateClasses, setBulkOptCreateClasses] = useState(true)
  const [bulkOptCreateProfs, setBulkOptCreateProfs] = useState(true)

  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardIdx, setWizardIdx] = useState(0)
  const [wizardBusy, setWizardBusy] = useState(false)
  const [wizardError, setWizardError] = useState(null)
  const [wizardLog, setWizardLog] = useState([])
  const [wizardClasse, setWizardClasse] = useState(null) // { id, nom_salle, ecole_cle }
  const [wizardEcoleCleOverride, setWizardEcoleCleOverride] = useState('')
  const [wizEcoleOpen, setWizEcoleOpen] = useState(false)
  const [wizCreateClasseOpen, setWizCreateClasseOpen] = useState(false)
  const [wizClasseNiveauOpen, setWizClasseNiveauOpen] = useState(false)
  const [wizProfOpen, setWizProfOpen] = useState(false)
  const [wizClasseNiveauCode, setWizClasseNiveauCode] = useState('')
  const wizardCarouselRef = useRef(null)
  const bulkImportListScrollRef = useRef(null)

  const [niveaux, setNiveaux] = useState([])
  const [ecoles, setEcoles] = useState([])
  const [profs, setProfs] = useState([])
  const [animateurs, setAnimateurs] = useState([])
  const [refLoading, setRefLoading] = useState(false)

  const currentWeekId = useMemo(() => {
    const n = Number(semaineId)
    return Number.isFinite(n) ? n : null
  }, [semaineId])

  const availableWeeks = useMemo(() => {
    if (!Array.isArray(semaines)) return []
    if (!currentWeekId) return semaines
    return semaines.filter((s) => Number(s.id) !== currentWeekId)
  }, [semaines, currentWeekId])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen) return
    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch(`${API_URL}/semaines`)
        if (!res.ok) throw new Error(`Erreur HTTP: ${res.status}`)
        const data = await res.json()
        setSemaines(data.semaines || [])
      } catch (e) {
        console.error('Erreur chargement semaines:', e)
        setError('Erreur lors du chargement des semaines')
        setSemaines([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    if (!currentWeekId) {
      setCurrentWeekMatrixImported(null)
      return
    }

    const loadCurrentWeekStats = async () => {
      try {
        const res = await fetch(`${API_URL}/semaines/${currentWeekId}/stats`)
        if (!res.ok) throw new Error(`Erreur HTTP: ${res.status}`)
        const data = await res.json()
        if (typeof data?.matrix_present === 'boolean') {
          setCurrentWeekMatrixImported(data.matrix_present)
          return
        }
        const total = data?.total_eleves
        setCurrentWeekMatrixImported(typeof total === 'number' ? total > 0 : false)
      } catch (e) {
        console.error('Erreur chargement stats semaine courante:', e)
        // En cas d'erreur, on considère "inconnu" et on ne bloque pas à tort.
        setCurrentWeekMatrixImported(null)
      }
    }

    loadCurrentWeekStats()
  }, [isOpen, currentWeekId])

  useEffect(() => {
    if (!isOpen) return
    if (availableWeeks.length === 0) {
      setStatsByWeekId({})
      return
    }

    const loadStats = async () => {
      try {
        setStatsLoading(true)
        const pairs = await Promise.all(
          availableWeeks.map(async (s) => {
            try {
              const res = await fetch(`${API_URL}/semaines/${s.id}/stats`)
              if (!res.ok) throw new Error(`Erreur HTTP: ${res.status}`)
              const data = await res.json()
              return [String(s.id), data]
            } catch {
              return [String(s.id), null]
            }
          })
        )
        setStatsByWeekId(Object.fromEntries(pairs))
      } finally {
        setStatsLoading(false)
      }
    }

    loadStats()
  }, [isOpen, availableWeeks])

  useEffect(() => {
    if (!isOpen) return
    setSelectedSourceWeekId('')
    setNeedCurrentMatrixPopupOpen(false)
    setOverlapPopupOpen(false)
    setOverlapLoading(false)
    setOverlapError(null)
    setOverlapEleves([])
    setCurrentElevesById({})
    setBulkBusy(false)
    setBulkError(null)
    setBulkProgress({ done: 0, total: 0 })
    setBulkStudentUi({})
    setBulkConfirmOpen(false)
    setBulkOptCreateClasses(true)
    setBulkOptCreateProfs(true)
    setWizardOpen(false)
    setWizardIdx(0)
    setWizardBusy(false)
    setWizardError(null)
    setWizardLog([])
    setNiveaux([])
    setEcoles([])
    setProfs([])
    setAnimateurs([])
    setRefLoading(false)
  }, [isOpen])

  useEffect(() => {
    if (!bulkBusy) return
    const runningId = Object.keys(bulkStudentUi).find((id) => bulkStudentUi[id]?.status === 'running')
    if (!runningId) return
    const id = requestAnimationFrame(() => {
      const root = bulkImportListScrollRef.current
      if (!root) return
      const row = root.querySelector(`[data-bulk-row="${runningId}"]`)
      row?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(id)
  }, [bulkBusy, bulkStudentUi])

  const canImport = Boolean(selectedSourceWeekId)

  const weekLabel = (id) => {
    const nid = Number(id)
    const s = (Array.isArray(semaines) ? semaines : []).find((x) => Number(x?.id) === nid)
    if (!s) return `Semaine ${id}`
    const n = s?.numero_semaine
    const lib = String(s?.libelle || '').trim()
    if (lib) return lib
    if (Number.isFinite(Number(n))) return `Semaine ${n}`
    return `Semaine ${s.id}`
  }

  const elevesListToById = (list) =>
    Object.fromEntries(
      (Array.isArray(list) ? list : [])
        .map((e) => (Number.isFinite(Number(e?.id)) ? [String(e.id), e] : null))
        .filter(Boolean)
    )

  const computeOverlapEleves = (curEleves, srcEleves) => {
    const curSet = new Set(
      (Array.isArray(curEleves) ? curEleves : []).map((e) => Number(e?.id)).filter(Number.isFinite)
    )
    return (Array.isArray(srcEleves) ? srcEleves : [])
      .filter((e) => curSet.has(Number(e?.id)))
      .sort((a, b) => String(a?.nom || '').localeCompare(String(b?.nom || ''), 'fr', { sensitivity: 'base' }))
  }

  /** Recharge les élèves des deux semaines (dont les dates à jour sur la source). */
  const fetchOverlapElevesFromApi = async (sourceId) => {
    if (!currentWeekId || !Number.isFinite(Number(sourceId))) {
      throw new Error('Semaine source ou cible invalide')
    }
    const [curRes, srcRes] = await Promise.all([
      fetch(`${API_URL}/semaines/${currentWeekId}/eleves`),
      fetch(`${API_URL}/semaines/${Number(sourceId)}/eleves`),
    ])
    if (!curRes.ok) throw new Error(`Erreur HTTP (semaine courante): ${curRes.status}`)
    if (!srcRes.ok) throw new Error(`Erreur HTTP (semaine source): ${srcRes.status}`)
    const [curEleves, srcEleves] = await Promise.all([curRes.json(), srcRes.json()])
    const overlap = computeOverlapEleves(curEleves, srcEleves)
    setCurrentElevesById(elevesListToById(curEleves))
    setOverlapEleves(overlap)
    return overlap
  }

  const handleImport = async () => {
    if (!canImport) return
    // Si la semaine cible n'a pas de Matrix, on doit d'abord l'importer.
    // (On ne bloque pas si l'état est "inconnu" suite à une erreur réseau)
    if (currentWeekMatrixImported === false) {
      setNeedCurrentMatrixPopupOpen(true)
      return
    }

    if (!currentWeekId) return

    try {
      setOverlapLoading(true)
      setOverlapError(null)
      setOverlapEleves([])
      setBulkStudentUi({})
      setBulkProgress({ done: 0, total: 0 })
      setBulkBusy(false)
      setBulkError(null)

      await fetchOverlapElevesFromApi(Number(selectedSourceWeekId))
      setOverlapPopupOpen(true)
    } catch (e) {
      console.error('Erreur calcul intersection élèves:', e)
      setOverlapError("Impossible de calculer les doublons entre les deux semaines.")
      setOverlapPopupOpen(true)
    } finally {
      setOverlapLoading(false)
    }
  }

  /** Classe assignée sur la semaine importée (source) : CS et/ou CI. */
  const sourceHasClasseAssignee = (src) => {
    if (!src) return false
    const hasClasseStd = Boolean(src?.classe_id) || Boolean(String(src?.classe_nom_salle || '').trim())
    const hasClasseCi = Boolean(src?.classe_ci_id) || Boolean(String(src?.classe_ci_nom_salle || '').trim())
    return hasClasseStd || hasClasseCi
  }

  const elevesAvecInfosSource = useMemo(() => {
    return overlapEleves.filter((src) => sourceHasClasseAssignee(src))
  }, [overlapEleves])

  const bulkImportPreview = useMemo(
    () =>
      computeBulkImportPreview({
        eleves: elevesAvecInfosSource,
        ecoles,
        profs,
        animateurs,
        niveaux,
      }),
    [elevesAvecInfosSource, ecoles, profs, animateurs, niveaux]
  )

  useEffect(() => {
    if (overlapPopupOpen) setOverlapElevesListExpanded(false)
  }, [overlapPopupOpen])

  useEffect(() => {
    if (!wizardOpen) return
    const root = wizardCarouselRef.current
    if (!root) return
    const card = root.querySelector(`[data-wizard-card="${wizardIdx}"]`)
    card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [wizardIdx, wizardOpen])

  useEffect(() => {
    if (!wizardOpen) return
    setWizardClasse(null)
    setWizardEcoleCleOverride('')
    setWizEcoleOpen(false)
    setWizCreateClasseOpen(false)
    setWizClasseNiveauOpen(false)
    setWizProfOpen(false)
    setWizClasseNiveauCode('')
  }, [wizardIdx, wizardOpen])

  // Important: keep hook order stable even when closed.
  if (!isOpen) return null

  const loadWizardRefs = async () => {
    if (!currentWeekId) return
    try {
      setRefLoading(true)
      const [nivRes, ecoRes, profRes, animRes] = await Promise.all([
        fetch(`${API_URL}/niveaux`),
        fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`),
        fetch(`${API_URL}/personnel?type=professeur&semaine_id=${currentWeekId}`),
        fetch(`${API_URL}/personnel?type=animateur&semaine_id=${currentWeekId}`),
      ])
      const [nivData, ecoData, profData, animData] = await Promise.all([
        nivRes.json(),
        ecoRes.json(),
        profRes.json(),
        animRes.json(),
      ])
      setNiveaux(Array.isArray(nivData?.niveaux) ? nivData.niveaux : [])
      setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
      setProfs(Array.isArray(profData) ? profData : [])
      setAnimateurs(Array.isArray(animData) ? animData : [])
    } catch (e) {
      console.error('Erreur chargement refs import:', e)
      setWizardError("Impossible de charger les données (niveaux/classes/profs/animateurs) pour l'assistant d'import.")
    } finally {
      setRefLoading(false)
    }
  }

  const openWizard = async () => {
    if (!selectedSourceWeekId || elevesAvecInfosSource.length === 0) return
    setWizardError(null)
    setWizardLog([])
    setWizardIdx(0)
    setWizardClasse(null)
    setWizardEcoleCleOverride('')
    setWizEcoleOpen(false)
    setWizCreateClasseOpen(false)
    setWizClasseNiveauOpen(false)
    setWizProfOpen(false)
    setWizClasseNiveauCode('')
    try {
      const overlap = await fetchOverlapElevesFromApi(Number(selectedSourceWeekId))
      if (overlap.filter(sourceHasClasseAssignee).length === 0) return
    } catch (e) {
      console.error(e)
      setWizardError("Impossible de recharger les données de la semaine source.")
      return
    }
    setWizardOpen(true)
    await loadWizardRefs()
  }

  const activeSource = elevesAvecInfosSource[wizardIdx] || null
  const activeCurrent = activeSource ? currentElevesById[String(activeSource.id)] : null

  const resolveEcoleCleInCurrentWeek = (ecoleCle) => {
    const raw = String(ecoleCle || '').trim()
    if (!raw) return null
    const list = Array.isArray(ecoles) ? ecoles : []
    const exact = list.find((e) => String(e?.cle) === raw)
    if (exact?.cle) return String(exact.cle)
    const lower = raw.toLowerCase()
    const ci = list.find((e) => String(e?.cle || '').trim().toLowerCase() === lower)
    return ci?.cle ? String(ci.cle) : null
  }

  /** Libellé Matrix / campus affiché (indépendant de la clé technique). */
  const campusCsLibelle = (s) => String(s?.cours_standard_campus ?? s?.cours_standard_ecole_cle ?? '').trim() || null

  /** Clé technique ecoles.cle : champ dédié ou dérivée de la classe CS sur la semaine source. */
  const ecoleTechniqueCleCs = (s) =>
    String(s?.cours_standard_ecole_technique_cle ?? s?.classe_ecole_cle ?? '').trim() || null

  /** Libellé campus / Matrix pour le cours intensif (C/CI, Premium/CI). */
  const campusCiLibelle = (s) => String(s?.cours_intensif_campus ?? s?.cours_intensif_ecole_cle ?? '').trim() || null

  /** Clé technique ecoles.cle pour les classes d'écoles intensives. */
  const ecoleTechniqueCleCi = (s) =>
    String(s?.cours_intensif_ecole_technique_cle ?? s?.classe_ci_ecole_cle ?? '').trim() || null

  const profCiPourImport = (s) => String(s?.professeur_ci ?? s?.professeur ?? '').trim()

  /** Salle utilisée par l'assistant : standard si renseignée, sinon salle cours intensif. */
  const wizardNomSalleSource = (s) =>
    String(s?.classe_nom_salle || '').trim() || String(s?.classe_ci_nom_salle || '').trim()

  /** Assistant : affectation via `/classe-ci` (élève sans salle standard mais avec classe CI). */
  const wizardAssignUsesCiOnly = (s) =>
    !String(s?.classe_nom_salle || '').trim() && Boolean(String(s?.classe_ci_nom_salle || '').trim())

  const wizardEcoleCleParDefaut = (s) => ecoleTechniqueCleCs(s) || ecoleTechniqueCleCi(s)

  const wizardProfPourSuivi = (s) => (wizardAssignUsesCiOnly(s) ? profCiPourImport(s) : String(s?.professeur || '').trim())

  const libelleSalleImportListe = (e) => {
    const std = String(e?.classe_nom_salle || '').trim()
    const ci = String(e?.classe_ci_nom_salle || '').trim()
    if (std && ci) return `${std} · CI ${ci}`
    if (ci) return `CI ${ci}`
    return std
  }

  const wizardTargetEcoleCleForCreate =
    activeSource ? String(wizardEcoleCleOverride || '').trim() || wizardEcoleCleParDefaut(activeSource) || '' : ''
  const wizardTargetEcoleNomForCreate = wizardTargetEcoleCleForCreate
    ? (Array.isArray(ecoles) ? ecoles : []).find((e) => String(e?.cle) === String(wizardTargetEcoleCleForCreate))?.nom
    : null

  const findExistingClasse = (ecoleCle, nomSalle) => {
    if (!ecoleCle || !nomSalle) return null
    const resolvedCle = resolveEcoleCleInCurrentWeek(ecoleCle) || String(ecoleCle || '').trim()
    const school = (Array.isArray(ecoles) ? ecoles : []).find((e) => String(e?.cle) === String(resolvedCle))
    const classes = school?.classes || []
    return (Array.isArray(classes) ? classes : []).find((c) => String(c?.nom_salle || '').trim().toLowerCase() === String(nomSalle).trim().toLowerCase()) || null
  }

  const findClasseInEcoles = (classeId) => {
    const id = Number(classeId)
    if (!Number.isFinite(id)) return null
    for (const e of Array.isArray(ecoles) ? ecoles : []) {
      const list = e?.classes
      if (!Array.isArray(list)) continue
      const c = list.find((x) => Number(x?.id) === id)
      if (c) return c
    }
    return null
  }

  const profNomsEgaux = (a, b) =>
    String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()

  const ensureProfInWeek = async (profNom) => {
    const clean = String(profNom || '').trim()
    if (!clean) return null
    const existing = profs.find((p) => String(p?.nom || '').trim().toLowerCase() === clean.toLowerCase())
    if (existing) return existing

    const res = await fetch(`${API_URL}/semaines/${currentWeekId}/intervenants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom: clean, type: 'professeur', classe_ids: [] }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.detail || `Erreur import professeur: ${res.status}`)

    const reload = await fetch(`${API_URL}/personnel?type=professeur&semaine_id=${currentWeekId}`)
    const reloadData = await reload.json().catch(() => [])
    const newList = Array.isArray(reloadData) ? reloadData : []
    setProfs(newList)
    return newList.find((p) => String(p?.nom || '').trim().toLowerCase() === clean.toLowerCase()) || null
  }

  const ensureAnimateurInWeek = async (animNom) => {
    const clean = String(animNom || '').trim()
    if (!clean) return null
    const existing = animateurs.find((a) => String(a?.nom || '').trim().toLowerCase() === clean.toLowerCase())
    if (existing) return existing

    const res = await fetch(`${API_URL}/semaines/${currentWeekId}/intervenants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom: clean, type: 'animateur', classe_ids: [] }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.detail || `Erreur import animateur: ${res.status}`)

    const reload = await fetch(`${API_URL}/personnel?type=animateur&semaine_id=${currentWeekId}`)
    const reloadData = await reload.json().catch(() => [])
    const newList = Array.isArray(reloadData) ? reloadData : []
    setAnimateurs(newList)
    return newList.find((a) => String(a?.nom || '').trim().toLowerCase() === clean.toLowerCase()) || null
  }

  const assignAnimateurToClasse = async (classeId, animNom, ecoleCle) => {
    const clean = String(animNom || '').trim()
    if (!classeId || !clean || !ecoleCleSupportsAnimateur(ecoleCle)) return

    const snap = findClasseInEcoles(classeId)
    const animSurClasse = String(snap?.animateur || '').trim()
    if (animSurClasse && profNomsEgaux(animSurClasse, clean)) return

    let aid = animateurs.find((a) => String(a?.nom || '').trim().toLowerCase() === clean.toLowerCase())?.id
    if (!aid) {
      const a = await ensureAnimateurInWeek(clean)
      aid = a?.id
    }
    if (!aid) return

    await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${classeId}/animateur`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personnel_id: aid }),
    })
    const ecoRes = await fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`)
    const ecoData = await ecoRes.json().catch(() => [])
    setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
  }

  const logLine = (msg) => setWizardLog((prev) => [...prev, msg])

  const nextEleve = async () => {
    const cur = elevesAvecInfosSource[wizardIdx]
    if (cur && currentWeekId) {
      try {
        await apiJson(`${API_URL}/eleves/${cur.id}/campus-standard`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semaine_id: currentWeekId,
            campus: campusCsLibelle(cur) ?? '',
            ecole_technique_cle: ecoleTechniqueCleCs(cur),
          }),
        })
      } catch (e) {
        logLine(`(${cur?.nom || cur?.id}) Campus CS: ${String(e?.message || e)}`)
      }
      try {
        await apiJson(`${API_URL}/eleves/${cur.id}/campus-intensif`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semaine_id: currentWeekId,
            campus: campusCiLibelle(cur) ?? '',
            ecole_technique_cle: ecoleTechniqueCleCi(cur),
          }),
        })
      } catch (e) {
        logLine(`(${cur?.nom || cur?.id}) Campus CI: ${String(e?.message || e)}`)
      }
      notifyImportEffects()
    }
    const next = wizardIdx + 1
    if (next >= elevesAvecInfosSource.length) {
      setWizardOpen(false)
      return
    }
    setWizardIdx(next)
    setWizardError(null)
  }

  const apiJson = async (url, options) => {
    const res = await fetch(url, options)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.detail || `Erreur HTTP: ${res.status}`)
    return data
  }

  const normalizeDateField = (value) => {
    if (value == null) return null
    const trimmed = String(value).trim()
    return trimmed || null
  }

  /** Recopie les dates CS/CI de la semaine source vers la semaine courante. */
  const syncStudentDatesFromSource = async (src, rowNotes = null) => {
    if (!src?.id || !currentWeekId) return
    const note = (msg) => {
      if (rowNotes) rowNotes.push(msg)
    }
    try {
      await apiJson(`${API_URL}/eleves/${src.id}/cours-standard?semaine_id=${currentWeekId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          debut: normalizeDateField(src.cours_standard_debut),
          fin: normalizeDateField(src.cours_standard_fin),
        }),
      })
    } catch (e) {
      note(`Dates CS: ${String(e?.message || e)}`)
    }
    try {
      await apiJson(`${API_URL}/eleves/${src.id}/cours-intensif?semaine_id=${currentWeekId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          debut: normalizeDateField(src.cours_intensif_debut),
          fin: normalizeDateField(src.cours_intensif_fin),
        }),
      })
    } catch (e) {
      note(`Dates CI: ${String(e?.message || e)}`)
    }
  }

  const refreshCurrentWeekElevesMap = async () => {
    if (!currentWeekId) return
    try {
      const curRes = await fetch(`${API_URL}/semaines/${currentWeekId}/eleves`)
      if (!curRes.ok) return
      const curEleves = await curRes.json()
      setCurrentElevesById(elevesListToById(curEleves))
    } catch (e) {
      console.error(e)
    }
  }

  const reloadEcolesForWeek = async () => {
    if (!currentWeekId) return
    try {
      const ecoRes = await fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`)
      const ecoData = await ecoRes.json().catch(() => [])
      setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
    } catch (e) {
      console.error(e)
    }
  }

  const finalizeWizardAssign = async (classeId) => {
    if (!activeSource || !classeId) return
    setWizardBusy(true)
    setWizardError(null)
    try {
      const usesCi = wizardAssignUsesCiOnly(activeSource)
      if (usesCi) {
        await apiJson(`${API_URL}/eleves/${activeSource.id}/ci?semaine_id=${currentWeekId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ a_cours_intensif: true }),
        })
      }
      const path = usesCi ? 'classe-ci' : 'classe'
      await apiJson(`${API_URL}/eleves/${activeSource.id}/${path}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classe_id: classeId, semaine_id: currentWeekId }),
      })
      logLine(`(${activeSource.nom}) Élève assigné à la classe${usesCi ? ' (cours intensif)' : ''}.`)
      await syncStudentDatesFromSource(activeSource)
      await refreshCurrentWeekElevesMap()
      notifyImportEffects()
    } catch (e) {
      console.error(e)
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const maybeAnimateurThenAssign = async (classeId) => {
    const src = activeSource
    if (!src || !classeId) return
    const animNom = String(src?.animateur || '').trim()
    if (!animNom) return
    const ecoleCle =
      resolveEcoleCleInCurrentWeek(String(wizardEcoleCleOverride || '').trim() || wizardEcoleCleParDefaut(src)) ||
      String(wizardEcoleCleOverride || '').trim() ||
      wizardEcoleCleParDefaut(src)
    if (!ecoleCleSupportsAnimateur(ecoleCle)) return
    setWizardBusy(true)
    try {
      await assignAnimateurToClasse(classeId, animNom, ecoleCle)
      logLine(`(${src.nom}) Animateur assigné à la classe.`)
    } catch (e) {
      console.error(e)
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const finishClasseWizard = async (classeId) => {
    await maybeAnimateurThenAssign(classeId)
    await finalizeWizardAssign(classeId)
  }

  const maybeProfThenAssign = async (classeId) => {
    const src = activeSource
    if (!src || !classeId) return
    const profNom = wizardProfPourSuivi(src)
    if (!profNom) {
      await finishClasseWizard(classeId)
      return
    }
    const snap = findClasseInEcoles(classeId)
    const profSurClasse = String(snap?.professeur || '').trim()
    if (profSurClasse && profNomsEgaux(profSurClasse, profNom)) {
      await finishClasseWizard(classeId)
      return
    }
    const exists = profs.find((p) => String(p?.nom || '').trim().toLowerCase() === profNom.toLowerCase())
    if (exists?.id) {
      setWizardBusy(true)
      try {
        await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${classeId}/professeur`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ personnel_id: exists.id }),
        })
        logLine(`(${src.nom}) Professeur assigné à la classe.`)
        const ecoRes = await fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`)
        const ecoData = await ecoRes.json().catch(() => [])
        setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
      } catch (e) {
        console.error(e)
        setWizardError(String(e?.message || e))
      } finally {
        setWizardBusy(false)
      }
      await finishClasseWizard(classeId)
      return
    }
    setWizProfOpen(true)
  }

  const wizProfConfirmYes = async () => {
    const classeId = wizardClasse?.id
    const src = activeSource
    if (!classeId || !src) return
    const profNom = wizardProfPourSuivi(src)
    setWizardBusy(true)
    try {
      const prof = await ensureProfInWeek(profNom)
      if (prof?.id) {
        await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${classeId}/professeur`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ personnel_id: prof.id }),
        })
        logLine(`(${src.nom}) Professeur créé ou relié — assigné à la classe.`)
        const ecoRes = await fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`)
        const ecoData = await ecoRes.json().catch(() => [])
        setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
      }
      setWizProfOpen(false)
      await finishClasseWizard(classeId)
    } catch (e) {
      console.error(e)
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const wizProfConfirmNo = async () => {
    const classeId = wizardClasse?.id
    setWizProfOpen(false)
    if (classeId) await finishClasseWizard(classeId)
  }

  const pipelineAfterEcole = async (ecoleCle) => {
    const src = activeSource
    if (!src || !currentWeekId) return
    const nomSalle = wizardNomSalleSource(src)
    if (!nomSalle) return
    const resolvedCle = resolveEcoleCleInCurrentWeek(ecoleCle) || String(ecoleCle || '').trim()
    const existing = findExistingClasse(resolvedCle, nomSalle)
    if (existing?.id) {
      setWizardClasse({ id: existing.id, nom_salle: existing.nom_salle, ecole_cle: resolvedCle })
      const classeDejaUnNiveau = Boolean(String(existing?.niveau ?? '').trim())
      if (classeDejaUnNiveau) {
        await maybeProfThenAssign(existing.id)
        return
      }
      setWizClasseNiveauCode(String(src.niveau_code || '').trim())
      setWizClasseNiveauOpen(true)
      return
    }
    setWizClasseNiveauCode(String(src.niveau_code || '').trim())
    setWizCreateClasseOpen(true)
  }

  const confirmWizardEcole = async () => {
    const cle = String(wizardEcoleCleOverride || '').trim()
    if (!cle) {
      setWizardError('Choisis une école.')
      return
    }
    setWizEcoleOpen(false)
    setWizardBusy(true)
    setWizardError(null)
    try {
      await pipelineAfterEcole(cle)
    } catch (e) {
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const confirmWizardCreateClasse = async () => {
    const src = activeSource
    if (!src || !currentWeekId) return
    const ecoleCle = String(wizardEcoleCleOverride || '').trim() || wizardEcoleCleParDefaut(src)
    const nomSalle = wizardNomSalleSource(src)
    setWizardBusy(true)
    setWizardError(null)
    try {
      const created = await apiJson(`${API_URL}/semaines/${currentWeekId}/ecoles/${encodeURIComponent(ecoleCle)}/classes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nom_salle: String(nomSalle),
          niveau_code: String(wizClasseNiveauCode || ''),
        }),
      })
      const id = created?.id
      if (!id) throw new Error('Classe créée mais ID introuvable.')
      logLine(`(${src.nom}) Classe créée : ${nomSalle}.`)
      const ecoRes = await fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`)
      const ecoData = await ecoRes.json().catch(() => [])
      setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
      setWizCreateClasseOpen(false)
      setWizardClasse({ id, nom_salle: nomSalle, ecole_cle: ecoleCle })
      await maybeProfThenAssign(id)
    } catch (e) {
      console.error(e)
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const confirmWizardClasseNiveauExisting = async () => {
    if (!wizardClasse?.id) return
    const code = String(wizClasseNiveauCode || '').trim()
    setWizardBusy(true)
    setWizardError(null)
    try {
      if (code) {
        await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${wizardClasse.id}/niveau`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ niveau_code: code }),
        })
        logLine(`(${activeSource?.nom}) Niveau de classe mis à jour : ${code}.`)
        const ecoRes = await fetch(`${API_URL}/semaines/${currentWeekId}/ecoles`)
        const ecoData = await ecoRes.json().catch(() => [])
        setEcoles(sortEcolesPourAffichage(Array.isArray(ecoData) ? ecoData : []))
      }
      setWizClasseNiveauOpen(false)
      await maybeProfThenAssign(wizardClasse.id)
    } catch (e) {
      console.error(e)
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const handleWizardAssignClick = async () => {
    if (!activeSource || wizardBusy || refLoading) return
    setWizardBusy(true)
    setWizardError(null)
    try {
      if (activeSource.niveau_id) {
        await apiJson(`${API_URL}/eleves/${activeSource.id}/niveau`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ niveau_id: activeSource.niveau_id }),
        })
        logLine(`(${activeSource.nom}) Niveau élève appliqué.`)
        notifyImportEffects()
      }
      const nomSalle = wizardNomSalleSource(activeSource)
      if (!nomSalle) {
        setWizardError('Pas de salle renseignée sur la semaine source.')
        return
      }
      const ecoleCleRaw = String(wizardEcoleCleOverride || '').trim() || wizardEcoleCleParDefaut(activeSource)
      if (!ecoleCleRaw || !resolveEcoleCleInCurrentWeek(ecoleCleRaw)) {
        setWizEcoleOpen(true)
        return
      }
      await pipelineAfterEcole(ecoleCleRaw)
    } catch (e) {
      console.error(e)
      setWizardError(String(e?.message || e))
    } finally {
      setWizardBusy(false)
    }
  }

  const skipWizardEleve = async () => {
    await nextEleve()
  }

  const studentInitials = (nom) => {
    const parts = String(nom || '').trim().split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
    const p0 = parts[0] || '?'
    return p0.slice(0, 2).toUpperCase()
  }

  const runBulkAutoImport = async (opts = {}) => {
    const createClasses = opts.createClasses !== false
    const createProfs = opts.createProfs !== false

    if (!currentWeekId) return
    if (!selectedSourceWeekId) return
    if (refLoading) return
    setBulkError(null)
    setBulkBusy(true)

    let studentsToImport = []
    try {
      const overlap = await fetchOverlapElevesFromApi(Number(selectedSourceWeekId))
      studentsToImport = overlap.filter(sourceHasClasseAssignee)
    } catch (e) {
      console.error(e)
      setBulkError("Impossible de recharger les données de la semaine source avant l'import.")
      setBulkBusy(false)
      return
    }

    if (studentsToImport.length === 0) {
      setBulkBusy(false)
      return
    }

    const initUi = {}
    for (const e of studentsToImport) {
      initUi[String(e.id)] = { status: 'pending' }
    }
    setBulkStudentUi(initUi)
    setBulkProgress({ done: 0, total: studentsToImport.length })

    let shouldNotifyDashboard = false
    try {
      if (niveaux.length === 0 || ecoles.length === 0) {
        await loadWizardRefs()
      }

      for (let i = 0; i < studentsToImport.length; i++) {
        shouldNotifyDashboard = true
        const src = studentsToImport[i]
        const idKey = String(src.id)
        setBulkProgress({ done: i, total: studentsToImport.length })
        setBulkStudentUi((prev) => ({ ...prev, [idKey]: { status: 'running' } }))
        const rowNotes = []
        let studentThrown = false

        try {
          if (src?.niveau_id) {
            await apiJson(`${API_URL}/eleves/${src.id}/niveau`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ niveau_id: src.niveau_id }),
            })
          }

          const assignClasseIntervenants = async (classeId, { profNomRaw, animNomRaw, ecoleCle, kindLabel }) => {
            if (!classeId) return
            const profNom = String(profNomRaw || '').trim()
            if (profNom) {
              let pid = profs.find((p) => String(p?.nom || '').trim().toLowerCase() === profNom.toLowerCase())?.id
              if (!pid && createProfs) {
                const p = await ensureProfInWeek(profNom)
                pid = p?.id
              }
              if (pid) {
                await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${classeId}/professeur`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ personnel_id: pid }),
                })
                await reloadEcolesForWeek()
              } else if (!createProfs) {
                rowNotes.push(`[${kindLabel}] Prof « ${profNom} » absent — non assigné (création désactivée).`)
              }
            }
            const animNom = String(animNomRaw || '').trim()
            if (animNom && ecoleCleSupportsAnimateur(ecoleCle)) {
              let aid = animateurs.find((a) => String(a?.nom || '').trim().toLowerCase() === animNom.toLowerCase())?.id
              if (!aid && createProfs) {
                const a = await ensureAnimateurInWeek(animNom)
                aid = a?.id
              }
              if (aid) {
                await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${classeId}/animateur`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ personnel_id: aid }),
                })
                await reloadEcolesForWeek()
              } else if (!createProfs) {
                rowNotes.push(`[${kindLabel}] Animateur « ${animNom} » absent — non assigné (création désactivée).`)
              }
            }
          }

          const resolveClasseIdForTrack = async (
            nomSalleRaw,
            ecoleCleRaw,
            profNomRaw,
            niveauCodeRaw,
            kindLabel,
            { animNomRaw = '' } = {}
          ) => {
            const nomSalle = String(nomSalleRaw || '').trim()
            const ecoleCle = String(ecoleCleRaw || '').trim()
            let classeId = null
            if (nomSalle && ecoleCle) {
              const existing = findExistingClasse(ecoleCle, nomSalle)
              if (existing?.id) {
                classeId = existing.id
                await assignClasseIntervenants(classeId, { profNomRaw, animNomRaw, ecoleCle, kindLabel })
              } else if (createClasses) {
                const created = await apiJson(`${API_URL}/semaines/${currentWeekId}/ecoles/${encodeURIComponent(ecoleCle)}/classes`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    nom_salle: String(nomSalle),
                    niveau_code: String(niveauCodeRaw || ''),
                  }),
                })
                classeId = created?.id || null
                await reloadEcolesForWeek()

                if (classeId && niveauCodeRaw) {
                  await apiJson(`${API_URL}/semaines/${currentWeekId}/classes/${classeId}/niveau`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ niveau_code: String(niveauCodeRaw) }),
                  })
                  await reloadEcolesForWeek()
                }
                await assignClasseIntervenants(classeId, { profNomRaw, animNomRaw, ecoleCle, kindLabel })
              } else {
                rowNotes.push(`[${kindLabel}] Classe absente — création de classe désactivée.`)
              }
            } else if (nomSalle && !ecoleCle) {
              rowNotes.push(`[${kindLabel}] Pas de clé d'école technique — classe ignorée.`)
            }
            return classeId
          }

          const targetStd = await resolveClasseIdForTrack(
            src?.classe_nom_salle,
            ecoleTechniqueCleCs(src),
            src?.professeur,
            src?.niveau_code,
            'Cours standard',
            { animNomRaw: src?.animateur }
          )
          if (targetStd) {
            await apiJson(`${API_URL}/eleves/${src.id}/classe`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ classe_id: targetStd, semaine_id: currentWeekId }),
            })
          }

          const nomCi = String(src?.classe_ci_nom_salle || '').trim()
          const ecoleCi = ecoleTechniqueCleCi(src)
          if (nomCi || src?.classe_ci_id) {
            const targetCi = await resolveClasseIdForTrack(
              nomCi,
              ecoleCi,
              profCiPourImport(src),
              src?.niveau_code,
              'Cours intensif (C/CI, Premium/CI)'
            )
            if (targetCi) {
              try {
                await apiJson(`${API_URL}/eleves/${src.id}/ci?semaine_id=${currentWeekId}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ a_cours_intensif: true }),
                })
              } catch (ciErr) {
                rowNotes.push(`CI: ${String(ciErr?.message || ciErr)}`)
              }
              await apiJson(`${API_URL}/eleves/${src.id}/classe-ci`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ classe_id: targetCi, semaine_id: currentWeekId }),
              })
            }
          }

          try {
            await apiJson(`${API_URL}/eleves/${src.id}/campus-standard`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                semaine_id: currentWeekId,
                campus: campusCsLibelle(src) ?? '',
                ecole_technique_cle: ecoleTechniqueCleCs(src),
              }),
            })
          } catch (campErr) {
            rowNotes.push(`Campus CS: ${String(campErr?.message || campErr)}`)
          }

          try {
            await apiJson(`${API_URL}/eleves/${src.id}/campus-intensif`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                semaine_id: currentWeekId,
                campus: campusCiLibelle(src) ?? '',
                ecole_technique_cle: ecoleTechniqueCleCi(src),
              }),
            })
          } catch (campCiErr) {
            rowNotes.push(`Campus CI: ${String(campCiErr?.message || campCiErr)}`)
          }

          await syncStudentDatesFromSource(src, rowNotes)

        } catch (e) {
          console.error(e)
          studentThrown = true
          rowNotes.push(String(e?.message || e))
        }

        const finalStatus = studentThrown ? 'error' : rowNotes.length > 0 ? 'warn' : 'ok'

        const detail =
          rowNotes.length > 0
            ? rowNotes.join('\n')
            : undefined
        setBulkStudentUi((prev) => ({
          ...prev,
          [idKey]: { status: finalStatus, ...(detail ? { detail } : {}) },
        }))
      }

      setBulkProgress({ done: studentsToImport.length, total: studentsToImport.length })
    } catch (e) {
      console.error(e)
      setBulkError(String(e?.message || e))
    } finally {
      setBulkBusy(false)
      if (shouldNotifyDashboard) notifyImportEffects()
    }
  }

  const confirmBulkImportAndRun = () => {
    setBulkConfirmOpen(false)
    runBulkAutoImport({
      createClasses: bulkOptCreateClasses,
      createProfs: bulkOptCreateProfs,
    })
  }


  return (
    <>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.35)',
          zIndex: 9998,
        }}
        onClick={onClose}
      />

      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
      >
        <div
          style={{
            width: 720,
            maxWidth: '96vw',
            maxHeight: '90vh',
            background: T.bg,
            borderRadius: T.radius,
            boxShadow: T.shadowMd,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            animation: 'om-modalIn .22s cubic-bezier(.25,.8,.25,1)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div
            style={{
              background: '#fff',
              borderBottom: `1px solid ${T.border}`,
              padding: '16px 24px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 'auto' }}>
              <div style={{ width: 3, height: 22, background: '#8b5cf6', borderRadius: 99, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: T.text, lineHeight: 1.2 }}>
                  Importer des élèves
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.subtle, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  Depuis une autre semaine · vers semaine {semaineId}
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: T.subtle,
                padding: 6,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color .15s, background .15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f1f3f9'
                e.currentTarget.style.color = T.text
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'none'
                e.currentTarget.style.color = T.subtle
              }}
            >
              <IconClose />
            </button>
          </div>

          {/* Content */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
            <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius, padding: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginBottom: 8 }}>
                Choisir la semaine source
              </div>
              <div style={{ fontSize: 12, color: T.muted, marginBottom: 12 }}>
                Sélectionnez une autre semaine, puis cliquez sur “Importer” pour voir les élèves présents dans les deux semaines.
              </div>

              {(loading || error) ? (
                <div style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: `1px solid ${T.border}`,
                  background: '#f9fafb',
                  color: error ? '#b91c1c' : T.muted,
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  {loading ? 'Chargement des semaines…' : error}
                </div>
              ) : availableWeeks.length === 0 ? (
                <div style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: `1px solid ${T.border}`,
                  background: '#f9fafb',
                  color: T.muted,
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  Aucune autre semaine disponible.
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 12,
                }}>
                  {availableWeeks.map((s) => {
                    const idStr = String(s.id)
                    const isSelected = selectedSourceWeekId === idStr
                    const st = statsByWeekId[idStr]
                    const total = st?.total_eleves ?? null
                    const withNiveau = st ? (st.total_eleves - st.sans_niveau) : null
                    const withClasse = st ? (st.total_eleves - st.sans_classe) : null
                    const matrixImported =
                      typeof st?.matrix_present === 'boolean'
                        ? st.matrix_present
                        : (typeof total === 'number' ? total > 0 : false)

                    return (
                      <button
                        key={s.id}
                        onClick={() => setSelectedSourceWeekId(idStr)}
                        style={{
                          textAlign: 'left',
                          background: isSelected ? '#eef2ff' : '#fff',
                          border: isSelected ? '1.5px solid #c5d0fe' : `1.5px solid ${T.border}`,
                          borderRadius: 14,
                          padding: 14,
                          cursor: 'pointer',
                          transition: 'all .15s',
                          boxShadow: isSelected ? '0 6px 18px rgba(59,91,219,0.15)' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                          <div style={{ width: 3, height: 18, background: '#8b5cf6', borderRadius: 99, flexShrink: 0, marginTop: 2 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <div style={{ fontSize: 14, fontWeight: 800, color: T.text }}>
                                {s.libelle ? s.libelle : `Semaine ${s.id}`}
                              </div>
                              <div style={{
                                fontSize: 10,
                                fontWeight: 800,
                                color: matrixImported ? '#1d4ed8' : T.muted,
                                background: matrixImported ? '#eef2ff' : '#f1f3f9',
                                border: `1px solid ${matrixImported ? '#c7d2fe' : T.border}`,
                                borderRadius: 999,
                                padding: '3px 8px',
                                letterSpacing: '0.08em',
                                textTransform: 'uppercase',
                              }}>
                                {matrixImported ? 'Matrix importée' : 'Vide'}
                              </div>
                            </div>

                            <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                              {[
                                { label: 'Élèves', value: total },
                                { label: 'Avec niveau', value: withNiveau },
                                { label: 'Avec classe', value: withClasse },
                              ].map((kpi) => (
                                <div key={kpi.label} style={{
                                  background: '#f8fafc',
                                  border: `1px solid ${T.border}`,
                                  borderRadius: 12,
                                  padding: '8px 10px',
                                }}>
                                  <div style={{ fontSize: 10, fontWeight: 800, color: T.subtle, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                                    {kpi.label}
                                  </div>
                                  <div style={{ fontSize: 16, fontWeight: 900, color: T.text, marginTop: 2 }}>
                                    {typeof kpi.value === 'number' ? kpi.value : (statsLoading ? '…' : '—')}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              background: '#fff',
              borderTop: `1px solid ${T.border}`,
              padding: '12px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span style={{ fontSize: 12, color: T.subtle }}>Aucune action n’est effectuée pour l’instant.</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Btn variant="secondary" onClick={onClose}>
                Annuler
              </Btn>
              <Btn
                variant="primary"
                onClick={handleImport}
                title={!canImport ? 'Sélectionnez d’abord une semaine source' : 'Importer'}
                disabled={!canImport || overlapLoading}
              >
                {overlapLoading ? 'Analyse…' : 'Importer'}
              </Btn>
            </div>
          </div>
        </div>
      </div>

      {needCurrentMatrixPopupOpen && (
        <>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.45)',
              zIndex: 10000,
            }}
            onClick={() => setNeedCurrentMatrixPopupOpen(false)}
          />
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10001,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => setNeedCurrentMatrixPopupOpen(false)}
          >
            <div
              style={{
                width: 520,
                maxWidth: '92vw',
                background: '#fff',
                borderRadius: 16,
                boxShadow: '0 16px 60px rgba(0,0,0,0.25)',
                border: `1px solid ${T.border}`,
                padding: 18,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ fontSize: 14, fontWeight: 900, color: T.text, marginBottom: 6 }}>
                Matrix manquante (semaine {semaineId})
              </div>
              <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.45 }}>
                Avant d’importer depuis une autre semaine, veuillez d’abord importer le fichier Matrix de la semaine actuelle.
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                <Btn variant="secondary" onClick={() => setNeedCurrentMatrixPopupOpen(false)}>
                  OK
                </Btn>
              </div>
            </div>
          </div>
        </>
      )}

      {overlapPopupOpen && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              zIndex: 10000,
            }}
            onClick={() => setOverlapPopupOpen(false)}
          />
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 10001,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: spacing.md,
              fontFamily: fonts.family,
            }}
            onClick={() => setOverlapPopupOpen(false)}
          >
            <div
              style={{
                backgroundColor: colors.cardBg,
                borderRadius: radius.large,
                boxShadow: shadows.large,
                maxWidth: '680px',
                width: '94%',
                maxHeight: '95vh',
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
                animation: 'overlapModalSlideIn 0.2s ease-out',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{
                padding: `${spacing.lg} ${spacing.xl}`,
                borderBottom: `1px solid ${colors.border}`,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: spacing.md,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h2 style={{
                    margin: 0,
                    fontSize: fonts.sizes.title,
                    fontWeight: fonts.weights.bold,
                    color: colors.textPrimary,
                  }}>
                    Récapitulatif import
                  </h2>
                  <div style={{
                    marginTop: spacing.sm,
                    fontSize: fonts.sizes.small,
                    color: colors.textSecondary,
                    lineHeight: 1.5,
                  }}>
                    Semaine courante : <strong style={{ color: colors.textPrimary, fontWeight: fonts.weights.bold }}>{weekLabel(semaineId)}</strong>
                    <span style={{ color: colors.border, margin: '0 6px' }}>·</span>
                    Semaine importée : <strong style={{ color: colors.textPrimary, fontWeight: fonts.weights.bold }}>{weekLabel(selectedSourceWeekId)}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlapPopupOpen(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '20px',
                    cursor: 'pointer',
                    color: colors.grey,
                    padding: '4px',
                    borderRadius: radius.small,
                    transition: transitions.fast,
                    flexShrink: 0,
                  }}
                  onMouseEnter={(e) => { e.target.style.backgroundColor = colors.pageBg }}
                  onMouseLeave={(e) => { e.target.style.backgroundColor = 'transparent' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ padding: spacing.xl, flex: 1, overflowY: 'auto', minHeight: 0 }}>
                {overlapError ? (
                  <div style={{
                    padding: spacing.md,
                    borderRadius: radius.medium,
                    border: `1px solid ${colors.border}`,
                    backgroundColor: colors.errorBg,
                    color: colors.error,
                    fontSize: fonts.sizes.normal,
                    fontWeight: fonts.weights.bold,
                  }}>
                    {overlapError}
                  </div>
                ) : overlapLoading ? (
                  <div style={{
                    padding: spacing.md,
                    borderRadius: radius.medium,
                    border: `1px solid ${colors.border}`,
                    backgroundColor: colors.pageBg,
                    color: colors.textSecondary,
                    fontSize: fonts.sizes.normal,
                    fontWeight: fonts.weights.bold,
                  }}>
                    Calcul en cours…
                  </div>
                ) : (
                  <>
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 12,
                      marginBottom: spacing.lg,
                    }}>
                      <div style={{
                        background: 'linear-gradient(145deg, #ffffff 0%, #f8fafc 100%)',
                        border: `1px solid ${colors.border}`,
                        borderRadius: '10px',
                        padding: '14px 16px',
                        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                        display: 'flex',
                        alignItems: 'stretch',
                        gap: 12,
                        transition: transitions.normal,
                      }}>
                        <div style={{
                          width: 4,
                          minHeight: 44,
                          borderRadius: 4,
                          background: `linear-gradient(180deg, ${colors.success} 0%, #0d9488 100%)`,
                          flexShrink: 0,
                          boxShadow: '0 1px 3px rgba(21, 128, 61, 0.35)',
                        }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: fonts.sizes.tiny,
                            fontWeight: fonts.weights.bold,
                            color: colors.textSecondary,
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            marginBottom: 4,
                          }}>
                            Élèves présents dans les 2 semaines
                          </div>
                          <div style={{
                            fontSize: '26px',
                            fontWeight: fonts.weights.bold,
                            color: colors.textPrimary,
                            lineHeight: 1.15,
                            letterSpacing: '-0.02em',
                          }}>
                            {overlapEleves.length}
                          </div>
                        </div>
                      </div>
                      <div style={{
                        background: 'linear-gradient(145deg, #ffffff 0%, #eff6ff 55%, #f8fafc 100%)',
                        border: `1px solid #bfdbfe`,
                        borderRadius: '10px',
                        padding: '14px 16px',
                        boxShadow: '0 2px 10px rgba(37, 99, 235, 0.08)',
                        display: 'flex',
                        alignItems: 'stretch',
                        gap: 12,
                        transition: transitions.normal,
                      }}>
                        <div style={{
                          width: 4,
                          minHeight: 44,
                          borderRadius: 4,
                          background: `linear-gradient(180deg, ${colors.accent} 0%, #1d4ed8 100%)`,
                          flexShrink: 0,
                          boxShadow: '0 1px 3px rgba(37, 99, 235, 0.35)',
                        }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: fonts.sizes.tiny,
                            fontWeight: fonts.weights.bold,
                            color: colors.textSecondary,
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            marginBottom: 4,
                          }}>
                            Élèves avec Classe assignée pour {weekLabel(selectedSourceWeekId)}
                          </div>
                          <div style={{
                            fontSize: '26px',
                            fontWeight: fonts.weights.bold,
                            color: colors.textPrimary,
                            lineHeight: 1.15,
                            letterSpacing: '-0.02em',
                          }}>
                            {elevesAvecInfosSource.length}
                          </div>
                        </div>
                      </div>
                    </div>

                    {overlapEleves.length === 0 ? (
                      <div style={{
                        padding: spacing.md,
                        borderRadius: radius.medium,
                        border: `1px solid ${colors.border}`,
                        backgroundColor: colors.pageBg,
                        color: colors.textSecondary,
                        fontSize: fonts.sizes.normal,
                        fontWeight: fonts.weights.bold,
                      }}>
                        Aucun élève n’est présent dans les deux semaines.
                      </div>
                    ) : elevesAvecInfosSource.length === 0 ? (
                      <div style={{
                        padding: spacing.lg,
                        borderRadius: radius.medium,
                        border: '1px solid #d97706',
                        backgroundColor: '#fef3c7',
                        fontSize: fonts.sizes.normal,
                        color: '#92400e',
                        marginBottom: spacing.lg,
                      }}>
                        Aucun élève présent dans les deux semaines n’a de classe assignée sur la semaine importée.
                      </div>
                    ) : (
                      <div style={{
                        marginBottom: spacing.lg,
                        border: `1px solid ${colors.border}`,
                        borderRadius: '10px',
                        overflow: 'hidden',
                        backgroundColor: colors.cardBg,
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.06)',
                      }}>
                        <button
                          type="button"
                          onClick={() => setOverlapElevesListExpanded((v) => !v)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: spacing.md,
                            padding: `${spacing.md} ${spacing.lg}`,
                            border: 'none',
                            borderBottom: overlapElevesListExpanded ? `1px solid ${colors.border}` : 'none',
                            background: colors.pageBg,
                            cursor: 'pointer',
                            fontFamily: fonts.family,
                            textAlign: 'left',
                            transition: transitions.fast,
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#e8eeff' }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = colors.pageBg }}
                        >
                          <span style={{
                            fontSize: fonts.sizes.medium,
                            fontWeight: fonts.weights.bold,
                            color: colors.textPrimary,
                          }}>
                            Élèves à importer ({elevesAvecInfosSource.length})
                          </span>
                          <span style={{
                            fontSize: fonts.sizes.small,
                            color: colors.accent,
                            fontWeight: fonts.weights.bold,
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}>
                            <span style={{ opacity: 0.85 }}>{overlapElevesListExpanded ? '▼' : '▶'}</span>
                            {overlapElevesListExpanded ? 'Masquer' : 'Afficher la liste'}
                          </span>
                        </button>
                        {overlapElevesListExpanded && (
                          <div style={{
                            maxHeight: 'min(36vh, 320px)',
                            overflowY: 'auto',
                            transition: transitions.normal,
                          }}>
                            {elevesAvecInfosSource.map((e) => (
                              <div
                                key={e.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: spacing.sm,
                                  padding: `${spacing.sm} ${spacing.md}`,
                                  borderBottom: `1px solid ${colors.border}`,
                                  backgroundColor: colors.cardBg,
                                }}
                              >
                                <div style={{ minWidth: 0 }}>
                                  <div style={{
                                    fontSize: fonts.sizes.normal,
                                    fontWeight: fonts.weights.bold,
                                    color: colors.textPrimary,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}>
                                    {e.nom}
                                  </div>
                                  <div style={{ fontSize: fonts.sizes.small, color: colors.textSecondary, marginTop: 2 }}>
                                    {String(e.niveau_code || '').trim() ? `Niveau ${e.niveau_code}` : ''}
                                    {String(e.niveau_code || '').trim() && libelleSalleImportListe(e) ? ' · ' : ''}
                                    {libelleSalleImportListe(e) || (!String(e.niveau_code || '').trim() ? '—' : '')}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {overlapEleves.length > 0 && elevesAvecInfosSource.length > 0 && (() => {
                      const bulkImportFullyDone =
                        !bulkBusy &&
                        !bulkError &&
                        bulkProgress.total > 0 &&
                        bulkProgress.done === bulkProgress.total
                      const showBulkTracker = elevesAvecInfosSource.length > 0
                      const importCardDisabled =
                        bulkBusy ||
                        overlapLoading ||
                        Boolean(overlapError) ||
                        elevesAvecInfosSource.length === 0
                      const primaryBtnLocked = importCardDisabled || bulkImportFullyDone

                      return (
                        <div style={{ marginBottom: 0 }}>
                          <div
                            style={{
                              width: '100%',
                              border: `2px solid ${bulkImportFullyDone ? '#86efac' : colors.accent}`,
                              borderRadius: '12px',
                              padding: '16px',
                              transition: transitions.normal,
                              backgroundColor: bulkImportFullyDone ? '#f0fdf4' : '#eff6ff',
                              opacity:
                                overlapLoading || overlapError || elevesAvecInfosSource.length === 0 ? 0.65 : 1,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' }}>
                              <div
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 12,
                                  backgroundColor: bulkImportFullyDone ? '#dcfce7' : '#dbeafe',
                                  border: `1px solid ${bulkImportFullyDone ? '#bbf7d0' : '#bfdbfe'}`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {bulkBusy ? (
                                  <IconSpinnerImport size={22} color={colors.accent} />
                                ) : bulkImportFullyDone ? (
                                  <IconOk size={24} />
                                ) : (
                                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 3v12M12 15l-4-4M12 15l4-4" />
                                    <path d="M5 19h14" />
                                  </svg>
                                )}
                              </div>
                              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                                <div style={{
                                  fontSize: fonts.sizes.medium,
                                  fontWeight: fonts.weights.bold,
                                  color: bulkImportFullyDone ? '#15803d' : colors.accent,
                                }}>
                                  {bulkImportFullyDone ? 'Import global terminé' : 'Importer toute la promotion'}
                                </div>
                                <div style={{
                                  fontSize: fonts.sizes.small,
                                  color: colors.textSecondary,
                                  lineHeight: 1.45,
                                  marginTop: 4,
                                }}>
                                  {bulkImportFullyDone
                                    ? 'Tous les élèves listés ont été traités.'
                                    : 'Copie niveau, classes (standard et cours intensif C/CI ou Premium/CI), campus et affectations pour chaque élève. Les options (classes, intervenants…) sont choisies une fois avant le lancement.'}
                                </div>
                              </div>
                            </div>

                            {bulkError && (
                              <div style={{ marginTop: spacing.md, fontSize: fonts.sizes.small, fontWeight: fonts.weights.bold, color: colors.error }}>
                                {bulkError}
                              </div>
                            )}

                            {showBulkTracker && (
                              <div style={{ marginTop: spacing.md }}>
                                <div
                                  ref={bulkImportListScrollRef}
                                  role="status"
                                  aria-live="polite"
                                  style={{
                                    maxHeight: 'min(44vh, 400px)',
                                    overflowY: 'auto',
                                    border: `1px solid ${colors.border}`,
                                    borderRadius: radius.medium,
                                    backgroundColor: '#fff',
                                    padding: spacing.sm,
                                  }}
                                >
                                  {elevesAvecInfosSource.map((el) => {
                                    const uid = String(el.id)
                                    const ui = bulkStudentUi[uid] || { status: 'pending' }
                                    const dotTitle =
                                      ui.status === 'pending'
                                        ? 'En attente'
                                        : ui.status === 'running'
                                          ? 'En cours…'
                                          : ui.status === 'ok'
                                            ? 'Validé'
                                            : ui.status === 'warn'
                                              ? `Validé avec alertes${ui.detail ? ` — ${ui.detail}` : ''}`
                                              : `Erreur${ui.detail ? ` — ${ui.detail}` : ''}`

                                    let statusIcon = <IconTodo size={18} />
                                    if (ui.status === 'running') statusIcon = <IconSpinnerImport size={18} color={colors.accent} />
                                    else if (ui.status === 'ok') statusIcon = <IconOk size={18} />
                                    else if (ui.status === 'warn') statusIcon = <IconWarn size={18} />
                                    else if (ui.status === 'error') statusIcon = <IconErr size={18} />

                                    return (
                                      <div
                                        key={uid}
                                        data-bulk-row={uid}
                                        title={ui.detail ? `${el.nom || uid}\n${ui.detail}` : dotTitle}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 10,
                                          padding: '6px 8px',
                                          borderRadius: 8,
                                          marginBottom: 4,
                                          border: '1px solid transparent',
                                          backgroundColor: ui.status === 'error' ? '#fef2f2' : 'transparent',
                                        }}
                                      >
                                        <span style={{ flex: '0 0 22px', display: 'flex', justifyContent: 'center', alignItems: 'center' }} aria-hidden>
                                          {statusIcon}
                                        </span>
                                        <div
                                          style={{
                                            width: 30,
                                            height: 30,
                                            borderRadius: '50%',
                                            background: '#f1f5f9',
                                            color: '#475569',
                                            fontWeight: 800,
                                            fontSize: 11,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                          }}
                                          aria-hidden
                                        >
                                          {studentInitials(el.nom)}
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: fonts.sizes.small, fontWeight: fonts.weights.medium, color: colors.textPrimary }}>
                                          {el.nom || `Élève ${el.id}`}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation()
                                if (primaryBtnLocked) return
                                ;(async () => {
                                  if (currentWeekId) {
                                    try {
                                      await loadWizardRefs()
                                    } catch (e) {
                                      console.error(e)
                                    }
                                  }
                                  setBulkConfirmOpen(true)
                                })()
                              }}
                              disabled={primaryBtnLocked}
                              style={{
                                width: '100%',
                                marginTop: spacing.md,
                                padding: `${spacing.sm} ${spacing.lg}`,
                                backgroundColor: bulkImportFullyDone ? '#16a34a' : colors.accent,
                                border: 'none',
                                borderRadius: radius.medium,
                                cursor: primaryBtnLocked ? 'default' : 'pointer',
                                fontSize: fonts.sizes.normal,
                                fontWeight: fonts.weights.bold,
                                color: 'white',
                                transition: transitions.fast,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                boxShadow: bulkImportFullyDone ? '0 2px 12px rgba(22,163,74,0.35)' : 'none',
                              }}
                            >
                              {bulkBusy ? (
                                <>
                                  <IconSpinnerImport size={18} color="#fff" />
                                  <span>{`${bulkProgress.done}/${bulkProgress.total}`}</span>
                                </>
                              ) : bulkImportFullyDone ? (
                                <>
                                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                    <path d="M20 6L9 17l-5-5" />
                                  </svg>
                                  <span>Import terminé</span>
                                </>
                              ) : (
                                <span>Tout importer</span>
                              )}
                            </button>
                          </div>
                        </div>
                      )
                    })()}
                  </>
                )}
              </div>

              <div style={{
                padding: '8px 16px',
                borderTop: `1px solid ${colors.border}`,
                display: 'flex',
                justifyContent: 'flex-end',
                gap: spacing.sm,
                flexShrink: 0,
              }}>
                <button
                  type="button"
                  onClick={() => setOverlapPopupOpen(false)}
                  style={{
                    padding: '6px 12px',
                    backgroundColor: 'transparent',
                    border: `1px solid ${colors.border}`,
                    borderRadius: radius.medium,
                    cursor: 'pointer',
                    fontSize: fonts.sizes.small,
                    color: colors.textSecondary,
                    transition: transitions.fast,
                  }}
                  onMouseEnter={(e) => { e.target.style.backgroundColor = colors.pageBg }}
                  onMouseLeave={(e) => { e.target.style.backgroundColor = 'transparent' }}
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>

          <style dangerouslySetInnerHTML={{
            __html: `
              @keyframes overlapModalSlideIn {
                from { opacity: 0; transform: scale(0.9) translateY(-20px); }
                to { opacity: 1; transform: scale(1) translateY(0); }
              }
              @keyframes importBulkSpin {
                to { transform: rotate(360deg); }
              }
            `,
          }}
          />
        </>
      )}

      {bulkConfirmOpen && (
        <div
          role="presentation"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10006,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setBulkConfirmOpen(false)}
        >
          <div
            style={{
              width: 580,
              maxWidth: '96vw',
              maxHeight: '90vh',
              background: '#fff',
              borderRadius: 14,
              border: `1px solid ${T.border}`,
              boxShadow: T.shadowMd,
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 16, fontWeight: 900, color: T.text, marginBottom: 8 }}>
              Options pour l’import en masse
            </div>
            <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.55, marginBottom: 12 }}>
              Semaine cible : <b>{weekLabel(semaineId)}</b> · {elevesAvecInfosSource.length} élève(s) à traiter. Cochez les options souhaitées, puis consultez le récapitulatif.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flexShrink: 0, marginBottom: 14 }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: 13, color: T.text, lineHeight: 1.45 }}>
                <input
                  type="checkbox"
                  checked={bulkOptCreateClasses}
                  onChange={(e) => setBulkOptCreateClasses(e.target.checked)}
                  style={{ marginTop: 3, flexShrink: 0 }}
                />
                <span>
                  <b>Créer les classes manquantes</b> pour cette semaine (même salle et même clé d’école technique que sur la semaine importée).
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: 13, color: T.text, lineHeight: 1.45 }}>
                <input
                  type="checkbox"
                  checked={bulkOptCreateProfs}
                  onChange={(e) => setBulkOptCreateProfs(e.target.checked)}
                  style={{ marginTop: 3, flexShrink: 0 }}
                />
                <span>
                  <b>Créer les professeurs et animateurs manquants</b> sur cette semaine (si le nom n’existe pas encore dans les intervenants).
                </span>
              </label>
            </div>

            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                marginBottom: 14,
                padding: 12,
                borderRadius: 12,
                border: `1px solid ${T.border}`,
                background: '#f8fafc',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 900, color: T.subtle, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 10 }}>
                Récapitulatif (semaine {weekLabel(semaineId)})
              </div>
              {refLoading ? (
                <div style={{ fontSize: 12, color: T.muted }}>Chargement des écoles / intervenants de la semaine cible…</div>
              ) : !bulkImportPreview.hasSchoolsData ? (
                <div style={{ fontSize: 12, color: '#b45309', lineHeight: 1.5 }}>
                  Impossible de charger la structure des écoles pour cette semaine. Ferme cette fenêtre, réessaie, ou ouvre une fois l’assistant d’import pour rafraîchir les données.
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginBottom: 6 }}>Classes qui vont être crées en {weekLabel(semaineId)}</div>
                  {bulkImportPreview.classesList.length === 0 ? (
                    <div style={{ fontSize: 12, color: T.muted, marginBottom: 14, lineHeight: 1.5 }}>
                      Aucune : chaque salle (standard et intensif) existe déjà dans l’école correspondante sur la semaine cible.
                    </div>
                  ) : (
                    <ul style={{ margin: '0 0 14px 0', paddingLeft: 18, fontSize: 12, color: T.text, lineHeight: 1.55 }}>
                      {bulkImportPreview.classesList.map((c) => (
                        <li key={c.key} style={{ marginBottom: 6 }}>
                          <b>{c.track}</b> · {c.ecoleNom} — salle <b>{c.nomSalle}</b>
                          {c.niveauCode ? (
                            <span style={{ color: T.muted }}>
                              {' '}
                              · niveau : {bulkImportPreview.niveauLabel(c.niveauCode)}
                            </span>
                          ) : (
                            <span style={{ color: T.muted }}> · niveau classe : —</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {!bulkOptCreateClasses && bulkImportPreview.classesList.length > 0 ? (
                    <div style={{ fontSize: 11, color: '#b45309', marginTop: -10, marginBottom: 14, lineHeight: 1.45 }}>
                      L’option « Créer les classes manquantes » est décochée : ces classes ne seront pas créées automatiquement.
                    </div>
                  ) : null}

                  <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginBottom: 6 }}>Professeurs qui vont être crées sur la {weekLabel(semaineId)}</div>
                  {bulkImportPreview.profsWithClasses.length === 0 ? (
                    <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.5, marginBottom: 14 }}>
                      Aucun : chaque nom de professeur indiqué sur la semaine importée (cours standard ou intensif) existe déjà parmi les intervenants « professeur » de la semaine cible, ou aucune salle concernée n’a de prof renseigné.
                    </div>
                  ) : (
                    <>
                      <ul style={{ margin: '0 0 8px 0', paddingLeft: 18, fontSize: 12, color: T.text, lineHeight: 1.55 }}>
                        {bulkImportPreview.profsWithClasses.map((row) => (
                          <li key={row.nom} style={{ marginBottom: 10 }}>
                            <div>
                              <b>{row.nom}</b>
                            </div>
                            <div style={{ fontSize: 11, color: T.muted, marginTop: 4, paddingLeft: 2 }}>
                              Classe(s) assignée(s) à cet intervenant:
                            </div>
                            <ul style={{ margin: '4px 0 0 0', paddingLeft: 20, fontSize: 11, color: T.text }}>
                              {row.classes.map((cl) => (
                                <li key={`${row.nom}|${cl}`} style={{ marginBottom: 2 }}>
                                  {cl}
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginBottom: 6 }}>Animateurs qui vont être crées sur la {weekLabel(semaineId)}</div>
                  {bulkImportPreview.animateursWithClasses.length === 0 ? (
                    <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.5, marginBottom: 8 }}>
                      Aucun : chaque animateur des écoles A/B sur la semaine importée existe déjà sur la semaine cible, ou aucune salle concernée n’a d’animateur renseigné.
                    </div>
                  ) : (
                    <ul style={{ margin: '0 0 8px 0', paddingLeft: 18, fontSize: 12, color: T.text, lineHeight: 1.55 }}>
                      {bulkImportPreview.animateursWithClasses.map((row) => (
                        <li key={row.nom} style={{ marginBottom: 10 }}>
                          <div>
                            <b>{row.nom}</b>
                          </div>
                          <div style={{ fontSize: 11, color: T.muted, marginTop: 4, paddingLeft: 2 }}>
                            Classe(s) assignée(s) à cet animateur:
                          </div>
                          <ul style={{ margin: '4px 0 0 0', paddingLeft: 20, fontSize: 11, color: T.text }}>
                            {row.classes.map((cl) => (
                              <li key={`${row.nom}|${cl}`} style={{ marginBottom: 2 }}>
                                {cl}
                              </li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}

                  {!bulkOptCreateProfs &&
                  (bulkImportPreview.profsWithClasses.length > 0 || bulkImportPreview.animateursWithClasses.length > 0) ? (
                    <div style={{ fontSize: 11, color: '#b45309', lineHeight: 1.45 }}>
                      L’option « Créer les professeurs et animateurs manquants » est décochée : ces personnes ne seront pas créées automatiquement (l’assignation sur la classe pourra être ignorée).
                    </div>
                  ) : bulkOptCreateProfs &&
                    (bulkImportPreview.profsWithClasses.length > 0 || bulkImportPreview.animateursWithClasses.length > 0) ? (
                    <div style={{ fontSize: 11, color: T.muted, lineHeight: 1.45 }}>
                      Ces intervenants seront créés sur la semaine cible s’ils n’existent pas encore, puis rattachés aux classes indiquées ci‑dessus.
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 0, flexShrink: 0 }}>
              <Btn variant="secondary" onClick={() => setBulkConfirmOpen(false)}>
                Annuler
              </Btn>
              <Btn variant="primary" onClick={confirmBulkImportAndRun}>
                Lancer l’import
              </Btn>
            </div>
          </div>
        </div>
      )}

      {wizardOpen && (
        <>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              zIndex: 10002,
            }}
            onClick={() => (wizardBusy ? null : setWizardOpen(false))}
          />
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10003,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => (wizardBusy ? null : setWizardOpen(false))}
          >
            <div
              style={{
                width: 920,
                maxWidth: '96vw',
                maxHeight: '92vh',
                background: '#fff',
                borderRadius: 16,
                boxShadow: '0 16px 60px rgba(0,0,0,0.25)',
                border: `1px solid ${T.border}`,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: 16, borderBottom: `1px solid ${T.border}`, background: '#fff', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 900, color: T.text }}>
                    Assistant d’import — élève {wizardIdx + 1}/{elevesAvecInfosSource.length}
                  </div>
                  <div style={{ fontSize: 12, color: T.muted, marginTop: 3 }}>
                    {activeSource?.nom || '—'} (ID: {activeSource?.id ?? '—'})
                  </div>
                </div>
                <Btn variant="secondary" disabled={wizardBusy} onClick={() => setWizardOpen(false)}>
                  Fermer
                </Btn>
              </div>

              <div style={{ padding: '12px 16px 0', flexShrink: 0, borderBottom: `1px solid ${T.border}`, background: '#fafbfd' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: T.subtle, marginBottom: 8, letterSpacing: '0.04em' }}>
                  Élèves (faire défiler)
                </div>
                <div
                  ref={wizardCarouselRef}
                  style={{
                    display: 'flex',
                    gap: 10,
                    overflowX: 'auto',
                    paddingBottom: 12,
                    scrollSnapType: 'x mandatory',
                    scrollbarWidth: 'thin',
                  }}
                >
                  {elevesAvecInfosSource.map((el, i) => {
                    const sel = i === wizardIdx
                    return (
                      <button
                        key={String(el.id)}
                        type="button"
                        data-wizard-card={i}
                        onClick={() => setWizardIdx(i)}
                        style={{
                          flex: '0 0 auto',
                          scrollSnapAlign: 'start',
                          minWidth: 160,
                          maxWidth: 220,
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: 12,
                          cursor: 'pointer',
                          border: sel ? '2px solid #2563eb' : `1px solid ${T.border}`,
                          background: sel ? '#dbeafe' : '#fff',
                          boxShadow: sel ? '0 4px 14px rgba(37,99,235,0.22)' : '0 1px 3px rgba(0,0,0,0.06)',
                          transition: 'border-color .15s ease, box-shadow .15s ease, background .15s ease',
                          outline: 'none',
                          fontFamily: 'inherit',
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 900, color: T.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {el.nom || `Élève ${el.id}`}
                        </div>
                        <div style={{ fontSize: 11, color: T.muted, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {(el.niveau_code || '—')} · {String(libelleSalleImportListe(el) || '—').slice(0, 28)}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
                {wizardError && (
                  <div style={{ padding: 12, borderRadius: 12, border: `1px solid ${T.border}`, background: '#fef2f2', color: '#b91c1c', fontSize: 12, fontWeight: 800, marginBottom: 12 }}>
                    {wizardError}
                  </div>
                )}

                {refLoading ? (
                  <div style={{ padding: 12, borderRadius: 12, border: `1px solid ${T.border}`, background: '#f9fafb', color: T.muted, fontSize: 12, fontWeight: 800 }}>
                    Chargement des données (classes / niveaux / profs)…
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12, marginBottom: 12 }}>
                      <div style={{ border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, background: '#f8fafc' }}>
                        <div style={{ fontSize: 10, fontWeight: 900, color: T.subtle, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Semaine source</div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginTop: 6 }}>Niveau: {activeSource?.niveau_code || '—'}</div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginTop: 4 }}>
                          Salle(s): {libelleSalleImportListe(activeSource) || '—'}
                        </div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>
                          Prof: {activeSource?.professeur || '—'}
                          {String(activeSource?.professeur_ci || '').trim() &&
                          String(activeSource?.professeur_ci || '').trim() !== String(activeSource?.professeur || '').trim()
                            ? ` · CI ${activeSource.professeur_ci}`
                            : ''}
                        </div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Campus CS: {campusCsLibelle(activeSource) || '—'}</div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Clé école CS: {ecoleTechniqueCleCs(activeSource) || '—'}</div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Campus CI: {campusCiLibelle(activeSource) || '—'}</div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Clé école CI: {ecoleTechniqueCleCi(activeSource) || '—'}</div>
                      </div>
                      <div style={{ border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, background: '#f8fafc' }}>
                        <div style={{ fontSize: 10, fontWeight: 900, color: T.subtle, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Semaine courante</div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginTop: 6 }}>Niveau: {activeCurrent?.niveau_code || '—'}</div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginTop: 4 }}>
                          Salle(s): {libelleSalleImportListe(activeCurrent) || '—'}
                        </div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>
                          Prof: {activeCurrent?.professeur || '—'}
                          {String(activeCurrent?.professeur_ci || '').trim() &&
                          String(activeCurrent?.professeur_ci || '').trim() !== String(activeCurrent?.professeur || '').trim()
                            ? ` · CI ${activeCurrent.professeur_ci}`
                            : ''}
                        </div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Campus CS: {campusCsLibelle(activeCurrent) || '—'}</div>
                        <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Campus CI: {campusCiLibelle(activeCurrent) || '—'}</div>
                      </div>
                    </div>

                    <div
                      style={{
                        border: `1px solid ${T.border}`,
                        borderRadius: 14,
                        padding: 28,
                        textAlign: 'center',
                        background: '#f8fafc',
                      }}
                    >
                      <button
                        type="button"
                        onClick={handleWizardAssignClick}
                        disabled={wizardBusy || refLoading || !activeSource}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '14px 28px',
                          borderRadius: 12,
                          border: 'none',
                          cursor: wizardBusy || refLoading || !activeSource ? 'not-allowed' : 'pointer',
                          background: wizardBusy || refLoading || !activeSource ? T.border : T.primary,
                          color: '#fff',
                          fontSize: 15,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          boxShadow: wizardBusy || refLoading || !activeSource ? 'none' : '0 4px 20px rgba(59, 91, 219, 0.35)',
                          opacity: wizardBusy || refLoading || !activeSource ? 0.65 : 1,
                        }}
                      >
                        {wizardBusy ? 'Traitement…' : 'Assigner l’élève à la classe'}
                      </button>
                      <div style={{ marginTop: 14, fontSize: 12, color: T.muted, lineHeight: 1.5, maxWidth: 520, marginLeft: 'auto', marginRight: 'auto' }}>
                        École, création de classe, niveau de classe et professeur : des fenêtres s’ouvrent automatiquement lorsque c’est nécessaire.
                      </div>
                    </div>

                    {wizardLog.length > 0 && (
                      <div style={{ marginTop: 12, border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, background: '#f9fafb' }}>
                        <div style={{ fontSize: 10, fontWeight: 900, color: T.subtle, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
                          Journal
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {wizardLog.slice(-8).map((l, i) => (
                            <div key={i} style={{ fontSize: 12, color: '#374151' }}>{l}</div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div style={{ padding: 14, borderTop: `1px solid ${T.border}`, background: '#fff', display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                <div style={{ fontSize: 12, color: T.muted }}>
                  {wizardBusy ? 'Traitement…' : (refLoading ? '…' : '')}
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <Btn variant="secondary" disabled={wizardBusy} onClick={skipWizardEleve}>
                    Passer cet élève
                  </Btn>
                </div>
              </div>
            </div>
          </div>

          {wizEcoleOpen && (
            <div
              role="presentation"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10005,
                background: 'rgba(15, 23, 42, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
              onClick={() => (wizardBusy ? null : setWizEcoleOpen(false))}
            >
              <div
                style={{
                  width: 440,
                  maxWidth: '94vw',
                  background: '#fff',
                  borderRadius: 14,
                  border: `1px solid ${T.border}`,
                  boxShadow: T.shadowMd,
                  padding: 20,
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ fontSize: 15, fontWeight: 900, color: T.text, marginBottom: 8 }}>Choisir l’école</div>
                <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.45, marginBottom: 12 }}>
                  La clé d’école de la semaine source ne correspond pas à une école de la semaine courante. Sélectionne l’école pour retrouver ou créer la classe.
                </div>
                <select
                  value={wizardEcoleCleOverride}
                  onChange={(e) => setWizardEcoleCleOverride(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${T.border}`,
                    fontSize: 12,
                    fontWeight: 700,
                    color: T.text,
                    background: '#fff',
                  }}
                >
                  <option value="">— Sélectionner une école —</option>
                  {(Array.isArray(ecoles) ? ecoles : []).map((e) => (
                    <option key={String(e?.cle)} value={String(e?.cle)}>
                      {e?.nom ? `${e.nom} (${e.cle})` : String(e?.cle)}
                    </option>
                  ))}
                </select>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                  <Btn variant="secondary" disabled={wizardBusy} onClick={() => setWizEcoleOpen(false)}>
                    Annuler
                  </Btn>
                  <Btn variant="primary" disabled={wizardBusy || !wizardEcoleCleOverride} onClick={confirmWizardEcole}>
                    Continuer
                  </Btn>
                </div>
              </div>
            </div>
          )}

          {wizCreateClasseOpen && activeSource && (
            <div
              role="presentation"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10005,
                background: 'rgba(15, 23, 42, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
              onClick={() => (wizardBusy ? null : setWizCreateClasseOpen(false))}
            >
              <div
                style={{
                  width: 440,
                  maxWidth: '94vw',
                  background: '#fff',
                  borderRadius: 14,
                  border: `1px solid ${T.border}`,
                  boxShadow: T.shadowMd,
                  padding: 20,
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ fontSize: 15, fontWeight: 900, color: T.text, marginBottom: 8 }}>
                  Classe absente pour cette semaine
                </div>
                <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.55, marginBottom: 14 }}>
                  Pour la semaine <b>{weekLabel(semaineId)}</b>, aucune classe ne correspond encore à cette salle dans l’école choisie.
                  Souhaitez-vous <b>créer cette classe</b> pour pouvoir y assigner l’élève ?
                </div>
                <div style={{ fontSize: 12, color: T.text, lineHeight: 1.45, marginBottom: 12 }}>
                  <span style={{ fontWeight: 800 }}>Salle :</span>{' '}
                  <b>{wizardNomSalleSource(activeSource) || '—'}</b>
                  {wizardTargetEcoleNomForCreate ? (
                    <>
                      {' '}
                      · <span style={{ fontWeight: 800 }}>École :</span> <b>{wizardTargetEcoleNomForCreate}</b>
                    </>
                  ) : null}
                </div>
                <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginBottom: 6 }}>Niveau de la nouvelle classe</div>
                <select
                  value={wizClasseNiveauCode}
                  onChange={(e) => setWizClasseNiveauCode(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${T.border}`,
                    fontSize: 12,
                    fontWeight: 700,
                    color: T.text,
                    background: '#fff',
                  }}
                >
                  <option value="">— Niveau (par défaut : source) —</option>
                  {(Array.isArray(niveaux) ? niveaux : []).map((n) => (
                    <option key={String(n.id ?? n.code)} value={String(n.code)}>
                      {n.code}{n.libelle ? ` — ${n.libelle}` : ''}
                    </option>
                  ))}
                </select>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                  <Btn variant="secondary" disabled={wizardBusy} onClick={() => setWizCreateClasseOpen(false)}>
                    Annuler
                  </Btn>
                  <Btn variant="primary" disabled={wizardBusy} onClick={confirmWizardCreateClasse}>
                    Oui, créer la classe
                  </Btn>
                </div>
              </div>
            </div>
          )}

          {wizClasseNiveauOpen && wizardClasse && activeSource && (
            <div
              role="presentation"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10005,
                background: 'rgba(15, 23, 42, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
              onClick={() => (wizardBusy ? null : setWizClasseNiveauOpen(false))}
            >
              <div
                style={{
                  width: 440,
                  maxWidth: '94vw',
                  background: '#fff',
                  borderRadius: 14,
                  border: `1px solid ${T.border}`,
                  boxShadow: T.shadowMd,
                  padding: 20,
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ fontSize: 15, fontWeight: 900, color: T.text, marginBottom: 8 }}>Niveau de la classe</div>
                <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.45, marginBottom: 12 }}>
                  La classe <b>{wizardClasse.nom_salle}</b> existe déjà. Choisis le niveau à lui appliquer (par défaut : niveau sur la semaine source).
                </div>
                <select
                  value={wizClasseNiveauCode}
                  onChange={(e) => setWizClasseNiveauCode(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${T.border}`,
                    fontSize: 12,
                    fontWeight: 700,
                    color: T.text,
                    background: '#fff',
                  }}
                >
                  <option value="">— Conserver / laisser vide —</option>
                  {(Array.isArray(niveaux) ? niveaux : []).map((n) => (
                    <option key={String(n.id ?? n.code)} value={String(n.code)}>
                      {n.code}{n.libelle ? ` — ${n.libelle}` : ''}
                    </option>
                  ))}
                </select>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                  <Btn variant="secondary" disabled={wizardBusy} onClick={() => setWizClasseNiveauOpen(false)}>
                    Annuler
                  </Btn>
                  <Btn variant="primary" disabled={wizardBusy} onClick={confirmWizardClasseNiveauExisting}>
                    Valider
                  </Btn>
                </div>
              </div>
            </div>
          )}

          {wizProfOpen && activeSource && (
            <div
              role="presentation"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10005,
                background: 'rgba(15, 23, 42, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
            >
              <div
                style={{
                  width: 440,
                  maxWidth: '94vw',
                  background: '#fff',
                  borderRadius: 14,
                  border: `1px solid ${T.border}`,
                  boxShadow: T.shadowMd,
                  padding: 20,
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ fontSize: 15, fontWeight: 900, color: T.text, marginBottom: 8 }}>Professeur absent cette semaine</div>
                <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.45, marginBottom: 16 }}>
                  Le professeur « <b>{wizardProfPourSuivi(activeSource) || '—'}</b> » n’existe pas encore sur la semaine courante. Souhaitez-vous le créer et l’assigner à la classe ?
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                  <Btn variant="secondary" disabled={wizardBusy} onClick={wizProfConfirmNo}>
                    Non, assigner l’élève sans créer le prof
                  </Btn>
                  <Btn variant="primary" disabled={wizardBusy} onClick={wizProfConfirmYes}>
                    Oui, créer et assigner
                  </Btn>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

export default ImportOtherWeekModal

