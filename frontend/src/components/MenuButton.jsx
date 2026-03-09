import React, { useState, useRef, useEffect } from 'react'

function MenuButton({ items, onSelect }) {
  const [isOpen, setIsOpen] = useState(false)
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const ref = useRef(null)

  // Fermer en cliquant dehors
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>

      {/* Bouton hamburger */}
      <button
        onClick={() => setIsOpen(o => !o)}
        style={{
          width: '42px',
          height: '42px',
          backgroundColor: isOpen ? '#1f1f1f' : '#111111',
          border: '1px solid #333',
          borderRadius: '8px',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '5px',
          transition: 'all 0.2s ease',
          boxShadow: isOpen ? '0 0 0 2px #3b82f6' : 'none'
        }}
      >
        {[0, 1, 2].map(i => (
          <span key={i} style={{
            display: 'block',
            width: isOpen ? (i === 1 ? '0px' : '18px') : '18px',
            height: '2px',
            backgroundColor: '#e5e7eb',
            borderRadius: '2px',
            transition: 'all 0.2s ease',
            transform: isOpen
              ? i === 0 ? 'rotate(45deg) translate(5px, 5px)'
              : i === 2 ? 'rotate(-45deg) translate(5px, -5px)'
              : 'none'
              : 'none',
            opacity: isOpen && i === 1 ? 0 : 1
          }} />
        ))}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 8px)',
          right: 0,
          minWidth: '200px',
          backgroundColor: '#0f0f0f',
          border: '1px solid #222',
          borderRadius: '12px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
          overflow: 'hidden',
          animation: 'menuFadeIn 0.15s ease-out',
          zIndex: 999
        }}>
          {items.map((item, i) => (
            <button
              key={i}
              onClick={() => { onSelect(item); setIsOpen(false) }}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
              style={{
                width: '100%',
                padding: '11px 16px',
                backgroundColor: hoveredIndex === i ? item.hoverColor || '#1d4ed8' : 'transparent',
                border: 'none',
                borderBottom: i < items.length - 1 ? '1px solid #1a1a1a' : 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '14px',
                color: hoveredIndex === i ? '#ffffff' : '#d1d5db',
                fontWeight: hoveredIndex === i ? '600' : '400',
                textAlign: 'left',
                transition: 'all 0.15s ease'
              }}
            >
              {item.icon && <span style={{ fontSize: '16px' }}>{item.icon}</span>}
              {item.label}
            </button>
          ))}
        </div>
      )}

      <style>{`
        @keyframes menuFadeIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }
      `}</style>
    </div>
  )
}

export default MenuButton