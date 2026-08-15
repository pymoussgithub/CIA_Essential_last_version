import React, { useState, useEffect, useCallback } from 'react'
import { API_URL } from '../config'

/* ─── Design tokens ──────────────────────────────────────────────── */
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

/* ─── Niveau colors ──────────────────────────────────────────────── */
const NIVEAU_COLORS = {
  A1: { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' },
  A2: { bg: '#dcfce7', text: '#15803d', border: '#86efac' },
  B1: { bg: '#fef3c7', text: '#b45309', border: '#fcd34d' },
  B2: { bg: '#fce7f3', text: '#be185d', border: '#f9a8d4' },
  C1: { bg: '#ede9fe', text: '#7c3aed', border: '#c4b5fd' },
  C2: { bg: '#fee2e2', text: '#dc2626', border: '#fca5a5' },
}
const nc = (code) => NIVEAU_COLORS[code] || { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' }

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

/* ─── Btn ────────────────────────────────────────────────────────── */
const Btn = ({ onClick, variant = 'secondary', children, title }) => {
  const [hov, setHov] = useState(false)
  const styles = {
    primary:   { bg: hov ? T.primaryHov : T.primary, color: '#fff', border: 'none' },
    secondary: { bg: hov ? '#eef2ff' : '#f4f6fb', color: T.text, border: `1px solid ${T.border}` },
    ghost:     { bg: hov ? '#f1f3f9' : 'transparent', color: T.muted, border: '1px solid transparent' },
  }
  const s = styles[variant] || styles.secondary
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

/* ─── Capacité selector (shared between tabs) ────────────────────── */
const CapaciteSelector = ({ value, onChange, presets = [8, 10, 12, 13, 15] }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 6,
    padding: '4px 8px', background: '#f1f3f9', borderRadius: T.radiusSm,
  }}>
    <span style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', marginRight: 4, whiteSpace: 'nowrap' }}>
      Capacité / Classe
    </span>
    {presets.map(t => (
      <button key={t} onClick={() => onChange(t)} style={{
        padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700,
        cursor: 'pointer', border: 'none', transition: 'all .15s',
        background: value === t ? T.primary : 'transparent',
        color: value === t ? '#fff' : T.muted,
        boxShadow: value === t ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
      }}>
        {t}{t === 13 && <span style={{ fontSize: 8, marginLeft: 2 }}>★</span>}
      </button>
    ))}
  </div>
)

/* ─── Age-range / category config ───────────────────────────────── */
const TRANCHES = [
  { key: '3-7',    label: '3 – 7 ans',    icon: '🧒', color: { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd', muted: '#3b82f6' } },
  { key: '8-11',   label: '8 – 11 ans',   icon: '👦', color: { bg: '#dcfce7', text: '#15803d', border: '#86efac', muted: '#22c55e' } },
  { key: '12-17+', label: '12 – 17+ ans', icon: '🧑', color: { bg: '#ede9fe', text: '#7c3aed', border: '#c4b5fd', muted: '#a78bfa' } },
  { key: 'ci',     label: 'Cours Intensif', icon: '⚡', color: { bg: '#fff7ed', text: '#c2410c', border: '#fdba74', muted: '#f97316' } },
]

/* ─── TabNombreClasses ───────────────────────────────────────────── */
const TabNombreClasses = ({ data, capaciteCible, setCapaciteCible }) => {
  const nbClasses        = (data?.classes_detail || []).length
  const totalEleves      = data?.total_eleves   || 0
  const moy              = nbClasses > 0 ? (totalEleves / nbClasses).toFixed(1) : '—'
  const parTranche       = data?.par_tranche_age || {}
  const nbClassesMorning = data?.nb_classes_morning  ?? 0
  const nbClassesCI      = data?.nb_classes_ci       ?? 0
  const nbClassesStd     = data?.nb_classes_standard ?? 0
  const nbElevesCI       = data?.intensifs           ?? 0

  const ciParTranche = { '3-7': 0, '8-11': 0, '12-17+': 0 }
  ;(data?.eleves_intensifs || []).forEach(e => {
    if (e.age >= 3 && e.age <= 7)       ciParTranche['3-7']++
    else if (e.age >= 8 && e.age <= 11) ciParTranche['8-11']++
    else if (e.age >= 12)               ciParTranche['12-17+']++
  })

  const nb37  = Math.max(0, (parTranche['3-7']    || 0) - ciParTranche['3-7'])
  const nb811 = Math.max(0, (parTranche['8-11']   || 0) - ciParTranche['8-11'])
  const nb12p = Math.max(0, (parTranche['12-17+'] || 0) - ciParTranche['12-17+'])
  const stdDen = nb811 + nb12p || 1

  const classesNec = (nb37 > 0 ? Math.ceil(nb37 / capaciteCible) : 0)
                   + (nb811 > 0 ? Math.ceil(nb811 / capaciteCible) : 0)
                   + (nb12p > 0 ? Math.ceil(nb12p / capaciteCible) : 0)
                   + (nbElevesCI > 0 ? Math.ceil(nbElevesCI / capaciteCible) : 0)

  const getActTranche = (key) => {
    if (key === '3-7')    return nbClassesMorning
    if (key === 'ci')     return nbClassesCI
    if (key === '8-11')   return Math.round(nbClassesStd * nb811 / stdDen)
    if (key === '12-17+') return Math.round(nbClassesStd * nb12p / stdDen)
    return 0
  }
  const getNbEleves = (key) => {
    if (key === 'ci') return nbElevesCI
    if (key === '3-7') return nb37
    if (key === '8-11') return nb811
    if (key === '12-17+') return nb12p
    return parTranche[key] || 0
  }

  const globalDelta = nbClasses - classesNec

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* ── KPI strip ───────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>

        {/* Élèves inscrits */}
        <div style={{ background: '#eef2ff', border: '1.5px solid #c5d0fe', borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Élèves inscrits</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#3b5bdb', lineHeight: 1 }}>{totalEleves}</div>
        </div>

        {/* Classes créées — avec statut global */}
        {(() => {
          const [stColor, stBg, stBdr, stText, stIcon] = (() => {
            if (nbClasses === 0 && classesNec === 0) return [T.subtle, '#fff', T.border, '—', '']
            if (globalDelta === 0) return [T.success, '#f0fdf4', '#86efac', 'Équilibre parfait', '✓']
            if (globalDelta < 0)  return [T.danger,  T.dangerBg, '#fca5a5',
              `${Math.abs(globalDelta)} manquante${Math.abs(globalDelta) > 1 ? 's' : ''}`, '↓']
            return [T.warning, T.warningBg, '#fcd34d',
              `${globalDelta} en trop`, '↑']
          })()
          return (
            <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: 12, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em' }}>Classes créées</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 28, fontWeight: 900, color: T.text, lineHeight: 1 }}>{nbClasses}</span>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  background: stBg, border: `1.5px solid ${stBdr}`,
                  borderRadius: 20, padding: '3px 10px',
                  fontSize: 11, fontWeight: 700, color: stColor,
                }}>
                  {stIcon && <span>{stIcon}</span>}{stText}
                </div>
              </div>
            </div>
          )
        })()}

        {/* Nécessaires (tot.) */}
        <div style={{ background: '#f5f3ff', border: '1.5px solid #ddd6fe', borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Nécessaires (tot.)</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#6366f1', lineHeight: 1 }}>{classesNec}</div>
        </div>

        {/* Moyenne */}
        <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Moy. élèves / classe</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: T.muted, lineHeight: 1 }}>{moy}</div>
        </div>

      </div>

      {/* ── Category breakdown ──────────────────────────────────────── */}
      <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius, overflow: 'hidden' }}>
        {/* Column headers */}
        <div style={{
          display: 'grid', gridTemplateColumns: '196px 1fr 108px 108px 156px',
          padding: '10px 18px', background: T.bg, borderBottom: `1px solid ${T.border}`,
        }}>
          {[
            { label: 'Catégorie',   align: 'left'   },
            { label: 'Effectif',    align: 'left'   },
            { label: 'Nécessaires', align: 'center' },
            { label: 'Actuelles',   align: 'center' },
            { label: 'Statut',      align: 'left'   },
          ].map(h => (
            <div key={h.label} style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', textAlign: h.align }}>
              {h.label}
            </div>
          ))}
        </div>

        {/* Data rows */}
        {TRANCHES.map(({ key, label, icon, color }, idx) => {
          const nbEleves   = getNbEleves(key)
          const necTranche = nbEleves > 0 ? Math.ceil(nbEleves / capaciteCible) : 0
          const actTranche = getActTranche(key)
          const deltaT     = actTranche - necTranche
          const pct        = totalEleves > 0 ? Math.round((nbEleves / totalEleves) * 100) : 0

          const [stColor, stBg, stBdr, stText] = (() => {
            if (nbEleves === 0)
              return [T.subtle, T.bg, T.border, '— aucun élève']
            if (deltaT === 0)
              return [T.success, '#f0fdf4', '#86efac', '✓ Équilibre']
            if (deltaT < 0)
              return [T.danger, T.dangerBg, '#fca5a5', `${Math.abs(deltaT)} manquante${Math.abs(deltaT) > 1 ? 's' : ''}`]
            return [T.warning, T.warningBg, '#fcd34d', `${deltaT} en trop`]
          })()

          return (
            <div key={key}
              style={{
                display: 'grid', gridTemplateColumns: '196px 1fr 108px 108px 156px',
                alignItems: 'center', padding: '14px 18px',
                borderBottom: idx < TRANCHES.length - 1 ? `1px solid ${T.border}` : 'none',
                borderLeft: `3px solid ${color.border}`,
                background: '#fff', transition: 'background .12s',
              }}
              onMouseEnter={e => e.currentTarget.style.background = T.bg}
              onMouseLeave={e => e.currentTarget.style.background = '#fff'}
            >
              {/* Category label */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                  background: color.bg, border: `1.5px solid ${color.border}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17,
                }}>{icon}</div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: T.text, lineHeight: 1.3 }}>{label}</div>
                  <div style={{ fontSize: 10, color: T.subtle }}>
                    {key === '3-7'  ? 'École Morning'
                    : key === 'ci' ? 'C/CI · Premium/CI'
                    : 'Écoles A, B, C/CS, Premium/CS 1, Premium/CS 2'}
                  </div>
                </div>
              </div>

              {/* Effectif + bar */}
              <div style={{ paddingRight: 16 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 5 }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: T.text }}>{nbEleves}</span>
                  <span style={{ fontSize: 11, color: T.muted }}>élève{nbEleves !== 1 ? 's' : ''}</span>
                  <span style={{ fontSize: 10, color: T.subtle, marginLeft: 6, fontWeight: 600 }}>{pct}%</span>
                </div>
                <div style={{ height: 5, background: '#e9ecef', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: color.border, borderRadius: 99, transition: 'width .4s' }}/>
                </div>
              </div>

              {/* Nécessaires */}
              {/* Avant : fontSize: 30, fontWeight: 900 */}
<div style={{ textAlign: 'center' }}>
  <span style={{ fontSize: 18, fontWeight: 700, color: color.text, lineHeight: 1 }}>
    {necTranche}
  </span>
</div>

              {/* Actuelles */}
              {/* Avant : fontSize: 30, fontWeight: 900 */}
<div style={{ textAlign: 'center' }}>
  <span style={{ fontSize: 18, fontWeight: 700, color: T.text, lineHeight: 1 }}>
    {actTranche}
  </span>
</div>

              {/* Statut */}
              <div>
                <span style={{
                  display: 'inline-flex', alignItems: 'center',
                  background: stBg, border: `1.5px solid ${stBdr}`,
                  borderRadius: 20, padding: '5px 13px',
                  fontSize: 11, fontWeight: 700, color: stColor, whiteSpace: 'nowrap',
                }}>
                  {stText}
                </span>
              </div>
            </div>
          )
        })}
      </div>


    </div>
  )
}

/* ─── Tranche info for niveau tab ─────────────────────────────── */
const TRANCHE_META = {
  '3-7':    { label: '3–7 ans',   icon: '🧒', color: '#3b82f6' },
  '8-11':   { label: '8–11 ans',  icon: '👦', color: '#22c55e' },
  '12-17+': { label: '12–17+ ans', icon: '🧑', color: '#8b5cf6' },
  'autre':  { label: 'Autre',     icon: '❓', color: '#6b7280' },
}

/* ─── TabNiveauxClasses ──────────────────────────────────────────── */
const TabNiveauxClasses = ({ data, capaciteCible, setCapaciteCible }) => {
  const classes     = data?.classes_detail || []
  const parNiveau   = data?.par_niveau || {}
  const parNiveauTranche = data?.par_niveau_tranche || {}
  const sansniveau  = data?.eleves_sans_niveau || []
  const niveaux     = Object.keys(parNiveau).sort()

  const niveauxStats = niveaux.map(niv => {
    const nbEleves     = parNiveau[niv] || 0
    const clsNiv       = classes.filter(c => c.niveau === niv)
    const nbCls        = clsNiv.length
    const tranches     = parNiveauTranche[niv] || {}
    const trancheKeys  = Object.keys(tranches).filter(k => tranches[k] > 0).sort()
    const nbNec        = trancheKeys.length > 0
      ? trancheKeys.reduce((s, t) => s + Math.ceil(tranches[t] / capaciteCible), 0)
      : (nbEleves > 0 ? Math.ceil(nbEleves / capaciteCible) : 0)
    const delta        = nbCls - nbNec
    const totalInCls   = clsNiv.reduce((s, c) => s + c.nb_eleves, 0)
    const placesNiv    = nbCls * capaciteCible
    const elevesSansPlace = Math.max(0, nbEleves - placesNiv)
    const placesLibres    = Math.max(0, placesNiv - nbEleves)
    return { niv, nbEleves, clsNiv, nbCls, nbNec, delta, totalInCls, elevesSansPlace, placesLibres, tranches, trancheKeys }
  })

  const classesSansNiveau = classes.filter(c => !c.niveau)
  const totalEleves = niveauxStats.reduce((s, r) => s + r.nbEleves, 0) + sansniveau.length
  const totalOk     = niveauxStats.filter(r => r.delta === 0).length
  const totalManque = niveauxStats.filter(r => r.delta < 0).length
  const totalSurplus = niveauxStats.filter(r => r.delta > 0).length

  const NIVEAU_DESCRIPTIONS = {
    A1: 'Grand débutant — ne parle pas encore français',
    A2: 'Débutant — comprend des phrases simples du quotidien',
    B1: 'Intermédiaire — peut se débrouiller dans la plupart des situations',
    B2: 'Intermédiaire avancé — s\'exprime avec aisance sur des sujets variés',
    C1: 'Avancé — maîtrise la langue avec nuance et précision',
    C2: 'Maîtrise — niveau quasi natif',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Introduction pédagogique */}
      <div style={{
        background: '#f0f4ff', border: '1.5px solid #c7d2fe', borderRadius: T.radius,
        padding: '14px 18px', display: 'flex', alignItems: 'flex-start', gap: 12,
      }}>
        <span style={{ fontSize: 22, flexShrink: 0, lineHeight: 1 }}>📋</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#3b5bdb', marginBottom: 4 }}>
            Comment lire cet onglet ?
          </div>
          <div style={{ fontSize: 12, color: '#4b5563', lineHeight: 1.6 }}>
            Chaque élève inscrit possède un <strong>niveau de français</strong> (A1, A2, B1, B2, C1, C2).
            Cet onglet vérifie que vous avez créé <strong>suffisamment de classes pour chaque niveau</strong>,
            en tenant compte des <strong>tranches d'âge</strong> : des élèves d'âges très différents
            ne peuvent pas être dans la même classe (ex : 9 ans et 15 ans).
            <br/>
            <span style={{ color: '#6b7280' }}>
              Le calcul sépare chaque niveau en tranches (3–7 ans, 8–11 ans, 12–17+ ans)
              et additionne les classes nécessaires par tranche — capacité de {capaciteCible} élèves par classe.
            </span>
          </div>
        </div>
      </div>

      {/* KPI résumé */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        <div style={{ background: '#eef2ff', border: '1.5px solid #c5d0fe', borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Niveaux détectés</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#3b5bdb', lineHeight: 1 }}>{niveaux.length}</div>
          <div style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>{niveaux.join(', ') || '—'}</div>
        </div>
        <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Niveaux équilibrés</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: T.success, lineHeight: 1 }}>{totalOk}</div>
          <div style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>assez de classes créées</div>
        </div>
        <div style={{ background: totalManque > 0 ? T.dangerBg : '#fff', border: `1.5px solid ${totalManque > 0 ? '#fca5a5' : T.border}`, borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Classes manquantes</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: totalManque > 0 ? T.danger : T.muted, lineHeight: 1 }}>
            {niveauxStats.reduce((s, r) => s + (r.delta < 0 ? Math.abs(r.delta) : 0), 0)}
          </div>
          <div style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>
            {totalManque > 0 ? `dans ${totalManque} niveau${totalManque > 1 ? 'x' : ''}` : 'tout va bien'}
          </div>
        </div>
        <div style={{ background: sansniveau.length > 0 ? T.warningBg : '#fff', border: `1.5px solid ${sansniveau.length > 0 ? '#fcd34d' : T.border}`, borderRadius: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Élèves sans niveau</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: sansniveau.length > 0 ? T.warning : T.muted, lineHeight: 1 }}>{sansniveau.length}</div>
          <div style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>
            {sansniveau.length > 0 ? 'à compléter dans leur fiche' : 'tous les élèves ont un niveau'}
          </div>
        </div>
      </div>

      {/* Tableau récapitulatif */}
      {niveaux.length > 0 && (
        <div style={{ background: '#fff', border: `1.5px solid ${T.border}`, borderRadius: T.radius, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', background: T.bg, borderBottom: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 15 }}>📊</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.text }}>Vue d'ensemble par niveau</div>
              <div style={{ fontSize: 11, color: T.muted }}>Nombre d'élèves, classes nécessaires et classes déjà créées</div>
            </div>
          </div>
          <div style={{
            display: 'grid', gridTemplateColumns: '80px 1fr 120px 120px 160px',
            padding: '8px 16px', borderBottom: `1px solid ${T.border}`, background: '#fafbfd',
          }}>
            {['Niveau', 'Élèves inscrits', 'Nécessaires (âge)', 'Classes créées', 'Verdict'].map(h => (
              <div key={h} style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</div>
            ))}
          </div>
          {niveauxStats.map((row, idx) => {
            const color = nc(row.niv)
            const status = row.delta === 0 ? 'ok' : row.delta > 0 ? 'surplus' : 'manque'
            const statusColor = status === 'ok' ? T.success : status === 'surplus' ? T.warning : T.danger
            const statusBg    = status === 'ok' ? '#f0fdf4'  : status === 'surplus' ? T.warningBg : T.dangerBg
            const statusBdr   = status === 'ok' ? '#86efac'  : status === 'surplus' ? '#fcd34d'   : '#fca5a5'
            return (
              <div key={row.niv} style={{
                display: 'grid', gridTemplateColumns: '80px 1fr 120px 120px 160px',
                alignItems: 'center', padding: '10px 16px',
                borderBottom: idx < niveauxStats.length - 1 ? `1px solid ${T.border}` : 'none',
                borderLeft: `3px solid ${color.border}`,
                transition: 'background .12s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = T.bg}
                onMouseLeave={e => e.currentTarget.style.background = '#fff'}
              >
                <div>
                  <span style={{
                    display: 'inline-block', fontSize: 14, fontWeight: 800, color: color.text,
                    background: color.bg, border: `1.5px solid ${color.border}`,
                    borderRadius: 8, padding: '3px 12px', textAlign: 'center',
                  }}>{row.niv}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: T.text }}>
                  {row.nbEleves} <span style={{ fontSize: 11, fontWeight: 500, color: T.muted }}>élève{row.nbEleves !== 1 ? 's' : ''}</span>
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, color: color.text }}>{row.nbNec}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: T.text }}>{row.nbCls}</div>
                <div>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center',
                    background: statusBg, border: `1.5px solid ${statusBdr}`,
                    borderRadius: 20, padding: '4px 12px',
                    fontSize: 11, fontWeight: 700, color: statusColor, whiteSpace: 'nowrap',
                  }}>
                    {status === 'ok' ? '✓ C\'est bon'
                      : status === 'surplus' ? `${row.delta} en trop`
                      : `${Math.abs(row.delta)} manquante${Math.abs(row.delta) > 1 ? 's' : ''}`}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Détail par niveau */}
      {niveauxStats.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <div style={{ height: 1, flex: 1, background: T.border }}/>
          <span style={{ fontSize: 11, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Détail niveau par niveau</span>
          <div style={{ height: 1, flex: 1, background: T.border }}/>
        </div>
      )}

      {niveauxStats.map(row => {
        const color = nc(row.niv)
        const status = row.delta === 0 ? 'ok' : row.delta > 0 ? 'surplus' : 'manque'
        const statusColor = status === 'ok' ? T.success : status === 'surplus' ? T.warning : T.danger
        const statusBg    = status === 'ok' ? '#f0fdf4'  : status === 'surplus' ? T.warningBg : T.dangerBg
        const statusBdr   = status === 'ok' ? '#86efac'  : status === 'surplus' ? '#fcd34d'   : '#fca5a5'
        const desc = NIVEAU_DESCRIPTIONS[row.niv] || ''

        return (
          <div key={row.niv} style={{ background: '#fff', border: `1.5px solid ${color.border}`, borderRadius: T.radius, overflow: 'hidden' }}>
            {/* Header niveau */}
            <div style={{ background: color.bg, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{
                fontSize: 22, fontWeight: 900, color: color.text,
                width: 52, textAlign: 'center', background: '#fff',
                borderRadius: 10, padding: '6px 0', flexShrink: 0,
                boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
              }}>
                {row.niv}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: color.text }}>
                  Niveau {row.niv} — {row.nbEleves} élève{row.nbEleves > 1 ? 's' : ''} inscrit{row.nbEleves > 1 ? 's' : ''}
                </div>
                {desc && (
                  <div style={{ fontSize: 11, color: color.text, opacity: 0.75, marginTop: 2, fontStyle: 'italic' }}>
                    {desc}
                  </div>
                )}
              </div>
              <div style={{
                background: statusBg, border: `1.5px solid ${statusBdr}`,
                borderRadius: 20, padding: '5px 14px',
                fontSize: 11, fontWeight: 700, color: statusColor, flexShrink: 0,
              }}>
                {status === 'ok' ? '✓ Tout est bon'
                  : status === 'surplus' ? `${row.delta} classe${row.delta > 1 ? 's' : ''} en trop`
                  : `${Math.abs(row.delta)} classe${Math.abs(row.delta) > 1 ? 's' : ''} à créer`}
              </div>
            </div>

            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>

              {/* Explication textuelle */}
              <div style={{
                fontSize: 12, color: T.muted, lineHeight: 1.7,
                background: '#fafbfd', borderRadius: 8, padding: '10px 14px',
                border: `1px solid ${T.border}`,
              }}>
                {row.nbEleves === 0 ? (
                  <span>Aucun élève n'est inscrit en {row.niv} pour cette semaine.</span>
                ) : row.nbCls === 0 ? (
                  <span>
                    Vous avez <strong style={{ color: T.text }}>{row.nbEleves} élève{row.nbEleves > 1 ? 's' : ''}</strong> de niveau {row.niv},
                    mais <strong style={{ color: T.danger }}>aucune classe</strong> n'a encore été créée pour ce niveau.
                    {' '}Il faut en créer <strong style={{ color: T.text }}>{row.nbNec}</strong> (avec {capaciteCible} places chacune),
                    en séparant les tranches d'âge.
                  </span>
                ) : (
                  <span>
                    Vous avez <strong style={{ color: T.text }}>{row.nbEleves} élève{row.nbEleves > 1 ? 's' : ''}</strong> de niveau {row.niv}
                    {' '}et <strong style={{ color: T.text }}>{row.nbCls} classe{row.nbCls > 1 ? 's' : ''}</strong> créée{row.nbCls > 1 ? 's' : ''},
                    soit <strong style={{ color: T.text }}>{row.nbCls * capaciteCible} places</strong> au total.
                    {row.trancheKeys.length > 1 && (
                      <>{' '}Les élèves sont répartis sur <strong style={{ color: T.text }}>{row.trancheKeys.length} tranches d'âge</strong> qui ne peuvent pas être mélangées.</>
                    )}
                    {row.elevesSansPlace > 0 && (
                      <>{' '}<strong style={{ color: T.danger }}>{row.elevesSansPlace} élève{row.elevesSansPlace > 1 ? 's' : ''}</strong> n'{row.elevesSansPlace > 1 ? 'ont' : 'a'} pas de place.</>
                    )}
                    {row.placesLibres > 0 && row.elevesSansPlace === 0 && (
                      <>{' '}Il reste <strong style={{ color: T.success }}>{row.placesLibres} place{row.placesLibres > 1 ? 's' : ''} libre{row.placesLibres > 1 ? 's' : ''}</strong>.</>
                    )}
                    {row.delta === 0 && row.elevesSansPlace === 0 && (
                      <>{' '}Le nombre de classes correspond parfaitement au besoin.</>
                    )}
                  </span>
                )}
              </div>

              {/* Décomposition par tranche d'âge */}
              {row.trancheKeys.length > 0 && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                    Détail par tranche d'âge
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(row.trancheKeys.length, 3)}, 1fr)`, gap: 8 }}>
                    {row.trancheKeys.map(tk => {
                      const nbT = row.tranches[tk]
                      const necT = Math.ceil(nbT / capaciteCible)
                      const meta = TRANCHE_META[tk] || TRANCHE_META['autre']
                      return (
                        <div key={tk} style={{
                          background: T.bg, border: `1.5px solid ${T.border}`,
                          borderRadius: 10, padding: '10px 14px',
                          borderLeft: `3px solid ${meta.color}`,
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                            <span style={{ fontSize: 14 }}>{meta.icon}</span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: T.text }}>{meta.label}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <div>
                              <span style={{ fontSize: 18, fontWeight: 800, color: T.text }}>{nbT}</span>
                              <span style={{ fontSize: 10, color: T.muted, marginLeft: 3 }}>élève{nbT > 1 ? 's' : ''}</span>
                            </div>
                            <div style={{
                              background: color.bg, border: `1px solid ${color.border}`,
                              borderRadius: 6, padding: '2px 8px',
                              fontSize: 11, fontWeight: 700, color: color.text,
                            }}>
                              {necT} cl.
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {row.trancheKeys.length > 1 && (
                    <div style={{
                      fontSize: 11, color: T.muted, marginTop: 6, fontStyle: 'italic',
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                      <span style={{ fontSize: 13 }}>&#8594;</span>
                      Total : {row.trancheKeys.map(tk => Math.ceil(row.tranches[tk] / capaciteCible)).join(' + ')} = <strong style={{ color: T.text, fontStyle: 'normal' }}>{row.nbNec} classe{row.nbNec > 1 ? 's' : ''}</strong> nécessaire{row.nbNec > 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              )}

              {/* Barre de remplissage */}
              {row.nbCls > 0 && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: T.muted, marginBottom: 5 }}>
                    <span><strong style={{ color: T.text }}>{row.nbEleves}</strong> élèves à placer</span>
                    <span><strong style={{ color: T.text }}>{row.nbCls * capaciteCible}</strong> places disponibles</span>
                  </div>
                  <div style={{ height: 10, background: '#e9ecef', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.min(100, Math.round((row.nbEleves / (row.nbCls * capaciteCible)) * 100))}%`,
                      background: row.elevesSansPlace > 0 ? T.danger : row.nbEleves / (row.nbCls * capaciteCible) >= 0.7 ? T.success : T.warning,
                      borderRadius: 99, transition: 'width .4s',
                    }}/>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: T.subtle, marginTop: 4 }}>
                    <span>Remplissage : {Math.round((row.nbEleves / (row.nbCls * capaciteCible)) * 100)}%</span>
                    <span style={{ color: row.elevesSansPlace > 0 ? T.danger : T.success, fontWeight: 600 }}>
                      {row.elevesSansPlace > 0
                        ? `${row.elevesSansPlace} élève${row.elevesSansPlace > 1 ? 's' : ''} sans place`
                        : `${row.placesLibres} place${row.placesLibres > 1 ? 's' : ''} libre${row.placesLibres > 1 ? 's' : ''}`}
                    </span>
                  </div>
                </div>
              )}

              {/* Classes existantes */}
              {row.clsNiv.length > 0 && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                    Vos classes de niveau {row.niv}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {row.clsNiv.map(cls => {
                      const pct = Math.round((cls.nb_eleves / capaciteCible) * 100)
                      const bCol = cls.nb_eleves > capaciteCible ? T.danger : cls.nb_eleves >= capaciteCible * 0.7 ? T.success : T.warning
                      return (
                        <div key={cls.id} style={{
                          background: T.bg, border: `1.5px solid ${color.border}`, borderRadius: 10,
                          padding: '8px 12px', minWidth: 110,
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: T.text }}>{cls.nom_salle}</span>
                            <span style={{ fontSize: 11, fontWeight: 800, color: bCol }}>{cls.nb_eleves}/{capaciteCible}</span>
                          </div>
                          <div style={{ height: 4, background: '#e9ecef', borderRadius: 99, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: bCol, borderRadius: 99 }}/>
                          </div>
                          <div style={{ fontSize: 9, color: T.subtle, marginTop: 3 }}>{cls.ecole_nom}</div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Recommandation */}
              {status !== 'ok' && (
                <div style={{
                  background: statusBg, border: `1px solid ${statusBdr}`,
                  borderRadius: 8, padding: '10px 14px',
                  fontSize: 12, fontWeight: 600, color: statusColor,
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                }}>
                  <span style={{ fontSize: 18, flexShrink: 0, lineHeight: 1 }}>{status === 'manque' ? '💡' : '📌'}</span>
                  <div>
                    <div style={{ fontWeight: 700, marginBottom: 2 }}>
                      {status === 'manque' ? 'Action recommandée' : 'À vérifier'}
                    </div>
                    <div style={{ fontWeight: 500, opacity: 0.9 }}>
                      {status === 'manque'
                        ? `Créez ${Math.abs(row.delta)} nouvelle${Math.abs(row.delta) > 1 ? 's' : ''} classe${Math.abs(row.delta) > 1 ? 's' : ''} de niveau ${row.niv}. Veillez à ne pas mélanger les tranches d'âge (${capaciteCible} élèves max par classe).`
                        : `Vous avez ${row.delta} classe${row.delta > 1 ? 's' : ''} de niveau ${row.niv} de plus que nécessaire. Vous pouvez supprimer ou réaffecter ${row.delta > 1 ? 'certaines d\'entre elles' : 'celle-ci'} si besoin.`}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      })}

      {/* Classes sans niveau assigné */}
      {classesSansNiveau.length > 0 && (
        <div style={{ background: T.warningBg, border: '1.5px solid #fcd34d', borderRadius: T.radius, padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
            <span style={{ fontSize: 18, flexShrink: 0 }}>🏛</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.warning }}>
                {classesSansNiveau.length} classe{classesSansNiveau.length > 1 ? 's' : ''} sans niveau assigné
              </div>
              <div style={{ fontSize: 11, color: '#92400e', marginTop: 2 }}>
                Ces classes n'ont pas de niveau défini. Pensez à leur attribuer un niveau (A1, A2, B1…) pour une meilleure répartition.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {classesSansNiveau.map(c => (
              <span key={c.id} style={{ background: '#fff', border: '1px solid #fcd34d', borderRadius: 6, padding: '3px 9px', fontSize: 12, fontWeight: 600, color: T.text }}>
                {c.nom_salle} <span style={{ color: T.muted, fontSize: 10 }}>{c.ecole_nom}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Élèves sans niveau — en bas */}
      {sansniveau.length > 0 && (
        <div style={{ background: '#fff', border: '1.5px solid #fcd34d', borderRadius: T.radius, overflow: 'hidden' }}>
          <div style={{
            background: T.warningBg, padding: '12px 18px', borderBottom: '1px solid #fcd34d',
            display: 'flex', alignItems: 'flex-start', gap: 10,
          }}>
            <span style={{ fontSize: 20, flexShrink: 0, lineHeight: 1 }}>⚠️</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: T.warning }}>
                {sansniveau.length} élève{sansniveau.length > 1 ? 's' : ''} sans niveau attribué
              </div>
              <div style={{ fontSize: 12, color: '#92400e', marginTop: 3, lineHeight: 1.5 }}>
                Ces élèves n'ont pas de niveau de français renseigné dans leur fiche.
                Sans cette information, il est impossible de les placer automatiquement dans une classe adaptée.
                <br/>
                <strong>Que faire ?</strong> Ouvrez la fiche de chaque élève ci-dessous et attribuez-lui un niveau (A1, A2, B1, B2, C1 ou C2).
              </div>
            </div>
          </div>
          <div style={{ padding: '14px 18px' }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
              Liste des élèves concernés
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {sansniveau.map(e => (
                <span key={e.id} style={{
                  fontSize: 12, background: T.warningBg, border: '1px solid #fcd34d',
                  borderRadius: 8, padding: '4px 10px', color: T.text, fontWeight: 600,
                }}>
                  {e.nom}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Main modal ─────────────────────────────────────────────────── */
const TABS = ['Classes', 'Niveaux']

const OptimisationModal = ({ isOpen, onClose, semaineId, initialTab = 'Classes' }) => {
  const [activeTab, setActiveTab]           = useState(initialTab)
  const [data, setData]                     = useState(null)
  const [loading, setLoading]               = useState(false)
  const [error, setError]                   = useState(null)
  const [capaciteCible, setCapaciteCible]   = useState(13)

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
  useEffect(() => { if (isOpen) setActiveTab(initialTab) }, [isOpen, initialTab])

  if (!isOpen) return null

  return (
    <>
      <style>{`
        @keyframes om-backdropIn { from{opacity:0} to{opacity:1} }
        @keyframes om-modalIn { from{opacity:0} to{opacity:1} }
        .om-tab { position:relative; transition:color .2s; }
        .om-tab::after {
          content:''; position:absolute; bottom:-1px; left:0; right:0; height:2px;
          background:${T.primary}; border-radius:2px 2px 0 0;
          transform:scaleX(0); transition:transform .2s;
        }
        .om-tab.active::after { transform:scaleX(1); }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:99px; }
        @keyframes spin { to { transform:rotate(360deg) } }
      `}</style>

      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'rgba(15,20,40,0.45)',
        backdropFilter: 'blur(6px)', zIndex: 1001,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'om-backdropIn .2s ease',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}>
        <div onClick={e => e.stopPropagation()} style={{
          width: 900, maxWidth: '96vw', maxHeight: '90vh',
          background: T.bg, borderRadius: T.radius,
          boxShadow: T.shadowMd,
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
          animation: 'om-modalIn .22s cubic-bezier(.25,.8,.25,1)',
        }}>

          {/* Header */}
          <div style={{
            background: '#fff', borderBottom: `1px solid ${T.border}`,
            padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 'auto' }}>
              <div style={{ width: 3, height: 22, background: '#8b5cf6', borderRadius: 99, flexShrink: 0 }}/>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: T.text, lineHeight: 1.2 }}>
                  Optimisation
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.subtle, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  Semaine {semaineId} · Planification & niveaux
                </div>
              </div>
            </div>
            <CapaciteSelector value={capaciteCible} onChange={setCapaciteCible} />
            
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

          {/* Tabs */}
          <div style={{ display: 'flex', background: '#fff', borderBottom: `1px solid ${T.border}`, padding: '0 24px' }}>
            {TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`om-tab${activeTab === tab ? ' active' : ''}`}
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

          {/* Content */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 220, color: T.muted, fontSize: 14, gap: 10 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.primary} strokeWidth="2.2" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}>
                  <path d="M21 12a9 9 0 1 1-6.22-8.56"/>
                </svg>
                Chargement…
              </div>
            ) : error ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 220, color: T.danger, fontSize: 14, gap: 8 }}>
                <span style={{ fontSize: 28 }}>⚠️</span>{error}
              </div>
            ) : !data ? null : activeTab === 'Classes' ? (
              <TabNombreClasses data={data} capaciteCible={capaciteCible} setCapaciteCible={setCapaciteCible}/>
            ) : (
              <TabNiveauxClasses data={data} capaciteCible={capaciteCible} setCapaciteCible={setCapaciteCible}/>
            )}
          </div>

          {/* Footer */}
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

export default OptimisationModal
