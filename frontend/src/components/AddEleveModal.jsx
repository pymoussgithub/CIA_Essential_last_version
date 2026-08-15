import { useEffect, useState } from 'react'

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

const Btn = ({ onClick, variant = 'secondary', children, disabled, type = 'button' }) => {
  const [hov, setHov] = useState(false)
  const styles = {
    primary: { bg: hov ? T.primaryHov : T.primary, color: '#fff', border: 'none' },
    secondary: { bg: hov ? '#eef2ff' : '#f4f6fb', color: T.text, border: `1px solid ${T.border}` },
  }
  const s = styles[variant] || styles.secondary
  return (
    <button
      type={type}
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
        fontFamily: 'inherit',
      }}
    >
      {children}
    </button>
  )
}

const Section = ({ title, subtitle, children }) => (
  <div
    style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: T.radiusSm,
      padding: '14px 16px',
    }}
  >
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        {title}
      </div>
      {subtitle && <div style={{ fontSize: 12, color: T.muted, marginTop: 3 }}>{subtitle}</div>}
    </div>
    {children}
  </div>
)

const Field = ({ label, required, children }) => (
  <label style={{ display: 'block', marginBottom: 12 }}>
    <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: T.muted, marginBottom: 5 }}>
      {label}
      {required && <span style={{ color: '#dc2626', marginLeft: 2 }}>*</span>}
    </span>
    {children}
  </label>
)

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px',
  border: `1px solid ${T.border}`,
  borderRadius: T.radiusSm,
  fontSize: 14,
  color: T.text,
  fontFamily: 'inherit',
  background: T.surface,
}

export const EMPTY_ADD_ELEVE_FORM = {
  nom: '',
  age: '',
  sexe: '',
  pays: '',
  niveau_id: '',
  a_cours_intensif: false,
  cours_standard_debut: '',
  cours_standard_fin: '',
  cours_intensif_debut: '',
  cours_intensif_fin: '',
  cours_standard_campus: '',
  cours_intensif_campus: '',
}

export function buildAddElevePayload(form) {
  const nom = (form.nom || '').trim()
  if (!nom) return null

  const ageRaw = String(form.age ?? '').trim()
  let age = null
  if (ageRaw !== '') {
    const parsed = parseInt(ageRaw, 10)
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 120) return { error: "L'âge doit être un nombre entre 0 et 120." }
    age = parsed
  }

  const sexe = form.sexe === 'M' || form.sexe === 'F' ? form.sexe : null
  const pays = (form.pays || '').trim() || null
  const niveau_id = form.niveau_id ? Number(form.niveau_id) : null

  const dateOrNull = (v) => {
    const s = (v || '').trim()
    return s || null
  }

  return {
    nom,
    age,
    sexe,
    pays,
    niveau_id: Number.isFinite(niveau_id) ? niveau_id : null,
    a_cours_intensif: form.a_cours_intensif ? 1 : 0,
    cours_standard_debut: dateOrNull(form.cours_standard_debut),
    cours_standard_fin: dateOrNull(form.cours_standard_fin),
    cours_intensif_debut: dateOrNull(form.cours_intensif_debut),
    cours_intensif_fin: dateOrNull(form.cours_intensif_fin),
    cours_standard_campus: (form.cours_standard_campus || '').trim() || null,
    cours_intensif_campus: (form.cours_intensif_campus || '').trim() || null,
  }
}

export default function AddEleveModal({
  isOpen,
  onClose,
  onSubmit,
  busy = false,
  niveaux = [],
}) {
  const [form, setForm] = useState(EMPTY_ADD_ELEVE_FORM)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setForm(EMPTY_ADD_ELEVE_FORM)
      setFormError('')
    }
  }, [isOpen])

  if (!isOpen) return null

  const set = (key, value) => {
    setFormError('')
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const built = buildAddElevePayload(form)
    if (!built) {
      setFormError('Le nom est obligatoire.')
      return
    }
    if (built.error) {
      setFormError(built.error)
      return
    }
    onSubmit(built)
  }

  return (
    <>
      <style>{`
        @keyframes aem-backdropIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes aem-modalIn {
          from { opacity: 0 }
          to { opacity: 1 }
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
          animation: 'aem-backdropIn 0.2s ease',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        }}
      >
        <div
          role="dialog"
          aria-label="Ajouter un élève"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: 520,
            maxWidth: '96vw',
            maxHeight: '90vh',
            background: T.bg,
            borderRadius: T.radius,
            boxShadow: T.shadowMd,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            animation: 'aem-modalIn 0.22s ease',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 18px',
              borderBottom: `1px solid ${T.border}`,
              background: T.surface,
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: T.text }}>Ajouter un élève</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: T.muted }}>
                Identité, niveau et informations de la semaine
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Fermer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                border: `1px solid ${T.border}`,
                borderRadius: T.radiusSm,
                background: T.surface,
                color: T.muted,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              <IconClose />
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Section title="Identité" subtitle="Champs enregistrés sur la fiche élève">
                <Field label="Nom complet" required>
                  <input
                    type="text"
                    value={form.nom}
                    onChange={(e) => set('nom', e.target.value)}
                    placeholder="Nom et prénom"
                    autoFocus
                    style={inputStyle}
                  />
                </Field>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <Field label="Âge">
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={form.age}
                      onChange={(e) => set('age', e.target.value)}
                      placeholder="Ex. 12"
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Sexe">
                    <select
                      value={form.sexe}
                      onChange={(e) => set('sexe', e.target.value)}
                      style={{ ...inputStyle, cursor: 'pointer' }}
                    >
                      <option value="">—</option>
                      <option value="M">Masculin</option>
                      <option value="F">Féminin</option>
                    </select>
                  </Field>
                </div>
                <Field label="Pays">
                  <input
                    type="text"
                    value={form.pays}
                    onChange={(e) => set('pays', e.target.value)}
                    placeholder="Ex. France, Suisse…"
                    style={inputStyle}
                  />
                </Field>
              </Section>

              <Section title="Niveau" subtitle="Niveau pédagogique de l'élève">
                <Field label="Niveau">
                  <select
                    value={form.niveau_id}
                    onChange={(e) => set('niveau_id', e.target.value)}
                    style={{ ...inputStyle, cursor: 'pointer' }}
                  >
                    <option value="">— Aucun —</option>
                    {niveaux.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.code || n.libelle}
                        {n.libelle && n.code ? ` — ${n.libelle}` : ''}
                      </option>
                    ))}
                  </select>
                </Field>
              </Section>

              <Section title="Semaine en cours" subtitle="Dates et campus pour cette semaine">
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: 14,
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 600,
                    color: T.text,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.a_cours_intensif}
                    onChange={(e) => set('a_cours_intensif', e.target.checked)}
                    style={{ width: 16, height: 16 }}
                  />
                  Cours intensif (CI)
                </label>

                <div style={{ fontSize: 11, fontWeight: 700, color: T.subtle, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                  Cours standard
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <Field label="Début">
                    <input
                      type="date"
                      value={form.cours_standard_debut}
                      onChange={(e) => set('cours_standard_debut', e.target.value)}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Fin">
                    <input
                      type="date"
                      value={form.cours_standard_fin}
                      onChange={(e) => set('cours_standard_fin', e.target.value)}
                      style={inputStyle}
                    />
                  </Field>
                </div>
                <Field label="Campus (cours standard)">
                  <input
                    type="text"
                    value={form.cours_standard_campus}
                    onChange={(e) => set('cours_standard_campus', e.target.value)}
                    placeholder="Ex. Campus Horticole"
                    style={inputStyle}
                  />
                </Field>

                {form.a_cours_intensif && (
                  <>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: T.subtle,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        margin: '14px 0 8px',
                      }}
                    >
                      Cours intensif
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                      <Field label="Début CI">
                        <input
                          type="date"
                          value={form.cours_intensif_debut}
                          onChange={(e) => set('cours_intensif_debut', e.target.value)}
                          style={inputStyle}
                        />
                      </Field>
                      <Field label="Fin CI">
                        <input
                          type="date"
                          value={form.cours_intensif_fin}
                          onChange={(e) => set('cours_intensif_fin', e.target.value)}
                          style={inputStyle}
                        />
                      </Field>
                    </div>
                    <Field label="Campus (cours intensif)">
                      <input
                        type="text"
                        value={form.cours_intensif_campus}
                        onChange={(e) => set('cours_intensif_campus', e.target.value)}
                        placeholder="Ex. Campus Château"
                        style={inputStyle}
                      />
                    </Field>
                  </>
                )}
              </Section>

              {formError && (
                <p style={{ margin: 0, fontSize: 12, color: '#dc2626', fontWeight: 600 }}>{formError}</p>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
                padding: '12px 16px',
                borderTop: `1px solid ${T.border}`,
                background: T.surface,
              }}
            >
              <Btn onClick={onClose} disabled={busy}>
                Annuler
              </Btn>
              <Btn type="submit" variant="primary" disabled={!form.nom.trim() || busy}>
                {busy ? 'Ajout…' : 'Ajouter'}
              </Btn>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
