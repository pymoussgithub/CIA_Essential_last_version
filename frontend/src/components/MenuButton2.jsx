import React, { useState, useRef, useEffect } from 'react'

/**
 * MenuDropdown — Panel latéral moderne
 * • Slide depuis la droite
 * • Header avec titre et bouton de fermeture
 * • Overlay sombre derrière
 * • Items avec icônes, hover bleu, badges
 *
 * Props:
 *   items  : [{ label, icon, hoverColor, onClick, badge? }]
 *   align  : 'right' | 'left'  (défaut: 'right')
 *   stats  : objet stats pour les badges dynamiques
 */
function MenuDropdown({ items = [], align = 'right', stats }) {
  const [isOpen, setIsOpen]        = useState(false)
  const [hoveredIndex, setHovered] = useState(null)
  const ref = useRef(null)

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setIsOpen(false)
        setHovered(null)
      }
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const handleSelect = (item) => {
    setIsOpen(false)
    setHovered(null)
    if (item.onClick) item.onClick()
  }

  return (
    <>
      {/* ── Overlay sombre ── */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.2)',
            zIndex: 9998,
          }}
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* ── Bouton MENU ── */}
      <button
        onClick={() => setIsOpen(o => !o)}
        title="Menu"
        style={{
          backgroundColor: '#374151',
          color: '#ffffff',
          border: 'none',
          borderRadius: '8px',
          padding: '8px',
          fontSize: '16px',
          cursor: 'pointer',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          width: '32px',
          height: '32px'
        }}
        onMouseEnter={e => {
          e.currentTarget.style.backgroundColor = '#4b5563'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.backgroundColor = '#374151'
        }}
      >
        ☰
      </button>

      {/* ── Panel latéral ── */}
      <div style={{
        position: 'fixed',
        top: 0,
        right: 0,
        height: '100vh',
        width: '280px',
        backgroundColor: '#ffffff',
        boxShadow: '-8px 0 32px rgba(0,0,0,0.12)',
        zIndex: 9999,
        transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.3s cubic-bezier(0.16,1,0.3,1)',
        display: 'flex',
        flexDirection: 'column',
      }}>

        {/* Header */}
        <div style={{
          padding: '20px',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <h3 style={{
            margin: 0,
            fontSize: '18px',
            fontWeight: '600',
            color: '#111827',
            textTransform: 'uppercase',
            letterSpacing: '0.025em',
          }}>
            Menu
          </h3>
          <button
            onClick={() => setIsOpen(false)}
            style={{
              backgroundColor: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '8px',
              borderRadius: '6px',
              color: '#6b7280',
              fontSize: '20px',
              lineHeight: 1,
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f3f4f6'
              e.currentTarget.style.color = '#374151'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent'
              e.currentTarget.style.color = '#6b7280'
            }}
          >
            ✕
          </button>
        </div>

        {/* Liste des items */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          {items.map((item, i) => {
            const isHovered = hoveredIndex === i
            const isFirstItem = i === 0

            return (
              <div
                key={i}
                style={{
                  position: 'relative',
                  width: '100%',
                }}
              >
                <button
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                  style={{
                    width: '100%',
                    padding: '14px 20px',
                    backgroundColor: isHovered ? (item.destructive ? '#dc2626' : '#3b82f6') : 'transparent',
                    border: 'none',
                    borderBottom: i < items.length - 1 ? '1px solid #f3f4f6' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    fontSize: '14px',
                    color: isHovered ? '#ffffff' : (item.destructive ? '#dc2626' : '#374151'),
                    fontWeight: isHovered ? '600' : '400',
                    textAlign: 'left',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {/* Icône */}
                  {item.icon && (
                    <span style={{
                      fontSize: '18px',
                      opacity: isHovered ? 1 : 0.7,
                      transition: 'opacity 0.15s ease',
                      minWidth: '24px',
                      textAlign: 'center',
                    }}>
                      {item.icon}
                    </span>
                  )}

                  {/* Label */}
                  <span style={{ flex: 1 }}>{item.label}</span>

                  {/* Espace réservé pour le badge/bouton MATRIX */}
                  <div style={{
                    width: isFirstItem ? '70px' : '24px',
                    height: '24px',
                    flexShrink: 0
                  }} />
                </button>

                {/* Bouton MATRIX positionné absolument pour le premier item */}
                {isFirstItem && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '50%',
                      right: '20px',
                      transform: 'translateY(-50%)',
                      zIndex: 1,
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: stats?.total_eleves === 0 ? '#dc2626' : '#15803d',
                        color: 'white',
                        border: 'none',
                        borderRadius: '50px',
                        padding: '4px 10px',
                        fontSize: '11px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                        pointerEvents: 'none', // Désactive les interactions car c'est juste un indicateur
                      }}
                    >
                      <span style={{
                        color: stats?.total_eleves === 0 ? '#fca5a5' : '#86efac',
                        fontSize: '12px'
                      }}>●</span>
                      MATRIX
                    </div>
                  </div>
                )}

                {/* Badge pour les autres items */}
                {!isFirstItem && item.badge != null && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '50%',
                      right: '20px',
                      transform: 'translateY(-50%)',
                      zIndex: 1,
                    }}
                  >
                    <span style={{
                      minWidth: '24px',
                      height: '22px',
                      padding: '0 8px',
                      backgroundColor: isHovered ? 'rgba(255,255,255,0.2)' : '#f3f4f6',
                      border: `1px solid ${isHovered ? 'rgba(255,255,255,0.3)' : '#e5e7eb'}`,
                      borderRadius: '11px',
                      fontSize: '12px',
                      fontWeight: '600',
                      color: isHovered ? '#ffffff' : '#6b7280',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.15s ease',
                    }}>
                      {item.badge}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

export default MenuDropdown