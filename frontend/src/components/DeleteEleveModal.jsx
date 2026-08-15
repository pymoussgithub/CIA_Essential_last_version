import { useEffect, useMemo, useState } from 'react'

const T = {
  bg: '#f8f9fc',
  surface: '#ffffff',
  border: '#e4e8f0',
  primary: '#3b5bdb',
  danger: '#dc2626',
  warning: '#b45309',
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

function getDisplayName(e) {
  return `${e?.nom || ''} ${e?.prenom || ''}`.trim() || `Élève #${e?.id ?? '?'}`
}

function getInitials(name) {
  if (!name || name.trim() === '') return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.trim().substring(0, 2).toUpperCase()
}

function matchesSearch(eleve, query) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const name = getDisplayName(eleve).toLowerCase()
  const nom = (eleve.nom || '').toLowerCase()
  const prenom = (eleve.prenom || '').toLowerCase()
  const pays = (eleve.pays || '').toLowerCase()
  const niveau = (eleve.niveau_code || '').toLowerCase()
  const age = eleve.age != null ? String(eleve.age) : ''
  return (
    name.includes(q)
    || nom.includes(q)
    || prenom.includes(q)
    || pays.includes(q)
    || niveau.includes(q)
    || age === q
  )
}

function formatEcoleLabel(cle, classes = []) {
  if (!cle) return null
  return classes.find((e) => e.cle === cle)?.nom || cle
}

function getEleveClasseInfos(eleve, classes = []) {
  const infos = []
  if (eleve?.classe_id) {
    infos.push({
      key: 'cs',
      type: 'CS',
      salle: eleve.classe_nom_salle || '—',
      ecole: formatEcoleLabel(eleve.classe_ecole_cle, classes),
    })
  }
  if (eleve?.classe_ci_id) {
    infos.push({
      key: 'ci',
      type: 'CI',
      salle: eleve.classe_ci_nom_salle || '—',
      ecole: formatEcoleLabel(eleve.classe_ci_ecole_cle, classes),
    })
  }
  return infos
}

function getEleveClasseLabels(eleve, classes = []) {
  return getEleveClasseInfos(eleve, classes).map(({ type, salle, ecole }) => {
    const parts = [type, salle]
    if (ecole) parts.push(ecole)
    return parts.join(' · ')
  })
}

function eleveIsInClasse(eleve) {
  return !!(eleve?.classe_id || eleve?.classe_ci_id)
}

export default function DeleteEleveModal({
  isOpen,
  onClose,
  eleves = [],
  classes = [],
  onDelete,
  busy = false,
}) {
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [classBlockOpen, setClassBlockOpen] = useState(false)
  const [classBlockMessage, setClassBlockMessage] = useState('')

  useEffect(() => {
    if (isOpen) {
      setSearch('')
      setSelectedId(null)
      setConfirmOpen(false)
      setClassBlockOpen(false)
      setClassBlockMessage('')
    }
  }, [isOpen])

  const filtered = useMemo(
    () => eleves.filter((e) => matchesSearch(e, search)),
    [eleves, search],
  )

  const selectedEleve = selectedId != null ? eleves.find((e) => e.id === selectedId) : null
  const selectedInClasse = selectedEleve ? eleveIsInClasse(selectedEleve) : false
  const selectedClasseLabels = selectedEleve ? getEleveClasseLabels(selectedEleve, classes) : []
  const selectedClasseInfos = selectedEleve ? getEleveClasseInfos(selectedEleve, classes) : []

  if (!isOpen) return null

  const handleRequestDelete = () => {
    if (!selectedEleve || busy) return
    if (eleveIsInClasse(selectedEleve)) {
      setClassBlockMessage('')
      setClassBlockOpen(true)
      return
    }
    setConfirmOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!selectedEleve || busy || eleveIsInClasse(selectedEleve)) return
    try {
      await onDelete(selectedEleve)
    } catch (error) {
      if (error?.isClassBlock) {
        setClassBlockMessage(error.message)
        setConfirmOpen(false)
        setClassBlockOpen(true)
        return
      }
      alert(error.message || 'Impossible de supprimer l\'élève')
    }
  }

  return (
    <>
      <style>{`
        @keyframes dem-backdropIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes dem-modalIn {
          from { opacity: 0 }
          to { opacity: 1 }
        }
        .dem-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 10px;
        }
        .dem-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border: 1.5px solid ${T.border};
          border-radius: ${T.radiusSm};
          background: ${T.surface};
          cursor: pointer;
          text-align: left;
          transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
          font-family: inherit;
          width: 100%;
        }
        .dem-card:hover:not(:disabled) {
          border-color: #c7d2fe;
          box-shadow: 0 2px 8px rgba(59, 91, 219, 0.08);
        }
        .dem-card--selected {
          border-color: ${T.primary};
          background: #eef2ff;
          box-shadow: 0 0 0 2px rgba(59, 91, 219, 0.15);
        }
        .dem-card--in-classe {
          border-color: #fcd34d;
          background: #fffbeb;
        }
        .dem-card-badge {
          display: inline-block;
          margin-top: 4px;
          padding: 1px 6px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          color: #b45309;
          background: #fef3c7;
        }
        .dem-card-classe-list {
          display: flex;
          flex-direction: column;
          gap: 3px;
          margin-top: 5px;
        }
        .dem-card-classe-line {
          font-size: 10px;
          line-height: 1.35;
          color: #92400e;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      `}</style>

      <div
        onClick={() => !busy && onClose()}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15,20,40,0.45)',
          backdropFilter: 'blur(6px)',
          zIndex: 10050,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'dem-backdropIn 0.2s ease',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        }}
      >
        <div
          role="dialog"
          aria-label="Supprimer un élève"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: 560,
            maxWidth: '96vw',
            maxHeight: '88vh',
            background: T.bg,
            borderRadius: T.radius,
            boxShadow: T.shadowMd,
            display: 'flex',
            flexDirection: 'column',
            animation: 'dem-modalIn 0.22s ease',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: `1px solid ${T.border}`,
            background: T.surface,
          }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: T.text }}>Supprimer un élève</div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>
                Recherchez un élève puis supprimez-le définitivement de la base de données.
              </div>
            </div>
            <button
              type="button"
              onClick={() => !busy && onClose()}
              disabled={busy}
              aria-label="Fermer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                border: 'none',
                borderRadius: T.radiusSm,
                background: 'transparent',
                color: T.muted,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              <IconClose />
            </button>
          </div>

          <div style={{ padding: '14px 20px 0' }}>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, âge, pays, niveau…"
              autoFocus
              disabled={busy}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                border: `1px solid ${T.border}`,
                borderRadius: T.radiusSm,
                fontSize: 14,
                color: T.text,
                fontFamily: 'inherit',
                background: T.surface,
              }}
            />
            {selectedInClasse ? (
              <div style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: T.radiusSm,
                background: '#fffbeb',
                border: '1px solid #fcd34d',
                fontSize: 12,
                color: '#92400e',
                lineHeight: 1.5,
              }}>
                <strong>{getDisplayName(selectedEleve)}</strong> est encore assigné à une classe.
                Retirez-le de ses classes depuis le tableau avant de pouvoir le supprimer.
                {selectedClasseInfos.length > 0 ? (
                  <ul style={{ margin: '8px 0 0 0', paddingLeft: 18 }}>
                    {selectedClasseInfos.map((info) => (
                      <li key={info.key}>
                        En classe · {info.type} · {info.salle}
                        {info.ecole ? ` · ${info.ecole}` : ''}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>

          <div style={{
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
            padding: '14px 20px',
          }}>
            {filtered.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '32px 16px',
                color: T.muted,
                fontSize: 13,
              }}>
                {search.trim()
                  ? 'Aucun élève ne correspond à votre recherche.'
                  : 'Aucun élève dans cette semaine.'}
              </div>
            ) : (
              <div className="dem-cards-grid">
                {filtered.map((eleve) => {
                  const name = getDisplayName(eleve)
                  const isSelected = selectedId === eleve.id
                  const inClasse = eleveIsInClasse(eleve)
                  const classeInfos = getEleveClasseInfos(eleve, classes)
                  return (
                    <button
                      key={eleve.id}
                      type="button"
                      className={`dem-card${isSelected ? ' dem-card--selected' : ''}${inClasse ? ' dem-card--in-classe' : ''}`}
                      onClick={() => !busy && setSelectedId(eleve.id)}
                      disabled={busy}
                    >
                      <div style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: isSelected ? T.primary : '#e5e7eb',
                        color: isSelected ? '#fff' : '#4b5563',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12,
                        fontWeight: 700,
                        flexShrink: 0,
                      }}>
                        {getInitials(name)}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: T.text,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                          {name}
                        </div>
                        <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>
                          {[eleve.age != null ? `${eleve.age} ans` : null, eleve.niveau_code, eleve.pays]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </div>
                        {inClasse ? (
                          <div className="dem-card-classe-list">
                            {classeInfos.map((info) => (
                              <div key={info.key} className="dem-card-classe-line" title={`${info.type} · ${info.salle}${info.ecole ? ` · ${info.ecole}` : ''}`}>
                                <span className="dem-card-badge">En classe</span>
                                {' '}
                                {info.type} · {info.salle}
                                {info.ecole ? ` · ${info.ecole}` : ''}
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 20px',
            borderTop: `1px solid ${T.border}`,
            background: T.surface,
          }}>
            <span style={{ fontSize: 12, color: T.muted }}>
              {filtered.length} élève{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => !busy && onClose()}
                disabled={busy}
                style={{
                  padding: '8px 14px',
                  border: `1px solid ${T.border}`,
                  borderRadius: T.radiusSm,
                  background: '#f4f6fb',
                  color: T.text,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleRequestDelete}
                disabled={!selectedEleve || busy}
                style={{
                  padding: '8px 14px',
                  border: 'none',
                  borderRadius: T.radiusSm,
                  background: selectedEleve && !busy ? T.danger : '#fca5a5',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: !selectedEleve || busy ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                  opacity: !selectedEleve || busy ? 0.6 : 1,
                }}
              >
                {busy ? 'Suppression…' : 'Supprimer définitivement'}
              </button>
            </div>
          </div>

          {confirmOpen && selectedEleve && !selectedInClasse && (
            <>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(15,20,40,0.5)',
                  zIndex: 1,
                }}
                onClick={() => !busy && setConfirmOpen(false)}
              />
              <div
                role="alertdialog"
                aria-label="Confirmer la suppression"
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={(e) => e.stopPropagation()
              }>
              <div
                style={{
                  width: 'min(420px, 90%)',
                  background: T.surface,
                  borderRadius: T.radius,
                  boxShadow: T.shadowMd,
                  padding: '22px 24px',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 700, color: T.danger, marginBottom: 10 }}>
                  Suppression définitive
                </div>
                <p style={{ fontSize: 13, color: T.muted, lineHeight: 1.55, margin: '0 0 18px 0' }}>
                  Êtes-vous sûr de vouloir supprimer définitivement{' '}
                  <strong style={{ color: T.text }}>{getDisplayName(selectedEleve)}</strong>{' '}
                  de la base de données ?
                </p>
                <p style={{ fontSize: 12, color: T.subtle, lineHeight: 1.5, margin: '0 0 20px 0' }}>
                  Cette action est <strong style={{ color: T.danger }}>irréversible</strong>. L&apos;élève sera
                  retiré de <strong>toutes les semaines</strong>.
                </p>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => !busy && setConfirmOpen(false)}
                    disabled={busy}
                    style={{
                      padding: '8px 14px',
                      border: `1px solid ${T.border}`,
                      borderRadius: T.radiusSm,
                      background: '#f4f6fb',
                      color: T.text,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={busy}
                    style={{
                      padding: '8px 14px',
                      border: 'none',
                      borderRadius: T.radiusSm,
                      background: busy ? '#fca5a5' : T.danger,
                      color: '#fff',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {busy ? 'Suppression…' : 'Oui, supprimer définitivement'}
                  </button>
                </div>
              </div>
              </div>
            </>
          )}

          {classBlockOpen && selectedEleve && (
            <>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(15,20,40,0.5)',
                  zIndex: 1,
                }}
                onClick={() => !busy && setClassBlockOpen(false)}
              />
              <div
                role="alertdialog"
                aria-label="Suppression impossible"
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={(e) => e.stopPropagation()
              }>
              <div
                style={{
                  width: 'min(440px, 90%)',
                  background: T.surface,
                  borderRadius: T.radius,
                  boxShadow: T.shadowMd,
                  padding: '22px 24px',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 700, color: T.warning, marginBottom: 10 }}>
                  Suppression impossible
                </div>
                <p style={{ fontSize: 13, color: T.muted, lineHeight: 1.55, margin: '0 0 14px 0' }}>
                  <strong style={{ color: T.text }}>{getDisplayName(selectedEleve)}</strong> est encore
                  assigné à une ou plusieurs classes. Retirez-le d&apos;abord de ses classes depuis le tableau
                  avant de pouvoir le supprimer définitivement.
                </p>
                {classBlockMessage ? (
                  <p style={{ fontSize: 12, color: T.subtle, lineHeight: 1.5, margin: '0 0 14px 0' }}>
                    {classBlockMessage}
                  </p>
                ) : selectedClasseLabels.length > 0 ? (
                  <ul style={{ margin: '0 0 16px 0', paddingLeft: 18, fontSize: 12, color: T.text, lineHeight: 1.6 }}>
                    {selectedClasseLabels.map((label) => (
                      <li key={label}>{label}</li>
                    ))}
                  </ul>
                ) : null}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setClassBlockOpen(false)}
                    disabled={busy}
                    style={{
                      padding: '8px 18px',
                      border: 'none',
                      borderRadius: T.radiusSm,
                      background: '#1e293b',
                      color: '#fff',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    Compris
                  </button>
                </div>
              </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
