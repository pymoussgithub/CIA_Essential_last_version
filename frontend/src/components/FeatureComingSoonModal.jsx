const T = {
  text: '#1a1d23',
  muted: '#6b7280',
  primary: '#3b5bdb',
  border: '#e4e8f0',
  radius: '14px',
}

export default function FeatureComingSoonModal({ isOpen, onClose, featureName }) {
  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fonctionnalité à venir"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10003,
        backgroundColor: 'rgba(15, 20, 40, 0.45)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 420,
          maxWidth: '96vw',
          background: '#fff',
          borderRadius: T.radius,
          padding: '28px 32px',
          boxShadow: '0 8px 40px rgba(0,0,0,0.14)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <span style={{ fontSize: 28 }} aria-hidden>🚧</span>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: T.text }}>
            {featureName ? `${featureName} — bientôt disponible` : 'Bientôt disponible'}
          </h2>
        </div>
        <p style={{ margin: 0, fontSize: 14, color: T.muted, lineHeight: 1.6 }}>
          Cette fonctionnalité n&apos;a pas encore été implémentée. Elle sera disponible dans une version future.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 18px',
              borderRadius: 8,
              border: 'none',
              background: T.primary,
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  )
}
