import { useState, useEffect } from 'react'
import { API_URL } from '../config'

export default function ClearWeekModal({ isOpen, onClose, currentSemaine, onSuccess }) {
  const [semaines, setSemaines] = useState([])
  const [selectedSemaineId, setSelectedSemaineId] = useState(currentSemaine?.id || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const selectedSemaine = semaines.find(
    s => String(s.id) === String(selectedSemaineId)
  )

  // Load semaines list when modal opens
  useEffect(() => {
    if (isOpen) {
      loadSemaines()
      setSelectedSemaineId(currentSemaine?.id || '')
      setError(null)
      setConfirmOpen(false)
    }
  }, [isOpen, currentSemaine])

  const loadSemaines = async () => {
    try {
      const res = await fetch(`${API_URL}/semaines`)
      if (!res.ok) throw new Error('Erreur lors du chargement des semaines')
      const data = await res.json()
      setSemaines(data.semaines || [])
    } catch (err) {
      console.error('Erreur chargement semaines:', err)
      setError('Erreur lors du chargement des semaines')
    }
  }

  const handleRequestClear = () => {
    if (!selectedSemaineId || loading) return
    setConfirmOpen(true)
  }

  const handleClearWeek = async () => {
    if (!selectedSemaineId) return

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`${API_URL}/semaines/${selectedSemaineId}/clear`, {
        method: 'DELETE'
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.detail || 'Erreur lors de la suppression')
      }

      const result = await res.json()
      console.log('Semaine vidée:', result)

      onSuccess()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <>
      {/* Overlay + Modal */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.4)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
      <div onClick={e => e.stopPropagation()} style={{
        position: 'relative',
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        width: '90%',
        maxWidth: '500px',
        padding: '24px'
      }}>

        {/* Header */}
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{
            margin: 0,
            fontSize: '18px',
            fontWeight: 700,
            color: '#1e293b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            🗑️ Vider la semaine
          </h3>
        </div>

        {/* Warning message */}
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
            marginBottom: '4px'
          }}>
            ⚠️ Attention : Action irréversible
          </div>
          <div style={{
            fontSize: '13px',
            color: '#7f1d1d',
            lineHeight: 1.5
          }}>
            Cette action supprimera tous les élèves et toutes les classes de la semaine sélectionnée de manière irréversible.
          </div>
        </div>

        {/* Semaine selection */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 600,
            color: '#374151',
            marginBottom: '8px'
          }}>
            Sélectionner la semaine à vider
          </label>
          <select
            value={selectedSemaineId}
            onChange={e => setSelectedSemaineId(e.target.value)}
            style={{
              width: '100%',
              height: '42px',
              borderRadius: '8px',
              border: '1px solid #d1d5db',
              padding: '0 12px',
              fontSize: '14px',
              background: '#f9fafb',
              cursor: 'pointer',
              outline: 'none'
            }}
          >
            <option value="">Choisir une semaine...</option>
            {semaines.map(semaine => (
              <option key={semaine.id} value={semaine.id}>
                {semaine.libelle} {currentSemaine?.id === semaine.id ? '(actuelle)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Error message */}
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

        {/* Buttons */}
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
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
            onClick={handleRequestClear}
            disabled={loading || !selectedSemaineId}
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              border: 'none',
              background: (!selectedSemaineId || loading) ? '#fca5a5' : '#dc2626',
              fontSize: '14px',
              fontWeight: 600,
              cursor: (!selectedSemaineId || loading) ? 'not-allowed' : 'pointer',
              color: 'white'
            }}
          >
            {loading ? 'Suppression...' : '🗑️ Vider la semaine'}
          </button>
        </div>

        {confirmOpen && selectedSemaineId && (
          <>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(15, 20, 40, 0.5)',
                borderRadius: '12px',
                zIndex: 1,
              }}
              onClick={() => !loading && setConfirmOpen(false)}
            />
            <div
              role="alertdialog"
              aria-label="Confirmer le vidage de la semaine"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
              }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{
                width: '100%',
                maxWidth: '380px',
                background: 'white',
                borderRadius: '10px',
                boxShadow: '0 12px 24px rgba(0, 0, 0, 0.15)',
                padding: '22px 24px',
              }}>
                <div style={{
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#dc2626',
                  marginBottom: '10px',
                }}>
                  Confirmer la suppression
                </div>
                <p style={{
                  fontSize: '13px',
                  color: '#64748b',
                  lineHeight: 1.55,
                  margin: '0 0 12px 0',
                }}>
                  Êtes-vous sûr de vouloir vider la semaine{' '}
                  <strong style={{ color: '#1e293b' }}>
                    {selectedSemaine?.libelle || 'sélectionnée'}
                  </strong>
                  ?
                </p>
                <p style={{
                  fontSize: '12px',
                  color: '#94a3b8',
                  lineHeight: 1.5,
                  margin: '0 0 20px 0',
                }}>
                  Tous les élèves et toutes les classes de cette semaine seront supprimés.
                  L&apos;import Matrix sera réinitialisé. Cette action est{' '}
                  <strong style={{ color: '#dc2626' }}>irréversible</strong>.
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => !loading && setConfirmOpen(false)}
                    disabled={loading}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: '1px solid #d1d5db',
                      background: 'white',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      color: '#374151',
                    }}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleClearWeek}
                    disabled={loading}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: loading ? '#fca5a5' : '#dc2626',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      color: 'white',
                    }}
                  >
                    {loading ? 'Suppression...' : 'Supprimer'}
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