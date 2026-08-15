import { useState } from 'react'
import Sidebar from './Sidebar'
import Logo from './Logo'
import { colors, fonts, radius, spacing } from '../theme'

function WelcomePage({ onSemaineSelect }) {
  const [selectedSemaine, setSelectedSemaine] = useState(null)

  const semaines = Array.from({ length: 9 }, (_, i) => ({
    id: i + 1,
    numero: i + 1,
    libelle: `Semaine ${i + 1}`
  }))

  const handleSemaineClick = (semaine) => {
    setSelectedSemaine(semaine)
    onSemaineSelect(semaine)
  }


  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      overflow: 'hidden',
      fontFamily: fonts.family
    }}>
      {/* SIDEBAR GAUCHE */}
      <Sidebar
        semaineActive={selectedSemaine}
        onSemaineSelect={handleSemaineClick}
      />

      {/* CONTENU PRINCIPAL DROITE */}
      <div style={{
        flex: 1,
        backgroundColor: '#f8fafc',
        padding: spacing.xl,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh'
      }}>
        {/* TITRE PRINCIPAL */}
        <h1 style={{
          fontSize: '28px',
          fontWeight: fonts.weights.bold,
          color: '#1E3A5F',
          textAlign: 'center',
          marginBottom: '24px'
        }}>
          Bienvenue dans le tableau de bord
        </h1>

        {/* SOUS-TITRE */}
        <p style={{
          fontSize: '20px',
          fontWeight: fonts.weights.bold,
          color: '#1E3A5F',
          textAlign: 'center',
          marginBottom: '48px'
        }}>
          Sélectionnez une semaine pour commencer
        </p>

        {/* LOGO CENTRE */}
        <Logo width={260} height={260} variant="large" />
      </div>
    </div>
  )
}

export default WelcomePage