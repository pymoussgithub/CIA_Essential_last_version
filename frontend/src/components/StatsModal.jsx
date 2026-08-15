import React, { useState, useEffect, useCallback, useRef } from 'react'
import { API_URL } from '../config'

/* ─── Design tokens (miroir IntervenantsModal) ───────────────────── */
const T = {
  bg:         '#f8f9fc',
  surface:    '#ffffff',
  border:     '#e4e8f0',
  primary:    '#3b5bdb',
  primaryHov: '#2f4ac5',
  success:    '#2f9e44',
  danger:     '#e03131',
  dangerBg:   '#fff5f5',
  warning:    '#e67700',
  warningBg:  '#fff8f0',
  text:       '#1a1d23',
  muted:      '#6b7280',
  subtle:     '#9ca3af',
  badge:      '#eef2ff',
  badgeText:  '#3b5bdb',
  radius:     '14px',
  radiusSm:   '8px',
  shadow:     '0 2px 12px rgba(0,0,0,0.08)',
  shadowMd:   '0 8px 40px rgba(0,0,0,0.14)',
}

/* ─── Niveau color map ───────────────────────────────────────────── */
const NIVEAU_COLORS = {
  A1: { bg: '#dbeafe', text: '#1d4ed8' },
  A2: { bg: '#dcfce7', text: '#15803d' },
  B1: { bg: '#fef3c7', text: '#b45309' },
  B2: { bg: '#fce7f3', text: '#be185d' },
  C1: { bg: '#ede9fe', text: '#7c3aed' },
  C2: { bg: '#fee2e2', text: '#dc2626' },
}
const getNiveauColor = (code) => NIVEAU_COLORS[code] || { bg: '#f1f5f9', text: '#475569' }

/* ─── Icons ──────────────────────────────────────────────────────── */
const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)
const IconRefresh = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
  </svg>
)
const IconChevron = ({ open }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
    style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>
    <polyline points="6 9 12 15 18 9"/>
  </svg>
)

/* ─── Reusable button ────────────────────────────────────────────── */
const Btn = ({ onClick, variant = 'ghost', children, title }) => {
  const [hov, setHov] = useState(false)
  const styles = {
    primary:   { bg: hov ? T.primaryHov : T.primary, color: '#fff',    border: 'none' },
    secondary: { bg: hov ? '#eef2ff' : '#f4f6fb',    color: T.text,    border: `1px solid ${T.border}` },
    ghost:     { bg: hov ? '#f1f3f9' : 'transparent', color: T.muted,  border: '1px solid transparent' },
  }
  const s = styles[variant]
  return (
    <button onClick={onClick} title={title}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '7px 14px', borderRadius: T.radiusSm,
        fontSize: 13, fontWeight: 600, cursor: 'pointer',
        transition: 'all 0.15s', whiteSpace: 'nowrap',
        background: s.bg, color: s.color, border: s.border,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
    >{children}</button>
  )
}

/* ─── Stat card ──────────────────────────────────────────────────── */
const StatCard = ({ icon, label, value, accent, alert }) => (
  <div style={{
    background: alert ? (accent === 'danger' ? T.dangerBg : T.warningBg) : '#fff',
    border: `1.5px solid ${alert ? (accent === 'danger' ? '#fca5a5' : '#fcd34d') : T.border}`,
    borderRadius: T.radius,
    padding: '14px 16px',
    display: 'flex', alignItems: 'center', gap: 12,
  }}>
    <div style={{
      width: 40, height: 40, borderRadius: 10, flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 20,
      background: accent === 'danger' ? '#fee2e2' : accent === 'warning' ? '#fef3c7' :
                  accent === 'success' ? '#dcfce7' : accent === 'purple' ? '#ede9fe' :
                  accent === 'indigo' ? '#e0e7ff' : T.badge,
    }}>{icon}</div>
    <div>
      <div style={{ fontSize: 22, fontWeight: 800, color: T.text, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 11, color: T.muted, marginTop: 2, fontWeight: 600 }}>{label}</div>
    </div>
  </div>
)

/* ─── Collapsible section ────────────────────────────────────────── */
const Section = ({ title, count, children, defaultOpen = false, accent }) => {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ border: `1.5px solid ${T.border}`, borderRadius: T.radius, overflow: 'hidden' }}>
      <button onClick={() => setOpen(p => !p)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          padding: '12px 16px', background: '#fff', border: 'none',
          cursor: 'pointer', textAlign: 'left',
          borderBottom: open ? `1px solid ${T.border}` : 'none',
        }}
        onMouseEnter={e => e.currentTarget.style.background = '#f8f9fc'}
        onMouseLeave={e => e.currentTarget.style.background = '#fff'}
      >
        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: T.text }}>{title}</span>
        {count != null && (
          <span style={{
            background: accent === 'danger' ? '#fee2e2' : accent === 'warning' ? '#fef3c7' : T.badge,
            color: accent === 'danger' ? T.danger : accent === 'warning' ? T.warning : T.badgeText,
            borderRadius: 20, padding: '2px 9px', fontSize: 11, fontWeight: 700,
          }}>{count}</span>
        )}
        <span style={{ color: T.subtle }}><IconChevron open={open}/></span>
      </button>
      {open && <div style={{ padding: '12px 16px', background: T.bg }}>{children}</div>}
    </div>
  )
}

const COPY_FEEDBACK_MS = 1600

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

/* ─── Carte élève cliquable (copie le nom) ───────────────────────── */
const EleveCopyCard = ({ eleve, borderColor, children, cardStyle }) => {
  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef(null)

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
  }, [])

  const name = (eleve?.nom || '').trim()

  const handleCopy = async (e) => {
    e.stopPropagation()
    if (!name) return
    const ok = await copyTextToClipboard(name)
    if (!ok) return
    setCopied(true)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleCopy}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault()
          handleCopy(ev)
        }
      }}
      title={copied ? 'Copié dans le presse-papiers' : `Cliquer pour copier « ${name} »`}
      style={{
        background: copied ? '#ecfdf5' : '#fff',
        border: copied ? `1.5px solid ${T.success}` : `1.5px solid ${borderColor}`,
        borderRadius: 8,
        padding: '6px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        cursor: name ? 'pointer' : 'default',
        boxShadow: copied ? '0 0 0 2px rgba(47,158,68,0.18)' : 'none',
        transition: 'background .2s ease, border-color .2s ease, box-shadow .2s ease',
        ...cardStyle,
      }}
    >
      {children}
      {copied && (
        <span style={{
          fontSize: 10,
          fontWeight: 700,
          color: T.success,
          background: '#dcfce7',
          borderRadius: 4,
          padding: '1px 6px',
          flexShrink: 0,
          marginLeft: 'auto',
        }}>
          ✓ Copié
        </span>
      )}
    </div>
  )
}

/* ─── Progress bar ───────────────────────────────────────────────── */
const ProgressBar = ({ value, max = 100, color }) => {
  const pct = Math.min(100, Math.round((value / max) * 100))
  const barColor = pct >= 90 ? T.danger : pct >= 70 ? T.warning : T.success
  return (
    <div style={{ background: '#e9ecef', borderRadius: 99, height: 10, overflow: 'hidden' }}>
      <div style={{
        height: '100%', width: `${pct}%`,
        background: color || barColor,
        borderRadius: 99, transition: 'width .5s ease',
      }}/>
    </div>
  )
}

/* ─── Main component ─────────────────────────────────────────────── */
const StatsModal = ({ isOpen, onClose, semaineId }) => {
  const [activeTab, setActiveTab] = useState('Général')
  const [data, setData]           = useState(null)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await fetch(`${API_URL}/semaines/${semaineId}/stats/details`)
      if (!res.ok) throw new Error(`Erreur ${res.status}`)
      setData(await res.json())
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [semaineId])

  useEffect(() => { if (isOpen && semaineId) loadData() }, [isOpen, semaineId, loadData])
  useEffect(() => { if (!isOpen) setActiveTab('Général') }, [isOpen])

  if (!isOpen) return null

  /* ── Optimization computations ── */
  const SEUIL_MIN = 6
  const SEUIL_MAX = 15
  const CAPACITE_REF = 13

  const classes            = data?.classes_detail || []
  const nbClasses          = classes.length
  const totalEleves        = data?.total_eleves || 0
  const classesSousOcc     = classes.filter(c => c.nb_eleves > 0 && c.nb_eleves < SEUIL_MIN)
  const classesVides       = classes.filter(c => c.nb_eleves === 0)
  const classesSurchargees = classes.filter(c => c.nb_eleves > SEUIL_MAX)
  const classesBien        = classes.filter(c => c.nb_eleves >= SEUIL_MIN && c.nb_eleves <= SEUIL_MAX)

  /* Répartition par niveau pour optimisation (depuis classes_detail) */
  const niveauxSet = [...new Set(classes.map(c => c.niveau).filter(Boolean))].sort()
  const parNiveauOpt = niveauxSet.map(niv => {
    const cls = classes.filter(c => c.niveau === niv)
    const nb  = cls.reduce((s, c) => s + c.nb_eleves, 0)
    return { niveau: niv, nbClasses: cls.length, nbEleves: nb, avg: cls.length ? (nb / cls.length).toFixed(1) : '0' }
  })

  /* Histogram buckets */
  const buckets = [
    { label: '0', min: 0, max: 0 },
    { label: '1–3', min: 1, max: 3 },
    { label: '4–7', min: 4, max: 7 },
    { label: '8–12', min: 8, max: 12 },
    { label: '13–14', min: 13, max: 14 },
    { label: '15+', min: 15, max: Infinity },
  ]
  const histData = buckets.map(b => ({
    ...b,
    count: classes.filter(c => c.nb_eleves >= b.min && c.nb_eleves <= b.max).length,
  }))
  const histMax = Math.max(1, ...histData.map(b => b.count))

  /* ── Render ── */
  return (
    <>
      <style>{`
        @keyframes sm-backdropIn { from{opacity:0} to{opacity:1} }
        @keyframes sm-modalIn { from{opacity:0} to{opacity:1} }
        .sm-tab { position:relative; transition:color .2s; }
        .sm-tab::after {
          content:''; position:absolute; bottom:-1px; left:0; right:0; height:2px;
          background:${T.primary}; border-radius:2px 2px 0 0;
          transform:scaleX(0); transition:transform .2s;
        }
        .sm-tab.active::after { transform:scaleX(1); }
        .sm-classe-row:hover { background:#f0f4ff !important; }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:99px; }
      `}</style>

      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'rgba(15,20,40,0.45)',
        backdropFilter: 'blur(6px)', zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'sm-backdropIn .2s ease',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}>
        {/* Modal */}
        <div onClick={e => e.stopPropagation()} style={{
          width: 860, maxWidth: '95vw', maxHeight: '90vh',
          background: T.bg, borderRadius: T.radius,
          boxShadow: T.shadowMd,
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
          animation: 'sm-modalIn .22s cubic-bezier(.25,.8,.25,1)',
        }}>

          {/* ── Header ── */}
          <div style={{
            background: '#fff', borderBottom: `1px solid ${T.border}`,
            padding: '16px 24px',
            display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 'auto' }}>
              <div style={{ width: 3, height: 22, background: T.primary, borderRadius: 99, flexShrink: 0 }}/>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: T.text, lineHeight: 1.2 }}>
                  Tableau de bord
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.subtle, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  Semaine {semaineId} · Statistiques détaillées
                </div>
              </div>
            </div>

            <Btn variant="secondary" onClick={loadData} title="Actualiser">
              <IconRefresh/> Actualiser
            </Btn>

            <button onClick={onClose} style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: T.subtle, padding: 6, borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'color .15s, background .15s',
            }}
              onMouseEnter={e => { e.currentTarget.style.background = '#f1f3f9'; e.currentTarget.style.color = T.text }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = T.subtle }}
            ><IconClose/></button>
          </div>

          {/* ── Tabs ── */}
          <div style={{
            display: 'flex', background: '#fff',
            borderBottom: `1px solid ${T.border}`, padding: '0 24px',
          }}>
            {['Général', 'Classes'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`sm-tab${activeTab === tab ? ' active' : ''}`}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  padding: '12px 20px', marginBottom: -1,
                  fontSize: 13, fontWeight: activeTab === tab ? 700 : 500,
                  color: activeTab === tab ? T.primary : T.muted,
                  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
                }}
              >{tab}</button>
            ))}
          </div>

          {/* ── Content ── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200, color: T.muted, fontSize: 14, gap: 10 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.primary} strokeWidth="2.2" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}>
                  <path d="M21 12a9 9 0 1 1-6.22-8.56"/>
                </svg>
                <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                Chargement…
              </div>
            ) : error ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, color: T.danger, fontSize: 14, gap: 8 }}>
                <span style={{ fontSize: 28 }}>⚠️</span>{error}
              </div>
            ) : !data ? null : activeTab === 'Général' ? (

              /* ══════════════ TAB 1 — GÉNÉRAL ══════════════ */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                {/* Chiffres clés */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                  <StatCard icon="👥" label="Élèves inscrits" value={data.total_eleves} accent="indigo"/>
                  <StatCard icon="⚠️" label="Sans classe"
                    value={data.sans_classe} accent="danger"
                    alert={data.sans_classe > 0}/>
                  <StatCard icon="🎯" label="Sans niveau"
                    value={data.sans_niveau} accent="warning"
                    alert={data.sans_niveau > 0}/>
                  <StatCard icon="⚡" label="Cours intensifs" value={data.intensifs} accent="purple"/>
                </div>

                {/* Logistique */}
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12,
                  padding: '14px 16px',
                  background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius,
                }}>
                  {[
                    { icon: '🏫', label: 'Écoles',       value: data.nb_ecoles    },
                    { icon: '🏛',  label: 'Classes',      value: data.nb_classes   },
                    { icon: '👨‍🏫', label: 'Professeurs',  value: data.nb_profs     },
                    { icon: '🎭', label: 'Animateurs',   value: data.nb_animateurs },
                  ].map(({ icon, label, value }) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 9, background: T.badge, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>{icon}</div>
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: T.text, lineHeight: 1 }}>{value}</div>
                        <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{label}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Répartition par niveau */}
                {Object.keys(data.par_niveau).length > 0 && (
                  <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius, padding: '14px 16px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
                      Répartition par niveau
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {Object.entries(data.par_niveau).sort().map(([niv, nb]) => {
                        const nc = getNiveauColor(niv)
                        const nbCls = data.par_niveau_classes[niv] || 0
                        return (
                          <div key={niv} style={{
                            background: nc.bg, borderRadius: 10, padding: '8px 14px',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 68,
                          }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: nc.text }}>{niv}</span>
                            <span style={{ fontSize: 18, fontWeight: 800, color: T.text }}>{nb}</span>
                            <span style={{ fontSize: 10, color: T.muted }}>élève{nb > 1 ? 's' : ''}</span>
                            <span style={{ fontSize: 10, color: nc.text, fontWeight: 600 }}>{nbCls} classe{nbCls > 1 ? 's' : ''}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Élèves sans classe */}
                <Section
                  title="Élèves sans classe"
                  count={data.eleves_sans_classe.length}
                  accent={data.eleves_sans_classe.length > 0 ? 'danger' : undefined}
                  defaultOpen={false}
                >
                  {data.eleves_sans_classe.length === 0 ? (
                    <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>Tous les élèves sont assignés à une classe ✓</p>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {data.eleves_sans_classe.map(e => (
                        <EleveCopyCard key={e.id} eleve={e} borderColor="#fca5a5">
                          <span style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{e.nom}</span>
                          {e.age && <span style={{ fontSize: 11, color: T.muted }}>{e.age} ans</span>}
                          {e.niveau_code && (
                            <span style={{
                              ...getNiveauColor(e.niveau_code),
                              fontSize: 10, fontWeight: 700, borderRadius: 4, padding: '1px 6px',
                            }}>{e.niveau_code}</span>
                          )}
                          {e.sexe && <span style={{ fontSize: 10, color: T.subtle, background: '#f1f5f9', borderRadius: 4, padding: '1px 5px' }}>{e.sexe}</span>}
                        </EleveCopyCard>
                      ))}
                    </div>
                  )}
                </Section>

                {/* Élèves sans niveau */}
                <Section
                  title="Élèves sans niveau"
                  count={data.eleves_sans_niveau.length}
                  accent={data.eleves_sans_niveau.length > 0 ? 'warning' : undefined}
                  defaultOpen={false}
                >
                  {data.eleves_sans_niveau.length === 0 ? (
                    <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>Tous les élèves ont un niveau assigné ✓</p>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {data.eleves_sans_niveau.map(e => (
                        <EleveCopyCard key={e.id} eleve={e} borderColor="#fcd34d">
                          <span style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{e.nom}</span>
                          {e.age && <span style={{ fontSize: 11, color: T.muted }}>{e.age} ans</span>}
                          {e.sexe && <span style={{ fontSize: 10, color: T.subtle, background: '#f1f5f9', borderRadius: 4, padding: '1px 5px' }}>{e.sexe}</span>}
                        </EleveCopyCard>
                      ))}
                    </div>
                  )}
                </Section>

                {/* Élèves en cours intensifs */}
                <Section
                  title="Élèves en cours intensifs"
                  count={data.eleves_intensifs.length}
                  accent="indigo"
                  defaultOpen={false}
                >
                  {data.eleves_intensifs.length === 0 ? (
                    <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>Aucun élève en cours intensif</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {data.eleves_intensifs.map(e => (
                        <EleveCopyCard
                          key={e.id}
                          eleve={e}
                          borderColor="#c7d2fe"
                          cardStyle={{ padding: '8px 12px', gap: 10 }}
                        >
                          <span style={{ fontSize: 13, fontWeight: 700, color: T.text, flex: 1 }}>{e.nom}</span>
                          {e.niveau_code ? (
                            <span style={{
                              background: getNiveauColor(e.niveau_code).bg,
                              color: getNiveauColor(e.niveau_code).text,
                              fontSize: 10, fontWeight: 700, borderRadius: 4, padding: '1px 6px',
                            }}>{e.niveau_code}</span>
                          ) : (
                            <span style={{
                              fontSize: 10, fontWeight: 600, color: T.warning,
                              background: T.warningBg, borderRadius: 4, padding: '1px 6px',
                            }}>Niveau non assigné</span>
                          )}
                          {e.age && <span style={{ fontSize: 11, color: T.muted }}>{e.age} ans</span>}
                          {(e.debut || e.fin) && (
                            <span style={{ fontSize: 11, color: '#4f46e5', background: '#eef2ff', borderRadius: 6, padding: '2px 8px', fontWeight: 600 }}>
                              {e.debut || '?'} → {e.fin || '?'}
                            </span>
                          )}
                          {e.ecole_cle && (
                            <span style={{ fontSize: 10, color: T.subtle, background: '#f1f5f9', borderRadius: 4, padding: '1px 6px' }}>{e.ecole_cle}</span>
                          )}
                        </EleveCopyCard>
                      ))}
                    </div>
                  )}
                </Section>
              </div>

            ) : (

              /* ══════════════ TAB 2 — OPTIMISATION ══════════════ */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                {/* Résumé rapide 4 cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                  <StatCard icon="✅" label="Classes bien remplies"   value={classesBien.length}        accent="success"/>
                  <StatCard icon="⬇️" label={`Sous-occupées (< ${SEUIL_MIN})`} value={classesSousOcc.length}  accent="warning" alert={classesSousOcc.length > 0}/>
                  <StatCard icon="⬆️" label={`Surchargées (> ${SEUIL_MAX})`}   value={classesSurchargees.length} accent="danger"  alert={classesSurchargees.length > 0}/>
                  <StatCard icon="🕳️" label="Classes vides"           value={classesVides.length}       accent={classesVides.length > 0 ? 'warning' : undefined}/>
                </div>

                {/* Alerte classes sous-occupées */}
                {classesSousOcc.length > 0 && (
                  <div style={{ background: T.warningBg, border: `1.5px solid #fcd34d`, borderRadius: T.radius, padding: '14px 16px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: T.warning, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
                      ⬇️ Classes sous-occupées — regroupement suggéré
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {classesSousOcc.map(c => (
                        <div key={c.id} className="sm-classe-row" style={{
                          background: '#fff', borderRadius: 8, padding: '6px 12px',
                          border: `1px solid #fcd34d`, display: 'flex', alignItems: 'center', gap: 8,
                        }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: T.text }}>{c.nom_salle}</span>
                          {c.niveau && (
                            <span style={{ ...getNiveauColor(c.niveau), fontSize: 10, fontWeight: 700, borderRadius: 4, padding: '1px 5px' }}>{c.niveau}</span>
                          )}
                          <span style={{ fontSize: 11, color: T.muted }}>{c.ecole_nom}</span>
                          <span style={{ fontSize: 12, fontWeight: 800, color: T.warning, marginLeft: 'auto' }}>{c.nb_eleves} élève{c.nb_eleves > 1 ? 's' : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Alerte classes surchargées */}
                {classesSurchargees.length > 0 && (
                  <div style={{ background: T.dangerBg, border: `1.5px solid #fca5a5`, borderRadius: T.radius, padding: '14px 16px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: T.danger, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
                      ⬆️ Classes surchargées — scission ou renfort conseillé
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {classesSurchargees.map(c => (
                        <div key={c.id} className="sm-classe-row" style={{
                          background: '#fff', borderRadius: 8, padding: '6px 12px',
                          border: `1px solid #fca5a5`, display: 'flex', alignItems: 'center', gap: 8,
                        }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: T.text }}>{c.nom_salle}</span>
                          {c.niveau && (
                            <span style={{ ...getNiveauColor(c.niveau), fontSize: 10, fontWeight: 700, borderRadius: 4, padding: '1px 5px' }}>{c.niveau}</span>
                          )}
                          <span style={{ fontSize: 11, color: T.muted }}>{c.ecole_nom}</span>
                          <span style={{ fontSize: 12, fontWeight: 800, color: T.danger, marginLeft: 'auto' }}>{c.nb_eleves} élèves</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Répartition par niveau */}
                {parNiveauOpt.length > 0 && (
                  <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 16px', borderBottom: `1px solid ${T.border}` }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        Répartition par niveau
                      </div>
                    </div>
                    <div style={{ padding: '10px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {parNiveauOpt.map(row => {
                        const nc = getNiveauColor(row.niveau)
                        const fillPct = Math.min(100, Math.round((row.nbEleves / (data.total_eleves || 1)) * 100))
                        return (
                          <div key={row.niveau} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span style={{ width: 32, fontSize: 12, fontWeight: 800, color: nc.text, background: nc.bg, borderRadius: 6, padding: '2px 0', textAlign: 'center', flexShrink: 0 }}>{row.niveau}</span>
                            <div style={{ flex: 1 }}>
                              <div style={{ height: 8, background: '#e9ecef', borderRadius: 99, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${fillPct}%`, background: nc.text, borderRadius: 99, transition: 'width .4s ease' }}/>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 14, flexShrink: 0 }}>
                              <span style={{ fontSize: 12, color: T.muted }}><strong style={{ color: T.text }}>{row.nbClasses}</strong> classe{row.nbClasses > 1 ? 's' : ''}</span>
                              <span style={{ fontSize: 12, color: T.muted }}><strong style={{ color: T.text }}>{row.nbEleves}</strong> élève{row.nbEleves > 1 ? 's' : ''}</span>
                              <span style={{ fontSize: 12, color: T.muted }}>moy. <strong style={{ color: T.text }}>{row.avg}</strong>/cls</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Distribution tailles de classes */}
                {nbClasses > 0 && (
                  <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius, padding: '14px 16px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 14 }}>
                      Distribution des tailles de classe
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 80 }}>
                      {histData.map(b => {
                        const h = Math.round((b.count / histMax) * 72)
                        const isAlert = b.label === '0' || b.label === '1–3' ? '#fbbf24'
                          : b.label === '15+' ? '#f87171' : '#6ee7b7'
                        return (
                          <div key={b.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 10, color: T.muted, fontWeight: 700 }}>{b.count > 0 ? b.count : ''}</span>
                            <div style={{
                              width: '100%', height: h || 3, background: isAlert,
                              borderRadius: '4px 4px 0 0', minHeight: 3,
                              transition: 'height .4s ease',
                            }}/>
                            <span style={{ fontSize: 9, color: T.subtle }}>{b.label}</span>
                          </div>
                        )
                      })}
                    </div>
                    <div style={{ fontSize: 10, color: T.subtle, marginTop: 4, textAlign: 'center' }}>Nombre d'élèves par classe</div>
                  </div>
                )}

                {/* Toutes les classes (liste complète) */}
                <Section title="Toutes les classes" count={nbClasses} defaultOpen={false}>
                  {classes.length === 0 ? (
                    <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>Aucune classe créée</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {[...classes].sort((a, b) => b.nb_eleves - a.nb_eleves).map(c => {
                        const pct = Math.round((c.nb_eleves / CAPACITE_REF) * 100)
                        const barCol = c.nb_eleves > SEUIL_MAX ? T.danger : c.nb_eleves < SEUIL_MIN && c.nb_eleves > 0 ? T.warning : c.nb_eleves === 0 ? '#cbd5e1' : T.success
                        const nc = c.niveau ? getNiveauColor(c.niveau) : { bg: '#f1f5f9', text: '#475569' }
                        return (
                          <div key={c.id} className="sm-classe-row" style={{
                            background: '#f8f9fc', borderRadius: 8, padding: '8px 12px',
                            display: 'flex', alignItems: 'center', gap: 10,
                            transition: 'background .15s',
                          }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: T.text, width: 70, flexShrink: 0 }}>{c.nom_salle}</span>
                            {c.niveau ? (
                              <span style={{ ...nc, fontSize: 10, fontWeight: 700, borderRadius: 4, padding: '1px 6px', flexShrink: 0 }}>{c.niveau}</span>
                            ) : <span style={{ width: 30, flexShrink: 0 }}/>}
                            <span style={{ fontSize: 11, color: T.muted, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.ecole_nom}</span>
                            <div style={{ width: 80, flexShrink: 0 }}>
                              <div style={{ height: 5, background: '#e9ecef', borderRadius: 99, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: barCol, borderRadius: 99 }}/>
                              </div>
                            </div>
                            <span style={{ fontSize: 12, fontWeight: 800, color: barCol, width: 60, textAlign: 'right', flexShrink: 0 }}>
                              {c.nb_eleves}/{CAPACITE_REF}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </Section>

              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div style={{
            background: '#fff', borderTop: `1px solid ${T.border}`,
            padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontSize: 12, color: T.subtle }}>
              {data ? `${data.total_eleves} élève${data.total_eleves !== 1 ? 's' : ''} · ${data.nb_classes} classe${data.nb_classes !== 1 ? 's' : ''}` : '—'}
            </span>
            <Btn variant="secondary" onClick={onClose}>Fermer</Btn>
          </div>

        </div>
      </div>
    </>
  )
}

export default StatsModal
