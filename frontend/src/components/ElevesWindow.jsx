import { useSearchParams } from 'react-router-dom'
import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { API_URL } from '../config'
import ImportOtherWeekModal from './ImportOtherWeekModal'
import ElevesToolbar from './ElevesToolbar'
import ElevesFiltersModal from './ElevesFiltersModal'
import AddEleveModal from './AddEleveModal'
import DeleteEleveModal from './DeleteEleveModal'
import { getClasseCapacityBlockInfo } from '../utils/classeCapacity'
import { sortEcolesPourAffichage } from '../utils/ecolesDisplayOrder'
import {
  isEcoleActiveUser,
  isEcoleDisponibleAdmin,
  loadEcolesDisponiblesAdmin,
  loadFiltresEcoles,
  mergeEcolesDisponiblesAvecEcoles,
  mergeFiltresAvecEcoles,
  saveEcolesDisponiblesAdmin,
  saveFiltresEcoles,
} from '../utils/filtresEcoles'

// Helper function for dynamic badge colors based on student count
const getBadgeStyle = (nb) => {
  if (nb === 0) {
    return { backgroundColor: '#fee2e2', color: '#ef4444' } // red, empty
  } else if (nb >= 1 && nb <= 5) {
    return { backgroundColor: '#fef3c7', color: '#d97706' } // orange, low
  } else {
    return { backgroundColor: '#d1fae5', color: '#059669' } // green, good
  }
}

// Helper function to get initials from name
const getInitials = (name) => {
  if (!name || name.trim() === '') return '?'
  return name.trim().substring(0, 2).toUpperCase()
}

async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    try {
      return document.execCommand('copy')
    } finally {
      document.body.removeChild(ta)
    }
  }
}

function ElevesWindow() {
  const [searchParams] = useSearchParams()
  const semaineId = searchParams.get('semaineId')
  const [eleves, setEleves] = useState([])
  const [undoStack, setUndoStack] = useState([]) // dernière action annulable uniquement [{ snapshot, label, createdAt }]
  const [undoPopup, setUndoPopup] = useState(null) // { entry, lines }
  const [undoBusy, setUndoBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sortOrder, setSortOrder] = useState('asc')
  const [ageFilters, setAgeFilters] = useState([])
  const [ciFilters, setCiFilters] = useState([])
  const [niveauFilters, setNiveauFilters] = useState([])
  const [delogementFilter, setDelogementFilter] = useState(false)
  const [cochesOnlyFilter, setCochesOnlyFilter] = useState(false)
  const [sansClasseFilter, setSansClasseFilter] = useState(false)
  const [prestigeOnlyFilter, setPrestigeOnlyFilter] = useState(false)
  const [niveaux, setNiveaux] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filtersModalOpen, setFiltersModalOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [savedSelectionIds, setSavedSelectionIds] = useState([])
  const [campusPopup, setCampusPopup] = useState(null)

  const NIVEAUX_ORDER = [
    'A0',
    'A0/A0+',
    'Pré-A1',
    'Pré-A1/A1',
    'A1',
    'A1.2',
    'A1.2/A2',
    'A2',
    'A2/A2.2',
    'A2.2',
    'A2.2/B1',
    'B1',
    'B1.2',
    'B2',
    'Pitchoun',
    'Non Spécifié'
  ]

  const sortNiveaux = (niveauxArray) => {
    const customOrder = NIVEAUX_ORDER.reduce((acc, niveau, index) => {
      acc[niveau] = index
      return acc
    }, {})

    return [...niveauxArray].sort((a, b) => {
      const orderA = customOrder[a.code] !== undefined ? customOrder[a.code] : NIVEAUX_ORDER.indexOf('Pitchoun') - 0.5 // Place unknown before Pitchoun
      const orderB = customOrder[b.code] !== undefined ? customOrder[b.code] : NIVEAUX_ORDER.indexOf('Pitchoun') - 0.5 // Place unknown before Pitchoun
      return orderA - orderB
    })
  }

  const [assigningEleveId, setAssigningEleveId] = useState(null) // single id or array of ids
  const [classes, setClasses] = useState([])
  const [filtresEcoles, setFiltresEcoles] = useState(() => loadFiltresEcoles())
  const [ecolesDisponiblesAdmin, setEcolesDisponiblesAdmin] = useState(() => loadEcolesDisponiblesAdmin())
  const [classePanel, setClassePanel] = useState(false)
  const [assigningClasseEleveId, setAssigningClasseEleveId] = useState(null)
  const [isCIClassePanel, setIsCIClassePanel] = useState(false)
  const [datePopup, setDatePopup] = useState(null) // { eleveId, type: 'cs' | 'ci_dates', x, y, debut, fin }
  const [ciTooltip, setCiTooltip] = useState(null) // { x, y }
  const filterBarRef = useRef(null)
  /** Hauteur de la 1re ligne du thead (barre actions) pour le sticky de la 2e ligne */
  const headerRow1Ref = useRef(null)
  const [stickyHeaderRow1Px, setStickyHeaderRow1Px] = useState(40)
  const lastCheckedIndexRef = useRef(null)
  /** Aligné sur l’ouverture du panneau classe : évite tout décalage async sur CS vs CI. */
  const assigningClasseIsCIRef = useRef(false)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [refreshState, setRefreshState] = useState('idle') // 'idle' | 'spinning' | 'success'
  /** Assignation classe C/CI ou Premium/CI sans tag CI : popup de confirmation */
  const [ciAssignGuardPopup, setCiAssignGuardPopup] = useState(null) // { classeId, targetEleveIds }
  const [capacityBlockPopup, setCapacityBlockPopup] = useState(null)
  const [ciAssignGuardBusy, setCiAssignGuardBusy] = useState(false)
  const [ciGuardRowBusyId, setCiGuardRowBusyId] = useState(null)
  const fullSelectionWarnContinueRef = useRef(null)
  const [fullSelectionWarnOpen, setFullSelectionWarnOpen] = useState(false)
  /** Numéro de semaine calendaire (ex. 26), distinct de l'id semaine en base */
  const [numeroSemaine, setNumeroSemaine] = useState(null)
  const [addEleveModalOpen, setAddEleveModalOpen] = useState(false)
  const [addEleveBusy, setAddEleveBusy] = useState(false)
  const [deleteEleveModalOpen, setDeleteEleveModalOpen] = useState(false)
  const [deleteEleveBusy, setDeleteEleveBusy] = useState(false)
  /** Texte élève dans le presse-papiers (copie depuis le tableau ou détecté au focus) */
  const [pasteClipboardText, setPasteClipboardText] = useState(null)

  const handleRefreshClick = async () => {
    if (refreshState === 'spinning') return
    setRefreshState('spinning')
    try {
      await Promise.all([loadEleves(), loadClasses()])
      setRefreshState('success')
      setTimeout(() => setRefreshState('idle'), 900)
    } catch {
      setRefreshState('idle')
    }
  }

  const makeElevesSnapshot = (arr) => {
    try {
      return typeof structuredClone === 'function' ? structuredClone(arr) : JSON.parse(JSON.stringify(arr))
    } catch {
      return arr
    }
  }

  const pushUndo = (label) => {
    setUndoStack([{ snapshot: makeElevesSnapshot(eleves), label, createdAt: Date.now() }])
  }

  const getEleveDisplayName = (e) => `${e?.nom || ''} ${e?.prenom || ''}`.trim() || `Élève #${e?.id ?? '?'}`

  const clipboardTextMatchesEleve = (text) => {
    const t = (text || '').trim().toLowerCase()
    if (!t) return false
    return eleves.some((e) => {
      const full = getEleveDisplayName(e).toLowerCase()
      const nom = (e.nom || '').trim().toLowerCase()
      return t === full || t === nom || full.includes(t) || nom.includes(t)
    })
  }

  const syncPasteFromSystemClipboard = async () => {
    try {
      const text = (await navigator.clipboard.readText())?.trim()
      if (!text || !clipboardTextMatchesEleve(text)) {
        setPasteClipboardText(null)
        return
      }
      setPasteClipboardText(text)
    } catch {
      /* lecture presse-papiers indisponible */
    }
  }

  const copyEleveFromRow = async (eleve) => {
    const name = getEleveDisplayName(eleve)
    if (!name || name.startsWith('Élève #')) return
    const ok = await copyTextToClipboard(name)
    if (!ok) return
    setPasteClipboardText(name)
  }

  const handlePasteIntoSearch = () => {
    if (!pasteClipboardText) return
    setSearchTerm(pasteClipboardText)
  }

  useEffect(() => {
    const onFocus = () => { syncPasteFromSystemClipboard() }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onFocus()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [eleves])

  const buildUndoLines = (currentArr, prevArr) => {
    const prevById = new Map((prevArr || []).map(e => [e.id, e]))
    const lines = []
    const fmt = (v) => (v === null || v === undefined || v === '' ? '—' : String(v))

    for (const cur of currentArr || []) {
      const prev = prevById.get(cur.id)
      if (!prev) continue

      const changes = []
      if (cur.niveau_id !== prev.niveau_id) changes.push(`Niveau: ${fmt(cur.niveau_code || cur.niveau_id)} → ${fmt(prev.niveau_code || prev.niveau_id)}`)
      if (cur.classe_id !== prev.classe_id) changes.push(`Classe: ${fmt(cur.classe_nom_salle)} → ${fmt(prev.classe_nom_salle)}`)
      if (cur.classe_ci_id !== prev.classe_ci_id) changes.push(`Classe CI: ${fmt(cur.classe_ci_nom_salle)} → ${fmt(prev.classe_ci_nom_salle)}`)
      if (cur.cours_standard_ecole_technique_cle !== prev.cours_standard_ecole_technique_cle) {
        changes.push(`Clé école CS: ${fmt(cur.cours_standard_ecole_technique_cle)} → ${fmt(prev.cours_standard_ecole_technique_cle)}`)
      }
      if (campusCsLabel(cur) !== campusCsLabel(prev)) changes.push(`Campus CS: ${fmt(campusCsLabel(cur))} → ${fmt(campusCsLabel(prev))}`)
      if (campusCiLabel(cur) !== campusCiLabel(prev)) changes.push(`Campus CI: ${fmt(campusCiLabel(cur))} → ${fmt(campusCiLabel(prev))}`)
      if (cur.a_cours_intensif !== prev.a_cours_intensif) changes.push(`CI: ${cur.a_cours_intensif ? 'Oui' : 'Non'} → ${prev.a_cours_intensif ? 'Oui' : 'Non'}`)
      if (cur.cours_standard_debut !== prev.cours_standard_debut || cur.cours_standard_fin !== prev.cours_standard_fin) {
        changes.push(`Dates CS: ${fmt(cur.cours_standard_debut)}–${fmt(cur.cours_standard_fin)} → ${fmt(prev.cours_standard_debut)}–${fmt(prev.cours_standard_fin)}`)
      }
      if (cur.cours_intensif_debut !== prev.cours_intensif_debut || cur.cours_intensif_fin !== prev.cours_intensif_fin) {
        changes.push(`Dates CI: ${fmt(cur.cours_intensif_debut)}–${fmt(cur.cours_intensif_fin)} → ${fmt(prev.cours_intensif_debut)}–${fmt(prev.cours_intensif_fin)}`)
      }

      if (changes.length > 0) {
        const head = `${getEleveDisplayName(cur)}`
        for (const c of changes) lines.push(`${head} — ${c}`)
      }
    }
    return lines
  }

  const openUndoPopup = () => {
    const entry = undoStack[undoStack.length - 1]
    if (!entry) return
    const lines = buildUndoLines(eleves, entry.snapshot)
    setUndoPopup({ entry, lines })
  }

  const applyUndo = async (entry) => {
    if (!entry?.snapshot) return
    if (!semaineId) {
      setEleves(entry.snapshot)
      setUndoStack(prev => prev.slice(0, -1))
      setUndoPopup(null)
      return
    }

    const prevArr = entry.snapshot
    const prevById = new Map(prevArr.map(e => [e.id, e]))
    const diffs = []

    for (const cur of eleves) {
      const prev = prevById.get(cur.id)
      if (!prev) continue

      const changed =
        cur.niveau_id !== prev.niveau_id ||
        cur.classe_id !== prev.classe_id ||
        cur.classe_ci_id !== prev.classe_ci_id ||
        cur.cours_standard_ecole_technique_cle !== prev.cours_standard_ecole_technique_cle ||
        campusCsLabel(cur) !== campusCsLabel(prev) ||
        campusCiLabel(cur) !== campusCiLabel(prev) ||
        cur.a_cours_intensif !== prev.a_cours_intensif ||
        cur.cours_standard_debut !== prev.cours_standard_debut ||
        cur.cours_standard_fin !== prev.cours_standard_fin ||
        cur.cours_intensif_debut !== prev.cours_intensif_debut ||
        cur.cours_intensif_fin !== prev.cours_intensif_fin

      if (changed) diffs.push({ cur, prev })
    }

    setUndoBusy(true)
    try {
      await Promise.all(diffs.flatMap(({ prev }) => {
        const requests = []

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/niveau`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ niveau_id: prev.niveau_id })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/classe`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            classe_id: prev.classe_id ?? null,
            semaine_id: semaineId != null ? Number(semaineId) : null
          })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/classe-ci`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            classe_id: prev.classe_ci_id ?? null,
            semaine_id: semaineId != null ? Number(semaineId) : null
          })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/campus-standard`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semaine_id: semaineId,
            campus: campusCsLabel(prev) ?? null,
            ecole_technique_cle: prev.cours_standard_ecole_technique_cle ?? null,
          })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/campus-intensif`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semaine_id: semaineId,
            campus: campusCiLabel(prev) ?? null,
            ecole_technique_cle: prev.cours_intensif_ecole_technique_cle ?? null,
          })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/ci?semaine_id=${semaineId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ a_cours_intensif: !!prev.a_cours_intensif })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/cours-standard?semaine_id=${semaineId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ debut: prev.cours_standard_debut ?? null, fin: prev.cours_standard_fin ?? null })
        }))

        requests.push(fetch(`${API_URL}/eleves/${prev.id}/cours-intensif?semaine_id=${semaineId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ debut: prev.cours_intensif_debut ?? null, fin: prev.cours_intensif_fin ?? null })
        }))

        return requests
      }))

      setEleves(prevArr)
      setUndoStack(prev => prev.slice(0, -1))
      setUndoPopup(null)
      loadClasses()

      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (e) {
      console.error('Undo failed:', e)
      window.alert("Impossible d'annuler la dernière action (erreur réseau/serveur).")
    } finally {
      setUndoBusy(false)
    }
  }

  useEffect(() => {
    if (semaineId) {
      loadEleves()
      loadNiveaux()
      loadClasses()
    }
  }, [semaineId])

  const syncFiltresEcolesFromStorage = () => {
    setFiltresEcoles(loadFiltresEcoles())
    setEcolesDisponiblesAdmin(loadEcolesDisponiblesAdmin())
  }

  useEffect(() => {
    if (!classePanel) return
    syncFiltresEcolesFromStorage()
    const onStorage = (e) => {
      if (e.key === 'filtresEcoles' || e.key === 'ecolesDisponiblesAdmin') {
        syncFiltresEcolesFromStorage()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [classePanel])

  useEffect(() => {
    if (!semaineId) {
      setNumeroSemaine(null)
      return
    }
    setNumeroSemaine(null)
    let cancelled = false
    ;(async () => {
      try {
        const response = await fetch(`${API_URL}/semaines`)
        const data = await response.json()
        const list = data.semaines || []
        const sid = Number(semaineId)
        const found = list.find(s => Number(s.id) === sid)
        if (!cancelled && found != null && found.numero_semaine != null) {
          setNumeroSemaine(found.numero_semaine)
        }
      } catch (e) {
        console.error('Erreur lors du chargement des semaines (titre):', e)
      }
    })()
    return () => { cancelled = true }
  }, [semaineId])

  // Set window title (numéro de semaine réel, pas l'id base de données)
  useEffect(() => {
    if (semaineId) {
      document.title = numeroSemaine != null
        ? `Gestion des élèves — Semaine ${numeroSemaine}`
        : 'Gestion des élèves'
    }
  }, [semaineId, numeroSemaine])

  useLayoutEffect(() => {
    if (loading) return undefined
    const el = headerRow1Ref.current
    if (!el) return undefined
    const measure = () => {
      const h = el.offsetHeight
      if (h > 0) setStickyHeaderRow1Px(h)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [loading])

  useEffect(() => {
    const unsubscribe = window.electron?.receive?.('refresh-eleves', () => {
      loadClasses()
    })
    return () => unsubscribe?.()
  }, [])

  const loadEleves = async () => {
    try {
      const response = await fetch(`${API_URL}/semaines/${semaineId}/eleves`)
      const data = await response.json()
      setEleves(data)
      console.log('Eleve exemple:', data[0])
    } catch (error) {
      console.error('Erreur lors du chargement des élèves:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadNiveaux = async () => {
    try {
      const response = await fetch(`${API_URL}/niveaux`)
      const data = await response.json()
      const sortedData = sortNiveaux(data.niveaux || data)
      setNiveaux(sortedData)
    } catch (error) {
      console.error('Erreur lors du chargement des niveaux:', error)
    }
  }

  const loadClasses = async () => {
    try {
      const response = await fetch(`${API_URL}/semaines/${semaineId}/ecoles`)
      const data = await response.json()
      setClasses(sortEcolesPourAffichage(data))
      // Si une nouvelle école apparaît, l'activer par défaut dans les filtres
      setFiltresEcoles((prev) => {
        const { merged, changed } = mergeFiltresAvecEcoles(prev, data)
        if (changed) saveFiltresEcoles(merged)
        return merged
      })
      setEcolesDisponiblesAdmin((prev) => {
        const { merged, changed } = mergeEcolesDisponiblesAvecEcoles(prev, data)
        if (changed) saveEcolesDisponiblesAdmin(merged)
        return merged
      })
    } catch (error) {
      console.error('Erreur lors du chargement des classes:', error)
    }
  }

  const handleSortByName = () => {
    const sorted = [...eleves].sort((a, b) => {
      const nameA = `${a.nom} ${a.prenom}`.toLowerCase()
      const nameB = `${b.nom} ${b.prenom}`.toLowerCase()
      if (sortOrder === 'asc') {
        return nameA.localeCompare(nameB)
      } else {
        return nameB.localeCompare(nameA)
      }
    })
    setEleves(sorted)
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
  }

  // Filter functions
  const toggleAgeFilter = (ageRange) => {
    setAgeFilters(prev =>
      prev.includes(ageRange)
        ? prev.filter(f => f !== ageRange)
        : [...prev, ageRange]
    )
  }

  const toggleCiFilter = (ciOption) => {
    setCiFilters(prev =>
      prev.includes(ciOption)
        ? prev.filter(f => f !== ciOption)
        : [...prev, ciOption]
    )
  }

  const toggleNiveauFilter = (niveauId) => {
    setNiveauFilters(prev =>
      prev.includes(niveauId)
        ? prev.filter(f => f !== niveauId)
        : [...prev, niveauId]
    )
  }

  const toggleDelogementFilter = () => {
    setDelogementFilter(prev => !prev)
  }

  const toggleCochesOnlyFilter = () => {
    setCochesOnlyFilter(prev => !prev)
  }

  const toggleSansClasseFilter = () => {
    setSansClasseFilter(prev => !prev)
  }

  const togglePrestigeOnlyFilter = () => {
    setPrestigeOnlyFilter(prev => !prev)
  }

  const eleveSansClasseAssignee = (eleve) =>
    !eleve.classe_id && (!eleve.classe_nom_salle || eleve.classe_nom_salle === '—')

  const clearAllFilters = () => {
    setAgeFilters([])
    setCiFilters([])
    setNiveauFilters([])
    setDelogementFilter(false)
    setCochesOnlyFilter(false)
    setSansClasseFilter(false)
    setPrestigeOnlyFilter(false)
    setSearchTerm('')
  }

  const handleAddEleve = () => {
    setAddEleveModalOpen(true)
  }

  const submitAddEleve = async (payload) => {
    if (!semaineId || addEleveBusy) return
    setAddEleveBusy(true)
    try {
      const res = await fetch(`${API_URL}/semaines/${semaineId}/eleves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const detail = err.detail
        const msg = typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((d) => d.msg || String(d)).join(', ')
            : 'Erreur lors de l\'ajout'
        throw new Error(msg)
      }
      setAddEleveModalOpen(false)
      await loadEleves()
      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (error) {
      console.error(error)
      alert(error.message || 'Impossible d\'ajouter l\'élève')
    } finally {
      setAddEleveBusy(false)
    }
  }

  const handleDeleteEleve = () => {
    if (!semaineId || deleteEleveBusy) return
    setDeleteEleveModalOpen(true)
  }

  const submitDeleteEleve = async (eleve) => {
    if (!eleve?.id || deleteEleveBusy) return
    setDeleteEleveBusy(true)
    try {
      const res = await fetch(`${API_URL}/eleves/${eleve.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const msg = err.detail || 'Erreur lors de la suppression'
        if (res.status === 409) {
          const error = new Error(msg)
          error.isClassBlock = true
          throw error
        }
        throw new Error(msg)
      }
      setDeleteEleveModalOpen(false)
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(eleve.id)
        return next
      })
      await loadEleves()
      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (error) {
      if (error?.isClassBlock) throw error
      console.error(error)
      throw error
    } finally {
      setDeleteEleveBusy(false)
    }
  }

  const activeFilterCount = ageFilters.length + ciFilters.length + niveauFilters.length + (delogementFilter ? 1 : 0) + (cochesOnlyFilter ? 1 : 0) + (sansClasseFilter ? 1 : 0) + (prestigeOnlyFilter ? 1 : 0) + (searchTerm.trim() ? 1 : 0)

  const buildFilterChips = () => {
    const chips = []
    ageFilters.forEach((range) => {
      chips.push({
        key: `age-${range}`,
        label: `Âge ${range}`,
        onRemove: () => toggleAgeFilter(range)
      })
    })
    ciFilters.forEach((option) => {
      chips.push({
        key: `ci-${option}`,
        label: option === 'avec-ci' ? 'Avec cours intensif' : 'Sans cours intensif',
        onRemove: () => toggleCiFilter(option)
      })
    })
    niveauFilters.forEach((niveauId) => {
      if (niveauId === 'sans-niveau') {
        chips.push({
          key: 'niveau-sans',
          label: 'Sans niveau',
          onRemove: () => toggleNiveauFilter(niveauId)
        })
      } else {
        const nv = niveaux.find((n) => n.id === niveauId)
        chips.push({
          key: `niveau-${niveauId}`,
          label: nv?.code || 'Niveau',
          onRemove: () => toggleNiveauFilter(niveauId)
        })
      }
    })
    if (delogementFilter) {
      chips.push({
        key: 'delogement',
        label: 'Délogement',
        onRemove: () => setDelogementFilter(false)
      })
    }
    if (cochesOnlyFilter) {
      chips.push({
        key: 'coches-only',
        label: 'Élèves cochés uniquement',
        onRemove: () => setCochesOnlyFilter(false)
      })
    }
    if (sansClasseFilter) {
      chips.push({
        key: 'sans-classe',
        label: 'Élèves sans classe',
        onRemove: () => setSansClasseFilter(false)
      })
    }
    if (prestigeOnlyFilter) {
      chips.push({
        key: 'prestige-only',
        label: 'Prestige uniquement',
        onRemove: () => setPrestigeOnlyFilter(false)
      })
    }
    if (searchTerm.trim()) {
      chips.push({
        key: 'search',
        label: `Recherche : « ${searchTerm.trim()} »`,
        onRemove: () => setSearchTerm('')
      })
    }
    return chips
  }

  // Row selection functions
  const toggleRowSelection = (e, index) => {
    const eleveId = filteredEleves[index].id
    const isShiftKey = e.nativeEvent.shiftKey
    const isCurrentlySelected = selectedIds.has(eleveId)

    if (isShiftKey && lastCheckedIndexRef.current !== null) {
      // Shift-click range selection
      const startIndex = Math.min(lastCheckedIndexRef.current, index)
      const endIndex = Math.max(lastCheckedIndexRef.current, index)

      setSelectedIds(prev => {
        const newSet = new Set(prev)
        for (let i = startIndex; i <= endIndex; i++) {
          const rangeEleveId = filteredEleves[i].id
          if (isCurrentlySelected) {
            // Unchecking - remove all in range
            newSet.delete(rangeEleveId)
          } else {
            // Checking - add all in range
            newSet.add(rangeEleveId)
          }
        }
        return newSet
      })
    } else {
      // Normal toggle
      setSelectedIds(prev => {
        const newSet = new Set(prev)
        if (newSet.has(eleveId)) {
          newSet.delete(eleveId)
        } else {
          newSet.add(eleveId)
        }
        return newSet
      })
    }

    // Update last checked index
    lastCheckedIndexRef.current = index
  }

  const toggleSelectAll = () => {
    const allFilteredIds = new Set(filteredEleves.map(e => e.id))
    const currentlySelectedFiltered = new Set([...selectedIds].filter(id => allFilteredIds.has(id)))

    if (currentlySelectedFiltered.size === allFilteredIds.size) {
      // All filtered are selected, deselect all filtered
      setSelectedIds(prev => {
        const newSet = new Set(prev)
        allFilteredIds.forEach(id => newSet.delete(id))
        return newSet
      })
    } else {
      // Select all filtered
      setSelectedIds(prev => new Set([...prev, ...allFilteredIds]))
    }
  }

  const assignNiveau = async (niveauId) => {
    try {
      const updates = assigningEleveId.map(id => ({
        id,
        niveau_id: niveauId
      }))

      {
        const niveau = niveaux.find(n => n.id === niveauId)
        const label = `Niveau: ${assigningEleveId.length} élève(s) → ${niveau?.code || niveau?.libelle || niveauId}`
        pushUndo(label)
      }

      // Optimistic update
      setEleves(prev => prev.map(eleve => {
        if (assigningEleveId.includes(eleve.id)) {
          const niveau = niveaux.find(n => n.id === niveauId)
          return {
            ...eleve,
            niveau_id: niveauId,
            niveau_code: niveau?.code,
            niveau_libelle: niveau?.libelle,
            niveau_couleur_bg: niveau?.couleur_bg
          }
        }
        return eleve
      }))

      // API calls
      await Promise.all(
        assigningEleveId.map(async (id) => {
          const response = await fetch(`${API_URL}/eleves/${id}/niveau`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ niveau_id: niveauId })
          })
          if (!response.ok) {
            const errorText = await response.text()
            console.error(`Erreur lors de l'assignation du niveau pour l'élève ${id}:`, errorText)
            throw new Error(`Failed to update niveau for eleve ${id}`)
          }
          return response
        })
      )

      setAssigningEleveId(null)
      setSavedSelectionIds([...assigningEleveId])
      setSelectedIds(new Set())

      // Notify Dashboard to refresh
      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (error) {
      console.error('Erreur lors de l\'assignation du niveau:', error)
      // Reload data on error
      loadEleves()
    }
  }

  const findClasseNomSalle = (classeId) => {
    if (!classeId) return null
    return classes.flatMap(e => e.classes || []).find(c => c.id === classeId)?.nom_salle || null
  }

  const findEcoleNom = (classeId) => {
    if (!classeId) return null
    for (const ecole of classes) {
      const found = (ecole.classes || []).find(c => c.id === classeId)
      if (found) return ecole.nom
    }
    return null
  }

  const findEcoleCouleur = (classeId) => {
    if (!classeId) return null
    for (const ecole of classes) {
      const found = (ecole.classes || []).find(c => c.id === classeId)
      if (found) return ecole.couleur
    }
    return null
  }

  const findClasseProfesseur = (classeId) => {
    if (!classeId) return null
    return classes.flatMap(e => e.classes || []).find(c => c.id === classeId)?.professeur || null
  }

  const findEcoleByClasseId = (classeId) => {
    if (!classeId) return null
    for (const ecole of classes) {
      if ((ecole.classes || []).some(c => c.id === classeId)) return ecole
    }
    return null
  }

  const isEcoleCCiOuPremiumCI = (ecole) =>
    !!ecole && (ecole.cle === 'ECOLE_C_cours_intensif' || ecole.cle === 'ECOLE_PREMIUM_cours_intensifs')

  const eleveHasCiActivite = (e) => !!e?.a_cours_intensif

  const assignClasse = async (classeId, options = {}) => {
    const bypassCiEcoleGuard = options.bypassCiEcoleGuard === true
    const bypassCapacityGuard = options.bypassCapacityGuard === true
    const targetClasseIds = assigningClasseEleveId
    const isCI = assigningClasseIsCIRef.current

    if (
      isCI &&
      classeId != null &&
      !bypassCiEcoleGuard &&
      isEcoleCCiOuPremiumCI(findEcoleByClasseId(classeId))
    ) {
      const sansCi = targetClasseIds.filter(id => !eleveHasCiActivite(eleves.find(ev => ev.id === id)))
      if (sansCi.length > 0) {
        setCiAssignGuardPopup({ classeId, targetEleveIds: [...targetClasseIds] })
        return
      }
    }

    if (classeId != null && !bypassCapacityGuard) {
      const block = getClasseCapacityBlockInfo(classes, eleves, classeId, targetClasseIds)
      if (block) {
        setCapacityBlockPopup(block)
        return
      }
    }

    try {
      {
        const label = `${isCI ? 'Classe CI' : 'Classe'}: ${targetClasseIds.length} élève(s) → ${classeId === null ? '—' : (findClasseNomSalle(classeId) || classeId)}`
        pushUndo(label)
      }

      // API calls
      await Promise.all(
        targetClasseIds.map(async (id) => {
          const endpoint = isCI
            ? `${API_URL}/eleves/${id}/classe-ci`
            : `${API_URL}/eleves/${id}/classe`
          const response = await fetch(endpoint, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              classe_id: classeId,
              semaine_id: semaineId != null ? Number(semaineId) : null
            })
          })
          if (!response.ok) {
            const errorText = await response.text()
            console.error(`Erreur lors de l'assignation de la classe pour l'élève ${id}:`, errorText)
            let detail = errorText
            try {
              const errJson = JSON.parse(errorText)
              detail = errJson.detail || detail
            } catch { /* raw text */ }
            if (response.status === 400 && String(detail).includes('complète')) {
              setCapacityBlockPopup({
                nomSalle: findClasseNomSalle(classeId) || '—',
                current: null,
                incoming: targetClasseIds.length,
                after: null,
                max: 17,
                message: typeof detail === 'string' ? detail : String(detail),
              })
            }
            throw new Error(`Failed to update classe for eleve ${id}`)
          }
          return response
        })
      )

      // Optimistic update
      setEleves(prev => prev.map(e =>
        targetClasseIds.includes(e.id)
          ? {
              ...e,
              ...(isCI
                ? {
                    classe_ci_id: classeId,
                    classe_ci_nom_salle: classeId === null ? null : findClasseNomSalle(classeId)
                  }
                : {
                    classe_id: classeId,
                    classe_nom_salle: classeId === null ? null : findClasseNomSalle(classeId)
                  }
              )
            }
          : e
      ))

      setClassePanel(false)
      setAssigningClasseEleveId(null)
      setSavedSelectionIds([...targetClasseIds])
      setSelectedIds(new Set())

      // Reload classes data for immediate UI updates
      loadClasses()

      // Notify Dashboard to refresh
      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (error) {
      console.error('Erreur lors de l\'assignation de la classe:', error)
      // Reload data on error
      loadEleves()
    }
  }

  const activateAllCiInGuardPopup = async () => {
    if (!ciAssignGuardPopup) return
    const { targetEleveIds } = ciAssignGuardPopup
    setCiAssignGuardBusy(true)
    try {
      const idsNeedingCi = targetEleveIds.filter(id => !eleveHasCiActivite(eleves.find(ev => ev.id === id)))
      if (idsNeedingCi.length === 0) return
      await Promise.all(
        idsNeedingCi.map(async (id) => {
          const response = await fetch(`${API_URL}/eleves/${id}/ci?semaine_id=${semaineId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ a_cours_intensif: true })
          })
          if (!response.ok) {
            const errorText = await response.text()
            console.error(`Erreur activation CI élève ${id}:`, errorText)
            throw new Error(`Failed to enable CI for eleve ${id}`)
          }
        })
      )
      setEleves(prev =>
        prev.map(e => (idsNeedingCi.includes(e.id) ? { ...e, a_cours_intensif: 1 } : e))
      )
      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (error) {
      console.error('Erreur lors de l\'activation du CI pour tous:', error)
      loadEleves()
    } finally {
      setCiAssignGuardBusy(false)
    }
  }

  const confirmCiGuardAssignClasse = async () => {
    if (!ciAssignGuardPopup) return
    const { classeId, targetEleveIds } = ciAssignGuardPopup
    const allCi = targetEleveIds.every(id => eleveHasCiActivite(eleves.find(ev => ev.id === id)))
    if (!allCi) return
    setCiAssignGuardPopup(null)
    try {
      await assignClasse(classeId, { bypassCiEcoleGuard: true })
    } catch (error) {
      console.error('Erreur lors de l\'assignation de la classe:', error)
      loadEleves()
    }
  }

  const toggleCiGuardPopupRow = async (eleveId) => {
    if (ciAssignGuardBusy || ciGuardRowBusyId != null) return
    const e = eleves.find(ev => ev.id === eleveId)
    if (!e) return
    const newValue = !eleveHasCiActivite(e)
    setCiGuardRowBusyId(eleveId)
    try {
      const response = await fetch(`${API_URL}/eleves/${eleveId}/ci?semaine_id=${semaineId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ a_cours_intensif: newValue })
      })
      if (!response.ok) {
        const errorText = await response.text()
        console.error(`Erreur CI élève ${eleveId}:`, errorText)
        throw new Error(`Failed to update CI for eleve ${eleveId}`)
      }
      setEleves(prev =>
        prev.map(x =>
          x.id === eleveId
            ? {
                ...x,
                a_cours_intensif: newValue ? 1 : 0,
                ...(!newValue ? { classe_ci_id: null, classe_ci_nom_salle: null } : {})
              }
            : x
        )
      )
      if (window.electron?.send) {
        window.electron.send('refresh-dashboard')
      }
    } catch (err) {
      console.error('Erreur lors du basculement du tag CI:', err)
      loadEleves()
    } finally {
      setCiGuardRowBusyId(null)
    }
  }

  const saveCampus = async (eleveId, type, newValue) => {
    try {
      {
        const e = eleves.find(x => x.id === eleveId)
        pushUndo(`Campus ${type === 'cs' ? 'CS' : 'CI'}: ${getEleveDisplayName(e)} → ${newValue || '—'}`)
      }

      const endpoint = type === 'cs' 
        ? `${API_URL}/eleves/${eleveId}/campus-standard`
        : `${API_URL}/eleves/${eleveId}/campus-intensif`
  
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campus: newValue, semaine_id: semaineId })
      })
  
      if (!response.ok) throw new Error('Erreur sauvegarde campus')
  
      // Mise à jour locale de l'état pour l'affichage immédiat
      setEleves(prev => prev.map(e => e.id === eleveId ? {
        ...e,
        [type === 'cs' ? 'cours_standard_campus' : 'cours_intensif_campus']: newValue
      } : e))
      
      setCampusPopup(null)
    } catch (error) {
      console.error('Erreur lors de la modification du campus:', error)
    }
  }

  /** Libellé campus Matrix (colonne dédiée ou ancienne colonne unique). */
  const campusCsLabel = (e) => e?.cours_standard_campus ?? e?.cours_standard_ecole_cle
  const campusCiLabel = (e) => e?.cours_intensif_campus ?? e?.cours_intensif_ecole_cle

  const checkDelogement = (campusCS, campusCI) => {
    const ciRaw = String(campusCI || '').trim()
    if (!ciRaw || ciRaw.includes('0')) return false

    const words = ['horticole', 'chateau', 'carnot']
    const cs = String(campusCS || '').toLowerCase()
    const ci = ciRaw.toLowerCase()

    return words.some(word => {
      const inCS = cs.includes(word)
      const inCI = ci.includes(word)
      return (inCS && !inCI) || (!inCS && inCI)
    })
  }

  // Filter logic
  const filteredEleves = eleves.filter(eleve => {
    // Age filter
    if (ageFilters.length > 0) {
      const age = eleve.age
      const matchesAge = ageFilters.some(filter => {
        switch (filter) {
          case '3-7': return age >= 3 && age <= 7
          case '8-11': return age >= 8 && age <= 11
          case '12-17+': return age >= 12
          default: return false
        }
      })
      if (!matchesAge) return false
    }

    // CI filter
    if (ciFilters.length > 0) {
      const hasCI = eleve.a_cours_intensif === 1
      const matchesCI = ciFilters.some(filter => {
        switch (filter) {
          case 'avec-ci': return hasCI
          case 'sans-ci': return !hasCI
          default: return false
        }
      })
      if (!matchesCI) return false
    }

    // Niveau filter
    if (niveauFilters.length > 0) {
      const matchesNiveau = niveauFilters.some(filter => {
        if (filter === 'sans-niveau') {
          return eleve.niveau_id === null
        }
        return eleve.niveau_id === filter
      })
      if (!matchesNiveau) return false
    }

    if (delogementFilter) {
      if (!checkDelogement(campusCsLabel(eleve), campusCiLabel(eleve))) return false
    }

    if (cochesOnlyFilter && !selectedIds.has(eleve.id)) return false

    if (sansClasseFilter && !eleveSansClasseAssignee(eleve)) return false

    if (prestigeOnlyFilter && eleve.a_prestige !== 1) return false

    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase()
      const fullName = `${eleve.nom} ${eleve.prenom || ''}`.toLowerCase()
      if (!fullName.includes(searchLower)) return false
    }

    return true
  })

  const isEntireFilteredListTargeted = (targetedIds) => {
    if (filteredEleves.length === 0) return false
    const set = new Set(targetedIds)
    return filteredEleves.every((e) => set.has(e.id))
  }

  const handleNiveauClick = (eleveId) => {
    const targetedIds = selectedIds.has(eleveId) && selectedIds.size > 0
      ? [...selectedIds]
      : [eleveId]
    const proceed = () => {
      setAssigningEleveId(targetedIds)
      setClassePanel(false)
    }
    if (isEntireFilteredListTargeted(targetedIds)) {
      fullSelectionWarnContinueRef.current = proceed
      setFullSelectionWarnOpen(true)
      return
    }
    proceed()
  }

  const handleClasseClick = (eleveId, isCI = false) => {
    const targetedIds = selectedIds.has(eleveId) && selectedIds.size > 0
      ? [...selectedIds]
      : [eleveId]
    const proceed = () => {
      syncFiltresEcolesFromStorage()
      assigningClasseIsCIRef.current = !!isCI
      setAssigningClasseEleveId(targetedIds)
      setIsCIClassePanel(!!isCI)
      setClassePanel(true)
      setAssigningEleveId(null)
    }
    if (isEntireFilteredListTargeted(targetedIds)) {
      fullSelectionWarnContinueRef.current = proceed
      setFullSelectionWarnOpen(true)
      return
    }
    proceed()
  }

  const confirmFullSelectionWarn = () => {
    const fn = fullSelectionWarnContinueRef.current
    fullSelectionWarnContinueRef.current = null
    setFullSelectionWarnOpen(false)
    fn?.()
  }

  const cancelFullSelectionWarn = () => {
    fullSelectionWarnContinueRef.current = null
    setFullSelectionWarnOpen(false)
  }

  // Compute stats from filtered data
  const stats = {
    total: filteredEleves.length,
    withNiveau: filteredEleves.filter(e => e.niveau_id !== null).length,
    withoutNiveau: filteredEleves.filter(e => e.niveau_id === null).length,
    withClass: filteredEleves.filter(e => e.classe_nom_salle && e.classe_nom_salle !== '—').length,
    withoutClass: filteredEleves.filter(eleveSansClasseAssignee).length
  }

  const selectedInFilteredCount = [...selectedIds].filter((id) => filteredEleves.some((e) => e.id === id)).length
  const selectedTotalCount = selectedIds.size

  const restoreSavedSelection = () => {
    if (savedSelectionIds.length === 0) return
    const validIds = new Set(savedSelectionIds.filter((id) => eleves.some((e) => e.id === id)))
    if (validIds.size === 0) return
    setSelectedIds(validIds)
  }

  const canRestoreSavedSelection =
    savedSelectionIds.length > 0 && savedSelectionIds.some((id) => eleves.some((e) => e.id === id))

  const refreshData = () => {
    setLoading(true)
    loadEleves()
  }

  const closeWindow = () => {
    window.close()
  }

const formatCampus = (value) => {
  if (!value) return null
  const upper = value.toUpperCase()
  if (upper.includes('CHATEAU')) {
    return 'CHATEAU'  }
  return value.replace(/^campus\s+/i, '').trim()
}

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement des élèves...</p>
        </div>
      </div>
    )
  }

  const cleanCampusValue = (val) => {
    // On transforme tout en texte et on enlève les espaces
    const s = String(val).trim();
    
    // Si c'est vide, "0", "null" ou "undefined", on renvoie le trait
    if (!val || s === "0" || s === "" || s === "null" || s === "undefined") {
      return "—";
    }
    return val;
  };

  const ciGuardElevesListe = ciAssignGuardPopup
    ? ciAssignGuardPopup.targetEleveIds
        .map((id) => eleves.find((e) => e.id === id))
        .filter(Boolean)
    : []

  const ciGuardTousOntCi =
    ciGuardElevesListe.length > 0 && ciGuardElevesListe.every((e) => eleveHasCiActivite(e))

  const filterChips = buildFilterChips()
  const hasActiveFilters = filterChips.length > 0

  return (
    <div
      style={{
        height: '100vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        ['--eleves-stag-block-width']: '316px'
      }}
      ref={filterBarRef}
    >
      <style>{`
        @keyframes eleves-spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
        @keyframes eleves-pop {
          0% { transform: scale(0.4); opacity: 0 }
          60% { transform: scale(1.15); opacity: 1 }
          100% { transform: scale(1); opacity: 1 }
        }
        /* Scrollbars discrets (Firefox) */
        .eleves-main-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(100, 116, 139, 0.38) transparent;
        }
        .eleves-main-scroll:hover {
          scrollbar-color: rgba(71, 85, 105, 0.5) rgba(241, 245, 249, 0.6);
        }
        /* Scrollbars discrets (Chrome, Edge, Safari) */
        .eleves-main-scroll::-webkit-scrollbar {
          width: 7px;
          height: 7px;
        }
        .eleves-main-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .eleves-main-scroll::-webkit-scrollbar-thumb {
          background: rgba(100, 116, 139, 0.28);
          border-radius: 100px;
          border: 2px solid transparent;
          background-clip: padding-box;
        }
        .eleves-main-scroll:hover::-webkit-scrollbar-thumb {
          background: rgba(71, 85, 105, 0.42);
          border: 2px solid transparent;
          background-clip: padding-box;
        }
        .eleves-main-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(51, 65, 85, 0.55);
          border: 1px solid transparent;
          background-clip: padding-box;
        }
        .eleves-main-scroll::-webkit-scrollbar-corner {
          background: transparent;
        }
        /* En-tête du tableau (2 lignes) collant au scroll */
        .eleves-table-sticky-header thead tr:first-child th {
          position: sticky;
          top: 0;
          z-index: 22;
        }
        .eleves-table-sticky-header thead tr:nth-child(2) th {
          position: sticky;
          top: var(--eleves-header-row1, 88px);
          z-index: 21;
        }
        .eleves-window-header {
          flex-shrink: 0;
          width: 100%;
          box-sizing: border-box;
          background: #fff;
          border-bottom: 1px solid #e5e7eb;
          z-index: 30;
          position: relative;
        }
        .eleves-header-bar {
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;
          align-items: center;
          gap: 12px;
          width: 100%;
          min-height: 0;
          padding: 6px 16px;
          box-sizing: border-box;
        }
        .eleves-stag-summary {
          display: inline-flex;
          flex-wrap: nowrap;
          align-items: stretch;
          max-width: 100%;
          min-width: min(100%, 480px);
          height: 34px;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background: #fff;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
          line-height: 1.2;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
          overflow: hidden;
        }
        .eleves-stag-summary__brand {
          display: flex;
          align-items: center;
          flex-shrink: 0;
          padding: 0 16px;
          background: linear-gradient(180deg, #e8eef4 0%, #dce4ed 100%);
          border-right: 1px solid #cbd5e1;
        }
        .eleves-stag-summary__label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #334155;
        }
        .eleves-stag-summary__metrics {
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          flex: 1;
          min-width: 0;
          padding: 0 4px;
          background: linear-gradient(180deg, #fafbfc 0%, #f4f6f9 100%);
        }
        .eleves-stag-summary__stat {
          display: inline-flex;
          align-items: baseline;
          gap: 7px;
          flex-shrink: 0;
          padding: 0 14px;
          color: #64748b;
        }
        .eleves-stag-summary__stat--total .eleves-stag-summary__num {
          color: #0f172a;
          font-size: 16px;
        }
        .eleves-stag-summary__stat--active {
          color: #1d4ed8;
        }
        .eleves-stag-summary__stat--active .eleves-stag-summary__num {
          color: #1d4ed8;
        }
        .eleves-stag-summary__sep {
          flex-shrink: 0;
          width: 1px;
          align-self: center;
          height: 20px;
          background: #cbd5e1;
        }
        .eleves-stag-summary__num {
          font-size: 15px;
          font-weight: 800;
          color: #334155;
          line-height: 1;
        }
        .eleves-stag-summary__txt {
          font-size: 10px;
          font-weight: 500;
          color: inherit;
          letter-spacing: 0.01em;
        }
        .eleves-header-zone {
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .eleves-header-bar .eleves-filters-summary {
          flex: 1 1 auto;
          min-width: 0;
          max-width: none;
        }
        .eleves-filters-summary .eleves-stag-summary__metrics {
          overflow-x: auto;
          scrollbar-width: thin;
        }
        .eleves-filters-summary__chip {
          border: none;
          background: transparent;
          cursor: pointer;
          font: inherit;
          transition: color 0.15s;
        }
        .eleves-filters-summary__chip:hover {
          color: #1d4ed8;
        }
        .eleves-filters-summary__chip:hover .eleves-stag-summary__txt {
          color: #1d4ed8;
        }
        .eleves-filters-summary__chip .eleves-stag-summary__txt {
          font-size: 11px;
          font-weight: 600;
          color: #475569;
        }
        .eleves-filters-summary__empty .eleves-stag-summary__txt {
          font-size: 11px;
          font-weight: 500;
          color: #94a3b8;
          font-style: italic;
        }
        .eleves-filters-summary__brand-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
          padding: 0 16px;
          margin: 0;
          border: none;
          border-right: 1px solid #cbd5e1;
          background: linear-gradient(180deg, #e8eef4 0%, #dce4ed 100%);
          cursor: pointer;
          font: inherit;
          transition: background 0.15s, box-shadow 0.15s;
        }
        .eleves-filters-summary__brand-btn:hover {
          background: linear-gradient(180deg, #dfe8f1 0%, #d0dae6 100%);
        }
        .eleves-filters-summary__brand-btn--active {
          background: linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%);
        }
        .eleves-filters-summary__brand-btn--active:hover {
          background: linear-gradient(180deg, #cfe0fc 0%, #b3d4fd 100%);
        }
        .eleves-filters-summary__brand-btn--active .eleves-stag-summary__label {
          color: #1d4ed8;
        }
        .eleves-filters-summary__brand-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          line-height: 1;
          background: #f1f5f9;
          color: #64748b;
          font-variant-numeric: tabular-nums;
        }
        .eleves-filters-summary__brand-btn--active .eleves-filters-summary__brand-badge {
          background: #fff;
          color: #1d4ed8;
          box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.25);
        }
        .eleves-header-bar .eleves-header-menu-btn {
          margin-left: auto;
        }
        .eleves-thead-row1-actions {
          border-bottom: 1px solid #e5e7eb;
          background: #fff;
          padding: 4px 10px;
          text-align: left;
          vertical-align: middle;
        }
        .eleves-thead-action-row {
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          gap: 6px;
        }
        .eleves-thead-row1-toolbar {
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          gap: 8px;
          width: 100%;
          min-width: 0;
        }
        .eleves-thead-row1-toolbar .eleves-search-wrap {
          flex: 1 1 100%;
          width: 100%;
          min-width: 0;
          max-width: none;
          height: 28px;
        }
        .eleves-thead-row1-toolbar .eleves-search-wrap--active {
          border-color: #2563eb;
          background: #fff;
          box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.18);
        }
        .eleves-search-clear {
          background: none;
          border: none;
          cursor: pointer;
          color: #9ca3af;
          padding: 2px;
          font-size: 16px;
          line-height: 1;
        }
        .eleves-search-paste {
          flex-shrink: 0;
          height: 22px;
          padding: 0 8px;
          font-size: 11px;
          font-weight: 600;
          color: #2563eb;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          border-radius: 6px;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s, border-color 0.15s;
        }
        .eleves-search-paste:hover {
          background: #dbeafe;
          border-color: #93c5fd;
        }
        .eleves-search-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1 1 auto;
          min-width: 80px;
          max-width: 200px;
          padding: 0 10px;
          height: 34px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #f9fafb;
          transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
        }
        .eleves-search-wrap:focus-within {
          border-color: #93c5fd;
          background: #fff;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }
        .eleves-search-wrap input {
          flex: 1;
          min-width: 0;
          border: none;
          background: transparent;
          font-size: clamp(11px, 1vw, 13px);
          color: #374151;
          outline: none;
        }
        .eleves-search-wrap input[type="search"]::-webkit-search-cancel-button,
        .eleves-search-wrap input[type="search"]::-webkit-search-decoration {
          -webkit-appearance: none;
          appearance: none;
          display: none;
        }
        .eleves-search-wrap input[type="search"]::-ms-clear {
          display: none;
        }
        .eleves-search-wrap input::placeholder {
          color: #9ca3af;
        }
        .eleves-action-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          height: 32px;
          padding: 0 10px;
          font-size: clamp(10px, 0.95vw, 12px);
          font-weight: 600;
          border-radius: 8px;
          border: 1px solid transparent;
          background: #fff;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s;
        }
        .eleves-action-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .eleves-action-btn--primary {
          border-color: #bfdbfe;
          color: #2563eb;
        }
        .eleves-action-btn--primary:not(:disabled):hover {
          background: #eff6ff;
          color: #1d4ed8;
        }
        .eleves-action-btn--icon {
          width: 32px;
          padding: 0;
        }
        .eleves-action-btn--undo {
          border-color: #fde68a;
          color: #b45309;
        }
        .eleves-action-btn--undo:not(:disabled):hover {
          background: #fffbeb;
          color: #92400e;
        }
        .eleves-action-btn--restore {
          border-color: #c7d2fe;
          color: #4338ca;
        }
        .eleves-action-btn--restore:not(:disabled):hover {
          background: #eef2ff;
          color: #3730a3;
        }
        .eleves-action-btn--clear {
          border-color: #e5e7eb;
          color: #64748b;
        }
        .eleves-action-btn--clear:not(:disabled):hover {
          background: #f8fafc;
          color: #475569;
        }
        .eleves-action-btn--success {
          border-color: #a7f3d0;
          background: #ecfdf5;
          color: #059669;
        }
        @media (max-width: 900px) {
          .eleves-thead-row1-toolbar .eleves-search-wrap {
            max-width: none;
          }
        }
      `}</style>

      <ElevesToolbar
        totalCount={eleves.length}
        filteredCount={filteredEleves.length}
        selectedInFilteredCount={selectedInFilteredCount}
        selectedTotalCount={selectedTotalCount}
        activeFilterCount={activeFilterCount}
        filterChips={filterChips}
        onOpenFilters={() => setFiltersModalOpen(true)}
        semaineId={semaineId}
        onImport={() => setImportModalOpen(true)}
        refreshState={refreshState}
        onRefresh={handleRefreshClick}
        onAddEleve={handleAddEleve}
        onDeleteEleve={handleDeleteEleve}
        canDeleteEleve={!!semaineId && !deleteEleveBusy}
        undoStackLength={undoStack.length}
        undoBusy={undoBusy}
        onUndo={openUndoPopup}
        onClearSelection={() => setSelectedIds(new Set())}
      />

      <AddEleveModal
        isOpen={addEleveModalOpen}
        onClose={() => !addEleveBusy && setAddEleveModalOpen(false)}
        onSubmit={submitAddEleve}
        busy={addEleveBusy}
        niveaux={niveaux}
      />

      <DeleteEleveModal
        isOpen={deleteEleveModalOpen}
        onClose={() => !deleteEleveBusy && setDeleteEleveModalOpen(false)}
        eleves={eleves}
        classes={classes}
        onDelete={submitDeleteEleve}
        busy={deleteEleveBusy}
      />

      {/* Main Content */}
      <div
        className="eleves-main-scroll"
        style={{ flex: 1, minHeight: 0, width: '100%', overflow: 'auto', padding: '0 16px' }}
      >
        <div style={{
            backgroundColor: 'white',
            width: '100%'
          }}>
            <div style={{ padding: '0', width: '100%' }}>
                <table
                  className="eleves-table-sticky-header"
                  style={{
                    tableLayout: 'fixed',
                    width: '100%',
                    borderCollapse: 'collapse',
                    ['--eleves-header-row1']: `${stickyHeaderRow1Px}px`,
                    ['--eleves-stag-block-width']: '316px'
                  }}
                >
                  <colgroup>
                    <col style={{ width: '36px' }} />
                    <col style={{ width: 'calc(var(--eleves-stag-block-width, 316px) - 36px)' }} />
                    <col span="10" />
                  </colgroup>
                  <thead style={{ backgroundColor: '#f9fafb' }}>
                      {/* ROW 1: alignement colonnes stagiaires + groupes cours */}
                      <tr ref={headerRow1Ref}>
                        <th
                          scope="colgroup"
                          colSpan="2"
                          className="eleves-thead-row1-actions"
                        >
                          <div className="eleves-thead-row1-toolbar">
                            <label
                              className={`eleves-search-wrap${searchTerm.trim() ? ' eleves-search-wrap--active' : ''}`}
                              aria-label="Rechercher un élève"
                            >
                              <input
                                type="search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Rechercher un élève…"
                              />
                              {pasteClipboardText ? (
                                <button
                                  type="button"
                                  className="eleves-search-paste"
                                  onClick={handlePasteIntoSearch}
                                  title={`Coller « ${pasteClipboardText} » dans la recherche`}
                                  aria-label="Coller le nom copié dans la recherche"
                                >
                                  Coller
                                </button>
                              ) : null}
                              {searchTerm ? (
                                <button
                                  type="button"
                                  className="eleves-search-clear"
                                  onClick={() => setSearchTerm('')}
                                  aria-label="Effacer la recherche"
                                  tabIndex={0}
                                >
                                  ×
                                </button>
                              ) : null}
                            </label>
                          </div>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" colSpan="5" style={{ backgroundColor: '#f9fafb' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            COURS STANDARD
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" colSpan="5" style={{ backgroundColor: '#f9fafb' }}>
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#6b21a8', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            COURS 2 (Intensifs et Délogement)
                          </span>
                        </div>
                      </th>
                      </tr>
                      {/* ROW 2: Checkbox and STAGIAIRE headers */}
                      <tr>
                        <th scope="col" className="px-4 py-3 text-center" style={{ width: '20px', padding: '0', textAlign: 'center', borderBottom: '1px solid #e5e7eb' }}>
                          <input
                            type="checkbox"
                            checked={filteredEleves.length > 0 && [...selectedIds].filter(id => filteredEleves.some(e => e.id === id)).length === filteredEleves.length}
                            onChange={toggleSelectAll}
                            style={{ width: '16px', height: '16px' }}
                          />
                        </th>
                        <th scope="col" className="px-4 py-3 text-left" style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: 'white', padding: '6px 10px' }}>
                          <div className="eleves-thead-action-row">
                            <button
                              type="button"
                              className="eleves-action-btn eleves-action-btn--restore"
                              onClick={restoreSavedSelection}
                              title={
                                savedSelectionIds.length === 0
                                  ? 'Disponible après une assignation sur une sélection'
                                  : `Resélectionner ${savedSelectionIds.length} élève${savedSelectionIds.length > 1 ? 's' : ''}`
                              }
                              disabled={!canRestoreSavedSelection}
                            >
                              Resélectionner
                            </button>
                            <button
                              type="button"
                              className="eleves-action-btn eleves-action-btn--undo"
                              onClick={openUndoPopup}
                              title="Annuler la dernière action"
                              disabled={undoStack.length === 0 || undoBusy}
                            >
                              Annuler
                            </button>
                          </div>
                        </th>
                        {/* Sub-column headers */}
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#1e40af', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            CLASSE
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#1e40af', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            PROF
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#1e40af', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            ÉCOLE
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#1e40af', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            CAMPUS
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#1e40af', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            DATES
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#f5f3ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#6b21a8', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            CLASSE
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#f5f3ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#6b21a8', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            PROF
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#f5f3ff', borderBottom: '1px solid #e5e7eb' }}>
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#6b21a8', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            ÉCOLE
                          </span>
                        </th>
                        <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#f5f3ff', borderBottom: '1px solid #e5e7eb' }}>
                        <span style={{ fontSize: '10px', fontWeight: 600, color: '#6b21a8', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                          CAMPUS
                        </span>
                      </th>
                      <th scope="col" className="px-4 py-3 text-center" style={{ backgroundColor: '#f5f3ff', borderBottom: '1px solid #e5e7eb' }}>
                        <span style={{ fontSize: '10px', fontWeight: 600, color: '#6b21a8', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                          DATES
                        </span>
                      </th>
                      </tr>
                    </thead>
                    <tbody style={{ backgroundColor: 'white' }}>
                      {filteredEleves.length === 0 ? (
                        <tr>
                          <td colSpan="12" style={{ textAlign: 'center', padding: '48px 16px', color: '#6b7280', fontSize: '14px' }}>
                            {eleves.length === 0 ? 'Aucun élève trouvé pour cette semaine.' : 'Aucun élève ne correspond aux filtres sélectionnés.'}
                          </td>
                        </tr>
                      ) : (
                        filteredEleves.map((eleve, index) => {
                          // Format dates from YYYY-MM-DD to DD/MM/YYYY
                          const formatDate = (dateString) => {
                            if (!dateString) return '—'
                            const [year, month, day] = dateString.split('-')
                            return `${day}/${month}/${year}`
                          }

                          const isSelected = selectedIds.has(eleve.id)

                          return (
                            <tr key={eleve.id} style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: isSelected ? '#eff6ff' : 'transparent' }}>
                            <td style={{ padding: '0', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => toggleRowSelection(e, index)}
                                style={{ width: '16px', height: '16px' }}
                              />
                            </td>
                            <td style={{ padding: '16px' }}>
                                                            <div
                                role="button"
                                tabIndex={0}
                                title={`Cliquer pour copier « ${getEleveDisplayName(eleve)} »`}
                                onClick={() => copyEleveFromRow(eleve)}
                                onKeyDown={(ev) => {
                                  if (ev.key === 'Enter' || ev.key === ' ') {
                                    ev.preventDefault()
                                    copyEleveFromRow(eleve)
                                  }
                                }}
                                style={{
                                  fontWeight: 500,
                                  fontSize: '14px',
                                  color: '#111827',
                                  maxWidth: '300px',
                                  cursor: 'pointer',
                                }}
                              >
                                {eleve.nom} {eleve.prenom || ''}
                                <span style={{ fontSize: '13px', color: '#9ca3af', fontWeight: 400, marginLeft: '6px', whiteSpace: 'nowrap' }}>
                                  {eleve.age ? `${eleve.age} ans` : ''}
                                </span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                <span
                                  onClick={async () => {
                                    const newValue = !eleve.a_cours_intensif
                                    try {
                                      // Optimistic update
                                      setEleves(prev => prev.map(e =>
                                        e.id === eleve.id
                                          ? {
                                              ...e,
                                              a_cours_intensif: newValue ? 1 : 0,
                                              ...(!newValue ? { classe_ci_id: null, classe_ci_nom_salle: null } : {})
                                            }
                                          : e
                                      ))

                                      // API call
                                      const response = await fetch(`${API_URL}/eleves/${eleve.id}/ci?semaine_id=${semaineId}`, {
                                        method: 'PUT',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ a_cours_intensif: newValue })
                                      })
                                      if (!response.ok) {
                                        const errorText = await response.text()
                                        console.error(`Erreur lors de la mise à jour du CI pour l'élève ${eleve.id}:`, errorText)
                                        throw new Error(`Failed to update CI for eleve ${eleve.id}`)
                                      }
                                      
                                      // Notify Dashboard to refresh
                                      if (window.electron?.send) {
                                        window.electron.send('refresh-dashboard')
                                      }
                                    } catch (error) {
                                      console.error('Erreur lors de la mise à jour du CI:', error)
                                      // Revert on error
                                      setEleves(prev => prev.map(e =>
                                        e.id === eleve.id
                                          ? { ...e, a_cours_intensif: eleve.a_cours_intensif }
                                          : e
                                      ))
                                    }
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    padding: '2px 7px',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    borderRadius: '999px',
                                    backgroundColor: eleve.a_cours_intensif ? '#6366f1' : '#f5f3ff',
                                    color: eleve.a_cours_intensif ? 'white' : '#9ca3af',
                                    cursor: 'pointer'
                                  }}
                                >
                                  CI
                                </span>
                                {eleve.a_prestige === 1 && (
                                  <span
                                    title="Prestige (import Matrix — Cours 2)"
                                    style={{
                                      fontSize: '10px',
                                      fontWeight: 700,
                                      padding: '2px 6px',
                                      borderRadius: '4px',
                                      backgroundColor: '#fef3c7',
                                      color: '#b45309',
                                      border: '1px solid #fcd34d',
                                      cursor: 'default',
                                    }}
                                  >
                                    Prestige
                                  </span>
                                )}
                                {eleve.niveau_id ? (
                                  <span
                                    onClick={() => handleNiveauClick(eleve.id)}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center',
                                      padding: '2px 7px', fontSize: '11px', fontWeight: 600,
                                      borderRadius: '9999px', color: '#1e293b',
                                      backgroundColor: eleve.niveau_couleur_bg || '#e5e7eb',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {eleve.niveau_code || eleve.niveau_libelle}
                                  </span>
                                ) : (
                                  <span
                                    onClick={() => handleNiveauClick(eleve.id)}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center',
                                      padding: '2px 7px', fontSize: '11px', fontWeight: 600,
                                      borderRadius: '9999px', backgroundColor: '#f3f4f6',
                                      color: '#9ca3af', cursor: 'pointer'
                                    }}
                                  >
                                    —
                                  </span>
                                )}
                                {/* Nouveau Badge Délogement basé sur la différence de campus */}
                                {checkDelogement(campusCsLabel(eleve), campusCiLabel(eleve)) && (
                                  <span style={{ 
                                    display: 'inline-flex', 
                                    alignItems: 'center', 
                                    padding: '2px 7px', 
                                    fontSize: '11px', 
                                    fontWeight: 600, 
                                    borderRadius: '9999px', 
                                    backgroundColor: '#fef3c7', // Orange clair
                                    color: '#d97706',           // Orange texte
                                    border: '1px solid #fbbf24',
                                    marginLeft: '4px'
                                  }}> 
                                    Délogement 
                                  </span>
                                )}
                              </div>
                            </td>
                            {/* COURS STANDARD columns */}
                            <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#f8fbff' }}>
                              {eleve.classe_id ? (
                                <span
                                  onClick={() => handleClasseClick(eleve.id, false)}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center',
                                    padding: '3px 10px', fontSize: '12px', fontWeight: 700,
                                    borderRadius: '9999px', cursor: 'pointer',
                                    backgroundColor: `${findEcoleCouleur(eleve.classe_id)}20`,
                                    color: findEcoleCouleur(eleve.classe_id) || '#6b7280',
                                    border: `1px solid ${findEcoleCouleur(eleve.classe_id)}40`
                                  }}
                                >
                                  {eleve.classe_nom_salle}
                                </span>
                              ) : (
                                <span onClick={() => handleClasseClick(eleve.id, false)} style={{ cursor: 'pointer', color: '#111827' }}>—</span>
                              )}
                            </td>
                            <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#f8fbff' }}>
                            {findClasseProfesseur(eleve.classe_id) ? (
                              <span style={{
                                fontSize: '10px', color: '#4338ca', fontWeight: 600,
                                border: '1px solid #c7d2fe', borderRadius: '999px',
                                padding: '2px 8px', backgroundColor: '#eef2ff', whiteSpace: 'nowrap'
                              }}>
                                {findClasseProfesseur(eleve.classe_id)}
                              </span>
                            ) : '—'}
                          </td>
                          <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#f8fbff' }}>
                            {eleve.classe_id ? (
                              <span style={{
                                display: 'inline-flex', alignItems: 'center',
                                padding: '3px 10px', fontSize: '11px', fontWeight: 600,
                                borderRadius: '9999px',
                                backgroundColor: `${findEcoleCouleur(eleve.classe_id)}15`,
                                color: findEcoleCouleur(eleve.classe_id) || '#6b7280'
                              }}>
                                {findEcoleNom(eleve.classe_id)}
                              </span>
                            ) : '—'}
                          </td>
                          <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#f8fbff' }}>
                            <span 
                              onClick={(e) => setCampusPopup({ eleveId: eleve.id, type: 'cs', value: campusCsLabel(eleve) || '', x: e.clientX, y: e.clientY })} 
                              style={{ fontSize: '11px', fontWeight: 600, color: '#374151', backgroundColor: '#f1f5f9', borderRadius: '9999px', padding: '3px 10px', display: 'inline-block', textAlign: 'center', lineHeight: '1.4', cursor: 'pointer', border: '1px solid transparent' }} 
                              onMouseEnter={(e) => e.currentTarget.style.borderColor = '#2563eb'} 
                              onMouseLeave={(e) => e.currentTarget.style.borderColor = 'transparent'} 
                            >
                              {/* Utilisation de cleanCampusValue pour la sécurité ET formatCampus pour le texte */}
                              {cleanCampusValue(campusCsLabel(eleve)) !== "—" ? (
                                formatCampus(campusCsLabel(eleve)).split('\n').map((part, i) => (
                                  <span key={i} style={{ display: 'block' }}>{part}</span>
                                ))
                              ) : '—'}
                            </span>
                          </td>
                            <td style={{ padding: '16px', fontSize: '14px', color: '#6b7280', textAlign: 'center', backgroundColor: '#f8fbff' }}>
                              <div
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  cursor: 'pointer',
                                  borderRadius: '4px',
                                  padding: '4px',
                                  transition: 'background-color 0.2s ease'
                                }}
                                onClick={(e) => {
                                  const POPUP_WIDTH = 220
                                  const POPUP_HEIGHT = 200

                                  const x = e.clientX + POPUP_WIDTH > window.innerWidth
                                    ? e.clientX - POPUP_WIDTH
                                    : e.clientX

                                  const y = e.clientY + POPUP_HEIGHT > window.innerHeight
                                    ? e.clientY - POPUP_HEIGHT
                                    : e.clientY

                                  setDatePopup({
                                    eleveId: eleve.id,
                                    type: 'cs',
                                    x,
                                    y,
                                    debut: eleve.cours_standard_debut,
                                    fin: eleve.cours_standard_fin
                                  })
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f9fafb'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                              >
                                <span>{formatDate(eleve.cours_standard_debut)}</span>
                                <span>{formatDate(eleve.cours_standard_fin)}</span>
                              </div>
                            </td>
                            {/* COURS INTENSIF (CI) columns */}
                            <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#faf8ff' }}>
                                {eleve.a_cours_intensif ? (
                                  eleve.classe_ci_id ? (
                                    <span
                                      onClick={() => handleClasseClick(eleve.id, true)}
                                      style={{
                                        display: 'inline-flex', alignItems: 'center',
                                        padding: '3px 10px', fontSize: '12px', fontWeight: 700,
                                        borderRadius: '9999px', cursor: 'pointer',
                                        backgroundColor: `${findEcoleCouleur(eleve.classe_ci_id)}20`,
                                        color: findEcoleCouleur(eleve.classe_ci_id) || '#6b7280',
                                        border: `1px solid ${findEcoleCouleur(eleve.classe_ci_id)}40`
                                      }}
                                    >
                                      {eleve.classe_ci_nom_salle}
                                    </span>
                                  ) : (
                                    <span onClick={(e) => { if (!eleve.a_cours_intensif) { setCiTooltip({ x: e.clientX, y: e.clientY + 12 }); setTimeout(() => setCiTooltip(null), 2000); return; } handleClasseClick(eleve.id, true) }} style={{ cursor: 'pointer', color: '#6b7280' }}>—</span>
                                  )
                                ) : <span style={{ color: '#e5e7eb' }}>—</span>}
                            </td>
                            <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#faf8ff' }}>
                            {eleve.a_cours_intensif && findClasseProfesseur(eleve.classe_ci_id) ? (
                              <span style={{
                                fontSize: '10px', color: '#4338ca', fontWeight: 600,
                                border: '1px solid #c7d2fe', borderRadius: '999px',
                                padding: '2px 8px', backgroundColor: '#eef2ff', whiteSpace: 'nowrap'
                              }}>
                                {findClasseProfesseur(eleve.classe_ci_id)}
                              </span>
                            ) : <span style={{ color: eleve.a_cours_intensif ? '#6b7280' : '#e5e7eb' }}>—</span>}
                            </td>
                            <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#faf8ff' }}>
                              {eleve.a_cours_intensif && eleve.classe_ci_id ? (
                                <span style={{
                                  display: 'inline-flex', alignItems: 'center',
                                  padding: '3px 10px', fontSize: '11px', fontWeight: 600,
                                  borderRadius: '9999px',
                                  backgroundColor: `${findEcoleCouleur(eleve.classe_ci_id)}15`,
                                  color: findEcoleCouleur(eleve.classe_ci_id) || '#6b7280'
                                }}>
                                  {findEcoleNom(eleve.classe_ci_id)}
                                </span>
                              ) : <span style={{ color: eleve.a_cours_intensif ? '#6b7280' : '#e5e7eb' }}>—</span>}
                            </td>
                            <td style={{ padding: '16px', textAlign: 'center', backgroundColor: '#faf8ff' }}>
                            <span 
                              onClick={(e) => setCampusPopup({ 
                                eleveId: eleve.id, 
                                type: 'ci', 
                                value: campusCiLabel(eleve) || '', 
                                x: e.clientX, 
                                y: e.clientY 
                              })}
                              style={{ 
                                fontSize: '11px', 
                                fontWeight: 600, 
                                // Si le badge CI n'est pas actif, on affiche le texte en gris plutôt qu'en violet
                                color: eleve.a_cours_intensif ? '#6d28d9' : '#9ca3af', 
                                backgroundColor: eleve.a_cours_intensif ? '#ede9fe' : '#f3f4f6', 
                                borderRadius: '9999px', 
                                padding: '3px 10px', 
                                cursor: 'pointer',
                                border: '1px solid transparent',
                                display: 'inline-block'
                              }}
                              onMouseEnter={(e) => e.currentTarget.style.borderColor = eleve.a_cours_intensif ? '#7c3aed' : '#d1d5db'}
                              onMouseLeave={(e) => e.currentTarget.style.borderColor = 'transparent'}
                            >
                              {/* On vérifie si une donnée existe via cleanCampusValue */}
                              {cleanCampusValue(campusCiLabel(eleve)) !== "—" ? (
                                formatCampus(campusCiLabel(eleve)).split('\n').map((part, i) => (
                                  <span key={i} style={{ display: 'block' }}>{part}</span>
                                ))
                              ) : (
                                '—'
                              )}
                            </span>
                          </td>
                          <td style={{ 
                            padding: '16px', 
                            fontSize: '14px', 
                            color: eleve.cours_intensif_debut ? '#6b7280' : '#e5e7eb', // Couleur normale si dates présentes, clair sinon
                            textAlign: 'center', 
                            backgroundColor: '#faf8ff' 
                          }}>
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                cursor: 'pointer',
                                borderRadius: '4px',
                                padding: '4px',
                                transition: 'background-color 0.2s ease'
                              }}
                              onClick={(e) => {
                                const POPUP_WIDTH = 220
                                const POPUP_HEIGHT = 200

                                const x = e.clientX + POPUP_WIDTH > window.innerWidth
                                  ? e.clientX - POPUP_WIDTH
                                  : e.clientX

                                const y = e.clientY + POPUP_HEIGHT > window.innerHeight
                                  ? e.clientY - POPUP_HEIGHT
                                  : e.clientY

                                // On ouvre toujours le popup de date au clic, même si c'est vide
                                setDatePopup({
                                  eleveId: eleve.id,
                                  type: 'ci_dates',
                                  x,
                                  y,
                                  debut: eleve.cours_intensif_debut,
                                  fin: eleve.cours_intensif_fin
                                })
                              }}
                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f9fafb'}
                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                              {/* On affiche les dates si la date de début existe, sinon le tiret */}
                              {eleve.cours_intensif_debut ? (
                                <>
                                  <span>{formatDate(eleve.cours_intensif_debut)}</span>
                                  <span>{formatDate(eleve.cours_intensif_fin)}</span>
                                </>
                              ) : (
                                <span style={{ color: '#e5e7eb' }}>—</span>
                              )}
                            </div>
                          </td>
                          </tr>
                        )
                      })
                        )}
                    </tbody>
                  </table>
            </div>
          </div>
      </div>

      {/* Classe Panel Overlay */}
      {classePanel && (
        <div
          onClick={() => setClassePanel(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.2)',
            zIndex: 150
          }}
        />
      )}

      {/* Niveau Popup */}
      {assigningEleveId && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            backgroundColor: 'rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onClick={() => setAssigningEleveId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
              width: 'min(560px, 94vw)',
              maxHeight: 'min(640px, 88vh)',
              display: 'flex',
              flexDirection: 'column',
              padding: '20px 22px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '4px' }}>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#111827' }}>
                Assigner un niveau
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setAssigningEleveId(null)}
                style={{
                  flexShrink: 0,
                  background: 'none',
                  border: 'none',
                  fontSize: '18px',
                  lineHeight: 1,
                  cursor: 'pointer',
                  color: '#9ca3af',
                  padding: '2px 4px',
                  borderRadius: '6px',
                  marginTop: '-2px',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6'
                  e.currentTarget.style.color = '#374151'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = '#9ca3af'
                }}
              >
                ✕
              </button>
            </div>
            <p style={{ fontSize: '13px', color: '#6b7280', margin: '0 0 16px 0' }}>
              {assigningEleveId.length} élève{assigningEleveId.length > 1 ? 's' : ''} sélectionné{assigningEleveId.length > 1 ? 's' : ''}
            </p>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                overflowY: 'auto',
                flex: '1 1 auto',
                minHeight: 0,
                marginBottom: '16px',
              }}
            >
              {niveaux.map((niveau) => (
                <button
                  key={niveau.id}
                  type="button"
                  onClick={() => assignNiveau(niveau.id)}
                  onMouseEnter={(e) => { e.currentTarget.style.filter = 'brightness(0.93)' }}
                  onMouseLeave={(e) => { e.currentTarget.style.filter = 'brightness(1)' }}
                  style={{
                    flex: '1 1 calc(33.333% - 8px)',
                    minWidth: '140px',
                    padding: '10px 14px',
                    border: 'none',
                    borderRadius: '8px',
                    backgroundColor: niveau.couleur_bg,
                    color: '#1a1a1a',
                    fontSize: '13px',
                    fontWeight: 600,
                    lineHeight: '1.2',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'filter 0.2s ease',
                  }}
                >
                  {niveau.code}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => assignNiveau(null)}
              style={{
                flexShrink: 0,
                width: '100%',
                padding: '10px 14px',
                border: 'none',
                borderRadius: '10px',
                backgroundColor: '#1e293b',
                color: 'white',
                fontSize: '12px',
                fontWeight: 700,
                textAlign: 'center',
                cursor: 'pointer',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Effacer le niveau
            </button>
          </div>
        </div>
      )}

      {/* Classe Panel */}
      {classePanel && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            width: 'calc(100vw - 180px)',
            height: '100vh',
            backgroundColor: 'white',
            boxShadow: '-4px 0 6px -1px rgba(0,0,0,0.1), -2px 0 4px -1px rgba(0,0,0,0.06)',
            zIndex: 200,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto'
          }}
        >
          {/* Back Button */}
          <div style={{ padding: '12px', borderBottom: '1px solid #e5e7eb' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <button
                onClick={() => setClassePanel(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 12px',
                  border: 'none',
                  borderRadius: '6px',
                  backgroundColor: '#f3f4f6',
                  color: '#6b7280',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'background-color 0.2s ease'
                }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#e5e7eb'}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#f3f4f6'}
              >
                ← Retour
              </button>

              <button
                onClick={() => loadClasses()}
                style={{
                  padding: '6px 14px',
                  fontSize: '13px',
                  fontWeight: 600,
                  border: '1px solid #bfdbfe',
                  borderRadius: '6px',
                  backgroundColor: '#eff6ff',
                  color: '#2563eb',
                  cursor: 'pointer'
                }}
              >
                ↻ Actualiser
              </button>
            </div>
          </div>

          {/* Classe Options */}
          <div style={{
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            {(() => {
              const ecolesAssignables = classes.filter((ecole) => {
                if (!isEcoleDisponibleAdmin(ecolesDisponiblesAdmin, ecole.cle)) return false
                if (!isEcoleActiveUser(filtresEcoles, ecole.cle)) return false
                if (ecole.type_cours === 'intensif' || ecole.type_cours === 'standard') {
                  return isCIClassePanel ? ecole.type_cours === 'intensif' : ecole.type_cours === 'standard'
                }
                return isCIClassePanel
                  ? ecole.cle === 'ECOLE_C_cours_intensif' || ecole.cle === 'ECOLE_PREMIUM_cours_intensifs'
                  : ecole.cle !== 'ECOLE_C_cours_intensif' && ecole.cle !== 'ECOLE_PREMIUM_cours_intensifs'
              })
              if (ecolesAssignables.length === 0) {
                return (
                  <p style={{ margin: 0, padding: '16px', textAlign: 'center', color: '#6b7280', fontSize: '14px' }}>
                    Aucune école active. Activez au moins un filtre d&apos;école dans le tableau de bord.
                  </p>
                )
              }
              return ecolesAssignables.map((ecole) => (
              <div key={ecole.cle} style={{
                border: `2px solid ${ecole.couleur}`,
                borderRadius: '10px',
                backgroundColor: '#ffffff',
                boxShadow: '0 2px 12px rgba(99,118,199,0.1)'
              }}>
                {/* School card header */}
                <div style={{
                  padding: '12px 16px',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center'
                }}>
                  {/* Left: School name and time */}
                  <div style={{ flex: 1 }}>
                    <div style={{
                      color: ecole.couleur,
                      fontWeight: 700,
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}>
                      🏫 {ecole.nom}
                    </div>
                    <div style={{
                      color: '#94a3b8',
                      fontSize: '11px',
                      marginTop: '2px'
                    }}>
                      ⏰ {ecole.horaire}
                    </div>
                  </div>

                  {/* Center: Stats */}
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    color: ecole.couleur,
                    fontSize: '12px',
                    fontWeight: 600,
                    textAlign: 'center'
                  }}>
                    👥 {ecole.total_eleves} élèves • 🏛 {ecole.total_classes} classes
                  </div>
                </div>

                {/* School card body */}
                <div style={{
                  backgroundColor: `${ecole.couleur}08`,
                  borderTop: `1px solid ${ecole.couleur}20`,
                  padding: '12px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px'
                }}>
                  {(!ecole.classes || ecole.classes.length === 0) ? (
                    <div style={{
                      width: '100%',
                      padding: '16px',
                      textAlign: 'center',
                      color: '#9ca3af',
                      fontStyle: 'italic',
                      fontSize: '14px'
                    }}>
                      👥 Aucune classe pour cet horaire
                    </div>
                  ) : (
                    ecole.classes.map((classe) => (
                      <div
                        key={classe.id}
                        onClick={() => {
                          assignClasse(classe.id)
                        }}
                        style={{
                          backgroundColor: 'white',
                          border: `1px solid ${ecole.couleur}30`,
                          borderRadius: '8px',
                          padding: '7px 10px',
                          minWidth: '120px',
                          flex: '0 0 auto',
                          cursor: 'pointer'
                        }}
                      >
                        {/* Row 1: Room name + student count badge */}
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '4px'
                        }}>
                          <span style={{
                            color: ecole.couleur,
                            fontSize: '15px',
                            fontWeight: 700
                          }}>
                            {classe.nom_salle}
                          </span>
                          <span style={{
                            ...getBadgeStyle(classe.nb_eleves),
                            borderRadius: '12px',
                            padding: '1px 6px',
                            fontSize: '10px',
                            fontWeight: 700
                          }}>
                            {classe.nb_eleves} élèves
                          </span>
                        </div>

                        {/* Row 2: Level */}
                        <div style={{
                          fontSize: '10px',
                          color: '#64748b',
                          marginBottom: '6px'
                        }}>
                          🎓 {classe.niveau || 'Non spécifié'}
                        </div>

                        {/* Row 3: Professeur and animateur */}
                          <div style={{
                            display: 'flex',
                            flexDirection: 'column'
                          }}>
                          {/* Professeur */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}>
                            <span style={{
                              width: '18px',
                              height: '18px',
                              borderRadius: '50%',
                              backgroundColor: '#e0e7ff',
                              color: '#4338ca',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '9px',
                              fontWeight: 700
                            }}>
                              {getInitials(classe.professeur)}
                            </span>
                            <span style={{
                              fontSize: '10px',
                              color: '#374151'
                            }}>
                              {classe.professeur || '—'}
                            </span>
                          </div>

                          {/* Animateur - only show for ecole_a and ecole_b */}
                          {(ecole.cle === 'ecole_a' || ecole.cle === 'ecole_b') && (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              marginTop: '4px'
                            }}>
                              <span style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '50%',
                                backgroundColor: '#fce7f3',
                                color: '#be185d',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '9px',
                                fontWeight: 700
                              }}>
                                {getInitials(classe.animateur)}
                              </span>
                              <span style={{
                                fontSize: '10px',
                                color: '#374151'
                              }}>
                                {classe.animateur || '—'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))
            })()}
          </div>
        </div>
      )}

      {/* Date Popup */}
      {datePopup && (
        <>
          {/* Backdrop */}
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9998
            }}
            onClick={() => setDatePopup(null)}
          />

          {/* Popup */}
          <div
            style={{
              position: 'fixed',
              left: datePopup.x,
              top: datePopup.y,
              zIndex: 9999,
              backgroundColor: 'white',
              borderRadius: '10px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
              padding: '16px',
              width: '220px'
            }}
          >
            <div style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#374151',
              marginBottom: '12px'
            }}>
              {datePopup.type === 'cs' ? 'Cours standard' : 'Cours intensif'}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>Du</label>
                <input
                  type="date"
                  value={datePopup.debut || ''}
                  onChange={(e) => setDatePopup(prev => ({ ...prev, debut: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '5px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '11px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>Au</label>
                <input
                  type="date"
                  value={datePopup.fin || ''}
                  onChange={(e) => setDatePopup(prev => ({ ...prev, fin: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '5px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px'
                  }}
                />
              </div>
            </div>

            <div style={{
              display: 'flex',
              gap: '8px',
              marginTop: '16px'
            }}>
              <button
                onClick={() => setDatePopup(null)}
                style={{
                  flex: 1,
                  padding: '6px 12px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  backgroundColor: 'white',
                  color: '#6b7280',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Annuler
              </button>
              <button
                onClick={async () => {
                  console.log('Sending ci_dates:', JSON.stringify({
                    eleveId: datePopup.eleveId,
                    debut: datePopup.debut,
                    fin: datePopup.fin
                  }))
                  try {
                    const endpoint = datePopup.type === 'cs'
                      ? `${API_URL}/eleves/${datePopup.eleveId}/cours-standard?semaine_id=${semaineId}`
                      : `${API_URL}/eleves/${datePopup.eleveId}/cours-intensif?semaine_id=${semaineId}`

                    const response = await fetch(endpoint, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        debut: datePopup.debut,
                        fin: datePopup.fin
                      })
                    })
                    console.log(`${datePopup.type} response:`, response.status, await response.clone().json())
                    if (!response.ok) {
                      const errorText = await response.text()
                      console.error(`Erreur lors de la sauvegarde des dates pour l'élève ${datePopup.eleveId}:`, errorText)
                      throw new Error(`Failed to update dates for eleve ${datePopup.eleveId}`)
                    }

                    // Optimistic update
                    setEleves(prev => prev.map(e =>
                      e.id === datePopup.eleveId
                        ? {
                            ...e,
                            ...(datePopup.type === 'cs'
                              ? { cours_standard_debut: datePopup.debut, cours_standard_fin: datePopup.fin }
                              : { cours_intensif_debut: datePopup.debut, cours_intensif_fin: datePopup.fin }
                            )
                          }
                        : e
                    ))

                    setDatePopup(null)
                  } catch (error) {
                    console.error('Erreur lors de la sauvegarde des dates:', error)
                  }
                }}
                style={{
                  flex: 1,
                  padding: '6px 12px',
                  border: 'none',
                  borderRadius: '6px',
                  backgroundColor: '#2563eb',
                  color: 'white',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Enregistrer
              </button>
            </div>
          </div>
        </>
      )}

      {fullSelectionWarnOpen && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 9997, backgroundColor: 'rgba(0,0,0,0.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={cancelFullSelectionWarn}
          >
          <div onClick={e => e.stopPropagation()} style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
            width: 'min(440px, 92vw)',
            padding: '20px 22px'
          }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#111827', marginBottom: '10px' }}>
              Sélection complète
            </div>
            <p style={{ fontSize: '13px', color: '#4b5563', lineHeight: 1.55, margin: '0 0 18px 0' }}>
              Vous avez sélectionné <strong>tous les élèves affichés</strong> dans la liste actuelle
              ({filteredEleves.length} élève{filteredEleves.length > 1 ? 's' : ''}, filtres et recherche inclus).
              Vous êtes sur le point d’appliquer une modification de groupe sur cette sélection entière.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={cancelFullSelectionWarn}
                style={{
                  padding: '8px 16px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  backgroundColor: 'white',
                  color: '#374151',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmFullSelectionWarn}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: '#2563eb',
                  color: 'white',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Continuer
              </button>
            </div>
          </div>
          </div>
        </>
      )}

      {/* CI Tooltip */}
      {ciTooltip && (
        <div
          style={{
            position: 'fixed',
            left: ciTooltip.x,
            top: ciTooltip.y,
            zIndex: 9999,
            backgroundColor: '#1e293b',
            color: 'white',
            fontSize: '11px',
            padding: '5px 10px',
            borderRadius: '6px',
            pointerEvents: 'none',
            whiteSpace: 'nowrap'
          }}
        >
          Cochez d'abord le CI
        </div>
      )}

      {capacityBlockPopup && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 9998, backgroundColor: 'rgba(0,0,0,0.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => setCapacityBlockPopup(null)}
          >
          <div onClick={e => e.stopPropagation()} style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
            width: 'min(440px, 94vw)',
            padding: '22px 24px',
          }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#b91c1c', marginBottom: '10px' }}>
              Classe complète
            </div>
            <p style={{ fontSize: '13px', color: '#4b5563', lineHeight: 1.55, margin: '0 0 16px 0' }}>
              {capacityBlockPopup.message || (
                <>
                  Impossible d&apos;assigner {capacityBlockPopup.incoming} élève{capacityBlockPopup.incoming > 1 ? 's' : ''} à la salle{' '}
                  <strong>{capacityBlockPopup.nomSalle}</strong> : la classe compterait{' '}
                  <strong>{capacityBlockPopup.after}</strong> élève{capacityBlockPopup.after > 1 ? 's' : ''} (maximum{' '}
                  <strong>{capacityBlockPopup.max}</strong> pour l&apos;export PDF des listes).
                </>
              )}
            </p>
            {capacityBlockPopup.current != null && (
              <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 16px 0' }}>
                Effectif actuel : {capacityBlockPopup.current} élève{capacityBlockPopup.current > 1 ? 's' : ''}.
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setCapacityBlockPopup(null)}
                style={{
                  padding: '8px 18px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: '#1e293b',
                  color: 'white',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                OK
              </button>
            </div>
          </div>
          </div>
        </>
      )}

      {ciAssignGuardPopup && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 9998, backgroundColor: 'rgba(0,0,0,0.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => !ciAssignGuardBusy && ciGuardRowBusyId == null && setCiAssignGuardPopup(null)}
          >
          <div onClick={e => e.stopPropagation()} style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
            width: 'min(520px, 94vw)',
            maxHeight: 'min(640px, 88vh)',
            display: 'flex',
            flexDirection: 'column',
            padding: '20px 22px'
          }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#111827', marginBottom: '10px' }}>
              Tag CI requis
            </div>
            <p style={{ fontSize: '13px', color: '#4b5563', lineHeight: 1.55, margin: '0 0 14px 0' }}>
              Vous assignez une classe de l’école <strong>C/CI</strong> ou <strong>Premium/CI</strong> à au moins un élève
              qui n’a pas le tag <strong>CI</strong> (cours intensif) activé pour cette semaine.
            </p>
            <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 10px 0' }}>
              Le bouton rouge / vert par élève active ou désactive le tag CI. Le bouton bleu active le CI pour toute la sélection. Quand tout le monde est en vert, cliquez sur « Assigner la classe ».
            </p>
            <div style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#6b7280',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: '6px'
            }}>
              Élèves sélectionnés ({ciGuardElevesListe.length})
            </div>
            <div style={{
              flex: '1 1 auto',
              minHeight: 0,
              overflow: 'auto',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              marginBottom: '16px'
            }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f9fafb', position: 'sticky', top: 0, zIndex: 1 }}>
                    <th style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 700, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>Élève</th>
                    <th style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 700, color: '#374151', borderBottom: '1px solid #e5e7eb', width: '100px' }}>CI</th>
                  </tr>
                </thead>
                <tbody>
                  {ciGuardElevesListe.map((e) => {
                    const on = eleveHasCiActivite(e)
                    const rowBusy = ciGuardRowBusyId === e.id
                    const anyBusy = ciAssignGuardBusy || ciGuardRowBusyId != null
                    return (
                      <tr key={e.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '8px 12px', color: '#111827', fontWeight: 500 }}>
                          {[e.nom, e.prenom].filter(Boolean).join(' ') || '—'}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => toggleCiGuardPopupRow(e.id)}
                            disabled={anyBusy}
                            style={{
                              minWidth: '56px',
                              padding: '6px 12px',
                              border: 'none',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: anyBusy ? 'not-allowed' : 'pointer',
                              opacity: anyBusy && !rowBusy ? 0.55 : 1,
                              backgroundColor: on ? '#16a34a' : '#dc2626',
                              color: 'white',
                              boxShadow: on ? '0 1px 0 rgba(0,0,0,0.12)' : '0 1px 0 rgba(0,0,0,0.12)'
                            }}
                          >
                            {rowBusy ? '…' : 'CI'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => !ciAssignGuardBusy && ciGuardRowBusyId == null && setCiAssignGuardPopup(null)}
                disabled={ciAssignGuardBusy || ciGuardRowBusyId != null}
                style={{
                  padding: '8px 16px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  backgroundColor: 'white',
                  color: '#374151',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: (ciAssignGuardBusy || ciGuardRowBusyId != null) ? 'not-allowed' : 'pointer',
                  opacity: (ciAssignGuardBusy || ciGuardRowBusyId != null) ? 0.6 : 1
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => confirmCiGuardAssignClasse()}
                disabled={ciAssignGuardBusy || ciGuardRowBusyId != null || !ciGuardTousOntCi || ciGuardElevesListe.length === 0}
                style={{
                  padding: '8px 16px',
                  border: '1px solid #c7d2fe',
                  borderRadius: '8px',
                  backgroundColor: ciGuardTousOntCi ? '#eef2ff' : '#f9fafb',
                  color: ciGuardTousOntCi ? '#4338ca' : '#9ca3af',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: (ciAssignGuardBusy || ciGuardRowBusyId != null || !ciGuardTousOntCi || ciGuardElevesListe.length === 0) ? 'not-allowed' : 'pointer',
                  opacity: (ciAssignGuardBusy || ciGuardRowBusyId != null) ? 0.7 : 1
                }}
              >
                Assigner la classe
              </button>
              <button
                type="button"
                onClick={() => activateAllCiInGuardPopup()}
                disabled={ciAssignGuardBusy || ciGuardRowBusyId != null || ciGuardElevesListe.length === 0}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: '#2563eb',
                  color: 'white',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: (ciAssignGuardBusy || ciGuardRowBusyId != null || ciGuardElevesListe.length === 0) ? 'not-allowed' : 'pointer',
                  opacity: (ciAssignGuardBusy || ciGuardRowBusyId != null) ? 0.7 : 1
                }}
              >
                {ciAssignGuardBusy ? 'En cours…' : 'Activer le CI pour tous'}
              </button>
            </div>
          </div>
          </div>
        </>
      )}

      {campusPopup && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 9998 }} onClick={() => setCampusPopup(null)} />
          <div style={{
            position: 'fixed', left: campusPopup.x, top: campusPopup.y, zIndex: 9999,
            backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.2)', padding: '12px', width: '200px'
          }}>
            <label style={{ fontSize: '11px', fontWeight: 700, display: 'block', marginBottom: '8px' }}>Modifier Campus</label>
            <input
              autoFocus
              className="w-full p-2 border rounded mb-3 text-sm"
              value={campusPopup.value}
              onChange={(e) => setCampusPopup({ ...campusPopup, value: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && saveCampus(campusPopup.eleveId, campusPopup.type, campusPopup.value)}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setCampusPopup(null)} style={{ flex: 1, fontSize: '11px', padding: '4px', border: '1px solid #ddd', borderRadius: '4px' }}>Annuler</button>
              <button onClick={() => saveCampus(campusPopup.eleveId, campusPopup.type, campusPopup.value)} style={{ flex: 1, fontSize: '11px', padding: '4px', backgroundColor: '#2563eb', color: 'white', borderRadius: '4px' }}>Sauver</button>
            </div>
          </div>
        </>
      )}

      {undoPopup && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 9998, backgroundColor: 'rgba(0,0,0,0.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => !undoBusy && setUndoPopup(null)}
          >
          <div onClick={e => e.stopPropagation()} style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
            width: '440px',
            maxWidth: '92vw',
            maxHeight: '80vh',
            display: 'flex', flexDirection: 'column'
          }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #e5e7eb' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>
                </svg>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>
                  Annuler la dernière action
                </span>
              </div>
              {undoPopup.entry?.label && (
                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                  {undoPopup.entry.label}
                </div>
              )}
            </div>

            <div style={{ padding: '12px 18px', overflowY: 'auto', flex: 1 }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', marginBottom: '8px' }}>
                Changements qui seront annulés ({undoPopup.lines.length})
              </div>
              {undoPopup.lines.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#9ca3af', fontStyle: 'italic', padding: '12px 0' }}>
                  Aucun changement détecté depuis ce point.
                </div>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {undoPopup.lines.map((line, i) => (
                    <li key={i} style={{
                      fontSize: '12px',
                      color: '#374151',
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '6px',
                      padding: '6px 10px'
                    }}>
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ padding: '12px 18px', borderTop: '1px solid #e5e7eb', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setUndoPopup(null)}
                disabled={undoBusy}
                style={{
                  padding: '6px 14px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  backgroundColor: 'white',
                  color: '#374151',
                  fontSize: '12px', fontWeight: 600,
                  cursor: undoBusy ? 'not-allowed' : 'pointer',
                  opacity: undoBusy ? 0.6 : 1
                }}
              >
                Fermer
              </button>
              <button
                onClick={() => applyUndo(undoPopup.entry)}
                disabled={undoBusy || undoPopup.lines.length === 0}
                style={{
                  padding: '6px 14px',
                  border: 'none',
                  borderRadius: '6px',
                  backgroundColor: '#b45309',
                  color: 'white',
                  fontSize: '12px', fontWeight: 700,
                  cursor: (undoBusy || undoPopup.lines.length === 0) ? 'not-allowed' : 'pointer',
                  opacity: (undoBusy || undoPopup.lines.length === 0) ? 0.6 : 1
                }}
              >
                {undoBusy ? 'Annulation…' : 'Confirmer l\'annulation'}
              </button>
            </div>
          </div>
          </div>
        </>
      )}

      <ElevesFiltersModal
        isOpen={filtersModalOpen}
        onClose={() => setFiltersModalOpen(false)}
        filteredCount={filteredEleves.length}
        totalCount={eleves.length}
        filterChips={filterChips}
        hasActiveFilters={hasActiveFilters}
        ageFilters={ageFilters}
        ciFilters={ciFilters}
        niveauFilters={niveauFilters}
        niveaux={niveaux}
        delogementFilter={delogementFilter}
        cochesOnlyFilter={cochesOnlyFilter}
        sansClasseFilter={sansClasseFilter}
        prestigeOnlyFilter={prestigeOnlyFilter}
        selectedCount={selectedIds.size}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onToggleAgeFilter={toggleAgeFilter}
        onToggleCiFilter={toggleCiFilter}
        onToggleNiveauFilter={toggleNiveauFilter}
        onToggleDelogementFilter={toggleDelogementFilter}
        onToggleCochesOnlyFilter={toggleCochesOnlyFilter}
        onToggleSansClasseFilter={toggleSansClasseFilter}
        onTogglePrestigeOnlyFilter={togglePrestigeOnlyFilter}
        onClearAllFilters={clearAllFilters}
      />

      <ImportOtherWeekModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        semaineId={semaineId}
        onImportComplete={() => {
          loadEleves()
          loadClasses()
        }}
      />
    </div>
  )
}

export default ElevesWindow