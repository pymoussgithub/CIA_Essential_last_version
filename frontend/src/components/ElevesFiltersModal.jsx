import { useState } from 'react'

const T = {
  bg: '#f8f9fc',
  surface: '#ffffff',
  border: '#e4e8f0',
  primary: '#3b5bdb',
  primaryHov: '#2f4ac5',
  text: '#1a1d23',
  muted: '#6b7280',
  subtle: '#9ca3af',
  badge: '#eef2ff',
  badgeText: '#3b5bdb',
  radius: '14px',
  radiusSm: '8px',
  shadowMd: '0 8px 40px rgba(0,0,0,0.14)',
}

const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)

const Btn = ({ onClick, variant = 'secondary', children, disabled }) => {
  const [hov, setHov] = useState(false)
  const styles = {
    primary: { bg: hov ? T.primaryHov : T.primary, color: '#fff', border: 'none' },
    secondary: { bg: hov ? '#eef2ff' : '#f4f6fb', color: T.text, border: `1px solid ${T.border}` },
    ghost: { bg: hov ? '#f1f3f9' : 'transparent', color: T.muted, border: `1px solid ${T.border}` },
  }
  const s = styles[variant] || styles.secondary
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '7px 14px',
        borderRadius: T.radiusSm,
        fontSize: 13,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'all 0.15s',
        whiteSpace: 'nowrap',
        background: s.bg,
        color: s.color,
        border: s.border,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
    >
      {children}
    </button>
  )
}

const FilterChip = ({ label, onRemove }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 10px 6px 12px',
      borderRadius: 999,
      background: T.badge,
      border: `1px solid #c7d2fe`,
      color: T.badgeText,
      fontSize: 12,
      fontWeight: 600,
    }}
  >
    <span>{label}</span>
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Retirer ${label}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 18,
        height: 18,
        padding: 0,
        border: 'none',
        borderRadius: 999,
        background: 'rgba(59, 91, 219, 0.12)',
        color: T.primary,
        cursor: 'pointer',
        fontSize: 14,
        lineHeight: 1,
      }}
    >
      ×
    </button>
  </span>
)

const ToggleOption = ({ active, onClick, children, color }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 14px',
      borderRadius: T.radiusSm,
      border: `1.5px solid ${active ? (color?.border || T.primary) : T.border}`,
      background: active ? (color?.bg || T.badge) : T.surface,
      color: active ? (color?.text || T.badgeText) : T.muted,
      fontSize: 13,
      fontWeight: active ? 700 : 500,
      cursor: 'pointer',
      transition: 'all 0.15s',
      fontFamily: 'inherit',
    }}
  >
    {children}
  </button>
)

const Section = ({ title, subtitle, children }) => (
  <div
    style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: T.radiusSm,
      padding: '16px 18px',
    }}
  >
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        {title}
      </div>
      {subtitle && (
        <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{subtitle}</div>
      )}
    </div>
    {children}
  </div>
)

const AGE_OPTIONS = [
  { key: '3-7', label: '3 – 7 ans', color: { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' } },
  { key: '8-11', label: '8 – 11 ans', color: { bg: '#dcfce7', text: '#15803d', border: '#86efac' } },
  { key: '12-17+', label: '12 – 17+ ans', color: { bg: '#ede9fe', text: '#7c3aed', border: '#c4b5fd' } },
]

const CI_OPTIONS = [
  { key: 'avec-ci', label: 'Avec cours intensif', color: { bg: '#fff7ed', text: '#c2410c', border: '#fdba74' } },
  { key: 'sans-ci', label: 'Sans cours intensif', color: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' } },
]

const DELOGEMENT_COLOR = { bg: '#fef3c7', text: '#d97706', border: '#fbbf24' }
const COCHE_COLOR = { bg: '#eff6ff', text: '#1d4ed8', border: '#93c5fd' }
const SANS_CLASSE_COLOR = { bg: '#f0fdf4', text: '#15803d', border: '#86efac' }
const PRESTIGE_COLOR = { bg: '#fef3c7', text: '#b45309', border: '#fcd34d' }

export default function ElevesFiltersModal({
  isOpen,
  onClose,
  filteredCount,
  totalCount,
  filterChips,
  hasActiveFilters,
  ageFilters,
  ciFilters,
  niveauFilters,
  niveaux,
  delogementFilter,
  cochesOnlyFilter,
  sansClasseFilter,
  prestigeOnlyFilter,
  selectedCount,
  searchTerm,
  onSearchChange,
  onToggleAgeFilter,
  onToggleCiFilter,
  onToggleNiveauFilter,
  onToggleDelogementFilter,
  onToggleCochesOnlyFilter,
  onToggleSansClasseFilter,
  onTogglePrestigeOnlyFilter,
  onClearAllFilters,
}) {
  if (!isOpen) return null

  return (
    <>
      <style>{`
        @keyframes efm-backdropIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes efm-modalIn {
          from { opacity: 0 }
          to { opacity: 1 }
        }
      `}</style>

      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15,20,40,0.45)',
          backdropFilter: 'blur(6px)',
          zIndex: 10002,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'efm-backdropIn 0.2s ease',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        }}
      >
        <div
          role="dialog"
          aria-label="Filtres des stagiaires"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: 560,
            maxWidth: '96vw',
            maxHeight: '90vh',
            background: T.bg,
            borderRadius: T.radius,
            boxShadow: T.shadowMd,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            animation: 'efm-modalIn 0.22s cubic-bezier(0.25, 0.8, 0.25, 1)',
          }}
        >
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
              <div style={{ width: 3, height: 22, background: T.primary, borderRadius: 99, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: T.text, lineHeight: 1.2 }}>
                  Filtres stagiaires
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.subtle, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  {filteredCount} affiché{filteredCount !== 1 ? 's' : ''} sur {totalCount}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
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
              }}
            >
              <IconClose />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Section
              title="Filtres actifs"
              subtitle={hasActiveFilters ? 'Cliquez sur × pour retirer un filtre' : 'Aucun filtre appliqué — la liste affiche tous les stagiaires'}
            >
              {hasActiveFilters ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {filterChips.map((chip) => (
                    <FilterChip key={chip.key} label={chip.label} onRemove={chip.onRemove} />
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: T.radiusSm,
                    background: '#f4f6fb',
                    color: T.muted,
                    fontSize: 13,
                    textAlign: 'center',
                  }}
                >
                  Aucun filtre actif
                </div>
              )}
            </Section>

            <Section title="Recherche par nom" subtitle="Filtre sur le nom ou prénom">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Nom, prénom…"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 12px',
                  border: `1px solid ${T.border}`,
                  borderRadius: T.radiusSm,
                  fontSize: 14,
                  color: T.text,
                  background: '#fff',
                  outline: 'none',
                }}
              />
            </Section>

            <Section title="Tranche d'âge" subtitle="Sélectionnez une ou plusieurs tranches">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {AGE_OPTIONS.map((opt) => (
                  <ToggleOption
                    key={opt.key}
                    active={ageFilters.includes(opt.key)}
                    onClick={() => onToggleAgeFilter(opt.key)}
                    color={opt.color}
                  >
                    {opt.label}
                  </ToggleOption>
                ))}
              </div>
            </Section>

            <Section title="Cours intensif">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {CI_OPTIONS.map((opt) => (
                  <ToggleOption
                    key={opt.key}
                    active={ciFilters.includes(opt.key)}
                    onClick={() => onToggleCiFilter(opt.key)}
                    color={opt.color}
                  >
                    {opt.label}
                  </ToggleOption>
                ))}
              </div>
            </Section>

            <Section title="Délogement" subtitle="Campus CS et CI différents">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ToggleOption
                  active={delogementFilter}
                  onClick={onToggleDelogementFilter}
                  color={DELOGEMENT_COLOR}
                >
                  Délogement
                </ToggleOption>
              </div>
            </Section>

            <Section title="Classe" subtitle="Élèves sans salle de cours standard assignée">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ToggleOption
                  active={sansClasseFilter}
                  onClick={onToggleSansClasseFilter}
                  color={SANS_CLASSE_COLOR}
                >
                  Élèves sans classe
                </ToggleOption>
              </div>
            </Section>

            <Section title="Prestige" subtitle="Tag détecté à l'import Matrix si « Prestige » est présent dans Cours 2">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ToggleOption
                  active={prestigeOnlyFilter}
                  onClick={onTogglePrestigeOnlyFilter}
                  color={PRESTIGE_COLOR}
                >
                  Prestige uniquement
                </ToggleOption>
              </div>
            </Section>

            <Section
              title="Sélection"
              subtitle={
                selectedCount > 0
                  ? `${selectedCount} élève${selectedCount > 1 ? 's' : ''} coché${selectedCount > 1 ? 's' : ''} dans le tableau`
                  : 'Cochez des élèves dans le tableau pour utiliser ce filtre'
              }
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ToggleOption
                  active={cochesOnlyFilter}
                  onClick={onToggleCochesOnlyFilter}
                  color={COCHE_COLOR}
                >
                  Élèves cochés uniquement
                </ToggleOption>
              </div>
            </Section>

            <Section title="Niveau" subtitle="Un ou plusieurs niveaux">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ToggleOption
                  active={niveauFilters.includes('sans-niveau')}
                  onClick={() => onToggleNiveauFilter('sans-niveau')}
                >
                  Sans niveau
                </ToggleOption>
                {niveaux.map((niveau) => (
                  <ToggleOption
                    key={niveau.id}
                    active={niveauFilters.includes(niveau.id)}
                    onClick={() => onToggleNiveauFilter(niveau.id)}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: niveau.couleur_bg || '#e5e7eb',
                        border: '1px solid #d1d5db',
                        flexShrink: 0,
                      }}
                    />
                    {niveau.code}
                  </ToggleOption>
                ))}
              </div>
            </Section>
          </div>

          <div
            style={{
              background: '#fff',
              borderTop: `1px solid ${T.border}`,
              padding: '12px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <Btn variant="ghost" onClick={onClearAllFilters} disabled={!hasActiveFilters}>
              Tout effacer
            </Btn>
            <Btn variant="secondary" onClick={onClose}>
              Fermer
            </Btn>
          </div>
        </div>
      </div>
    </>
  )
}
