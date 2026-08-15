import { useState } from 'react'
import { API_URL } from '../config'

export default function ResetDataBaseModal({ isOpen, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [confirmText, setConfirmText] = useState('')

  const CONFIRM_WORD = 'RÉINITIALISER'
  const normalizeText = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

  const handleReset = async () => {
    if (normalizeText(confirmText.trim()) !== normalizeText(CONFIRM_WORD)) return

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`${API_URL}/admin/clear-database`, { method: 'DELETE' })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.detail || 'Erreur lors de la réinitialisation')
      }

      setConfirmText('')
      onSuccess()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setConfirmText('')
    setError(null)
    onClose()
  }

  if (!isOpen) return null

  const isConfirmed = normalizeText(confirmText.trim()) === normalizeText(CONFIRM_WORD)

  return (
    <div
      onClick={handleClose}
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.5)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <div onClick={e => e.stopPropagation()} style={{
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        width: '90%',
        maxWidth: '520px',
        padding: '24px'
      }}>

        <div style={{ marginBottom: '20px' }}>
          <h3 style={{
            margin: 0,
            fontSize: '18px',
            fontWeight: 700,
            color: '#991b1b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            ⚠️ Réinitialiser la base de données
          </h3>
        </div>

        <div style={{
          padding: '16px',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          marginBottom: '20px'
        }}>
          <div style={{
            fontSize: '14px',
            color: '#dc2626',
            fontWeight: 600,
            marginBottom: '8px'
          }}>
            🚨 Action extrêmement dangereuse
          </div>
          <div style={{
            fontSize: '13px',
            color: '#7f1d1d',
            lineHeight: 1.6
          }}>
            Cette action va <strong>supprimer définitivement</strong> toutes les données :
          </div>
          <ul style={{
            margin: '8px 0 0 0',
            paddingLeft: '20px',
            fontSize: '13px',
            color: '#7f1d1d',
            lineHeight: 1.8
          }}>
            <li>Tous les <strong>élèves</strong> et leurs affectations</li>
            <li>Toutes les <strong>classes</strong> de toutes les semaines</li>
            <li>Tous les <strong>intervenants</strong> et émargements</li>
            <li>Toutes les <strong>préférences</strong></li>
          </ul>
          <div style={{
            fontSize: '13px',
            color: '#7f1d1d',
            lineHeight: 1.6,
            marginTop: '8px'
          }}>
            Les données de référence (semaines, écoles, niveaux, horaires) seront restaurées à leur état initial.
          </div>
        </div>

        <div style={{ marginBottom: '24px' }}>
          <label style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 600,
            color: '#374151',
            marginBottom: '8px'
          }}>
            Tapez <span style={{
              fontFamily: 'monospace',
              backgroundColor: '#fee2e2',
              padding: '2px 6px',
              borderRadius: '4px',
              color: '#dc2626',
              fontWeight: 700
            }}>{CONFIRM_WORD}</span> pour confirmer
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={e => setConfirmText(e.target.value)}
            placeholder={CONFIRM_WORD}
            style={{
              width: '100%',
              height: '42px',
              borderRadius: '8px',
              border: `1px solid ${isConfirmed ? '#dc2626' : '#d1d5db'}`,
              padding: '0 12px',
              fontSize: '14px',
              background: '#f9fafb',
              outline: 'none',
              boxSizing: 'border-box',
              fontFamily: 'monospace',
              letterSpacing: '0.05em'
            }}
            autoComplete="off"
          />
        </div>

        {error && (
          <div style={{
            padding: '12px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            fontSize: '13px',
            color: '#dc2626',
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            onClick={handleClose}
            disabled={loading}
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              border: '1px solid #d1d5db',
              background: 'white',
              fontSize: '14px',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              color: '#374151'
            }}
          >
            Annuler
          </button>
          <button
            onClick={handleReset}
            disabled={loading || !isConfirmed}
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              border: 'none',
              background: (!isConfirmed || loading) ? '#fca5a5' : '#991b1b',
              fontSize: '14px',
              fontWeight: 600,
              cursor: (!isConfirmed || loading) ? 'not-allowed' : 'pointer',
              color: 'white'
            }}
          >
            {loading ? 'Réinitialisation...' : '🚨 Tout supprimer'}
          </button>
        </div>
      </div>
    </div>
  )
}
