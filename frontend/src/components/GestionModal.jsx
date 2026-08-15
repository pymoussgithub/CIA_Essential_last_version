import { useState, useEffect, useCallback, useMemo } from 'react'
import { API_URL } from '../config'
import { colors, fonts } from '../theme'
import { sortEcolesPourAffichage } from '../utils/ecolesDisplayOrder'
import {
  loadEcolesDisponiblesAdmin,
  setEcoleDisponibleAdmin,
} from '../utils/filtresEcoles'
import {
  libelleSemaineParNumero,
  loadFiltresSemaines,
  numerosSemainesGestion,
  setFiltreSemaine,
} from '../utils/filtresSemaines'

const TABS = [
  { id: 'semaines', label: 'Semaines' },
  { id: 'ecoles', label: 'Écoles' },
]

export default function GestionModal({
  isOpen,
  onClose,
  onEcolesDisponiblesChange,
  onFiltresSemainesChange,
}) {
  const [activeTab, setActiveTab] = useState('semaines')
  const [semaines, setSemaines] = useState([])
  const [ecoles, setEcoles] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [ecolesDisponibles, setEcolesDisponibles] = useState(() => loadEcolesDisponiblesAdmin())
  const [filtresSemaines, setFiltresSemaines] = useState(() => loadFiltresSemaines())

  const numerosSemaines = useMemo(() => numerosSemainesGestion(), [])

  const semainesParNumero = useMemo(() => {
    const map = {}
    semaines.forEach((s) => {
      const key = String(s.numero_semaine ?? '').trim()
      if (key) map[key] = s
    })
    return map
  }, [semaines])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [semRes, ecoRes] = await Promise.all([
        fetch(`${API_URL}/semaines`),
        fetch(`${API_URL}/ecoles`),
      ])
      if (!semRes.ok) throw new Error('Erreur chargement des semaines')
      if (!ecoRes.ok) throw new Error('Erreur chargement des écoles')
      const semData = await semRes.json()
      const ecoData = await ecoRes.json()
      const ecolesList = ecoData.ecoles || []
      setSemaines(semData.semaines || [])
      setEcoles(sortEcolesPourAffichage(ecolesList))
      setEcolesDisponibles((prev) => {
        const merged = { ...prev }
        ecolesList.forEach((e) => {
          if (e?.cle && !(e.cle in merged)) merged[e.cle] = true
        })
        return merged
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      setActiveTab('semaines')
      setError(null)
      setEcolesDisponibles(loadEcolesDisponiblesAdmin())
      setFiltresSemaines(loadFiltresSemaines())
      loadData()
    }
  }, [isOpen, loadData])

  const handleToggleAffichageEcole = (cle, actif) => {
    const updated = setEcoleDisponibleAdmin(ecolesDisponibles, cle, actif)
    setEcolesDisponibles(updated)
    onEcolesDisponiblesChange?.(updated)
  }

  const handleToggleAffichageSemaine = (numero, actif) => {
    const updated = setFiltreSemaine(filtresSemaines, numero, actif)
    setFiltresSemaines(updated)
    onFiltresSemainesChange?.(updated)
  }

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const nbSemainesVisibles = numerosSemaines.filter((n) => filtresSemaines[n] !== false).length

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gestion-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 20, 40, 0.45)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: fonts.family,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          background: colors.cardBg,
          borderRadius: '14px',
          boxShadow: '0 8px 40px rgba(0,0,0,0.14)',
          width: '92%',
          maxWidth: '560px',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{
          padding: '20px 24px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div>
            <h2
              id="gestion-modal-title"
              style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#1e293b' }}
            >
              Gestion
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: colors.greyDark }}>
              Semaines et écoles visibles dans l&apos;application
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '20px',
              cursor: 'pointer',
              color: colors.greyDark,
              padding: '4px 8px',
              borderRadius: '6px',
            }}
            title="Fermer"
          >
            ×
          </button>
        </div>

        <div style={{
          display: 'flex',
          gap: '4px',
          padding: '16px 24px 0',
          borderBottom: `1px solid ${colors.border}`,
        }}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '8px 16px',
                border: 'none',
                borderBottom: activeTab === tab.id ? `2px solid ${colors.accent}` : '2px solid transparent',
                background: 'transparent',
                color: activeTab === tab.id ? colors.accent : colors.greyDark,
                fontWeight: activeTab === tab.id ? 700 : 500,
                fontSize: '14px',
                cursor: 'pointer',
                marginBottom: '-1px',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
          {error && (
            <div style={{
              padding: '12px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              color: '#b91c1c',
              fontSize: '13px',
              marginBottom: '16px',
            }}>
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: '32px', color: colors.greyDark }}>
              Chargement…
            </div>
          ) : activeTab === 'semaines' ? (
            <>
              <p style={{ margin: '0 0 12px', fontSize: '13px', color: colors.greyDark }}>
                {nbSemainesVisibles} semaine{nbSemainesVisibles !== 1 ? 's' : ''} visible{nbSemainesVisibles !== 1 ? 's' : ''} sur {numerosSemaines.length}
              </p>

              <div style={{
                padding: '14px 16px',
                background: '#f8fafc',
                borderRadius: '10px',
                border: `1px solid ${colors.border}`,
              }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
                  Affichage dans la barre latérale
                </h3>
                <p style={{ margin: '0 0 14px', fontSize: '12px', color: colors.greyDark, lineHeight: 1.5 }}>
                  Cochez les semaines (24 à 40) visibles dans la sidebar. Le réglage est mémorisé.
                </p>

                <div style={{
                  border: `1px solid ${colors.border}`,
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: colors.cardBg,
                }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '13px',
                  }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9' }}>
                        <th style={{
                          width: '72px',
                          padding: '10px 12px',
                          textAlign: 'center',
                          fontWeight: 700,
                          color: '#475569',
                          borderBottom: `1px solid ${colors.border}`,
                        }}>
                          Afficher
                        </th>
                        <th style={{
                          width: '110px',
                          padding: '10px 12px',
                          textAlign: 'left',
                          fontWeight: 700,
                          color: '#475569',
                          borderBottom: `1px solid ${colors.border}`,
                        }}>
                          Semaine
                        </th>
                        <th style={{
                          padding: '10px 12px',
                          textAlign: 'left',
                          fontWeight: 700,
                          color: '#475569',
                          borderBottom: `1px solid ${colors.border}`,
                        }}>
                          Libellé
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {numerosSemaines.map((numero, index) => {
                        const affiche = filtresSemaines[numero] !== false
                        const semaineDb = semainesParNumero[numero]
                        return (
                          <tr
                            key={numero}
                            style={{
                              background: affiche ? colors.cardBg : '#fafafa',
                              borderBottom: index < numerosSemaines.length - 1 ? `1px solid ${colors.border}` : 'none',
                            }}
                          >
                            <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={affiche}
                                onChange={(e) => handleToggleAffichageSemaine(numero, e.target.checked)}
                              />
                            </td>
                            <td style={{
                              padding: '8px 12px',
                              fontWeight: 600,
                              color: affiche ? '#1e293b' : colors.greyDark,
                            }}>
                              Semaine {numero}
                            </td>
                            <td style={{
                              padding: '8px 12px',
                              color: colors.greyDark,
                            }}>
                              {semaineDb?.libelle || libelleSemaineParNumero(numero)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <>
              <p style={{ margin: '0 0 12px', fontSize: '13px', color: colors.greyDark }}>
                {ecoles.length} école{ecoles.length !== 1 ? 's' : ''} disponible{ecoles.length !== 1 ? 's' : ''}
              </p>

              <div style={{
                padding: '14px 16px',
                background: '#f8fafc',
                borderRadius: '10px',
                border: `1px solid ${colors.border}`,
              }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
                  Affichage dans le tableau de bord
                </h3>
                <p style={{ margin: '0 0 12px', fontSize: '12px', color: colors.greyDark, lineHeight: 1.5 }}>
                  Cochez les écoles proposées dans le header du dashboard. Les utilisateurs pourront ensuite activer ou désactiver chaque école affichée.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {ecoles.map((ecole) => {
                    const affiche = ecolesDisponibles[ecole.cle] !== false
                    return (
                      <label
                        key={`affichage-${ecole.cle}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: `1px solid ${affiche ? `${ecole.couleur}40` : colors.border}`,
                          background: affiche ? `${ecole.couleur}10` : colors.cardBg,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={affiche}
                          onChange={(e) => handleToggleAffichageEcole(ecole.cle, e.target.checked)}
                          style={{ flexShrink: 0 }}
                        />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{
                            display: 'block',
                            fontSize: '13px',
                            fontWeight: 600,
                            color: affiche ? ecole.couleur : colors.greyDark,
                          }}>
                            {ecole.nom}
                          </span>
                          <span style={{
                            display: 'block',
                            fontSize: '11px',
                            color: colors.greyDark,
                            marginTop: '2px',
                          }}>
                            {ecole.horaire} · {ecole.type_cours === 'intensif' ? 'Intensif' : 'Standard'}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
