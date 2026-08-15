import React, { useState, useEffect, useCallback } from 'react';
import { API_URL } from '../config';

/* ─── Design tokens ─────────────────────────────────────────────── */
const T = {
  bg:        '#f8f9fc',
  surface:   '#ffffff',
  border:    '#e4e8f0',
  primary:   '#3b5bdb',
  primaryHov:'#2f4ac5',
  success:   '#2f9e44',
  successHov:'#276e39',
  danger:    '#e03131',
  dangerBg:  '#fff5f5',
  dangerHov: '#ffeaea',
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

/* ─── Tiny avatar component ──────────────────────────────────────── */
const Avatar = ({ name }) => {
  const initials = name.trim().split(/\s+/).slice(0,2).map(w => w[0].toUpperCase()).join('');
  const hue = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;
  return (
    <div style={{
      width: 38, height: 38, borderRadius: '50%',
      background: `hsl(${hue},55%,88%)`,
      color: `hsl(${hue},55%,35%)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 13, fontWeight: 700, flexShrink: 0,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
    }}>{initials}</div>
  );
};

/* ─── Icon helpers ───────────────────────────────────────────────── */
const IconSearch = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);
const IconRefresh = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
  </svg>
);
const IconPlus = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);
const IconTrash = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
  </svg>
);
const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);

/* ─── Reusable button ────────────────────────────────────────────── */
const Btn = ({ onClick, variant = 'ghost', disabled, children, title }) => {
  const [hov, setHov] = useState(false);
  const styles = {
    primary:  { bg: hov ? T.primaryHov : T.primary,   color: '#fff',      border: 'none' },
    success:  { bg: hov ? T.successHov : T.success,   color: '#fff',      border: 'none' },
    danger:   { bg: hov ? T.dangerHov  : T.dangerBg,  color: T.danger,    border: `1px solid ${T.danger}` },
    ghost:    { bg: hov ? '#f1f3f9'    : 'transparent',color: T.muted,     border: '1px solid transparent' },
    secondary:{ bg: hov ? '#eef2ff'    : '#f4f6fb',   color: T.text,      border: `1px solid ${T.border}` },
  };
  const s = styles[variant];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '7px 14px', borderRadius: T.radiusSm,
        fontSize: 13, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s', whiteSpace: 'nowrap',
        opacity: disabled ? 0.5 : 1,
        background: s.bg, color: s.color, border: s.border,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
    >{children}</button>
  );
};

/* ─── Main component ─────────────────────────────────────────────── */
const IntervenantsModal = ({ isOpen, onClose, semaineId }) => {
  const [activeTab, setActiveTab]           = useState('Professeurs');
  const [intervenantsData, setIntervenantsData] = useState({ professeurs: [], animateurs: [] });
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState(null);
  const [suggestions, setSuggestions]       = useState({ professeur: [], animateur: [] });
  const [showAddForm, setShowAddForm]       = useState(false);
  const [newNom, setNewNom]                 = useState('');
  const [addError, setAddError]             = useState(null);
  const [addLoading, setAddLoading]         = useState(false);
  const [selectionMode, setSelectionMode]   = useState(false);
  const [selectedIds, setSelectedIds]       = useState([]);
  const [searchTerm, setSearchTerm]         = useState('');
  const [classeNbEleves, setClasseNbEleves] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [intervenantsRes, profsRes, animsRes, ecolesRes] = await Promise.all([
        fetch(`${API_URL}/semaines/${semaineId}/intervenants`),
        fetch(`${API_URL}/personnel?type=professeur&semaine_id=${semaineId}`),
        fetch(`${API_URL}/personnel?type=animateur`),
        fetch(`${API_URL}/semaines/${semaineId}/ecoles`),
      ]);
      if (!intervenantsRes.ok) throw new Error(`Erreur intervenants: ${intervenantsRes.status}`);
      if (!profsRes.ok)        throw new Error(`Erreur profs: ${profsRes.status}`);
      if (!animsRes.ok)        throw new Error(`Erreur anims: ${animsRes.status}`);
      if (!ecolesRes.ok)       throw new Error(`Erreur ecoles: ${ecolesRes.status}`);
      const [iv, pr, an, ec] = await Promise.all([
        intervenantsRes.json(), profsRes.json(), animsRes.json(), ecolesRes.json()
      ]);
      setIntervenantsData(iv);

      const nbElevesMap = {};
      ec.forEach(ecole => {
        ecole.classes.forEach(classe => {
          nbElevesMap[classe.id] = classe.nb_eleves;
        });
      });
      setClasseNbEleves(nbElevesMap);

      console.log('intervenantsData loaded:', iv);
    } catch (err) {
      setError(err.message);
      setIntervenantsData({ professeurs: [], animateurs: [] });
    } finally { setLoading(false); }
  }, [semaineId]);

  async function handleSubmitAdd(type) {
    if (!newNom.trim()) { setAddError('Le nom ne peut pas être vide'); return; }

    const isDuplicate = (type === 'professeur' ? intervenantsData.professeurs : intervenantsData.animateurs)
      .some(intervenant => intervenant.nom.toLowerCase() === newNom.trim().toLowerCase());

    if (isDuplicate) {
      setAddError(`Un ${type === 'professeur' ? 'professeur' : 'animateur'} avec ce nom existe déjà.`);
      return;
    }

    setAddLoading(true); setAddError(null);
    try {
      console.log('POST body:', JSON.stringify({ nom: newNom.trim(), type }));
      const res = await fetch(`${API_URL}/semaines/${semaineId}/intervenants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom: newNom.trim(), type }),
      });
      if (!res.ok) throw new Error("Erreur lors de l'ajout");
      setShowAddForm(false); setNewNom('');
      loadData();
    } catch (e) { setAddError(e.message); }
    finally { setAddLoading(false); }
  }

  async function handleDeleteSelected() {
    if (!selectedIds.length) return;
    setLoading(true);
    try {
      await Promise.all(selectedIds.map(id =>
        fetch(`${API_URL}/semaines/${semaineId}/intervenants/${id}`, { method: 'DELETE' })
      ));
      setSelectedIds([]); setSelectionMode(false); loadData();
    } catch (e) { setError('Erreur: ' + e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (isOpen && semaineId) loadData(); }, [isOpen, semaineId, loadData]);
  useEffect(() => {
    setShowAddForm(false); setNewNom('');
    setAddError(null); setSelectionMode(false); setSelectedIds([]);
  }, [activeTab]);
  useEffect(() => {
    if (!isOpen) { setSelectionMode(false); setSelectedIds([]); setSearchTerm(''); }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentList = (activeTab === 'Professeurs'
    ? intervenantsData.professeurs
    : intervenantsData.animateurs
  ).filter(p => p.nom.toLowerCase().includes(searchTerm.toLowerCase()));

  const typeKey = activeTab === 'Professeurs' ? 'professeur' : 'animateur';

  console.log('currentList:', JSON.stringify(currentList));
  return (
    <>
      <style>{`
        @keyframes im-backdropIn { from{opacity:0} to{opacity:1} }
        @keyframes im-modalIn    { from{opacity:0} to{opacity:1} }
        @keyframes im-formIn     { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:none} }
        .im-card { transition: box-shadow .15s, border-color .15s; }
        .im-card:hover { box-shadow: 0 4px 18px rgba(59,91,219,.10) !important; border-color: #c5d0f5 !important; }
        .im-tab { position:relative; transition:color .2s; }
        .im-tab::after {
          content:''; position:absolute; bottom:-1px; left:0; right:0; height:2px;
          background:${T.primary}; border-radius:2px 2px 0 0;
          transform:scaleX(0); transition:transform .2s;
        }
        .im-tab.active::after { transform:scaleX(1); }
        .im-input {
          padding: 8px 14px; border: 1.5px solid ${T.border}; border-radius:${T.radiusSm};
          font-size:13px; background:#fff; color:${T.text}; outline:none;
          transition: border-color .15s, box-shadow .15s;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
        }
        .im-input:focus { border-color:${T.primary}; box-shadow:0 0 0 3px rgba(59,91,219,.12); }
        .im-check-pill {
          display:inline-flex; align-items:center; gap:5px; cursor:pointer;
          border-radius:20px; padding:4px 10px; font-size:12px; font-weight:600;
          border:1.5px solid ${T.border}; background:#fff; color:${T.muted};
          transition:all .15s; user-select:none;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
        }
        .im-check-pill.checked { border-color:${T.primary}; background:${T.badge}; color:${T.badgeText}; }
        .im-check-pill input { display:none; }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:99px; }
      `}</style>

      {/* Backdrop */}
      <div
        onClick={() => { if (selectionMode) { setSelectionMode(false); setSelectedIds([]); } else { onClose(); } }}
        style={{
          position:'fixed', inset:0, background:'rgba(15,20,40,0.45)',
          backdropFilter:'blur(6px)', zIndex:1000,
          display:'flex', alignItems:'center', justifyContent:'center',
          animation:'im-backdropIn .2s ease',
          fontFamily:'-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        }}
      >
        {/* Modal */}
        <div
          onClick={e => e.stopPropagation()}
          style={{
            width:900, maxWidth:'95vw', maxHeight:'88vh',
            background: T.bg,
            borderRadius:T.radius,
            boxShadow: T.shadowMd,
            display:'flex', flexDirection:'column',
            overflow:'hidden',
            animation:'im-modalIn .22s cubic-bezier(.25,.8,.25,1)',
          }}
        >

          {/* ── Header ── */}
          <div style={{
            background:'#fff',
            borderBottom:`1px solid ${T.border}`,
            padding:'16px 24px',
            display:'flex', alignItems:'center', gap:12,
          }}>
            {/* Left: title */}
            <div style={{ display:'flex', alignItems:'center', gap:10, marginRight:'auto' }}>
              <div style={{
                width:3, height:22, background:T.primary,
                borderRadius:99, flexShrink:0,
              }}/>
              <div>
                <div style={{ fontSize:16, fontWeight:700, color:T.text, lineHeight:1.2 }}>
                  Gérer les intervenants
                </div>
                <div style={{ fontSize:11, fontWeight:600, color:T.subtle, letterSpacing:'0.1em', textTransform:'uppercase' }}>
                  Semaine {semaineId} · {activeTab}
                </div>
              </div>
            </div>

            {/* Search */}
            <div style={{ position:'relative' }}>
              <span style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:T.subtle, pointerEvents:'none' }}>
                <IconSearch/>
              </span>
              <input
                className="im-input"
                type="text"
                placeholder="Rechercher…"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ paddingLeft:34, width:200 }}
              />
            </div>

            {/* Actions */}
            <Btn variant="success" onClick={() => setShowAddForm(p => !p)}>
              <IconPlus/> {showAddForm ? 'Fermer' : 'Ajouter'}
            </Btn>

            {selectionMode ? (
              <>
                <Btn variant="secondary" onClick={() => { setSelectionMode(false); setSelectedIds([]); }}>
                  Annuler
                </Btn>
                <Btn
                  variant="danger"
                  onClick={handleDeleteSelected}
                  disabled={selectedIds.length === 0}
                >
                  <IconTrash/>
                  {`Supprimer (${selectedIds.length})`}
                </Btn>
              </>
            ) : (
              <Btn
                variant="danger"
                onClick={() => setSelectionMode(true)}
              >
                <IconTrash/>
                Sélectionner
              </Btn>
            )}

            {/* Close icon */}
            <button
              onClick={() => { if (selectionMode) { setSelectionMode(false); setSelectedIds([]); } else { onClose(); } }}
              style={{
                background:'none', border:'none', cursor:'pointer',
                color:T.subtle, padding:6, borderRadius:8,
                display:'flex', alignItems:'center', justifyContent:'center',
                transition:'color .15s, background .15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background='#f1f3f9'; e.currentTarget.style.color=T.text; }}
              onMouseLeave={e => { e.currentTarget.style.background='none'; e.currentTarget.style.color=T.subtle; }}
            >
              <IconClose/>
            </button>
          </div>

          {/* ── Add form panel ── */}
          {showAddForm && (
            <div style={{
              background:'#fff', borderBottom:`1px solid ${T.border}`,
              padding:'14px 24px',
              animation:'im-formIn .18s ease',
            }}>
              <div style={{ fontSize:11, fontWeight:700, color:T.muted, letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:10 }}>
                Nouvel intervenant · {activeTab}
              </div>
              <div style={{ display:'flex', alignItems:'flex-start', gap:10, flexWrap:'wrap' }}>
                {/* Name */}
                <div style={{ position:'relative', flexShrink:0 }}>
                  <input
                    className="im-input"
                    value={newNom}
                    onChange={e => setNewNom(e.target.value)}
                    placeholder={`Nom du ${typeKey}`}
                    style={{ width:220 }}
                  />
                </div>

                {addError && (
                  <span style={{ fontSize:12, color:T.danger, alignSelf:'center' }}>{addError}</span>
                )}

                <Btn variant="success" onClick={() => handleSubmitAdd(typeKey)} disabled={addLoading}>
                  {addLoading ? 'Ajout…' : 'Valider'}
                </Btn>
                <button
                  onClick={() => { setShowAddForm(false); setNewNom(''); setAddError(null); }}
                  style={{ background:'none', border:'none', cursor:'pointer', color:T.subtle, display:'flex', padding:6 }}
                  onMouseEnter={e => e.currentTarget.style.color = T.text}
                  onMouseLeave={e => e.currentTarget.style.color = T.subtle}
                >
                  <IconClose/>
                </button>
              </div>
            </div>
          )}

          {/* ── Tabs ── */}
          <div style={{
            display:'flex', background:'#fff',
            borderBottom:`1px solid ${T.border}`,
            padding:'0 24px',
          }}>
            {['Professeurs','Animateurs'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`im-tab${activeTab === tab ? ' active' : ''}`}
                style={{
                  background:'none', border:'none', cursor:'pointer',
                  padding:'12px 20px',
                  fontSize:13, fontWeight: activeTab === tab ? 700 : 500,
                  color: activeTab === tab ? T.primary : T.muted,
                  marginBottom:-1,
                  fontFamily:'-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
                }}
              >{tab}</button>
            ))}

            <div style={{ marginLeft:'auto', display:'flex', alignItems:'center' }}>
              <span style={{ fontSize:12, color:T.subtle }}>
                {currentList.length} résultat{currentList.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>

          {/* ── Content ── */}
          <div style={{ flex:1, overflowY:'auto', padding:20 }}>
            {loading ? (
              <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:160, color:T.muted, fontSize:14, gap:10 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.primary} strokeWidth="2.2" strokeLinecap="round" style={{ animation:'spin 1s linear infinite' }}>
                  <path d="M21 12a9 9 0 1 1-6.22-8.56"/>
                </svg>
                <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                Chargement…
              </div>
            ) : error ? (
              <div style={{
                display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
                height:160, color:T.danger, fontSize:14, gap:8,
              }}>
                <span style={{ fontSize:28 }}>⚠️</span>
                {error}
              </div>
            ) : currentList.length === 0 ? (
              <div style={{
                display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
                height:160, color:T.muted, fontSize:14, gap:10,
              }}>
                <span style={{ fontSize:36 }}>👥</span>
                Aucun intervenant trouvé.
              </div>
            ) : (
              <div style={{
                display:'grid',
                gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))',
                gap:14,
              }}>
                {currentList.map(iv => {
                  const selected = selectedIds.includes(iv.id);
                  return (
                    <div
                      key={iv.id}
                      className="im-card"
                      onClick={() => selectionMode && setSelectedIds(prev =>
                        prev.includes(iv.id) ? prev.filter(id => id !== iv.id) : [...prev, iv.id]
                      )}
                      style={{
                        background:'#fff',
                        border:`1.5px solid ${selected ? T.primary : T.border}`,
                        borderRadius:T.radius,
                        padding:'14px 16px',
                        cursor: selectionMode ? 'pointer' : 'default',
                        boxShadow: selected ? `0 0 0 3px rgba(59,91,219,.13)` : T.shadow,
                        position:'relative',
                        userSelect:'none',
                      }}
                    >
                      {/* Selection checkbox */}
                      {selectionMode && (
                        <div style={{
                          position:'absolute', top:12, right:12,
                          width:18, height:18, borderRadius:6,
                          border:`2px solid ${selected ? T.primary : T.border}`,
                          background: selected ? T.primary : '#fff',
                          display:'flex', alignItems:'center', justifyContent:'center',
                          flexShrink:0,
                        }}>
                          {selected && <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="2,6 5,9 10,3"/></svg>}
                        </div>
                      )}

                      {/* Card header */}
                      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                        <Avatar name={iv.nom}/>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:14, fontWeight:700, color:T.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                            {iv.nom}
                          </div>
                          <div style={{ fontSize:11, color:T.subtle, marginTop:1 }}>
                            {activeTab === 'Professeurs' ? 'Professeur' : 'Animateur'}
                          </div>
                        </div>
                        {!selectionMode && iv.classes.length > 0 && (
                          <span style={{
                            background:T.badge, color:T.badgeText,
                            borderRadius:20, padding:'2px 9px',
                            fontSize:11, fontWeight:700, flexShrink:0,
                          }}>
                            {iv.classes.length} classe{iv.classes.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      {/* Classes list */}
                      {iv.classes.length === 0 ? (
                        <div style={{
                          fontSize:12, color:T.subtle, fontStyle:'italic',
                          background:T.bg, borderRadius:8, padding:'6px 10px',
                        }}>
                          Aucune classe assignée
                        </div>
                      ) : (
                        <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                          {iv.classes.map(cl => (
                            <div key={cl.id} style={{
                              display:'flex', alignItems:'center', gap:6,
                              background:cl.ecole_couleur + '18', borderRadius:8,
                              padding:'5px 10px', fontSize:12,
                              borderLeft: `3px solid ${cl.ecole_couleur}`,
                            }}>
                              <span style={{ fontWeight:700, color:cl.ecole_couleur, flexShrink:0 }}>{cl.nom_salle}</span>
                              <span style={{ color:T.border }}>·</span>
                              <span style={{ color:T.muted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{cl.ecole_nom}</span>
                              <span style={{ color:T.border, flexShrink:0 }}>·</span>
                              <span style={{ color:T.subtle, flexShrink:0 }}>{cl.niveau}</span>
                              <span style={{
                                marginLeft: 'auto',
                                background: cl.ecole_couleur + '18',
                                color: cl.ecole_couleur,
                                borderRadius: 20,
                                padding: '1px 7px',
                                fontSize: 11, fontWeight: 700, flexShrink: 0,
                              }}>
                                {(classeNbEleves[cl.id] ?? '?') + "/15"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div style={{
            background:'#fff', borderTop:`1px solid ${T.border}`,
            padding:'12px 24px', display:'flex', justifyContent:'space-between', alignItems:'center',
          }}>
            {selectionMode ? (
              <span style={{ fontSize:12, color:T.muted }}>
                {selectedIds.length} élément{selectedIds.length !== 1 ? 's' : ''} sélectionné{selectedIds.length !== 1 ? 's' : ''}
              </span>
            ) : (
              <span style={{ fontSize:12, color:T.subtle }}>
                {(activeTab === 'Professeurs' ? intervenantsData.professeurs : intervenantsData.animateurs).length} intervenant{(activeTab === 'Professeurs' ? intervenantsData.professeurs : intervenantsData.animateurs).length !== 1 ? 's' : ''}
              </span>
            )}
            <Btn variant="secondary" onClick={onClose}>Fermer</Btn>
          </div>

        </div>
      </div>
    </>
  );
};

export default IntervenantsModal;