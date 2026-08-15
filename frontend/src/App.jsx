import { useState, useEffect, useCallback } from 'react'
import { HashRouter as Router, Routes, Route, useNavigate } from 'react-router-dom'
import WelcomePage from './components/WelcomePage'
import Dashboard from './components/Dashboard'
import ElevesWindow from './components/ElevesWindow'
import FicheClasse from './pages/FicheClasse'
import QuitConfirmModal from './components/QuitConfirmModal'
import LicenseGate from './components/LicenseGate'
import { APP_REQUEST_QUIT_EVENT } from './utils/appQuit'

// Wrapper component to handle navigation
function AppContent() {
  const [selectedSemaine, setSelectedSemaine] = useState(null)
  const [quitModalOpen, setQuitModalOpen] = useState(false)
  const navigate = useNavigate()

  const openQuitModal = useCallback(() => setQuitModalOpen(true), [])
  const closeQuitModal = useCallback(() => setQuitModalOpen(false), [])

  const confirmQuit = useCallback(() => {
    setQuitModalOpen(false)
    if (window.electron?.confirmQuit) {
      window.electron.confirmQuit()
    } else {
      window.close()
    }
  }, [])

  useEffect(() => {
    const onRequestQuit = () => openQuitModal()
    window.addEventListener(APP_REQUEST_QUIT_EVENT, onRequestQuit)
    const unsubscribe = window.electron?.receive?.('request-quit-confirm', openQuitModal)
    return () => {
      window.removeEventListener(APP_REQUEST_QUIT_EVENT, onRequestQuit)
      unsubscribe?.()
    }
  }, [openQuitModal])

  const handleSemaineSelect = (semaine) => {
    setSelectedSemaine(semaine)
    navigate('/dashboard')
  }

  const handleRetourAccueil = () => {
    navigate('/')
  }

  const handleSemaineChange = (nouvelleSemaine) => {
    setSelectedSemaine(nouvelleSemaine)
  }

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={<WelcomePage onSemaineSelect={handleSemaineSelect} />}
        />
        <Route
          path="/dashboard"
          element={
            <Dashboard
              semaine={selectedSemaine}
              onSemaineChange={handleSemaineChange}
              onRetourAccueil={handleRetourAccueil}
            />
          }
        />
        <Route
          path="/eleves"
          element={<ElevesWindow />}
        />
        <Route
          path="/fiche-classe"
          element={<FicheClasse />}
        />
      </Routes>
      <QuitConfirmModal
        isOpen={quitModalOpen}
        onCancel={closeQuitModal}
        onConfirm={confirmQuit}
      />
    </>
  )
}

function App() {
  return (
    <LicenseGate>
      <Router>
        <AppContent />
      </Router>
    </LicenseGate>
  )
}

export default App