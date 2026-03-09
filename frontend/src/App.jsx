import { useState } from 'react'
import WelcomePage from './components/WelcomePage'
import Dashboard from './components/Dashboard'

function App() {
  const [currentView, setCurrentView] = useState('welcome') // 'welcome' | 'dashboard'
  const [selectedSemaine, setSelectedSemaine] = useState(null)

  const handleSemaineSelect = (semaine) => {
    setSelectedSemaine(semaine)
    setCurrentView('dashboard')
  }

  const handleRetourAccueil = () => {
    setCurrentView('welcome')
  }

  const handleSemaineChange = (nouvelleSemaine) => {
    setSelectedSemaine(nouvelleSemaine)
  }

  if (currentView === 'welcome') {
    return <WelcomePage onSemaineSelect={handleSemaineSelect} />
  }

  return (
    <Dashboard
      semaine={selectedSemaine}
      onSemaineChange={handleSemaineChange}
      onRetourAccueil={handleRetourAccueil}
    />
  )
}

export default App