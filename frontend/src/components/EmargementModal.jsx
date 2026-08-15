import React, { useState, useEffect, useCallback } from 'react';
import { API_URL } from '../config';

/* ─── Design tokens ──────────────────────────────────────────────── */
const T = {
  bg:         '#f8f9fc',
  surface:    '#ffffff',
  border:     '#e4e8f0',
  primary:    '#3b5bdb',
  primaryHov: '#2f4ac5',
  text:       '#1a1d23',
  muted:      '#6b7280',
  subtle:     '#9ca3af',
  badge:      '#eef2ff',
  badgeText:  '#3b5bdb',
  radius:     '14px',
  radiusSm:   '8px',
  shadowMd:   '0 8px 40px rgba(0,0,0,0.14)',
};

const JOURS     = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'];
const JOURS_SHORT = { lundi: 'Lun', mardi: 'Mar', mercredi: 'Mer', jeudi: 'Jeu', vendredi: 'Ven' };

/* ─── Helpers ────────────────────────────────────────────────────── */
const fmtHeures = (h) => {
  if (h === null || h === undefined) return null;
  if (h === 4.0) return '4h/j';
  if (h === 3.2) return '3h12/j';
  return `${h}h/j`;
};

const getSchoolBadges = (classes) => {
  const seen = new Set();
  const badges = [];
  const hasAB = classes.some(c => c.ecole_cle === 'ecole_a' || c.ecole_cle === 'ecole_b');
  if (hasAB) {
    badges.push({ label: 'A + B', color: '#3b82f6', bg: '#dbeafe' });
    seen.add('ecole_a');
    seen.add('ecole_b');
  }
  classes.forEach(cl => {
    if (!seen.has(cl.ecole_cle)) {
      seen.add(cl.ecole_cle);
      badges.push({ label: cl.ecole_nom, color: cl.ecole_couleur, bg: cl.ecole_couleur + '28' });
    }
  });
  return badges;
};

/* ─── Avatar ─────────────────────────────────────────────────────── */
const Avatar = ({ name }) => {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const hue = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;
  return (
    <div style={{
      width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
      background: `hsl(${hue},55%,88%)`, color: `hsl(${hue},55%,35%)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 12, fontWeight: 700,
    }}>{initials}</div>
  );
};

/* ─── Icons ──────────────────────────────────────────────────────── */
const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);
const IconRefresh = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
  </svg>
);
const IconCheck = () => (
  <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="2,6 5,9 10,3"/>
  </svg>
);
const IconPDF = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
    <line x1="16" y1="13" x2="8" y2="13"/>
    <line x1="16" y1="17" x2="8" y2="17"/>
  </svg>
);
const IconSpinner = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
    style={{ animation: 'em-spin 0.8s linear infinite' }}>
    <path d="M21 12a9 9 0 1 1-6.22-8.56"/>
  </svg>
);

/* ─── Presence cell ──────────────────────────────────────────────── */
const PresenceCell = ({ checked, saving, onClick }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      onClick={saving ? undefined : onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      title={checked ? 'Présent — cliquer pour marquer absent' : 'Absent — cliquer pour marquer présent'}
      style={{
        width: 34, height: 34, borderRadius: T.radiusSm, margin: '0 auto',
        border: `2px solid ${checked ? T.primary : hov ? '#c5cfe8' : T.border}`,
        background: checked ? (hov ? T.primaryHov : T.primary) : hov ? '#f4f6fb' : '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: saving ? 'wait' : 'pointer',
        transition: 'all 0.15s', color: '#fff',
        opacity: saving ? 0.6 : 1,
      }}
    >
      {saving ? <IconSpinner/> : checked ? <IconCheck/> : null}
    </div>
  );
};

/* ─── PDF download helper ────────────────────────────────────────── */
const downloadPDF = async (url, filename, body) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Erreur PDF ${res.status}`);
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
};

/* ─── Main component ─────────────────────────────────────────────── */
const EmargementModal = ({ isOpen, onClose, semaineId }) => {
  const [activeTab, setActiveTab]   = useState('Professeurs');
  const [data, setData]             = useState({ professeurs: [], animateurs: [] });
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);
  const [saving, setSaving]         = useState({});
  const [pdfLoading, setPdfLoading] = useState({});
  const [pdfAllLoading, setPdfAllLoading] = useState(false);
  const [testHours, setTestHours] = useState({}); 
  const [showTestPopup, setShowTestPopup] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(`${API_URL}/semaines/${semaineId}/emargement`);
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      setData(await res.json());
    } catch (err) {
      setError(err.message);
      setData({ professeurs: [], animateurs: [] });
    } finally { setLoading(false); }
  }, [semaineId]);

  useEffect(() => { if (isOpen && semaineId) loadData(); }, [isOpen, semaineId, loadData]);
  useEffect(() => { if (!isOpen) setError(null); }, [isOpen]);

  if (!isOpen) return null;

  const currentList = activeTab === 'Professeurs' ? data.professeurs : data.animateurs;

  /* ── Presence toggle ── */
  const togglePresence = async (personnelId, jour, currentValue) => {
    const key = `${personnelId}_${jour}`;
    setSaving(prev => ({ ...prev, [key]: true }));
    setData(prev => {
      const upd = list => list.map(p =>
        p.id !== personnelId ? p : { ...p, presence: { ...p.presence, [jour]: !currentValue } }
      );
      return { professeurs: upd(prev.professeurs), animateurs: upd(prev.animateurs) };
    });
    try {
      const res = await fetch(`${API_URL}/semaines/${semaineId}/emargement/${personnelId}/presence`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jour, present: !currentValue }),
      });
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
    } catch (err) {
      setData(prev => {
        const upd = list => list.map(p =>
          p.id !== personnelId ? p : { ...p, presence: { ...p.presence, [jour]: currentValue } }
        );
        return { professeurs: upd(prev.professeurs), animateurs: upd(prev.animateurs) };
      });
      setError(err.message);
    } finally { setSaving(prev => ({ ...prev, [key]: false })); }
  };

  /* ── PDF handlers ── */
  const handlePDFSingle = async (person) => {
    setPdfLoading(prev => ({ ...prev, [person.id]: true }));
    try {
      await downloadPDF(
        `${API_URL}/semaines/${semaineId}/emargement/pdf`,
        `Emargement_${person.nom.replace(/\s+/g, '_')}.pdf`,
        { personnel_ids: [person.id] }
      );
    } catch (err) { setError(err.message); }
    finally { setPdfLoading(prev => ({ ...prev, [person.id]: false })); }
  };

  const handlePDFAll = async () => {
    setPdfAllLoading(true);
    try {
      const all = [...data.professeurs, ...data.animateurs];
      await downloadPDF(
        `${API_URL}/semaines/${semaineId}/emargement/pdf`,
        `Emargement_Semaine_${semaineId}.pdf`,
        { personnel_ids: all.map(p => p.id) }
      );
    } catch (err) { setError(err.message); }
    finally { setPdfAllLoading(false); }
  };

  /* ── Totals ── */
  const totalPresences = list => list.reduce((s, p) => s + JOURS.filter(j => p.presence[j]).length, 0);
  const allPresent = list => list.every(p => JOURS.every(j => p.presence[j]));

  const handleSelectAll = async () => {
    const list = currentList;
    const target = !allPresent(list);
    for (const person of list)
      for (const jour of JOURS)
        if (person.presence[jour] !== target)
          await togglePresence(person.id, jour, person.presence[jour]);
  };

  return (
    <>
      <style>{`
        @keyframes em-backdropIn { from{opacity:0} to{opacity:1} }
        @keyframes em-modalIn    { from{opacity:0} to{opacity:1} }
        @keyframes em-spin       { to{transform:rotate(360deg)} }
        .em-tab { position:relative; transition:color .2s; }
        .em-tab::after {
          content:''; position:absolute; bottom:-1px; left:0; right:0; height:2px;
          background:${T.primary}; border-radius:2px 2px 0 0;
          transform:scaleX(0); transition:transform .2s;
        }
        .em-tab.active::after { transform:scaleX(1); }
        .em-row { transition: background 0.12s; }
        .em-row:hover { background: #f6f8ff !important; }
        .em-pdf-btn { transition: all 0.15s; }
        .em-pdf-btn:hover { background: #eef2ff !important; border-color: #b8c7f5 !important; color: ${T.primary} !important; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 99px; }
      `}</style>

      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0,
        background: 'rgba(15,20,40,0.45)', backdropFilter: 'blur(6px)',
        zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'em-backdropIn .2s ease',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}>
        {/* Modal */}
        <div onClick={e => e.stopPropagation()} style={{
          width: 1020, maxWidth: '97vw', maxHeight: '91vh',
          background: T.bg, borderRadius: T.radius, boxShadow: T.shadowMd,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          animation: 'em-modalIn .22s cubic-bezier(.25,.8,.25,1)',
        }}>

        {/* ── Header ── */}
<div style={{
  background: '#fff', borderBottom: `1px solid ${T.border}`,
  padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 12,
}}>
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 'auto' }}>
    <div style={{ width: 3, height: 22, background: '#be185d', borderRadius: 99, flexShrink: 0 }}/>
    <div>
      <div style={{ fontSize: 16, fontWeight: 700, color: T.text, lineHeight: 1.2 }}>
        Émargement
      </div>
      <div style={{ fontSize: 11, fontWeight: 600, color: T.subtle, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
        {data.semaine_libelle || `Semaine ${semaineId}`} · {activeTab} · présences lun–ven
      </div>
    </div>
  </div>

  {/* Nouveau bouton "Générer tous" - Style "Tout sélectionner" */}
  <button 
    onClick={handlePDFAll} 
    disabled={pdfAllLoading || currentList.length === 0}
    className="em-pdf-btn"
    style={{
      background: '#fff',
      border: `1px solid ${T.border}`,
      borderRadius: T.radiusSm,
      cursor: (pdfAllLoading || currentList.length === 0) ? 'not-allowed' : 'pointer',
      color: (pdfAllLoading || currentList.length === 0) ? T.muted : T.primary,
      padding: '6px 14px',
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      fontSize: 12,
      fontWeight: 700,
      opacity: (pdfAllLoading || currentList.length === 0) ? 0.5 : 1,
      transition: 'all 0.15s',
    }}
    onMouseEnter={e => {
      if (!pdfAllLoading && currentList.length > 0) {
        e.currentTarget.style.borderColor = T.primary;
        e.currentTarget.style.background = '#f8fafd'; // Un bleu très léger au survol
      }
    }}
    onMouseLeave={e => {
      if (!pdfAllLoading && currentList.length > 0) {
        e.currentTarget.style.borderColor = T.border;
        e.currentTarget.style.background = '#fff';
      }
    }}
  >
    {pdfAllLoading ? <IconSpinner/> : <IconPDF style={{ width: 14, height: 14 }}/>} 
    Générer tous les émargements
  </button>

  {/* Bouton Fermer */}
  <button onClick={onClose} style={{
    background: 'none', border: 'none', cursor: 'pointer', color: T.subtle,
    padding: 6, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
    transition: 'color .15s, background .15s',
  }}
    onMouseEnter={e => { e.currentTarget.style.background = '#f1f3f9'; e.currentTarget.style.color = T.text; }}
    onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = T.subtle; }}
  >
    <IconClose/>
  </button>
</div>

          {/* ── Tabs ── */}
          <div style={{
            display: 'flex', background: '#fff',
            borderBottom: `1px solid ${T.border}`, padding: '0 24px',
          }}>
            {['Professeurs', 'Animateurs'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`em-tab${activeTab === tab ? ' active' : ''}`}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  padding: '12px 20px', marginBottom: -1,
                  fontSize: 13, fontWeight: activeTab === tab ? 700 : 500,
                  color: activeTab === tab ? T.primary : T.muted,
                  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
                }}>
                {tab}
                <span style={{
                  marginLeft: 7,
                  background: activeTab === tab ? T.badge : '#f1f3f9',
                  color: activeTab === tab ? T.badgeText : T.subtle,
                  borderRadius: 20, padding: '1px 8px', fontSize: 11, fontWeight: 700,
                }}>
                  {(tab === 'Professeurs' ? data.professeurs : data.animateurs).length}
                </span>
              </button>
            ))}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
              {!loading && currentList.length > 0 && (
                <button onClick={handleSelectAll} className="em-pdf-btn" style={{
                  background: 'none', border: `1px solid ${T.border}`, borderRadius: T.radiusSm,
                  cursor: 'pointer', color: T.muted, padding: '4px 10px', fontSize: 11, fontWeight: 600,
                }}>
                  {allPresent(currentList) ? 'Tout désélectionner' : 'Tout sélectionner'}
                </button>
              )}
            </div>
          </div>

          {/* ── Content ── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 24px 20px' }}>
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200, color: T.muted, fontSize: 14, gap: 10 }}>
                <IconSpinner size={18}/> Chargement…
              </div>
            ) : error ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, color: '#e03131', fontSize: 14, gap: 8 }}>
                <span style={{ fontSize: 28 }}>⚠️</span>{error}
              </div>
            ) : currentList.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, color: T.muted, fontSize: 14, gap: 10 }}>
                <span style={{ fontSize: 36 }}>📋</span>
                Aucun intervenant pour cette semaine.
              </div>
            ) : (
              <table style={{
                width: '100%', borderCollapse: 'separate', borderSpacing: 0,
                fontSize: 13,
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
              }}>
                <thead>
                  <tr>
                    {/* Intervenant */}
                    <th style={{
                      textAlign: 'left', padding: '10px 14px',
                      fontSize: 11, fontWeight: 700, color: T.subtle,
                      letterSpacing: '0.08em', textTransform: 'uppercase',
                      borderBottom: `2px solid ${T.border}`,
                      background: T.bg, position: 'sticky', top: 0, zIndex: 2,
                    }}>
                      Intervenant
                    </th>
                    {/* Day headers */}
                    {JOURS.map(jour => (
                      <th key={jour} style={{
                        textAlign: 'center', padding: '10px 6px', width: 66,
                        fontSize: 11, fontWeight: 700, color: T.subtle,
                        letterSpacing: '0.08em', textTransform: 'uppercase',
                        borderBottom: `2px solid ${T.border}`,
                        background: T.bg, position: 'sticky', top: 0, zIndex: 2,
                      }}>
                        {JOURS_SHORT[jour]}
                      </th>
                    ))}
                    {/* Total */}
                    <th style={{
  textAlign: 'center', padding: '10px 10px', width: 72,
  fontSize: 11, fontWeight: 700, color: T.subtle,
  letterSpacing: '0.08em', textTransform: 'uppercase',
  borderBottom: `2px solid ${T.border}`,
  borderLeft: `2px solid ${T.border}`, // Ajoute une séparation visuelle
  background: T.bg, position: 'sticky', top: 0, zIndex: 2,
}}>
  Jours
</th>
<th style={{
  textAlign: 'center', padding: '10px 10px', width: 85,
  fontSize: 11, fontWeight: 700, color: T.subtle,
  letterSpacing: '0.08em', textTransform: 'uppercase',
  borderBottom: `2px solid ${T.border}`,
  background: T.bg, position: 'sticky', top: 0, zIndex: 2,
}}>
  Total H.
</th>
                    {/* PDF */}
                    <th style={{
                      textAlign: 'center', padding: '10px 10px', width: 68,
                      fontSize: 11, fontWeight: 700, color: T.subtle,
                      letterSpacing: '0.08em', textTransform: 'uppercase',
                      borderBottom: `2px solid ${T.border}`,
                      background: T.bg, position: 'sticky', top: 0, zIndex: 2,
                    }}>
                      PDF
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {currentList.map((person, idx) => {
                    const presCount = JOURS.filter(j => person.presence[j]).length;
                    const schoolBadges = getSchoolBadges(person.classes);
                    const heuresLabel = fmtHeures(person.heures_par_jour);
                    const isPDFLoading = !!pdfLoading[person.id];

                    return (
                      <tr key={person.id} className="em-row"
                        style={{ background: idx % 2 === 0 ? '#fff' : '#fafbff' }}>

                        {/* ── Intervenant cell ── */}
                        <td style={{ padding: '10px 14px', borderBottom: `1px solid ${T.border}` }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Avatar name={person.nom}/>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: T.text, marginBottom: 5 }}>
                                {person.nom}
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>

                                {/* School badges */}
                                {schoolBadges.map((s, i) => (
                                  <span key={i} style={{
                                    background: s.bg, color: s.color,
                                    border: `1px solid ${s.color}50`,
                                    borderRadius: 20, padding: '1px 7px',
                                    fontSize: 10, fontWeight: 700,
                                  }}>{s.label}</span>
                                ))}

                                {/* Class pills */}
                                {person.classes.map(cl => (
                                  <span key={cl.id} style={{
                                    background: '#f4f6fb', color: T.muted,
                                    border: `1px solid ${T.border}`,
                                    borderRadius: 6, padding: '1px 7px',
                                    fontSize: 10, fontWeight: 600,
                                  }}>
                                    {cl.nom_salle}
                                  </span>
                                ))}

                                {/* No classes */}
                                {person.classes.length === 0 && (
                                  <span style={{ fontSize: 10, color: T.subtle, fontStyle: 'italic' }}>
                                    Aucune classe assignée
                                  </span>
                                )}
                                {/* Badge Tests */}
<div style={{ position: 'relative' }}>
  <button
    onClick={(e) => {
      e.stopPropagation();
      setShowTestPopup(showTestPopup === person.id ? null : person.id);
    }}
    style={{
      background: (testHours[person.id] > 0) ? '#f5f3ff' : 'none',
      color: (testHours[person.id] > 0) ? '#7c3aed' : T.subtle,
      border: `1px solid ${(testHours[person.id] > 0) ? '#ddd6fe' : T.border}`,
      borderRadius: 20, padding: '1px 8px',
      fontSize: 10, fontWeight: 700, cursor: 'pointer',
      display: 'flex', alignItems: 'center', gap: 4,
      transition: 'all 0.2s'
    }}
  >
    <span>✨ Tests</span>
    {testHours[person.id] > 0 && (
      <span style={{ background: '#7c3aed', color: '#fff', borderRadius: 10, padding: '0 4px', fontSize: 9 }}>
        +{testHours[person.id]}h
      </span>
    )}
  </button>

  {/* Popup de sélection d'heures */}
  {showTestPopup === person.id && (
    <div style={{
      position: 'absolute', top: '100%', left: 0, marginTop: 5,
      background: '#fff', border: `1px solid ${T.border}`,
      borderRadius: T.radiusSm, boxShadow: T.shadowMd,
      padding: 8, zIndex: 10, display: 'flex', gap: 4, minWidth: 140
    }}>
      {[0, 1, 1.5, 2].map(h => (
        <button
          key={h}
          onClick={() => {
            setTestHours(prev => ({ ...prev, [person.id]: h }));
            setShowTestPopup(null);
          }}
          style={{
            padding: '4px 8px', fontSize: 11, fontWeight: 600,
            border: 'none', borderRadius: 4, cursor: 'pointer',
            background: (testHours[person.id] || 0) === h ? '#7c3aed' : '#f3f4f6',
            color: (testHours[person.id] || 0) === h ? '#fff' : T.text,
          }}
        >
          {h === 0 ? 'Off' : `${h}h`}
        </button>
      ))}
    </div>
  )}
</div>

                    
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* ── Day cells ── */}
                        {JOURS.map(jour => {
                          const isSaving = !!saving[`${person.id}_${jour}`];
                          return (
                            <td key={jour} style={{
                              padding: '8px 6px', borderBottom: `1px solid ${T.border}`, textAlign: 'center',
                            }}>
                              <PresenceCell
                                checked={!!person.presence[jour]}
                                saving={isSaving}
                                onClick={() => togglePresence(person.id, jour, person.presence[jour])}
                              />
                            </td>
                          );
                        })}

                        {/* ── Total cell ── */}
                        <td style={{ 
  padding: '8px 10px', 
  borderBottom: `1px solid ${T.border}`, 
  borderLeft: `2px solid ${T.border}`, // Séparation visuelle ici aussi
  textAlign: 'center' 
}}>
  <span style={{
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: 40, height: 24,
    background: presCount === 5 ? '#d1fae5' : presCount === 0 ? '#fee2e2' : T.badge,
    color: presCount === 5 ? '#065f46' : presCount === 0 ? '#991b1b' : T.badgeText,
    borderRadius: 20, fontSize: 11, fontWeight: 700,
  }}>
    {presCount}/5
  </span>
</td>

{/* ── Cellule : Total Heures ── */}
<td style={{ 
  padding: '8px 10px', 
  borderBottom: `1px solid ${T.border}`, 
  textAlign: 'center',
  fontWeight: 700, color: T.text, fontSize: 13
}}>
  {person.heures_par_jour && presCount > 0 ? (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <span>
        {(
          (presCount * person.heures_par_jour) + 
          (person.presence['lundi'] ? (testHours[person.id] || 0) : 0)
        ).toFixed(1).replace('.0', '')}h
      </span>
      {/* Petit rappel si heures de tests activées */}
      {person.presence['lundi'] && testHours[person.id] > 0 && (
        <span style={{ fontSize: 9, color: '#7c3aed', fontWeight: 600 }}>
          Inclut {testHours[person.id]}h tests
        </span>
      )}
      <span style={{ fontSize: 9, color: T.subtle, fontWeight: 500 }}>
        ({person.heures_par_jour}h/j)
      </span>
    </div>
  ) : (
    <span style={{ color: T.subtle }}>0h</span>
  )}
</td>

                        {/* ── PDF cell ── */}
                        <td style={{ padding: '8px 10px', borderBottom: `1px solid ${T.border}`, textAlign: 'center' }}>
                          <button
                            onClick={() => handlePDFSingle(person)}
                            disabled={isPDFLoading}
                            title="Générer la feuille d'émargement"
                            className="em-pdf-btn"
                            style={{
                              background: '#fff', border: `1px solid ${T.border}`,
                              borderRadius: T.radiusSm, cursor: isPDFLoading ? 'wait' : 'pointer',
                              color: T.muted, padding: '5px 9px',
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              fontSize: 11, fontWeight: 600,
                              opacity: isPDFLoading ? 0.6 : 1,
                            }}
                          >
                            {isPDFLoading ? <IconSpinner/> : <IconPDF/>}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* ── Footer ── */}
          <div style={{
            background: '#fff', borderTop: `1px solid ${T.border}`,
            padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: T.subtle }}>
                {currentList.length} intervenant{currentList.length !== 1 ? 's' : ''}
              </span>
              {currentList.length > 0 && (
                <span style={{ fontSize: 12, color: T.muted }}>
                  <span style={{ fontWeight: 700, color: T.primary }}>{totalPresences(currentList)}</span>
                  {' '}jour{totalPresences(currentList) !== 1 ? 's' : ''} de présence
                </span>
              )}
            </div>

            
          </div>

        </div>
      </div>
    </>
  );
};

export default EmargementModal;
