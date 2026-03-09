import { useState } from 'react'
import { API_URL } from '../config'

const NIVEAUX = [
  "A0", "A0/A0+", "Pré-A1", "Pré-A1/A1", "A1", "A1.2", "A1.2/A2",
  "A2", "A2/A2.2", "A2.2", "A2.2/B1", "B1", "B1.2", "B2", "Pitchoun", "Non Spécifié"
]

export default function PanneauCreationClasse({ ecole, semaineId, onClose, onSuccess }) {
  const [nomSalle, setNomSalle] = useState('')
  const [niveau, setNiveau] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async () => {
    if (!nomSalle.trim()) return setError('Le numéro de salle est requis')
    if (!niveau) return setError('Le niveau est requis')

    console.log('Envoi:', { nom_salle: nomSalle.trim(), niveau_code: niveau })

    setLoading(true)
    setError(null)

    try {
      // Check for duplicate class name before creating
      let existingClasses = []
      try {
        const checkRes = await fetch(`${API_URL}/semaines/${semaineId}/ecoles/${ecole.cle}/classes`)
        if (checkRes.ok) {
          existingClasses = await checkRes.json()
        }
      } catch {
        // Si l'endpoint échoue, on laisse passer et le backend gèrera le doublon
      }

      // Check for duplicate nom_salle (case-insensitive, trimmed)
      const duplicateExists = existingClasses.some(c =>
        c.nom_salle.trim().toLowerCase() === nomSalle.trim().toLowerCase()
      )

      if (duplicateExists) {
        throw new Error('Une classe avec ce numéro de salle existe déjà dans cette école.')
      }

      // If no duplicate, proceed with creation
      const res = await fetch(`${API_URL}/semaines/${semaineId}/ecoles/${ecole.cle}/classes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom_salle: nomSalle.trim(), niveau_code: niveau })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.detail || 'Erreur lors de la création')
      }

      onSuccess()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.3)',
          zIndex: 200
        }}
      />

      {/* Panneau latéral */}
      <div style={{
        position: 'fixed', top: 0, right: 0,
        width: '340px', height: '100vh',
        background: 'white',
        boxShadow: '-4px 0 20px rgba(0,0,0,0.15)',
        zIndex: 201,
        display: 'flex',
        flexDirection: 'column',
        padding: '24px',
        gap: '20px'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>
              Nouvelle classe
            </div>
            <div style={{ fontSize: '12px', color: ecole.couleur, fontWeight: 600, marginTop: '2px' }}>
              {ecole.nom}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              width: '32px', height: '32px', borderRadius: '50%',
              border: '1px solid #e0e0e0', background: 'white',
              cursor: 'pointer', fontSize: '16px', color: '#666',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >✕</button>
        </div>

        {/* Barre colorée école */}
        <div style={{ height: '3px', borderRadius: '2px', background: ecole.couleur }} />

        {/* Champ numéro de salle */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '10px', fontWeight: 700, color: '#6b7280', letterSpacing: '0.05em' }}>
            NUMÉRO DE LA SALLE
          </label>
          <input
            value={nomSalle}
            onChange={e => setNomSalle(e.target.value)}
            placeholder="Ex : 12A, CP-B..."
            style={{
              height: '38px', borderRadius: '8px',
              border: '1px solid #e5e7eb',
              padding: '0 12px', fontSize: '13px',
              background: '#f9fafb', outline: 'none',
              width: '100%', boxSizing: 'border-box'
            }}
            onFocus={e => e.target.style.borderColor = ecole.couleur}
            onBlur={e => e.target.style.borderColor = '#e5e7eb'}
          />
        </div>

        {/* Dropdown niveau */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '10px', fontWeight: 700, color: '#6b7280', letterSpacing: '0.05em' }}>
            NIVEAU
          </label>
          <select
            value={niveau}
            onChange={e => setNiveau(e.target.value)}
            style={{
              height: '38px', borderRadius: '8px',
              border: '1px solid #e5e7eb',
              padding: '0 12px', fontSize: '13px',
              background: '#f9fafb', outline: 'none',
              width: '100%', cursor: 'pointer',
              color: niveau ? '#1e293b' : '#9ca3af'
            }}
          >
            <option value="">Choisir un niveau...</option>
            {NIVEAUX.map(n => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>

        {/* Erreur */}
        {error && (
          <div style={{
            padding: '10px 12px', borderRadius: '8px',
            background: '#fef2f2', border: '1px solid #fecaca',
            fontSize: '12px', color: '#dc2626'
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Boutons */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={onClose}
            style={{
              flex: 1, height: '42px', borderRadius: '8px',
              border: '1px solid #e5e7eb', background: 'white',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer', color: '#555'
            }}
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            style={{
              flex: 2, height: '42px', borderRadius: '8px',
              border: 'none', background: loading ? '#ccc' : ecole.couleur,
              fontSize: '13px', fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer', color: 'white'
            }}
          >
            {loading ? 'Création...' : 'Créer la classe'}
          </button>
        </div>
      </div>
    </>
  )
}