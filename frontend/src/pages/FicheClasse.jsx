import React, { useState, useEffect, useRef } from 'react'
import { API_URL } from '../config'
import { getClasseCapacityBlockInfo } from '../utils/classeCapacity'
import { sortEcolesPourAffichage } from '../utils/ecolesDisplayOrder'
import { isEcoleActiveUser, loadFiltresEcoles } from '../utils/filtresEcoles'
import FeatureComingSoonModal from '../components/FeatureComingSoonModal'

// Helper function for dynamic badge colors based on student count
const getBadgeStyle = (nb) => {
  if (nb === 0) {
    return { backgroundColor: '#fee2e2', color: '#ef4444' } // red, empty
  } else if (nb >= 1 && nb <= 5) {
    return { backgroundColor: '#fef3c7', color: '#d97706' } // orange, low
  } else {
    return { backgroundColor: '#d1fae5', color: '#059669' } // green, good
  }
}

// Helper function to get initials from name
const getInitials = (name) => {
  if (!name || name.trim() === '') return '?'
  return name.trim().substring(0, 2).toUpperCase()
}




const Btn = ({ onClick, variant = 'ghost', disabled, children, title }) => {
  const [hov, setHov] = React.useState(false);
  const styles = {
    primary:  { bg: hov ? T.primaryHov : T.primary,   color: '#fff',     border: 'none' },
    info:     { bg: hov ? '#60a5fa' : '#3b82f6', color: '#fff',     border: 'none' },
    outlinePrimary: { bg: hov ? '#eef2ff' : 'transparent', color: T.primary, border: `1px solid ${T.primary}` },
    success:  { bg: hov ? T.successHov : T.success,   color: '#fff',     border: 'none' },
    danger:   { bg: hov ? T.dangerHov  : T.dangerBg,  color: T.danger,   border: `1px solid ${T.danger}` },
    ghost:    { bg: hov ? '#f1f3f9'    : 'transparent',color: T.muted,    border: '1px solid transparent' },
    secondary:{ bg: hov ? '#eef2ff'    : '#f4f6fb',   color: T.text,     border: `1px solid ${T.border}` },
  };
  const s = styles[variant];
  return (
    <button onClick={onClick} disabled={disabled} title={title}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display:'inline-flex', alignItems:'center', gap:6,
        padding:'7px 14px', borderRadius:T.radiusSm,
        fontSize:13, fontWeight:600, cursor: disabled ? 'not-allowed' : 'pointer',
        transition:'all 0.15s', whiteSpace:'nowrap', opacity: disabled ? 0.5 : 1,
        background:s.bg, color:s.color, border:s.border,
        fontFamily:'-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
    >{children}</button>
  );
};

const T = {
  primary:'#3b5bdb', primaryHov:'#2f4ac5',
  success:'#2f9e44', successHov:'#276e39',
  danger:'#e03131', dangerBg:'#fff5f5', dangerHov:'#ffeaea',
  text:'#1a1d23', muted:'#6b7280', border:'#e4e8f0',
  badge:'#eef2ff', badgeText:'#3b5bdb',
  radiusSm:'8px',
  radius:'14px',
  shadow:'0 2px 12px rgba(0,0,0,0.08)',
};

const PillSelect = ({
  value,
  onChange,
  options,
  icon,
  label,
  direction = 'down',
  unavailable = false,
  onUnavailableClick,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [hov, setHov] = React.useState(false);
  const wrapperRef = React.useRef(null);

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [wrapperRef]);

  const selectedOptionLabel = options.find(o => o.value === value)?.label || 'Sélectionner';

  return (
    <div ref={wrapperRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={() => {
          if (unavailable) {
            onUnavailableClick?.()
            return
          }
          setIsOpen(p => !p)
        }}
        onMouseEnter={() => !unavailable && setHov(true)}
        onMouseLeave={() => setHov(false)}
        title={unavailable ? 'Bientôt disponible' : undefined}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          padding: '7px 14px', borderRadius: 20,
          fontSize: 13, fontWeight: 600, cursor: 'pointer',
          transition: 'all 0.15s', whiteSpace: 'nowrap',
          background: unavailable ? '#f4f6fb' : (hov ? '#f1f3f9' : 'white'),
          color: unavailable ? '#9ca3af' : T.text,
          border: `1px solid ${unavailable ? T.border : (hov ? T.primary : T.border)}`,
          opacity: unavailable ? 0.55 : 1,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        }}
      >
        {icon && <span style={{ color: unavailable ? '#9ca3af' : T.primary }}>{icon}</span>}
        {label && <span style={{ color: unavailable ? '#9ca3af' : T.muted }}>{label} :</span>}
        {selectedOptionLabel}
        {!unavailable && (
          <span style={{ fontSize: '10px', marginLeft: '4px', transform: `rotate(${isOpen ? 180 : 0}deg)`, transition: 'transform 0.2s' }}>▾</span>
        )}
      </button>

      {isOpen && !unavailable && (
        <div
          style={{
            position: 'absolute', 
            // Condition : si direction est 'up', on utilise bottom, sinon top
            ...(direction === 'up' 
              ? { bottom: 'calc(100% + 8px)' } 
              : { top: 'calc(100% + 8px)' }
            ),
            right: 0,
            zIndex: 100, background: 'white',
            borderRadius: 10, boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            minWidth: 160, padding: '6px 0',
            border: `1px solid ${T.border}`,
            maxHeight: '400px', overflowY: 'auto',          }}
        >
          {options.map((option) => (
            <div
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              style={{
                padding: '9px 14px', fontSize: 13, cursor: 'pointer',
                color: option.value === value ? T.primary : T.text,
                fontWeight: option.value === value ? 700 : 500,
                background: hov ? '#eef2ff' : 'transparent',
                transition: 'background 0.1s',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
              onMouseEnter={e => e.currentTarget.style.background = '#eef2ff'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              {option.label}
              {option.value === value && <span style={{ color: T.primary }}>✓</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

function FicheClasse() {
  const [classeData, setClasseData] = useState(null)
  const [eleves, setEleves] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedStudents, setSelectedStudents] = useState([])
  const [niveaux, setNiveaux] = useState([])
  const [professeurs, setProfesseurs] = useState([])
  const [animateurs, setAnimateurs] = useState([])
  const [editingSalle, setEditingSalle] = useState(false)
  const [salleInput, setSalleInput] = useState('')
  const [salleError, setSalleError] = useState(null)
  const [classePanel, setClassePanel] = useState(false)
  const [ecoles, setEcoles] = useState([])
  const [filtresEcoles, setFiltresEcoles] = useState(() => loadFiltresEcoles())
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [capacityBlockPopup, setCapacityBlockPopup] = useState(null)
  const [comingSoonFeature, setComingSoonFeature] = useState(null)

  // Read URL params - for HashRouter, params are after the hash
  const hash = window.location.hash
  const queryStart = hash.indexOf('?')
  let classeId = null
  let semaineId = null

  if (queryStart !== -1) {
    const queryString = hash.substring(queryStart + 1)
    const params = new URLSearchParams(queryString)
    classeId = params.get('classeId')
    semaineId = params.get('semaineId')
  }

  useEffect(() => {
    if (classeId && semaineId) {
      fetchClasseData()
      fetchEleves()
    }
    // Charger les niveaux
    fetch(`${API_URL}/niveaux`)
      .then(r => r.json())
      .then(d => setNiveaux(d.niveaux || []))
    // Charger les professeurs
    fetch(`${API_URL}/personnel?type=professeur&semaine_id=${semaineId}`)
      .then(r => r.json())
      .then(d => setProfesseurs(Array.isArray(d) ? d : []))
    // Charger les animateurs
    fetch(`${API_URL}/personnel?type=animateur&semaine_id=${semaineId}`)
      .then(r => r.json())
      .then(d => setAnimateurs(Array.isArray(d) ? d : []))
  }, [classeId, semaineId])

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'filtresEcoles') setFiltresEcoles(loadFiltresEcoles())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const fetchClasseData = async () => {
    try {
      const response = await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}`)
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`)
      }
      const data = await response.json()
      setClasseData(data.classe)
    } catch (error) {
      console.error('Erreur chargement classe:', error)
      setError(error.message)
    }
  }

  const fetchEleves = async () => {
    try {
      setLoading(true)
      const response = await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/eleves`)
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`)
      }
      const data = await response.json()
      setEleves(data.eleves || [])
    } catch (error) {
      console.error('Erreur chargement élèves:', error)
      setEleves([])
    } finally {
      setLoading(false)
    }
  }

  const handleStudentSelect = (studentId) => {
    setSelectedStudents(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    )
  }

  const handleClose = () => {
    window.close()
  }

  if (loading && !classeData) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#ffffff'
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: `4px solid ${T.primary}`,
          borderTop: '4px solid transparent',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <style dangerouslySetInnerHTML={{
          __html: `
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `
        }} />
      </div>
    )
  }

  if (error) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#ffffff',
        padding: '20px',
        textAlign: 'center'
      }}>
        <div>
          <h2 style={{ color: '#ef4444', marginBottom: '10px' }}>Erreur de chargement</h2>
          <p style={{ color: '#64748b' }}>{error}</p>
          <button
            onClick={handleClose}
            style={{
              marginTop: '20px',
              padding: '10px 20px',
              backgroundColor: '#64748b',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Fermer
          </button>
        </div>
      </div>
    )
  }

  const handleNiveauChange = async (code) => {
    await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/niveau`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ niveau_code: code })
    })
    setClasseData(prev => ({ ...prev, niveau: code }))
    window.electron?.send?.('refresh-dashboard')
  }
  
  const handleProfesseurChange = async (personnelIdStr) => {
    const personnel_id = personnelIdStr ? parseInt(personnelIdStr) : null
    await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/professeur`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personnel_id })
    })
    const prof = professeurs.find(p => p.id === personnel_id)
    setClasseData(prev => ({ ...prev, professeur: prof ? prof.nom : null }))
    window.electron?.send?.('refresh-dashboard')
  }

  const handleRemplacantChange = async (personnelIdStr) => {
    const personnel_id = personnelIdStr ? parseInt(personnelIdStr) : null
    await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/professeur`, {
    //await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/remplacant`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personnel_id })
    })
    const rempl = professeurs.find(p => p.id === personnel_id)
    setClasseData(prev => ({ ...prev, remplacant: rempl ? rempl.nom : null }))
    window.electron?.send?.('refresh-dashboard')
  }
  
  const handleAnimateurChange = async (personnelIdStr) => {
    const personnel_id = personnelIdStr ? parseInt(personnelIdStr) : null
    await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/animateur`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personnel_id })
    })
    const anim = animateurs.find(a => a.id === personnel_id)
    setClasseData(prev => ({ ...prev, animateur: anim ? anim.nom : null }))
    window.electron?.send?.('refresh-dashboard')
  }

  const handleSalleChange = async () => {
    const trimmed = salleInput.trim()
    if (!trimmed) {
      setSalleError('Le nom de salle ne peut pas être vide')
      return
    }
    setSalleError(null)
    try {
      const response = await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}/salle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom_salle: trimmed })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        const detail = data.detail || 'Erreur lors de la modification de la salle'
        throw new Error(typeof detail === 'string' ? detail : String(detail))
      }
      setClasseData(prev => ({ ...prev, nom_salle: data.nom_salle }))
      setEditingSalle(false)
      window.electron?.send?.('refresh-dashboard')
    } catch (err) {
      setSalleError(err.message)
    }
  }

  const handleOpenAssignModal = async () => {
    const res = await fetch(`${API_URL}/semaines/${semaineId}/ecoles`)
    const data = await res.json()
    setEcoles(sortEcolesPourAffichage(Array.isArray(data) ? data : []))
    setClassePanel(true)
  }

  const handleAssignToClasse = async (targetClasseId) => {
    const targetIsCI = targetClasseId != null && ecoles.some((ecole) =>
      (ecole.classes || []).some((c) => c.id === targetClasseId) &&
      (ecole.type_cours === 'intensif' ||
        ecole.cle === 'ECOLE_C_cours_intensif' ||
        ecole.cle === 'ECOLE_PREMIUM_cours_intensifs')
    )

    if (targetClasseId != null && selectedStudents.length > 0) {
      const pseudoEleves = selectedStudents.map((id) => ({
        id,
        classe_id: fromIsCI ? null : parseInt(classeId, 10),
        classe_ci_id: fromIsCI ? parseInt(classeId, 10) : null,
      }))
      const block = getClasseCapacityBlockInfo(ecoles, pseudoEleves, targetClasseId, selectedStudents)
      if (block) {
        setCapacityBlockPopup(block)
        return
      }
    }

    const endpoint = targetIsCI ? 'classe-ci' : 'classe'

    try {
      await Promise.all(
        selectedStudents.map(async (eleveId) => {
          const response = await fetch(`${API_URL}/eleves/${eleveId}/${endpoint}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              classe_id: targetClasseId,
              semaine_id: semaineId != null ? Number(semaineId) : null
            })
          })
          if (!response.ok) {
            const errorText = await response.text()
            let detail = errorText
            try {
              const errJson = JSON.parse(errorText)
              detail = errJson.detail || detail
            } catch { /* raw text */ }
            if (response.status === 400 && String(detail).includes('complète')) {
              setCapacityBlockPopup({
                nomSalle: '—',
                current: null,
                incoming: selectedStudents.length,
                after: null,
                max: 17,
                message: typeof detail === 'string' ? detail : String(detail),
              })
            }
            throw new Error(detail)
          }
        })
      )
      setClassePanel(false)
      setSelectedStudents([])
      fetchEleves()
      window.electron?.send?.('refresh-dashboard')
    } catch (error) {
      console.error('Erreur assignation classe:', error)
      fetchEleves()
    }
  }

  const handleDeleteClasse = async () => {
    await fetch(`${API_URL}/semaines/${semaineId}/classes/${classeId}`, {
      method: 'DELETE'
    })
    window.electron?.send?.('refresh-dashboard')
    window.close()
  }

  const fromIsCI =
    classeData?.ecole_cle === 'ECOLE_C_cours_intensif' ||
    classeData?.ecole_cle === 'ECOLE_PREMIUM_cours_intensifs'

  const isEcoleAssignable = (ecole) => {
    if (!isEcoleActiveUser(filtresEcoles, ecole.cle)) return false
    const isCI =
      ecole.cle === 'ECOLE_C_cours_intensif' ||
      ecole.cle === 'ECOLE_PREMIUM_cours_intensifs'
    if (fromIsCI) return isCI
    return !isCI
  }

  const handleRemoveEleves = async () => {
    const isCI = fromIsCI
    const endpoint = isCI ? 'classe-ci' : 'classe'
    await Promise.all(
      selectedStudents.map(eleveId =>
        fetch(`${API_URL}/eleves/${eleveId}/${endpoint}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            classe_id: null,
            semaine_id: semaineId != null ? Number(semaineId) : null
          })
        })
      )
    )
    setSelectedStudents([])
    fetchEleves()
    window.electron?.send?.('refresh-dashboard')
  }

  return (
    <div style={{
      height: '100vh',
      backgroundColor: '#ffffff',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* HEADER */}
      <div style={{
        height: '80px',
        backgroundColor: '#f8fafc',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px'
      }}>
        {/* Left: School + Room info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{
            backgroundColor: classeData?.couleur || '#64748b',
            color: 'white',
            padding: '8px 16px',
            borderRadius: '20px',
            fontSize: '14px',
            fontWeight: 600
          }}>
            École : {classeData?.nom || '—'}
          </div>
          <span style={{ color: '#64748b', fontSize: '16px' }}>—</span>
          <span style={{ fontSize: '18px', fontWeight: 700, color: '#1e293b' }}>
            Salle : {classeData?.nom_salle || '—'}
          </span>
{editingSalle ? (
  <>
    <input
      value={salleInput}
      onChange={e => setSalleInput(e.target.value)}
      onKeyDown={e => e.key === 'Enter' && handleSalleChange()}
      autoFocus
      style={{
        padding: '6px 10px', borderRadius: T.radiusSm,
        border: `1px solid ${salleError ? T.danger : T.primary}`, fontSize: 14, width: 120
      }}
    />
    <Btn variant="success" onClick={handleSalleChange}>✓</Btn>
    <Btn variant="ghost" onClick={() => { setEditingSalle(false); setSalleError(null) }}>✕</Btn>
    {salleError && (
      <span style={{ fontSize: 12, color: T.danger, maxWidth: 220 }}>⚠️ {salleError}</span>
    )}
  </>
) : (
  <Btn variant="secondary" onClick={() => { setSalleInput(classeData?.nom_salle || ''); setSalleError(null); setEditingSalle(true) }}>
    Modifier Salle
  </Btn>
)}
        </div>

        {/* Right: Level and Teacher dropdowns */}
        <div style={{ display: 'flex', gap: '16px' }}>
          <PillSelect
            value={classeData?.niveau || ''}
            onChange={handleNiveauChange}
            options={niveaux.map(n => ({ value: n.code, label: n.code }))}
            icon="🎓"
            label="Niveau"
          />

          <PillSelect
            label="Professeur"
            icon="👤"
            options={[
              { value: '', label: 'Non assigné' },
              ...professeurs.map(p => ({
                value: p.id.toString(),
                label: p.nom
              }))
            ]}
            value={
              professeurs.find(p => p.nom === classeData?.professeur)?.id?.toString() || ''
            }
            onChange={handleProfesseurChange}
          />
          

{(classeData?.ecole_cle === 'ecole_a' || classeData?.ecole_cle === 'ecole_b') && (
            <PillSelect
              label="Animateur"
              icon="🧑‍🏫"
              options={[
                { value: '', label: 'Non assigné' },
                ...animateurs.map(a => ({
                  value: a.id.toString(),
                  label: a.nom
                }))
              ]}
              value={
                animateurs.find(a => a.nom === classeData?.animateur)?.id?.toString() || ''
              }
              onChange={handleAnimateurChange}
            />
          )}
        </div>
      </div>

      {/* BODY */}
      <div style={{
        flex: 1,
        backgroundColor: '#f0f4ff',
        padding: '24px',
        overflowY: 'auto'
      }}>
        {/* Top section with student count and actions */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px'
        }}>
          {/* Left: Student count label and badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: '#374151',
              margin: 0
            }}>
              LISTE DES ÉLÈVES
            </h3>
            <span style={{
              ...getBadgeStyle(eleves.length),
              borderRadius: '16px',
              padding: '6px 12px',
              fontSize: '14px',
              fontWeight: 600
            }}>
              {eleves.length}/15 élèves
            </span>
          </div>

          {/* Right: Action buttons */}
          <div style={{ display: 'flex', gap: '12px' }}>
<Btn
  variant="outlinePrimary"
  disabled={selectedStudents.length === 0}
  onClick={handleOpenAssignModal}
>
  ➕ Assigner à une nouvelle classe
</Btn>
          <Btn variant="danger" disabled={selectedStudents.length === 0} onClick={handleRemoveEleves}>
            🗑️ Retirer {selectedStudents.length > 1 ? `les ${selectedStudents.length} élèves` : "l'élève"}
          </Btn>
          </div>
        </div>

        {/* Student grid */}
        {loading ? (
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            padding: '60px'
          }}>
            <div style={{
              width: '32px',
              height: '32px',
              border: `3px solid ${T.primary}`,
              borderTop: '3px solid transparent',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: '16px'
          }}>
            {eleves.map((eleve) => {
              const isSelected = selectedStudents.includes(eleve.id)
              return (
                <div
                  key={eleve.id}
                  style={{
                    backgroundColor: 'white',
                    border: `2px solid ${isSelected ? '#3b82f6' : '#e5e7eb'}`,
                    borderRadius: '8px',
                    padding: '16px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    textAlign: 'center'
                  }}
                  onClick={() => handleStudentSelect(eleve.id)}
                >

                  {/* Student name */}
                  <div style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#1e293b',
                    textTransform: 'uppercase',
                    marginBottom: '8px',
                    letterSpacing: '0.5px'
                  }}>
                    {eleve.nom} {eleve.prenom}
                  </div>

                  {/* Level badge */}
                  <div style={{
                    display: 'inline-block',
                    backgroundColor: '#f3f4f6',
                    color: '#6b7280',
                    padding: '4px 8px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: 500
                  }}>
                    {eleve.niveau || '—'}
                  </div>
                </div>
              )
            })}

            {/* Empty slots */}
            {Array.from({ length: Math.max(0, 15 - eleves.length) }, (_, i) => (
              <div
                key={`empty-${i}`}
                style={{
                  backgroundColor: '#f9fafb',
                  border: '2px dashed #d1d5db',
                  borderRadius: '8px',
                  padding: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#9ca3af',
                  fontSize: '24px'
                }}
              >
                +
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FOOTER */}
      <div style={{
        height: '70px',
        backgroundColor: 'white',
        borderTop: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px'
      }}>
        <Btn variant="danger" onClick={() => setShowDeleteConfirm(true)}>
        🗑️ Supprimer la classe
        </Btn>

        <PillSelect
          direction="up"
          label="Remplaçant"
          icon="🔄"
          unavailable
          onUnavailableClick={() => setComingSoonFeature('Remplaçant')}
          options={[
            { value: '', label: 'Aucun remplaçant' },
            ...professeurs.map(p => ({
              value: p.id.toString(),
              label: p.nom
            }))
          ]}
          value={
            professeurs.find(p => p.nom === classeData?.remplacant)?.id?.toString() || ''
          }
          onChange={handleRemplacantChange}
        />

        <Btn variant="secondary" onClick={handleClose}>
          Fermer la fiche
        </Btn>
      </div>

      {classePanel && (
        <div style={{
          position: 'fixed', top: 0, right: 0,
          width: 'calc(100vw - 180px)', height: '100vh',
          backgroundColor: 'white',
          boxShadow: '-4px 0 6px -1px rgba(0,0,0,0.1)',
          zIndex: 200, display: 'flex', flexDirection: 'column', overflowY: 'auto'
        }}>
          {/* Header */}
          <div style={{ padding: '12px', borderBottom: '1px solid #e5e7eb' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                onClick={() => setClassePanel(false)}
                style={{ padding: '6px 12px', border: 'none', borderRadius: '6px', backgroundColor: '#f3f4f6', color: '#6b7280', fontSize: '13px', cursor: 'pointer' }}
                onMouseEnter={e => e.target.style.backgroundColor = '#e5e7eb'}
                onMouseLeave={e => e.target.style.backgroundColor = '#f3f4f6'}
              >
                ← Retour
              </button>
              <button
                onClick={async () => {
                  const res = await fetch(`${API_URL}/semaines/${semaineId}/ecoles`)
                  const data = await res.json()
                  setEcoles(sortEcolesPourAffichage(Array.isArray(data) ? data : []))
                }}
                style={{ padding: '6px 14px', fontSize: '13px', fontWeight: 600, border: '1px solid #bfdbfe', borderRadius: '6px', backgroundColor: '#eff6ff', color: '#2563eb', cursor: 'pointer' }}
              >
                ↻ Actualiser
              </button>
            </div>
          </div>

          {/* Ecoles list */}
          <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {ecoles
              .filter(isEcoleAssignable)
              .map(ecole => (
                <div key={ecole.cle} style={{ border: `2px solid ${ecole.couleur}`, borderRadius: '10px', backgroundColor: '#ffffff' }}>

                  {/* Ecole header */}
                  <div style={{ padding: '12px 16px', position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ color: ecole.couleur, fontWeight: 700, fontSize: '14px' }}>🏫 {ecole.nom}</div>
                      <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>⏰ {ecole.horaire}</div>
                    </div>
                    <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', color: ecole.couleur, fontSize: '12px', fontWeight: 600 }}>
                      👥 {ecole.total_eleves} élèves • 🏛 {ecole.total_classes} classes
                    </div>
                  </div>

                  {/* Classes grid */}
                  <div style={{ backgroundColor: `${ecole.couleur}08`, borderTop: `1px solid ${ecole.couleur}20`, padding: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(!ecole.classes || ecole.classes.length === 0) ? (
                      <div style={{ width: '100%', padding: '16px', textAlign: 'center', color: '#9ca3af', fontStyle: 'italic', fontSize: '14px' }}>
                        Aucune classe pour cet horaire
                      </div>
                    ) : (
                      ecole.classes.filter(c => c.id !== parseInt(classeId)).map(classe => (
                        <div
                          key={classe.id}
                          onClick={() => handleAssignToClasse(classe.id)}
                          onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8faff'}
                          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'white'}
                          style={{ backgroundColor: 'white', border: `1px solid ${ecole.couleur}30`, borderRadius: '8px', padding: '7px 10px', minWidth: '120px', flex: '0 0 auto', cursor: 'pointer' }}
                        >
                          {/* Salle + badge */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <span style={{ color: ecole.couleur, fontSize: '15px', fontWeight: 700 }}>{classe.nom_salle}</span>
                            <span style={{ ...getBadgeStyle(classe.nb_eleves), borderRadius: '12px', padding: '1px 6px', fontSize: '10px', fontWeight: 700 }}>
                              {classe.nb_eleves} élèves
                            </span>
                          </div>
                          {/* Niveau */}
                          <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '6px' }}>
                            🎓 {classe.niveau || 'Non spécifié'}
                          </div>
                          {/* Professeur */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#e0e7ff', color: '#4338ca', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 700 }}>
                              {getInitials(classe.professeur)}
                            </span>
                            <span style={{ fontSize: '10px', color: '#374151' }}>{classe.professeur || '—'}</span>
                          </div>
                          {/* Animateur */}
                          {(ecole.cle === 'ecole_a' || ecole.cle === 'ecole_b') && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                              <span style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#fce7f3', color: '#be185d', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 700 }}>
                                {getInitials(classe.animateur)}
                              </span>
                              <span style={{ fontSize: '10px', color: '#374151' }}>{classe.animateur || '—'}</span>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}

            {/* Effacer classe */}
            <button
              onClick={() => handleAssignToClasse(null)}
              style={{ width: '100%', padding: '10px', border: 'none', borderRadius: '10px', backgroundColor: '#1e293b', color: 'white', fontSize: '12px', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.05em' }}
            >
              EFFACER CLASSE
            </button>
          </div>
        </div>
      )}
      {capacityBlockPopup && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 400,
            backgroundColor: 'rgba(0,0,0,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          onClick={() => setCapacityBlockPopup(null)}
        >
          <div
            style={{
              background: 'white', borderRadius: 16, padding: '28px',
              width: 'min(440px, 94vw)', boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 700, color: T.danger }}>
              Classe complète
            </h2>
            <p style={{ margin: '0 0 20px', fontSize: 14, color: T.muted, lineHeight: 1.6 }}>
              Impossible d&apos;assigner {capacityBlockPopup.incoming} élève{capacityBlockPopup.incoming > 1 ? 's' : ''} à la salle{' '}
              <strong>{capacityBlockPopup.nomSalle}</strong> : la classe compterait{' '}
              <strong>{capacityBlockPopup.after}</strong> élève{capacityBlockPopup.after > 1 ? 's' : ''} (maximum{' '}
              <strong>{capacityBlockPopup.max}</strong> pour l&apos;export PDF des listes).
            </p>
            {capacityBlockPopup.current != null && (
              <p style={{ margin: '0 0 16px', fontSize: 13, color: T.muted }}>
                Effectif actuel : {capacityBlockPopup.current} élève{capacityBlockPopup.current > 1 ? 's' : ''}.
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Btn variant="primary" onClick={() => setCapacityBlockPopup(null)}>OK</Btn>
            </div>
          </div>
        </div>
      )}
      <FeatureComingSoonModal
        isOpen={!!comingSoonFeature}
        featureName={comingSoonFeature}
        onClose={() => setComingSoonFeature(null)}
      />

      {showDeleteConfirm && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 300,
          backgroundColor: 'rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{
            background: 'white', borderRadius: 16, padding: '32px',
            width: 420, boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            display: 'flex', flexDirection: 'column', gap: 20
          }}>
            {/* Titre */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 28 }}>⚠️</span>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: T.text }}>
                Supprimer la classe ?
              </h2>
            </div>

            {/* Corps */}
            <p style={{ margin: 0, fontSize: 14, color: T.muted, lineHeight: 1.6 }}>
              Cette action est <strong style={{ color: T.danger }}>irréversible</strong>. En supprimant la classe <strong>"{classeData?.nom_salle}"</strong> :
            </p>
            <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, color: T.muted, lineHeight: 2 }}>
              <li>Les <strong>{eleves.length} élève{eleves.length > 1 ? 's' : ''}</strong> seront sans classe assignée</li>
              <li>Le professeur et l'animateur seront désassignés</li>
            </ul>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <Btn variant="secondary" onClick={() => setShowDeleteConfirm(false)}>
                Annuler
              </Btn>
              <Btn variant="danger" onClick={handleDeleteClasse}>
                🗑️ Oui, supprimer
              </Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default FicheClasse
