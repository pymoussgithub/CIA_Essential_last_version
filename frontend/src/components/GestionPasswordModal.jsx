import { useState, useEffect } from 'react'
import { colors, fonts } from '../theme'

const GESTION_PASSWORD = 'CIA_ADMIN'

export default function GestionPasswordModal({ isOpen, onClose, onSuccess }) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (isOpen) {
      setPassword('')
      setShowPassword(false)
      setError(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (password === GESTION_PASSWORD) {
      setPassword('')
      setShowPassword(false)
      setError(null)
      onSuccess()
      onClose()
      return
    }
    setError('Mot de passe incorrect.')
    setPassword('')
    setShowPassword(false)
  }

  const handleClose = () => {
    setPassword('')
    setShowPassword(false)
    setError(null)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gestion-password-title"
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
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        style={{
          background: colors.cardBg,
          borderRadius: '14px',
          boxShadow: '0 8px 40px rgba(0,0,0,0.14)',
          width: '90%',
          maxWidth: '400px',
          padding: '24px',
        }}
      >
        <h2
          id="gestion-password-title"
          style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700, color: '#1e293b' }}
        >
          Accès Gestion
        </h2>
        <p style={{ margin: '0 0 20px', fontSize: '13px', color: colors.greyDark, lineHeight: 1.5 }}>
          Cette section est réservée aux administrateurs. Saisissez le mot de passe pour continuer.
        </p>

        <label style={{
          display: 'block',
          fontSize: '13px',
          fontWeight: 600,
          color: '#374151',
          marginBottom: '8px',
        }}>
          Mot de passe
        </label>
        <div style={{ position: 'relative', marginBottom: error ? '10px' : '20px' }}>
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (error) setError(null)
            }}
            autoFocus
            autoComplete="off"
            placeholder="Mot de passe administrateur"
            style={{
              width: '100%',
              height: '42px',
              borderRadius: '8px',
              border: `1px solid ${error ? '#fca5a5' : colors.border}`,
              padding: '0 40px 0 12px',
              fontSize: '14px',
              background: '#f9fafb',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            style={{
              position: 'absolute',
              right: '4px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: colors.greyDark,
              borderRadius: '6px',
              padding: 0,
            }}
          >
            {showPassword ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>

        {error && (
          <div style={{
            padding: '10px 12px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            fontSize: '13px',
            color: '#dc2626',
            marginBottom: '16px',
          }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={handleClose}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: `1px solid ${colors.border}`,
              background: 'white',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              color: '#374151',
            }}
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={!password}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: 'none',
              background: password ? colors.accent : '#cbd5e1',
              fontSize: '14px',
              fontWeight: 600,
              cursor: password ? 'pointer' : 'not-allowed',
              color: 'white',
            }}
          >
            Accéder
          </button>
        </div>
      </form>
    </div>
  )
}
