/**
 * Période de licence — garder aligné avec backend/license_check.py et electron/main.cjs
 * (mois JavaScript 0-indexés : 5 = juin, 9 = octobre).
 */
export const LICENSE_START = new Date(2026, 5, 1, 0, 0, 0, 0)
export const LICENSE_END = new Date(2026, 9, 1, 23, 59, 59, 999)

function formatDate(d) {
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}

export function isLicenseValidLocally() {
  const now = new Date()
  return now >= LICENSE_START && now <= LICENSE_END
}

export function getLicenseBlockedMessage() {
  return (
    'La licence de ce logiciel a expiré ou n\'est pas encore active.\n\n' +
    `Période autorisée : du ${formatDate(LICENSE_START)} au ${formatDate(LICENSE_END)}.`
  )
}
