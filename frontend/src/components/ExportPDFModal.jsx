import React, { useState, useEffect } from 'react';
import { API_URL } from '../config';
import { sortEcolesPourAffichage } from '../utils/ecolesDisplayOrder';

/* ─── Design tokens (partagés avec IntervenantsModal) ───────────── */
const T = {
  bg:        '#f8f9fc',
  surface:   '#ffffff',
  border:    '#e4e8f0',
  primary:   '#3b5bdb',
  primaryHov:'#2f4ac5',
  success:   '#2f9e44',
  text:      '#1a1d23',
  muted:     '#6b7280',
  subtle:    '#9ca3af',
  badge:     '#eef2ff',
  badgeText: '#3b5bdb',
  radius:    '14px',
  radiusSm:  '8px',
  shadow:    '0 2px 12px rgba(0,0,0,0.08)',
  shadowMd:  '0 8px 40px rgba(0,0,0,0.14)',
};

/* ─── Icons ─────────────────────────────────────────────────────── */
const IconFile = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
  </svg>
);
const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);
const IconDownload = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
);
const IconSchool = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);
const IconUsers = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const IconClock = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </svg>
);
const IconCheckAll = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

/* ─── Reusable Button ────────────────────────────────────────────── */
const Btn = ({ onClick, variant = 'primary', disabled, children, title }) => {
  const [hov, setHov] = useState(false);
  const styles = {
    primary:   { bg: hov ? T.primaryHov : T.primary, color: '#fff', border: 'none' },
    success:   { bg: hov ? '#276e39' : T.success,    color: '#fff', border: 'none' },
    secondary: { bg: hov ? '#eef2ff' : '#f4f6fb',    color: T.text, border: `1px solid ${T.border}` },
    ghost:     { bg: hov ? '#f1f3f9' : 'transparent', color: T.muted, border: '1px solid transparent' },
  };
  const s = styles[variant] || styles.primary;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
        padding: '8px 16px', borderRadius: T.radiusSm,
        fontSize: 13, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s', opacity: disabled ? 0.5 : 1,
        background: s.bg, color: s.color, border: s.border,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        whiteSpace: 'nowrap',
      }}
    >{children}</button>
  );
};

/* ─── School Card ────────────────────────────────────────────────── */
const EcoleCard = ({ ecole, isSelected, onToggle }) => {
  const [hov, setHov] = useState(false);
  const color = ecole.couleur || T.primary;
  const colorAlpha = color + '22';
  const colorAlphaLight = color + '12';

  return (
    <div
      className="ep-card"
      onClick={onToggle}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: '#fff',
        border: `1.5px solid ${isSelected ? color : T.border}`,
        borderRadius: T.radius,
        padding: '16px',
        cursor: 'pointer',
        boxShadow: isSelected
          ? `0 0 0 3px ${color}22, ${T.shadow}`
          : hov ? `0 4px 18px rgba(0,0,0,0.10)` : T.shadow,
        transition: 'all 0.15s',
        position: 'relative',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* Colored top accent bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 3,
        background: color, borderRadius: `${T.radius} ${T.radius} 0 0`,
        opacity: isSelected ? 1 : 0.4,
        transition: 'opacity 0.15s',
      }}/>

      {/* Header row: color dot + name + checkbox */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 12, marginTop: 4 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10, flexShrink: 0,
          background: colorAlpha, display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: color,
        }}>
          <IconSchool />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 14, fontWeight: 700, color: T.text,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {ecole.nom}
          </div>
          {ecole.horaire && ecole.horaire !== 'Non défini' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <span style={{ color: T.subtle }}><IconClock /></span>
              <span style={{ fontSize: 11, color: T.subtle }}>{ecole.horaire}</span>
            </div>
          )}
        </div>

        {/* Checkbox */}
        <div style={{
          width: 20, height: 20, borderRadius: 6, flexShrink: 0, marginTop: 2,
          border: `2px solid ${isSelected ? color : T.border}`,
          background: isSelected ? color : 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'all 0.15s',
          boxShadow: isSelected ? `0 2px 6px ${color}44` : 'none',
        }}>
          {isSelected && (
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="2,6 5,9 10,3"/>
            </svg>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 5,
          background: colorAlphaLight, borderRadius: 20,
          padding: '4px 10px', flex: 1,
          border: `1px solid ${color}28`,
        }}>
          <span style={{ color }}><IconSchool /></span>
          <span style={{ fontSize: 12, fontWeight: 700, color }}>
            {ecole.total_classes ?? 0}
          </span>
          <span style={{ fontSize: 11, color: T.muted, marginLeft: 1 }}>
            classe{(ecole.total_classes ?? 0) !== 1 ? 's' : ''}
          </span>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 5,
          background: '#f8f9fc', borderRadius: 20,
          padding: '4px 10px', flex: 1,
          border: `1px solid ${T.border}`,
        }}>
          <span style={{ color: T.subtle }}><IconUsers /></span>
          <span style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>
            {ecole.total_eleves ?? 0}
          </span>
          <span style={{ fontSize: 11, color: T.subtle, marginLeft: 1 }}>élève{(ecole.total_eleves ?? 0) !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* Class pills */}
      {ecole.classes && ecole.classes.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
          {ecole.classes.map(cl => (
            <span key={cl.id} style={{
              fontSize: 11, fontWeight: 600,
              background: colorAlpha, color,
              borderRadius: 20, padding: '2px 8px',
              border: `1px solid ${color}30`,
            }}>
              {cl.nom_salle}{cl.niveau ? ` · ${cl.niveau}` : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/* ─── Main component ─────────────────────────────────────────────── */
export default function ExportPDFModal({ isOpen, onClose, semaineId, semaineNom }) {
  const [ecoles, setEcoles]               = useState([]);
  const [selectedCles, setSelectedCles]   = useState([]);
  const [loading, setLoading]             = useState(false);
  const [isGenerating, setIsGenerating]   = useState(false);
  const [showNoClassesPopup, setShowNoClassesPopup] = useState(false);

  useEffect(() => {
    if (isOpen && semaineId) {
      setLoading(true);
      fetch(`${API_URL}/semaines/${semaineId}/ecoles`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            const ordered = sortEcolesPourAffichage(data);
            setEcoles(ordered);
            setSelectedCles(ordered.map(e => e.cle));
          }
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, semaineId]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedCles([]);
      setEcoles([]);
      setShowNoClassesPopup(false);
    }
  }, [isOpen]);

  const toggleEcole = (cle) => {
    setSelectedCles(prev =>
      prev.includes(cle) ? prev.filter(c => c !== cle) : [...prev, cle]
    );
  };

  const toggleAll = () => {
    setSelectedCles(prev =>
      prev.length === ecoles.length ? [] : ecoles.map(e => e.cle)
    );
  };

  const totalClassesSelected = ecoles
    .filter(e => selectedCles.includes(e.cle))
    .reduce((acc, e) => acc + (e.total_classes ?? 0), 0);

  const handleGenerate = async () => {
    if (selectedCles.length === 0) return;
    if (totalClassesSelected === 0) {
      setShowNoClassesPopup(true);
      return;
    }
    setIsGenerating(true);
    
    try {
      const response = await fetch(`${API_URL}/generate-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          semaine_id: semaineId, 
          ecole_cles: selectedCles 
        }),
      });

      if (response.ok) {
        // On récupère les données binaires du PDF
        const blob = await response.blob();
        
        // On crée un lien invisible pour déclencher le téléchargement
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        
        // Nom du fichier qui apparaîtra lors du téléchargement
        const fileName = `Listes_${semaineNom.replace(/\s+/g, '_')}.pdf`;
        link.setAttribute('download', fileName);
        
        document.body.appendChild(link);
        link.click();
        
        // Nettoyage
        link.parentNode.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        onClose(); // On ferme la modale après le succès
      } else {
        let message = "Erreur lors de la génération du PDF";
        try {
          const err = await response.json();
          if (err?.detail) message = err.detail;
        } catch { /* ignore */ }
        alert(message);
      }
    } catch (err) {
      console.error("Erreur réseau :", err);
      alert("Impossible de contacter le serveur.");
    } finally {
      setIsGenerating(false);
    }
  };

  if (!isOpen) return null;

  const allSelected = selectedCles.length === ecoles.length && ecoles.length > 0;
  const totalClasses = totalClassesSelected;
  const totalEleves = ecoles
    .filter(e => selectedCles.includes(e.cle))
    .reduce((acc, e) => acc + (e.total_eleves ?? 0), 0);

  return (
    <>
      <style>{`
        @keyframes ep-backdropIn { from{opacity:0} to{opacity:1} }
        @keyframes ep-modalIn    { from{opacity:0} to{opacity:1} }
        .ep-card { transition: box-shadow .15s, border-color .15s; }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:99px; }
      `}</style>

      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, background: 'rgba(15,20,40,0.45)',
          backdropFilter: 'blur(6px)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'ep-backdropIn .2s ease',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        }}
      >
        {/* Modal */}
        <div
          onClick={e => e.stopPropagation()}
          style={{
            width: 620, maxWidth: '95vw', maxHeight: '88vh',
            background: T.bg, borderRadius: T.radius,
            boxShadow: T.shadowMd,
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
            animation: 'ep-modalIn .22s cubic-bezier(.25,.8,.25,1)',
          }}
        >

          {/* ── Header ── */}
          <div style={{
            background: '#fff', borderBottom: `1px solid ${T.border}`,
            padding: '16px 24px',
            display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 'auto' }}>
              <div style={{ width: 3, height: 22, background: T.primary, borderRadius: 99, flexShrink: 0 }}/>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: T.text, lineHeight: 1.2 }}>
                  Exporter les listes PDF
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.subtle, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  {semaineNom || `Semaine ${semaineId}`}
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: T.subtle, padding: 6, borderRadius: 8,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'color .15s, background .15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = '#f1f3f9'; e.currentTarget.style.color = T.text; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = T.subtle; }}
            >
              <IconClose/>
            </button>
          </div>

          {/* ── Toolbar ── */}
          <div style={{
            background: '#fff', borderBottom: `1px solid ${T.border}`,
            padding: '10px 24px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {loading ? 'Chargement…' : `${ecoles.length} école${ecoles.length !== 1 ? 's' : ''} · ${selectedCles.length} sélectionnée${selectedCles.length !== 1 ? 's' : ''}`}
            </div>
            {!loading && ecoles.length > 0 && (
              <button
                onClick={toggleAll}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 12, fontWeight: 600,
                  color: allSelected ? T.primary : T.muted,
                  padding: '4px 8px', borderRadius: 6,
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#f1f3f9'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
              >
                <IconCheckAll/>
                {allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
              </button>
            )}
          </div>

          {/* ── Content ── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 160, color: T.muted, fontSize: 14, gap: 10 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.primary} strokeWidth="2.2" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}>
                  <path d="M21 12a9 9 0 1 1-6.22-8.56"/>
                </svg>
                <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                Chargement des écoles…
              </div>
            ) : ecoles.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 160, color: T.muted, fontSize: 14, gap: 10 }}>
                <span style={{ fontSize: 36 }}>🏫</span>
                Aucune école disponible.
              </div>
            ) : (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: 12,
              }}>
                {ecoles.map(ecole => (
                  <EcoleCard
                    key={ecole.cle}
                    ecole={ecole}
                    isSelected={selectedCles.includes(ecole.cle)}
                    onToggle={() => toggleEcole(ecole.cle)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div style={{
            background: '#fff', borderTop: `1px solid ${T.border}`,
            padding: '12px 24px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
          }}>
            {/* Summary */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {selectedCles.length > 0 && !loading ? (
                <>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    background: T.badge, borderRadius: 20, padding: '4px 10px',
                  }}>
                    <span style={{ color: T.primary }}><IconSchool /></span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: T.badgeText }}>{totalClasses} classe{totalClasses !== 1 ? 's' : ''}</span>
                  </div>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    background: '#f0fdf4', borderRadius: 20, padding: '4px 10px',
                  }}>
                    <span style={{ color: T.success }}><IconUsers /></span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: T.success }}>{totalEleves} élève{totalEleves !== 1 ? 's' : ''}</span>
                  </div>
                </>
              ) : (
                <span style={{ fontSize: 12, color: T.subtle }}>
                  Sélectionnez au moins une école
                </span>
              )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 10 }}>
              <Btn variant="secondary" onClick={onClose}>Annuler</Btn>
              <Btn
                variant="primary"
                onClick={handleGenerate}
                disabled={isGenerating || selectedCles.length === 0}
              >
                <IconDownload/>
                {isGenerating ? 'Génération…' : 'Télécharger PDF'}
              </Btn>
            </div>
          </div>

        </div>
      </div>

      {/* Popup : aucune classe */}
      {showNoClassesPopup && (
        <div
          onClick={() => setShowNoClassesPopup(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(15,20,40,0.55)',
            backdropFilter: 'blur(4px)', zIndex: 1100,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'ep-backdropIn .2s ease',
          }}
        >
          <div
            role="alertdialog"
            aria-labelledby="ep-no-classes-title"
            aria-describedby="ep-no-classes-desc"
            onClick={e => e.stopPropagation()}
            style={{
              width: 400, maxWidth: '90vw',
              background: '#fff', borderRadius: T.radius,
              boxShadow: T.shadowMd, padding: '24px 26px',
            }}
          >
            <div
              id="ep-no-classes-title"
              style={{ fontSize: 16, fontWeight: 700, color: T.text, marginBottom: 10 }}
            >
              Aucune classe disponible
            </div>
            <p
              id="ep-no-classes-desc"
              style={{ fontSize: 14, color: T.muted, lineHeight: 1.55, margin: '0 0 22px 0' }}
            >
              Il faut qu&apos;au moins 1 classe soit créée pour générer les listes.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Btn variant="primary" onClick={() => setShowNoClassesPopup(false)}>
                Compris
              </Btn>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
