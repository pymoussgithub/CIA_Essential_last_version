import { useEffect } from 'react'
import { colors, fonts } from '../theme'

export default function QuitConfirmModal({ isOpen, onCancel, onConfirm }) {
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onCancel])

  if (!isOpen) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div
        onClick={onCancel}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(15, 20, 40, 0.5)',
        }}
        aria-hidden="true"
      />
      <div
        role="alertdialog"
        aria-labelledby="quit-confirm-title"
        aria-describedby="quit-confirm-desc"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '420px',
          background: colors.cardBg,
          borderRadius: '12px',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
          padding: '24px 26px',
          fontFamily: fonts.family,
        }}
      >
        <div
          id="quit-confirm-title"
          style={{
            fontSize: fonts.sizes.large,
            fontWeight: fonts.weights.bold,
            color: colors.headerBg,
            marginBottom: '12px',
          }}
        >
          Quitter l&apos;application ?
        </div>
        <p
          id="quit-confirm-desc"
          style={{
            fontSize: fonts.sizes.normal,
            color: colors.textSecondary,
            lineHeight: 1.55,
            margin: '0 0 10px 0',
          }}
        >
          Vous êtes sur le point de fermer Cia Essentiel.
        </p>
        <p
          style={{
            fontSize: fonts.sizes.small,
            color: colors.grey,
            lineHeight: 1.5,
            margin: '0 0 22px 0',
          }}
        >
          Toutes vos données seront{' '}
          <strong style={{ color: colors.textPrimary }}>automatiquement sauvegardées</strong>{' '}
          avant la fermeture.
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: `1px solid ${colors.border}`,
              background: colors.cardBg,
              color: colors.textPrimary,
              fontSize: fonts.sizes.normal,
              fontWeight: fonts.weights.bold,
              fontFamily: fonts.family,
              cursor: 'pointer',
            }}
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: 'none',
              background: '#dc2626',
              color: colors.cardBg,
              fontSize: fonts.sizes.normal,
              fontWeight: fonts.weights.bold,
              fontFamily: fonts.family,
              cursor: 'pointer',
            }}
          >
            Quitter
          </button>
        </div>
      </div>
    </div>
  )
}
