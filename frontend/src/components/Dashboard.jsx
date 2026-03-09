import React, { useState, useEffect } from 'react'
import Sidebar from './Sidebar'
import { colors, fonts } from '../theme'
import { API_URL } from '../config'
import PanneauCreationClasse from './PanneauCreationClasse'
import MatrixImportModal from './MatrixImportModal'
import ClearWeekModal from './ClearWeekModal'
import MenuDropdown from './MenuButton2'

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
  const [showTooltip, setShowTooltip] = useState(false)

  // États des filtres écoles
  const [filtresEcoles, setFiltresEcoles] = useState(() => {
    try {
      const saved = localStorage.getItem('filtresEcoles')
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })


  useEffect(() => {
    loadData()
  }, [semaine])

  const loadData = async () => {
    setLoading(true)
    setError(null)

    try {
      const [statsResponse, ecolesResponse] = await Promise.all([
        fetch(`${API_URL}/semaines/${semaine.id}/stats`),
        fetch(`${API_URL}/semaines/${semaine.id}/ecoles`)
      ])

      if (!statsResponse.ok) {
        throw new Error(`Erreur HTTP stats: ${statsResponse.status}`)
      }
      if (!ecolesResponse.ok) {
        throw new Error(`Erreur HTTP écoles: ${ecolesResponse.status}`)
      }

      const statsData = await statsResponse.json()
      const ecolesJson = await ecolesResponse.json()

      setStats(statsData)
      setEcolesData(ecolesJson) // ← plus de .ecoles

      setFiltresEcoles(prev => {
        if (Object.keys(prev).length > 0) return prev
        const initialFiltres = {}
        ecolesJson.forEach(e => { initialFiltres[e.cle] = true })
        localStorage.setItem('filtresEcoles', JSON.stringify(initialFiltres))
        return initialFiltres
      })

    } catch (error) {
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
      setLoading(false)
    }
  }

  const toggleFiltreEcole = (cle) => {
    setFiltresEcoles(prev => {
      const updated = { ...prev, [cle]: !prev[cle] }
      localStorage.setItem('filtresEcoles', JSON.stringify(updated))
      return updated
    })
  }

  const ecolesFiltrees = ecolesData.filter(ecole => filtresEcoles[ecole.cle])

  const handleImportMatrix = () => {
    setMatrixImportOpen(true)
  }

  const handleMenuAction = (label) => {
    switch (label) {
      case 'Importer Matrix':
        handleImportMatrix()
        break
      case 'Ouvrir Matrix':
        // TODO: Implémenter ouverture Matrix
        alert('Fonctionnalité "Ouvrir Matrix" à implémenter')
        break
      case 'Élèves':
        // TODO: Implémenter gestion élèves
        alert('Fonctionnalité "Élèves" à implémenter')
        break
      case 'Professeurs':
        // TODO: Implémenter gestion professeurs
        alert('Fonctionnalité "Professeurs" à implémenter')
        break
      case 'Animateurs':
        // TODO: Implémenter gestion animateurs
        alert('Fonctionnalité "Animateurs" à implémenter')
        break
      case 'Émargement':
        // TODO: Implémenter émargement
        alert('Fonctionnalité "Émargement" à implémenter')
        break
      case 'Listes':
        // TODO: Implémenter listes
        alert('Fonctionnalité "Listes" à implémenter')
        break
      default:
        break
    }
  }

  // Vérifier si au moins un filtre est actif
  const hasActiveFilters = Object.values(filtresEcoles).some(active => active)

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
          {/* COMPTEUR UNIQUE AVEC TOOLTIP */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              style={{
                backgroundColor: '#374151',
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
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#4b5563'
                setShowTooltip(true)
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#374151'
                setShowTooltip(false)
              }}
            >
              <span>👥</span>
              <span>{stats.total_eleves}</span>
            </button>

            {/* POPUP RICH STATS */}
            {showTooltip && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                width: '280px',
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                boxShadow: '0 8px 32px rgba(99,118,199,0.2)',
                border: '1px solid rgba(99,118,199,0.15)',
                padding: '16px',
                zIndex: 9999,
                animation: 'tooltipFadeIn 0.12s ease-out'
              }}>

                {/* ÉLÈVES SECTION */}
                <div style={{ marginBottom: '12px' }}>
                  <div style={{
                    fontSize: '10px',
                    fontWeight: '700',
                    letterSpacing: '0.08em',
                    color: '#9ca3af',
                    textTransform: 'uppercase',
                    marginBottom: '8px'
                  }}>
                    ÉLÈVES
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '28px', fontWeight: '800', color: '#1e293b' }}>357</span>
                    <span style={{ fontSize: '13px', color: '#64748b' }}>total</span>
                  </div>

                  <div style={{
                    width: '100%',
                    height: '6px',
                    borderRadius: '99px',
                    backgroundColor: '#e8ecf8',
                    marginBottom: '8px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      height: '100%',
                      width: '73%',
                      background: 'linear-gradient(90deg, #6366f1, #3b82f6)',
                      borderRadius: '99px',
                      transition: 'width 0.4s ease'
                    }} />
                  </div>

                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    <span style={{ color: '#6366f1' }}>261 avec niveau</span>
                    <span style={{ margin: '0 4px' }}>·</span>
                    <span style={{ color: '#ef4444' }}>96 sans</span>
                  </div>
                </div>

                {/* DIVIDER */}
                <div style={{
                  height: '1px',
                  backgroundColor: '#f0f4ff',
                  margin: '12px 0'
                }} />

                {/* CLASSES SECTION */}
                <div>
                  <div style={{
                    fontSize: '10px',
                    fontWeight: '700',
                    letterSpacing: '0.08em',
                    color: '#9ca3af',
                    textTransform: 'uppercase',
                    marginBottom: '8px'
                  }}>
                    CLASSES
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '28px', fontWeight: '800', color: '#1e293b' }}>12</span>
                    <span style={{ fontSize: '13px', color: '#64748b' }}>total</span>
                  </div>

                  <div style={{
                    width: '100%',
                    height: '6px',
                    borderRadius: '99px',
                    backgroundColor: '#e8ecf8',
                    marginBottom: '8px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      height: '100%',
                      width: '58%',
                      background: 'linear-gradient(90deg, #6366f1, #3b82f6)',
                      borderRadius: '99px',
                      transition: 'width 0.4s ease'
                    }} />
                  </div>

                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    <span style={{ color: '#6366f1' }}>7 avec classe</span>
                    <span style={{ margin: '0 4px' }}>·</span>
                    <span style={{ color: '#ef4444' }}>5 sans</span>
                  </div>
                </div>
              </div>
            )}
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
            {ecolesData.map((ecole) => {
              const label = `École ${ecole.nom.replace('École ', '')}`
              return (
                <button
                  key={ecole.cle}
                  onClick={() => toggleFiltreEcole(ecole.cle)}
                  style={{
                    backgroundColor: filtresEcoles[ecole.cle] ? ecole.couleur : 'transparent',
                    color: filtresEcoles[ecole.cle] ? '#ffffff' : '#9ca3af',
                    border: 'none',
                    borderRadius: '20px',
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap',
                    textAlign: 'center'
                  }}
                onMouseEnter={(e) => {
                  if (!filtresEcoles[ecole.cle]) {
                    e.currentTarget.style.backgroundColor = '#f3f4f6'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!filtresEcoles[ecole.cle]) {
                    e.currentTarget.style.backgroundColor = 'transparent'
                  }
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
                label: 'Ouvrir Matrix', icon: '📂', hoverColor: '#0369a1',
                tooltip: 'Ouvrir le fichier Matrix dans Excel',
                onClick: () => handleMenuAction('Ouvrir Matrix')
              },
              {
                label: 'Élèves', icon: '👨‍🎓', hoverColor: '#15803d',
                badge: stats.total_eleves, tooltip: `${stats.total_eleves} élèves inscrits`,
                onClick: () => handleMenuAction('Élèves')
              },
              {
                label: 'Professeurs', icon: '👨‍🏫', hoverColor: '#7c3aed',
                tooltip: 'Gérer les professeurs',
                onClick: () => handleMenuAction('Professeurs')
              },
              {
                label: 'Animateurs', icon: '🎨', hoverColor: '#b45309',
                tooltip: 'Gérer les animateurs',
                onClick: () => handleMenuAction('Animateurs')
              },
              {
                label: 'Émargement', icon: '✍️', hoverColor: '#be185d',
                tooltip: 'Gestion des émargements',
                onClick: () => handleMenuAction('Émargement')
              },
              {
                label: 'Listes', icon: '📋', hoverColor: '#0f766e',
                tooltip: 'Gérer les listes et exports',
                onClick: () => handleMenuAction('Listes')
              },
              {
                label: 'Vider la semaine', icon: '🗑️', hoverColor: '#dc2626',
                tooltip: 'Supprimer tous les élèves et classes de la semaine',
                onClick: () => setClearWeekModalOpen(true),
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
            ecolesFiltrees.map((ecole) => {
            return (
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
                  padding: '12px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px'
                  }}>
                    <div style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: ecole.couleur,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      🏫 {ecole.nom}
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      ⏰ {ecole.horaire}
                    </div>
                  </div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}>
                    <div style={{
                      fontSize: '12px',
                      color: ecole.couleur
                    }}>
                      👥 {ecole.total_eleves} élèves • 🏛 {ecole.total_classes} classes
                    </div>
                    <button
                      onClick={() => setPanneauCreation({ ecole })}
                      style={{
                        backgroundColor: ecole.couleur,
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '4px 12px',
                        fontSize: '18px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.filter = 'brightness(0.9)'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.filter = 'none'
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* LISTE CLASSES */}
                <div style={{
                  padding: '8px 16px 14px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>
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
                  ) : (
                    ecole.classes.map((classe) => (
                      <div
                        key={classe.id}
                        style={{
                          backgroundColor: 'white',
                          border: `1px solid ${ecole.couleur}30`,
                          borderRadius: '8px',
                          padding: '10px 14px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                          minWidth: '160px',
                          flex: '0 0 auto',
                          cursor: 'pointer',
                          transition: 'box-shadow 0.15s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.boxShadow = `0 2px 8px ${ecole.couleur}40`}
                        onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
                      >
                        {/* Numéro salle + badge élèves */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '18px', fontWeight: 700, color: ecole.couleur }}>
                            {classe.nom_salle}
                          </span>
                          <span style={{
                            ...getBadgeStyle(classe.nb_eleves),
                            borderRadius: '12px',
                            padding: '2px 8px',
                            fontSize: '11px',
                            fontWeight: 700
                          }}>
                            {classe.nb_eleves} élèves
                          </span>
                        </div>

                        {/* Niveau */}
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          🎓 {classe.niveau || 'Non spécifié'}
                        </div>

                        {/* Prof / Animateur */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          {/* Professeur */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                              width: '22px',
                              height: '22px',
                              borderRadius: '50%',
                              fontSize: '10px',
                              fontWeight: '700',
                              backgroundColor: '#e0e7ff',
                              color: '#4338ca',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              {getInitials(classe.professeur)}
                            </span>
                            <span style={{ fontSize: '11px', color: '#374151' }}>
                              {classe.professeur || '—'}
                            </span>
                          </div>

                          {/* Animateur - only show for ecole_a and ecole_b */}
                          {(ecole.cle === 'ecole_a' || ecole.cle === 'ecole_b') && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{
                                width: '22px',
                                height: '22px',
                                borderRadius: '50%',
                                fontSize: '10px',
                                fontWeight: '700',
                                backgroundColor: '#fce7f3',
                                color: '#be185d',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {getInitials(classe.animateur)}
                              </span>
                              <span style={{ fontSize: '11px', color: '#374151' }}>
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
            )
          })
          )}
        </div>
      </div>

      {panneauCreation && (
        <PanneauCreationClasse
          ecole={panneauCreation.ecole}
          semaineId={semaine.id}
          onClose={() => setPanneauCreation(null)}
          onSuccess={() => loadData()} // recharge les données
        />
      )}

      <MatrixImportModal
        isOpen={matrixImportOpen}
        onClose={() => setMatrixImportOpen(false)}
        semaine={semaine}
        onSuccess={() => loadData()}
      />

      <ClearWeekModal
        isOpen={clearWeekModalOpen}
        onClose={() => setClearWeekModalOpen(false)}
        currentSemaine={semaine}
        onSuccess={() => loadData()}
      />

      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes tooltipFadeIn {
            from { opacity: 0; transform: translateY(-4px); }
            to   { opacity: 1; transform: translateY(0); }
          }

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