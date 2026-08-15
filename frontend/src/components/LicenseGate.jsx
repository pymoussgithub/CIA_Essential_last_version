import { useEffect, useState } from 'react'
import { API_URL } from '../config'
import { getLicenseBlockedMessage, isLicenseValidLocally } from '../config/license'
import LicenseBlockedModal from './LicenseBlockedModal'

export default function LicenseGate({ children }) {
  const [blockedMessage, setBlockedMessage] = useState(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function checkLicense() {
      if (!isLicenseValidLocally()) {
        if (!cancelled) {
          setBlockedMessage(getLicenseBlockedMessage())
          setChecking(false)
        }
        return
      }

      try {
        const res = await fetch(`${API_URL}/license/status`)
        if (res.ok) {
          const data = await res.json()
          if (!data.valid && !cancelled) {
            setBlockedMessage(data.message || getLicenseBlockedMessage())
          }
        }
      } catch {
        // Backend indisponible : la vérification locale suffit.
      } finally {
        if (!cancelled) setChecking(false)
      }
    }

    checkLicense()
    return () => {
      cancelled = true
    }
  }, [])

  if (checking) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#f0f4ff',
        }}
        aria-busy="true"
        aria-label="Vérification de la licence"
      />
    )
  }

  if (blockedMessage) {
    return <LicenseBlockedModal message={blockedMessage} />
  }

  return children
}
