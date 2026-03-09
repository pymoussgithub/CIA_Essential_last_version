import { useState, useEffect } from 'react'
import { API_URL } from '../config'

export default function ClearWeekModal({ isOpen, onClose, currentSemaine, onSuccess }) {
  const [semaines, setSemaines] = useState([])
  const [selectedSemaineId, setSelectedSemaineId] = useState(currentSemaine?.id || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Load semaines list when modal opens
  useEffect(() => {
    if (isOpen) {
      loadSemaines()
      setSelectedSemaineId(currentSemaine?.id || '')
      setError(null)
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
      {/* Overlay */}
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
      />

      {/* Modal */}
      <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        zIndex: 1001,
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
            onClick={handleClearWeek}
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
      </div>
    </>
  )
}