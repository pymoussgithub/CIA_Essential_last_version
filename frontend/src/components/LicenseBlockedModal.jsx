import { colors, fonts } from '../theme'

export default function LicenseBlockedModal({ message }) {
  const handleClose = () => {
    if (window.electron?.confirmQuit) {
      window.electron.confirmQuit()
    } else {
      window.close()
    }
  }

  const lines = (message || '').split('\n').filter(Boolean)

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 20000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: colors.pageBg,
        fontFamily: fonts.family,
      }}
    >
      <div
        role="alertdialog"
        aria-labelledby="license-blocked-title"
        aria-modal="true"
        style={{
          width: '100%',
          maxWidth: '480px',
          background: colors.cardBg,
          borderRadius: '12px',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
          padding: '28px 30px',
        }}
      >
        <div
          id="license-blocked-title"
          style={{
            fontSize: fonts.sizes.large,
            fontWeight: fonts.weights.bold,
            color: colors.warning,
            marginBottom: '16px',
          }}
        >
          Licence expirée
        </div>
        {lines.map((line, i) => (
          <p
            key={i}
            style={{
              fontSize: fonts.sizes.normal,
              color: colors.textPrimary,
              lineHeight: 1.55,
              margin: i === 0 ? '0 0 10px 0' : '0 0 10px 0',
              whiteSpace: 'pre-wrap',
            }}
          >
            {line}
          </p>
        ))}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '22px' }}>
          <button
            type="button"
            onClick={handleClose}
            style={{
              padding: '10px 22px',
              borderRadius: '8px',
              border: 'none',
              background: colors.headerBg,
              color: colors.headerText,
              fontSize: fonts.sizes.normal,
              fontWeight: fonts.weights.bold,
              fontFamily: fonts.family,
              cursor: 'pointer',
            }}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}
