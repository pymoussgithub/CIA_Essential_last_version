import { useState, useEffect } from 'react'
import { colors, fonts, spacing, radius } from '../theme'
import { API_URL } from '../config'
import Logo from './Logo'

function Sidebar({ semaineActive, onSemaineSelect }) {
  const [semaines, setSemaines] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchSemaines()
  }, [])

  const fetchSemaines = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`${API_URL}/semaines`)
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`)
      }
      const data = await response.json()
      setSemaines(data.semaines || [])
    } catch (error) {
      console.error('Erreur chargement semaines:', error)
      setError('Erreur de chargement des semaines')
    } finally {
      setLoading(false)
    }
  }

  const handleQuit = () => {
    if (window.confirm('Voulez-vous vraiment quitter l\'application ?')) {
      window.close()
    }
  }

  const sidebarStyle = {
    width: '220px',
    backgroundColor: colors.pageBg,
    padding: '8px',
    display: 'flex',
    flexDirection: 'column',
    height: '100%'
  }

  return (
    <div style={sidebarStyle}>
      {/* LOGO EN HAUT */}
      <div style={{
        backgroundColor: colors.cardBg,
        border: `1px solid ${colors.border}`,
        borderRadius: '15px',
        padding: spacing.md,
        marginBottom: '8px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        <Logo width={130} height={65} variant="small" />
      </div>

      {/* TITRE SEMAINES */}
      <h2 style={{
        fontSize: fonts.sizes.large,
        fontWeight: fonts.weights.bold,
        color: '#1E3A5F',
        textAlign: 'center',
        marginBottom: '8px'
      }}>
        Semaines
      </h2>

      {/* LISTE DES SEMAINES */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        overflowY: 'auto'
      }}>
        {loading ? (
          <div style={{
            textAlign: 'center',
            padding: '20px',
            color: colors.greyDark,
            fontSize: fonts.sizes.small
          }}>
            Chargement...
          </div>
        ) : error ? (
          <div style={{
            textAlign: 'center',
            padding: '10px',
            color: colors.error,
            fontSize: fonts.sizes.small
          }}>
            {error}
            <br />
            <button
              onClick={fetchSemaines}
              style={{
                marginTop: '8px',
                padding: '4px 8px',
                backgroundColor: colors.accent,
                color: colors.cardBg,
                border: 'none',
                borderRadius: '4px',
                fontSize: fonts.sizes.small,
                cursor: 'pointer'
              }}
            >
              Réessayer
            </button>
          </div>
        ) : (
          semaines.map((semaine) => {
            const isActive = semaineActive?.id === semaine.id
            return (
              <button
                key={semaine.id}
                onClick={() => onSemaineSelect(semaine)}
                style={{
                  width: '100%',
                  padding: '6px 12px',
                  backgroundColor: isActive ? '#16a34a' : 'rgba(99,118,199,0.1)',
                  color: isActive ? colors.cardBg : '#374151',
                  border: 'none',
                  borderRadius: radius.medium,
                  fontSize: fonts.sizes.normal,
                  fontWeight: fonts.weights.bold,
                  fontFamily: fonts.family,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.target.style.backgroundColor = '#e8ecf8'
                    e.target.style.color = '#4b5563'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.target.style.backgroundColor = 'rgba(99,118,199,0.1)'
                    e.target.style.color = '#374151'
                  }
                }}
              >
                {semaine.libelle}
              </button>
            )
          })
        )}
      </div>

      {/* BOUTON QUITTER EN BAS */}
      <button
        onClick={handleQuit}
        style={{
          width: '100%',
          padding: `${spacing.sm} ${spacing.md}`,
          backgroundColor: 'transparent',
          color: '#ef4444',
          border: '1px solid #ef4444',
          borderRadius: '8px',
          fontSize: fonts.sizes.normal,
          fontWeight: fonts.weights.bold,
          fontFamily: fonts.family,
          cursor: 'pointer',
          flexShrink: 0,
          marginTop: spacing.md,
          transition: 'all 0.2s ease'
        }}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = '#fef2f2'
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = 'transparent'
        }}
      >
        Quitter
      </button>
    </div>
  )
}

export default Sidebar