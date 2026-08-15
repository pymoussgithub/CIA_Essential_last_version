import React, { useState, useEffect, useCallback, useRef, Fragment } from 'react'
import Sidebar from './Sidebar'
import { colors, fonts } from '../theme'
import { API_URL } from '../config'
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
  toggleFiltreEcole,
} from '../utils/filtresEcoles'
import {
  filterSemainesPourAffichage,
  isSemaineVisible,
  loadFiltresSemaines,
} from '../utils/filtresSemaines'
import {
  insertDashboardClassBefore,
  saveDashboardClassesOrder,
  sortClassesForDashboard,
} from '../utils/dashboardClassesOrder'
import PanneauCreationClasse from './PanneauCreationClasse'
import MatrixImportModal from './MatrixImportModal'
import ClearWeekModal from './ClearWeekModal'
import MenuDropdown from './MenuButton2'
import IntervenantsModal from './IntervenantsModal'
import ExportPDFModal from './ExportPDFModal'
import EmargementModal from './EmargementModal'
import StatsModal from './StatsModal'
import OptimisationModal from './OptimisationModal'
import ResetDataBaseModal from './ResetDataBaseModal'
import FeatureComingSoonModal from './FeatureComingSoonModal'
import GestionModal from './GestionModal'
import GestionPasswordModal from './GestionPasswordModal'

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

function resetDragCursor() {
  document.documentElement.style.cursor = ''
  document.body.style.cursor = ''
  document.body.removeAttribute('data-class-drag')
  requestAnimationFrame(() => {
    document.documentElement.style.cursor = ''
    document.body.style.cursor = ''
  })
}

function findDropInsertAt(x, y) {
  const elements = document.elementsFromPoint(x, y)
  for (const el of elements) {
    const slot = el.closest?.('[data-drop-slot]')
    if (slot) {
      const ecoleCle = slot.getAttribute('data-ecole-cle')
      const index = parseInt(slot.getAttribute('data-insert-index'), 10)
      if (ecoleCle != null && !Number.isNaN(index)) {
        return { ecoleCle, index }
      }
    }
  }
  for (const el of elements) {
    const card = el.closest?.('[data-classe-card]')
    if (card) {
      const ecoleCle = card.getAttribute('data-ecole-cle')
      const list = card.closest('[data-classes-list]')
      if (!list || !ecoleCle) continue
      const cards = list.querySelectorAll('[data-classe-card]')
      let index = -1
      cards.forEach((c, i) => { if (c === card) index = i })
      if (index === -1) continue
      const rect = card.getBoundingClientRect()
      const insertIndex = x < rect.left + rect.width / 2 ? index : index + 1
      return { ecoleCle, index: insertIndex }
    }
  }
  return null
}

function Dashboard({ semaine, onSemaineChange, onRetourAccueil }) {
  const [stats, setStats] = useState({
    total_eleves: 0,
    sans_classe: 0,
    sans_niveau: 0
  })
  const [ecolesData, setEcolesData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [panneauCreation, setPanneauCreation] = useState(null) // { ecole }
  const [matrixImportOpen, setMatrixImportOpen] = useState(false)
  const [clearWeekModalOpen, setClearWeekModalOpen] = useState(false)
  const [intervenantsOpen, setIntervenantsOpen] = useState(false)
  const [emargementOpen, setEmargementOpen] = useState(false)
  const [statsModalOpen, setStatsModalOpen]           = useState(false)
  const [optimisationOpen, setOptimisationOpen]       = useState(false)
  const [optimisationTab, setOptimisationTab]         = useState('Classes')
  const [resetDataBaseOpen, setResetDataBaseOpen]     = useState(false)
  const [hideEmptyPerEcole, setHideEmptyPerEcole] = useState({})
  const [exportPDFOpen, setExportPDFOpen] = useState(false)
  const [comingSoonFeature, setComingSoonFeature] = useState(null)
  const [gestionPasswordOpen, setGestionPasswordOpen] = useState(false)
  const [gestionOpen, setGestionOpen] = useState(false)
  const [sidebarRefreshKey, setSidebarRefreshKey] = useState(0)


  const [filtresEcoles, setFiltresEcoles] = useState(() => loadFiltresEcoles())
  const [ecolesDisponiblesAdmin, setEcolesDisponiblesAdmin] = useState(() => loadEcolesDisponiblesAdmin())
  const [filtresSemaines, setFiltresSemaines] = useState(() => loadFiltresSemaines())
  const [dragState, setDragState] = useState(null)
  const [dropInsert, setDropInsert] = useState(null)

  const pointerDragRef = useRef(null)
  const didDragRef = useRef(false)
  const hideEmptyPerEcoleRef = useRef(hideEmptyPerEcole)
  const semaineIdRef = useRef(semaine?.id)
  const loadSeqRef = useRef(0)

  useEffect(() => { hideEmptyPerEcoleRef.current = hideEmptyPerEcole }, [hideEmptyPerEcole])
  useEffect(() => { semaineIdRef.current = semaine?.id }, [semaine?.id])

  const loadData = useCallback(async () => {
    if (!semaine?.id) {
      setLoading(false)
      return
    }
    const seq = ++loadSeqRef.current
    setLoading(true)
    setError(null)

    try {
      const [statsResponse, ecolesResponse] = await Promise.all([
        fetch(`${API_URL}/semaines/${semaine.id}/stats`),
        fetch(`${API_URL}/semaines/${semaine.id}/ecoles`)
      ])

      if (seq !== loadSeqRef.current) return

      if (!statsResponse.ok) {
        throw new Error(`Erreur HTTP stats: ${statsResponse.status}`)
      }
      if (!ecolesResponse.ok) {
        throw new Error(`Erreur HTTP écoles: ${ecolesResponse.status}`)
      }

      const statsData = await statsResponse.json()
      const ecolesJson = await ecolesResponse.json()

      if (seq !== loadSeqRef.current) return

      setStats(statsData)
      setEcolesData(
        sortEcolesPourAffichage(ecolesJson).map((ecole) => ({
          ...ecole,
          classes: sortClassesForDashboard(ecole.classes, semaine.id, ecole.cle),
        }))
      )

      setFiltresEcoles((prev) => {
        const { merged, changed } = mergeFiltresAvecEcoles(prev, ecolesJson)
        if (Object.keys(prev || {}).length === 0 || changed) {
          saveFiltresEcoles(merged)
        }
        return merged
      })

      setEcolesDisponiblesAdmin((prev) => {
        const { merged, changed } = mergeEcolesDisponiblesAvecEcoles(prev, ecolesJson)
        if (Object.keys(prev || {}).length === 0 || changed) {
          saveEcolesDisponiblesAdmin(merged)
        }
        return merged
      })

    } catch (error) {
      if (seq !== loadSeqRef.current) return
      console.error('Erreur chargement données:', error)
      setError(error.message)
      // Données fictives pour développement
      setStats({ total_eleves: 25, sans_classe: 3, sans_niveau: 2 })
      const fakeEcolesData = [
        {
          cle: 'ecole_a',
          nom: 'École A',
          couleur: '#3b82f6',
          horaire: '08h15 à 11h30',
          total_eleves: 8,
          total_classes: 2,
          classes: [
            { id: 1, nom_salle: 'Salle 101', niveau: 'A1', professeur: 'M. Dupont', animateur: 'Marie', nb_eleves: 4 },
            { id: 2, nom_salle: 'Salle 102', niveau: 'A2', professeur: 'Mme. Martin', animateur: 'Pierre', nb_eleves: 4 }
          ]
        },
        {
          cle: 'ecole_b',
          nom: 'École B',
          couleur: '#10b981',
          horaire: '09h00 à 12h15',
          total_eleves: 6,
          total_classes: 1,
          classes: [
            { id: 3, nom_salle: 'Salle 201', niveau: 'B1', professeur: 'M. Leroy', animateur: 'Sophie', nb_eleves: 6 }
          ]
        }
      ]
      setEcolesData(fakeEcolesData)

      const initialFiltres = {}
      fakeEcolesData.forEach(e => { initialFiltres[e.cle] = true })
      setFiltresEcoles(initialFiltres)
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false)
      }
    }
  }, [semaine])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    const onPointerMove = (e) => {
      const drag = pointerDragRef.current
      if (!drag || e.pointerId !== drag.pointerId) return
      didDragRef.current = true
      document.body.style.cursor = 'move'
      document.body.setAttribute('data-class-drag', '')
      const insert = findDropInsertAt(e.clientX, e.clientY)
      if (insert && insert.ecoleCle === drag.ecoleCle) {
        setDropInsert(insert)
      } else {
        setDropInsert(null)
      }
    }

    const finishDrag = (e) => {
      const drag = pointerDragRef.current
      if (!drag) return
      if (e.pointerId != null && e.pointerId !== drag.pointerId) return

      const moved = didDragRef.current
      const insert = moved ? findDropInsertAt(e.clientX, e.clientY) : null
      const { ecoleCle, fromId } = drag

      pointerDragRef.current = null
      setDragState(null)
      setDropInsert(null)
      resetDragCursor()

      if (!moved || !insert || insert.ecoleCle !== ecoleCle) return

      const hideEmpty = hideEmptyPerEcoleRef.current[ecoleCle]
      setEcolesData((prev) => {
        const ecole = prev.find((e) => e.cle === ecoleCle)
        if (!ecole) return prev
        const visible = ecole.classes.filter((c) => !hideEmpty || c.nb_eleves > 0)
        const beforeId = insert.index < visible.length ? visible[insert.index].id : null
        const reordered = insertDashboardClassBefore(ecole.classes, fromId, beforeId)
        saveDashboardClassesOrder(
          semaineIdRef.current,
          ecoleCle,
          reordered.map((c) => c.id),
        )
        return prev.map((e) =>
          e.cle === ecoleCle ? { ...e, classes: reordered } : e,
        )
      })
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', finishDrag)
    window.addEventListener('pointercancel', finishDrag)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', finishDrag)
      window.removeEventListener('pointercancel', finishDrag)
      resetDragCursor()
    }
  }, [])

  const handleDragHandlePointerDown = (e, ecoleCle, classeId) => {
    e.preventDefault()
    e.stopPropagation()
    pointerDragRef.current = { ecoleCle, fromId: classeId, pointerId: e.pointerId }
    didDragRef.current = false
    setDragState({ ecoleCle, classeId })
    setDropInsert(null)
  }

  useEffect(() => {
    const handleKey = (e) => {
      if (optimisationOpen || gestionOpen || gestionPasswordOpen) return
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return
      if (e.ctrlKey && e.shiftKey && (e.key === 'B' || e.key === 'b')) {
        e.preventDefault()
        setGestionPasswordOpen(true)
        return
      }
      if (e.key === 'c' || e.key === 'C') {
        setOptimisationTab('Classes')
        setOptimisationOpen(true)
      } else if (e.key === 'n' || e.key === 'N') {
        setOptimisationTab('Niveaux')
        setOptimisationOpen(true)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [optimisationOpen, gestionOpen, gestionPasswordOpen])

  // Toujours recharger la semaine courante (évite une closure obsolète si l’utilisateur change de semaine)
  useEffect(() => {
    const unsubscribe = window.electron?.receive?.('refresh-dashboard', () => {
      loadData()
    })
    return () => unsubscribe?.()
  }, [loadData])

  const handleEcolesDisponiblesChange = (updated) => {
    setEcolesDisponiblesAdmin(updated)
  }

  const handleFiltresSemainesChange = async (updated) => {
    setFiltresSemaines(updated)
    setSidebarRefreshKey((k) => k + 1)

    if (semaine && !isSemaineVisible(updated, semaine.numero_semaine)) {
      try {
        const res = await fetch(`${API_URL}/semaines`)
        if (!res.ok) return
        const data = await res.json()
        const visible = filterSemainesPourAffichage(data.semaines || [], updated)
        if (visible.length > 0) onSemaineChange(visible[0])
      } catch {
        /* ignore */
      }
    }
  }

  const toggleFiltreEcoleHeader = (cle) => {
    setFiltresEcoles((prev) => toggleFiltreEcole(prev, cle))
  }

  const ecolesDisponibles = ecolesData.filter((ecole) =>
    isEcoleDisponibleAdmin(ecolesDisponiblesAdmin, ecole.cle),
  )

  const ecolesFiltrees = ecolesDisponibles.filter((ecole) =>
    isEcoleActiveUser(filtresEcoles, ecole.cle),
  )

  const handleImportMatrix = () => {
    setMatrixImportOpen(true)
  }

  const handleMenuAction = (label) => {
    switch (label) {
      case 'Importer Matrix':
        handleImportMatrix()
        break
      case 'Élèves':
        window.electron.openElevesWindow(semaine.id, { maximize: true })
        break
      case 'Intervenants':
        setIntervenantsOpen(true)
        break
      case 'Listes':
        setExportPDFOpen(true)
        break
      case 'Émargement':
        setComingSoonFeature('Émargement')
        break
      case 'Optimisation':
        setOptimisationOpen(true)
        break
      case 'Exporter la BDD':
        window.electron?.exportDatabase?.()
        break
      default:
        break
    }
  }

  // Vérifier si au moins un filtre est actif
  const hasActiveFilters = ecolesFiltrees.length > 0

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: colors.pageBg
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: `4px solid ${colors.accent}`,
          borderTop: '4px solid transparent',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <style dangerouslySetInnerHTML={{
          __html: `
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `
        }} />
      </div>
    )
  }

  if (error) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: colors.pageBg
      }}>
        <div style={{
          color: colors.error,
          marginBottom: '16px',
          fontSize: fonts.sizes.medium,
          textAlign: 'center'
        }}>
          {error}
        </div>
        <button
          onClick={loadData}
          style={{
            padding: '10px 20px',
            backgroundColor: colors.accent,
            color: colors.cardBg,
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: fonts.sizes.normal,
            fontWeight: fonts.weights.bold
          }}
        >
          Réessayer
        </button>
      </div>
    )
  }

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      overflow: 'hidden',
      fontFamily: fonts.family
    }}>
      {/* SIDEBAR SEMAINES */}
      <Sidebar
        semaineActive={semaine}
        onSemaineSelect={onSemaineChange}
        refreshKey={sidebarRefreshKey}
        filtresSemaines={filtresSemaines}
      />

      {/* ZONE DROITE */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        minHeight: 0
      }}>
        {/* HEADER FIXE */}
        <div style={{
          height: '52px',
          backgroundColor: '#f0f4ff',
          borderBottom: '1px solid rgba(99,118,199,0.12)',
          boxShadow: '0 1px 0 rgba(0,0,0,0.06), 0 2px 12px rgba(99,118,199,0.08)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '0 16px'
        }}>
          {/* COMPTEUR TOTAL ÉLÈVES — ouvre le modal de stats */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              onClick={() => setStatsModalOpen(true)}
              style={{
                backgroundColor: '#3b5bdb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '20px',
                padding: '3px 10px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#2f4ac5'; e.currentTarget.style.transform = 'scale(1.04)' }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#3b5bdb'; e.currentTarget.style.transform = 'scale(1)' }}
              title="Voir les statistiques détaillées"
            >
              <span>👥</span>
              <span>{stats.total_eleves}</span>
            </button>
          </div>

          {/* SÉPARATEUR */}
          <div style={{
            width: '1px',
            height: '30px',
            backgroundColor: colors.border,
            margin: '0 4px'
          }} />

          {/* FILTRES ÉCOLES */}
          <div style={{
            display: 'flex',
            gap: '6px',
            alignItems: 'center',
            flexWrap: 'nowrap'
          }}>
            {ecolesDisponibles.map((ecole) => {
              const label = `École ${ecole.nom.replace('École ', '')}`
              const isActive = isEcoleActiveUser(filtresEcoles, ecole.cle)
              return (
                <button
                  key={ecole.cle}
                  onClick={() => toggleFiltreEcoleHeader(ecole.cle)}
                  title={isActive ? 'Masquer cette école' : 'Afficher cette école'}
                  style={{
                    backgroundColor: isActive ? `${ecole.couleur}18` : '#f1f5f9',
                    color: isActive ? ecole.couleur : '#94a3b8',
                    border: isActive
                      ? `1.5px solid ${ecole.couleur}60`
                      : '1.5px solid #cbd5e1',
                    borderRadius: '20px',
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap',
                    textAlign: 'center',
                    opacity: isActive ? 1 : 0.75,
                  }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = isActive
                    ? `${ecole.couleur}28`
                    : '#e2e8f0'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = isActive
                    ? `${ecole.couleur}18`
                    : '#f1f5f9'
                }}
              >
                {label}
              </button>
              )
            })}
          </div>

          {/* FLEX SPACER */}
          <div style={{ flex: 1 }} />

          {/* BOUTON MENU */}
          <MenuDropdown
            align="right"
            stats={stats}
            items={[
              {
                label: 'Importer Matrix', icon: '📊', hoverColor: '#1d4ed8',
                tooltip: 'Importer un fichier Excel Matrix',
                onClick: () => handleMenuAction('Importer Matrix')
              },
              {
                label: 'Élèves', icon: '👨‍🎓', hoverColor: '#15803d',
                badge: stats.total_eleves, tooltip: `${stats.total_eleves} élèves inscrits`,
                onClick: () => handleMenuAction('Élèves')
              },
              {
                label: 'Intervenants', icon: '👨‍🏫', hoverColor: '#7c3aed',
                tooltip: 'Gérer les intervenants',
                onClick: () => handleMenuAction('Intervenants')
              },
              {
                label: 'Émargement', icon: '✍️', hoverColor: '#be185d',
                tooltip: 'Bientôt disponible',
                comingSoon: true,
                onClick: () => handleMenuAction('Émargement')
              },
              {
                label: 'Listes', icon: '📋', hoverColor: '#0f766e',
                tooltip: 'Gérer les listes et exports',
                onClick: () => handleMenuAction('Listes')
              },
              {
                label: 'Optimisation', icon: '🔧', hoverColor: '#7c3aed',
                tooltip: 'Planification et répartition par niveau',
                onClick: () => handleMenuAction('Optimisation')
              },
              {
                label: 'Vider la semaine', icon: '🗑️', hoverColor: '#dc2626',
                tooltip: 'Supprimer tous les élèves et classes de la semaine',
                onClick: () => setClearWeekModalOpen(true),
                destructive: true
              },
              {
                label: 'Gestion', icon: '⚙️', hoverColor: '#475569',
                tooltip: 'Gérer les semaines et les écoles — accès protégé (Ctrl+Shift+B)',
                onClick: () => setGestionPasswordOpen(true),
              },
              {
                label: 'Exporter la BDD', icon: '💾', hoverColor: '#0369a1',
                tooltip: 'Sauvegarder la base de données en fichier .db',
                onClick: () => handleMenuAction('Exporter la BDD')
              },
              { type: 'separator' },
              {
                label: 'Réinitialiser la BDD', icon: '🚨', hoverColor: '#991b1b',
                tooltip: 'Supprimer toutes les données et repartir de zéro',
                onClick: () => setResetDataBaseOpen(true),
                destructive: true
              },
            ]}
          />
        </div>

        {/* CONTENU SCROLLABLE */}
        <div
          className='dashboard-scroll'
          style={{
            flex: 1,
            overflowY: 'auto',
            minHeight: 0,
            height: 0,
            backgroundColor: colors.pageBg,
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}
        >
          {!hasActiveFilters ? (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px',
              backgroundColor: colors.cardBg,
              border: `1px solid ${colors.border}`,
              borderRadius: '8px',
              textAlign: 'center'
            }}>
              <div style={{
                fontSize: '48px',
                marginBottom: '16px'
              }}>
                🔍
              </div>
              <div style={{
                fontSize: fonts.sizes.large,
                fontWeight: fonts.weights.bold,
                color: colors.headerBg,
                marginBottom: '8px'
              }}>
                Aucune école sélectionnée
              </div>
              <div style={{
                fontSize: fonts.sizes.normal,
                color: colors.greyDark,
                maxWidth: '300px'
              }}>
                Activez au moins un filtre d'école pour afficher les données.
              </div>
            </div>
          ) : error ? (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px',
              backgroundColor: colors.cardBg,
              borderRadius: '8px',
              border: `1px solid ${colors.errorBg}`
            }}>
              <div style={{
                color: colors.error,
                fontSize: fonts.sizes.medium,
                fontWeight: fonts.weights.bold,
                marginBottom: '16px',
                textAlign: 'center'
              }}>
                {error}
              </div>
              <button
                onClick={loadData}
                style={{
                  padding: '10px 20px',
                  backgroundColor: colors.accent,
                  color: colors.cardBg,
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: fonts.sizes.normal,
                  fontWeight: fonts.weights.bold
                }}
              >
                Réessayer
              </button>
            </div>
          ) : (
            ecolesFiltrees.map((ecole) => (
              <div
                key={ecole.cle}
                style={{
                  border: `2px solid ${ecole.couleur}`,
                  borderRadius: '10px',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 2px 12px rgba(99,118,199,0.1)',
                  overflow: 'visible'
                }}
              >
                {/* HEADER CARTE */}
                <div style={{
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  position: 'relative'
                }}>

                  {/* LEFT */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px'
                  }}>
                    <div style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: ecole.couleur,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}>
                      🏫 {ecole.nom}
                    </div>
                    <div style={{
                      fontSize: '11px',
                      color: '#94a3b8',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      ⏰ {ecole.horaire}
                    </div>
                  </div>

                  {/* CENTER — absolute */}
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: ecole.couleur,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    whiteSpace: 'nowrap'
                  }}>
                    <span>👥 {ecole.total_eleves} élèves</span>
                    <span style={{ color: '#cbd5e1' }}>•</span>
                    <span>🏛 {ecole.total_classes} classes</span>
                  </div>

                  {/* RIGHT */}
                  <div style={{
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>

                    {/* ADD CLASS BUTTON — new design: small pill with icon */}
                    <button
                      onClick={() => setPanneauCreation({ ecole })}
                      style={{
                        backgroundColor: ecole.couleur,
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        width: '28px',
                        height: '28px',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: `0 2px 6px ${ecole.couleur}60`,
                        transition: 'all 0.2s ease',
                        flexShrink: 0
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.filter = 'brightness(0.88)'}
                      onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}
                      title="Ajouter une classe"
                    >
                      +
                    </button>

                    {/* TOGGLE — smaller: 44x22px */}
                    <div
                      onClick={() => setHideEmptyPerEcole(prev => ({ ...prev, [ecole.cle]: !prev[ecole.cle] }))}
                      title={hideEmptyPerEcole[ecole.cle] ? 'Afficher toutes les classes' : 'Masquer les classes vides'}
                      style={{
                        width: '44px',
                        height: '22px',
                        borderRadius: '999px',
                        backgroundColor: hideEmptyPerEcole[ecole.cle] ? ecole.couleur : '#cbd5e1',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '2px',
                        transition: 'background-color 0.3s ease',
                        position: 'relative',
                        flexShrink: 0
                      }}
                    >
                      <span style={{
                        position: 'absolute',
                        fontSize: '10px',
                        left: hideEmptyPerEcole[ecole.cle] ? '5px' : 'auto',
                        right: hideEmptyPerEcole[ecole.cle] ? 'auto' : '5px',
                        transition: 'all 0.3s ease',
                        lineHeight: 1
                      }}>
                        {hideEmptyPerEcole[ecole.cle] ? '' : ''}
                      </span>
                      <div style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        backgroundColor: '#ffffff',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
                        transition: 'transform 0.3s ease',
                        transform: hideEmptyPerEcole[ecole.cle] ? 'translateX(22px)' : 'translateX(0px)',
                        flexShrink: 0
                      }} />
                    </div>

                  </div>
                </div>

                {/* LISTE CLASSES */}
                <div
                  data-classes-list
                  data-ecole-cle={ecole.cle}
                  style={{
                    padding: '12px 16px 14px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: dragState?.ecoleCle === ecole.cle ? 0 : '6px',
                    backgroundColor: `${ecole.couleur}08`,
                    borderTop: `1px solid ${ecole.couleur}20`,
                    borderRadius: '0 0 8px 8px'
                  }}
                >
                  {(!ecole.classes || ecole.classes.length === 0) ? (
                    <div style={{
                      width: '100%',
                      padding: '16px',
                      textAlign: 'center',
                      fontSize: '12px',
                      color: '#94a3b8',
                      fontStyle: 'italic'
                    }}>
                      👥 Aucune classe pour cet horaire
                    </div>
                  ) : (() => {
                    const hideEmpty = hideEmptyPerEcole[ecole.cle]
                    const visible = ecole.classes.filter(
                      (classe) => !hideEmpty || classe.nb_eleves > 0,
                    )
                    const isDraggingEcole = dragState?.ecoleCle === ecole.cle

                    const renderDropSlot = (index) => {
                      const isActive =
                        dropInsert?.ecoleCle === ecole.cle && dropInsert?.index === index
                      return (
                        <div
                          key={`slot-${index}`}
                          data-drop-slot
                          data-insert-index={index}
                          data-ecole-cle={ecole.cle}
                          style={{
                            width: isActive ? 10 : 8,
                            minHeight: 72,
                            alignSelf: 'stretch',
                            flexShrink: 0,
                            borderRadius: 4,
                            backgroundColor: isActive ? ecole.couleur : `${ecole.couleur}30`,
                            opacity: isActive ? 1 : 0.5,
                            transition: 'background-color 0.1s, width 0.1s',
                          }}
                        />
                      )
                    }

                    const renderClasseCard = (classe) => {
                      const isDragging =
                        dragState?.ecoleCle === ecole.cle && dragState?.classeId === classe.id
                      return (
                        <div
                          key={classe.id}
                          data-classe-card
                          data-classe-id={classe.id}
                          data-ecole-cle={ecole.cle}
                          style={{
                            backgroundColor: 'white',
                            border: `1px solid ${ecole.couleur}30`,
                            borderRadius: '8px',
                            padding: '7px 10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '3px',
                            minWidth: '120px',
                            flex: '0 0 auto',
                            cursor: 'pointer',
                            transition: 'box-shadow 0.15s, opacity 0.15s',
                            opacity: isDragging ? 0.45 : 1,
                          }}
                          onMouseEnter={(e) => {
                            if (!isDraggingEcole) {
                              e.currentTarget.style.boxShadow = `0 2px 8px ${ecole.couleur}40`
                            }
                          }}
                          onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'none' }}
                          onClick={() => {
                            if (didDragRef.current) {
                              didDragRef.current = false
                              return
                            }
                            window.electron.openFicheClasse(classe.id, semaine.id)
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                              <span
                                data-drag-handle
                                onPointerDown={(e) => handleDragHandlePointerDown(e, ecole.cle, classe.id)}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  if (!didDragRef.current) {
                                    window.electron.openFicheClasse(classe.id, semaine.id)
                                  }
                                  didDragRef.current = false
                                }}
                                style={{
                                  cursor: 'move',
                                  color: '#94a3b8',
                                  fontSize: '14px',
                                  lineHeight: 1,
                                  userSelect: 'none',
                                  flexShrink: 0,
                                  padding: '0 2px',
                                }}
                                title="Réordonner"
                              >
                                ⠿
                              </span>
                              <span style={{ fontSize: '15px', fontWeight: 700, color: ecole.couleur }}>
                                {classe.nom_salle}
                              </span>
                            </div>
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

                          <div style={{ fontSize: '10px', color: '#64748b' }}>
                            🎓 {classe.niveau || 'Non spécifié'}
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '50%',
                                fontSize: '9px',
                                fontWeight: '700',
                                backgroundColor: '#e0e7ff',
                                color: '#4338ca',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {getInitials(classe.professeur)}
                              </span>
                              <span style={{ fontSize: '10px', color: '#374151' }}>
                                {classe.professeur || '—'}
                              </span>
                            </div>

                            {(ecole.cle === 'ecole_a' || ecole.cle === 'ecole_b') && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                <span style={{
                                  width: '18px',
                                  height: '18px',
                                  borderRadius: '50%',
                                  fontSize: '9px',
                                  fontWeight: '700',
                                  backgroundColor: '#fce7f3',
                                  color: '#be185d',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}>
                                  {getInitials(classe.animateur)}
                                </span>
                                <span style={{ fontSize: '10px', color: '#374151' }}>
                                  {classe.animateur || '—'}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    }

                    if (isDraggingEcole) {
                      return (
                        <>
                          {renderDropSlot(0)}
                          {visible.map((classe, i) => (
                            <Fragment key={classe.id}>
                              {renderClasseCard(classe)}
                              {renderDropSlot(i + 1)}
                            </Fragment>
                          ))}
                        </>
                      )
                    }

                    return visible.map((classe) => renderClasseCard(classe))
                  })()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {panneauCreation && (
        <PanneauCreationClasse
          ecole={panneauCreation.ecole}
          semaineId={semaine.id}
          onClose={() => setPanneauCreation(null)}
          onSuccess={() => {
            loadData()
            if (window.electron?.send) {
              window.electron.send('refresh-eleves')
            }
          }}
        />
      )}

      <ExportPDFModal
        isOpen={exportPDFOpen}
        onClose={() => setExportPDFOpen(false)}
        semaineId={semaine.id}   
        semaineNom={semaine.libelle} 
      />

      <MatrixImportModal
        isOpen={matrixImportOpen}
        onClose={() => setMatrixImportOpen(false)}
        semaine={semaine}
        currentElevesCount={stats.total_eleves}
        onSuccess={() => loadData()}
      />

      <ClearWeekModal
        isOpen={clearWeekModalOpen}
        onClose={() => setClearWeekModalOpen(false)}
        currentSemaine={semaine}
        onSuccess={() => loadData()}
      />

      <IntervenantsModal
        isOpen={intervenantsOpen}
        onClose={() => setIntervenantsOpen(false)}
        semaineId={semaine.id}
      />

      <FeatureComingSoonModal
        isOpen={!!comingSoonFeature}
        featureName={comingSoonFeature}
        onClose={() => setComingSoonFeature(null)}
      />

      <EmargementModal
        isOpen={emargementOpen}
        onClose={() => setEmargementOpen(false)}
        semaineId={semaine.id}
      />

      <StatsModal
        isOpen={statsModalOpen}
        onClose={() => setStatsModalOpen(false)}
        semaineId={semaine.id}
      />

      <OptimisationModal
        isOpen={optimisationOpen}
        onClose={() => setOptimisationOpen(false)}
        semaineId={semaine.id}
        initialTab={optimisationTab}
      />

      <ResetDataBaseModal
        isOpen={resetDataBaseOpen}
        onClose={() => setResetDataBaseOpen(false)}
        onSuccess={() => loadData()}
      />

      <GestionPasswordModal
        isOpen={gestionPasswordOpen}
        onClose={() => setGestionPasswordOpen(false)}
        onSuccess={() => setGestionOpen(true)}
      />

      <GestionModal
        isOpen={gestionOpen}
        onClose={() => setGestionOpen(false)}
        onEcolesDisponiblesChange={handleEcolesDisponiblesChange}
        onFiltresSemainesChange={handleFiltresSemainesChange}
      />

      <style dangerouslySetInnerHTML={{
        __html: `
          .dashboard-scroll::-webkit-scrollbar {
            width: 8px;
          }
          .dashboard-scroll::-webkit-scrollbar-track {
            background: #e8ecf8;
            border-radius: 4px;
          }
          .dashboard-scroll::-webkit-scrollbar-thumb {
            background: #6376c7;
            border-radius: 4px;
          }
          .dashboard-scroll::-webkit-scrollbar-thumb:hover {
            background: #4b5563;
          }
        `
      }} />
    </div>
  )
}

export default Dashboard
