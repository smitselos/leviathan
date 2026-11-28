// components/StartHub.js — Αρχική σελίδα «Τι θα ετοιμάσουμε σήμερα;»
// Πηγές υλικού (συσκευή · βιβλιοθήκη · φωτογραφία · Google Drive) → κάρτα → ενέργεια.
//   Κοινοποίηση: νέο υλικό αποθηκεύεται ΜΟΝΙΜΑ σε φάκελο της βιβλιοθήκης (με ερώτηση φακέλου).
//   Live παρουσίαση: νέο υλικό ανεβαίνει στα «Προσωρινά» (διαγράφεται μετά από 1 ημέρα).
//   Συγχώνευση: με δεύτερο αρχείο (βιβλιοθήκη/συσκευή/φωτογραφία) → μένει ΜΟΝΟ το PDF, σε φάκελο.
//   Υλικό που ήδη ανήκει στη βιβλιοθήκη μένει όπου είναι.
// Η λογική (ανέβασμα / μητρώο / live / κοινοποίηση / συγχώνευση) βρίσκεται στο pages/index.js — εδώ μόνο UI.
import { useState, useRef, useEffect } from 'react';

// ── Χρώματα: ζεστό, ήρεμο ύφος (κρεμ φόντο, σερίφ τίτλοι, τερακότα έμφαση) ──
const C = {
  paper:  '#faf9f5',
  card:   '#ffffff',
  line:   '#e8e4d8',
  lineHi: '#d9d3c1',
  ink:    '#2f2b22',
  muted:  '#7a7464',
  faint:  '#a59f8e',
  accent: '#c96442',
  accentSoft: '#f6e6de',
  sage:   '#5f7a5a',
  sageSoft: '#e8efe4',
};
const SERIF = "ui-serif, Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif";
const LS_FOLDER = 'lev_hub_folder';

const svg = (d, size = 22) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const I = {
  device: svg(<><rect x="5" y="2.5" width="14" height="19" rx="2.5" /><path d="M10 18.5h4" /></>),
  library: svg(<><path d="M4 19.5V5a2 2 0 012-2h12v15H6a2 2 0 00-2 2zm0 0A2 2 0 006 21.5h12" /><path d="M9 7h6" /></>),
  photo: svg(<><path d="M4 8a2 2 0 012-2h1.5l1.4-2h6.2l1.4 2H18a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2z" /><circle cx="12" cy="12.5" r="3.5" /></>),
  drive: svg(<><path d="M7.5 18.5h10a4 4 0 00.6-7.96A5.5 5.5 0 007.6 9.2 4.7 4.7 0 007.5 18.5z" /></>),
  doc: svg(<><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>),
  merge: svg(<><path d="M6 4v4a6 6 0 006 6h0a6 6 0 016 6" /><path d="M18 4v4a6 6 0 01-3 5.2" /><path d="M3.5 6.5L6 4l2.5 2.5M15.5 6.5L18 4l2.5 2.5" /></>),
  share: svg(<><circle cx="18" cy="5.5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="18.5" r="2.5" /><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" /></>),
  live: svg(<><circle cx="12" cy="12" r="2" /><path d="M16.2 7.8a6 6 0 010 8.4M7.8 16.2a6 6 0 010-8.4M19 5a10 10 0 010 14M5 19A10 10 0 015 5" /></>),
  close: svg(<path d="M6 6l12 12M18 6L6 18" />, 18),
  back: svg(<path d="M15 6l-6 6 6 6" />, 18),
  file: svg(<><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></>, 20),
  folder: svg(<path d="M3.5 7a2 2 0 012-2h4l2 2.5h7a2 2 0 012 2V17a2 2 0 01-2 2h-13a2 2 0 01-2-2z" />, 18),
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Καλημέρα' : h < 19 ? 'Καλησπέρα' : 'Καλό βράδυ';
};
const fmtSize = (n) => !n ? '' : n < 1024 * 1024 ? Math.round(n / 1024) + ' KB' : (n / 1024 / 1024).toFixed(1) + ' MB';

export default function StartHub({ userName, isMobile, folders, libraryFiles, onShare, onLive, onMergeTwo, onPickDrive, onNewDoc, onMerge }) {
  const [item, setItem] = useState(null);        // { source, files?, file? }
  const [step, setStep] = useState('actions');   // actions | folder | merge-pick | merge-save
  const [mergeWith, setMergeWith] = useState(null); // 2ο στοιχείο συγχώνευσης
  const [mergeName, setMergeName] = useState('');
  const [libMode, setLibMode] = useState('open');  // open | merge
  const [folderId, setFolderId] = useState('');
  const [busy, setBusy] = useState('');
  const [libOpen, setLibOpen] = useState(false);
  const [libFolder, setLibFolder] = useState(null);
  const [libSearch, setLibSearch] = useState('');
  const [photoChoice, setPhotoChoice] = useState(false);
  const devRef = useRef(null), camRef = useRef(null), galRef = useRef(null), moreRef = useRef(null);
  const mDevRef = useRef(null), mCamRef = useRef(null), mGalRef = useRef(null);


  // Object URLs για τις μικρογραφίες φωτογραφιών
  const [thumbs, setThumbs] = useState([]);
  useEffect(() => {
    if (item?.source !== 'photo') { setThumbs([]); return; }
    const urls = item.files.map(f => URL.createObjectURL(f));
    setThumbs(urls);
    return () => urls.forEach(u => { try { URL.revokeObjectURL(u); } catch {} });
  }, [item]);

  // Προεπιλογή φακέλου: ο τελευταίος που χρησιμοποιήθηκε, αλλιώς ο πρώτος
  const defaultFolder = () => {
    let last = '';
    try { last = localStorage.getItem(LS_FOLDER) || ''; } catch {}
    return folders.some(f => f.id === last) ? last : (folders[0]?.id || '');
  };
  const open = (it) => { setItem(it); setStep('actions'); setBusy(''); setFolderId(defaultFolder()); setMergeWith(null); };
  const close = () => { if (busy) return; setItem(null); setStep('actions'); setMergeWith(null); };
  const isNew = item && (item.source === 'device' || item.source === 'photo' || item.source === 'drive');

  const pickFiles = (e, source) => {
    const fl = Array.from(e.target.files || []); e.target.value = '';
    if (!fl.length) return;
    if (source === 'photo') {
      const d = new Date(), p = (n) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}`;
      const named = fl.map((f, i) => (f.name && !/^image\.\w+$/i.test(f.name)) ? f
        : new File([f], `Φωτογραφία ${stamp}-${i + 1}.jpg`, { type: f.type || 'image/jpeg' }));
      if (item?.source === 'photo') setItem({ ...item, files: [...item.files, ...named] });
      else open({ source: 'photo', files: named });
      setPhotoChoice(false);
    } else {
      open({ source: 'device', files: [fl[0]] });
    }
  };

  const pickDrive = async () => {
    try {
      const docs = await onPickDrive();
      if (docs && docs[0]) open({ source: 'drive', file: docs[0] });
    } catch (e) { alert('Google Drive: ' + (e.message || e)); }
  };

  const doLive = async () => {
    setBusy('live');
    try { await onLive(item); setItem(null); }
    catch (e) { alert('Σφάλμα: ' + (e.message || 'Live')); }
    setBusy('');
  };
  const doShare = async () => {
    if (isNew && step !== 'folder') { setStep('folder'); return; }
    if (isNew && !folderId) return;
    setBusy('share');
    try {
      try { if (folderId) localStorage.setItem(LS_FOLDER, folderId); } catch {}
      await onShare(item, isNew ? folderId : null);
      setItem(null);
    } catch (e) { alert('Σφάλμα: ' + (e.message || 'κοινοποίησης')); }
    setBusy('');
  };

  // ── Συγχώνευση ──
  const baseName = (it) => {
    if (!it) return '';
    if (it.source === 'photo') return 'Φωτογραφίες';
    const n = it.source === 'device' ? it.files[0].name : it.file.name;
    return (n || '').replace(/\.[^.]+$/, '');
  };
  const setSecond = (it2) => {
    setMergeWith(it2);
    setMergeName(`${baseName(item)} + ${baseName(it2)}`.slice(0, 120));
    setStep('merge-save');
  };
  const pickMergeFiles = (e, source) => {
    const fl = Array.from(e.target.files || []); e.target.value = '';
    if (!fl.length) return;
    if (source === 'photo') setSecond({ source:'photo', files: fl });
    else setSecond({ source:'device', files: [fl[0]] });
  };
  const doMerge = async () => {
    if (!folderId || !mergeWith || !mergeName.trim()) return;
    setBusy('merge');
    try {
      try { localStorage.setItem(LS_FOLDER, folderId); } catch {}
      await onMergeTwo(item, mergeWith, folderId, mergeName.trim());
      setItem(null); setMergeWith(null); setStep('actions');
    } catch (e) { alert('Σφάλμα: ' + (e.message || 'συγχώνευσης')); }
    setBusy('');
  };
  const itemLine = (it) => {
    if (!it) return '';
    if (it.source === 'photo') return `${it.files.length} ${it.files.length === 1 ? 'φωτογραφία' : 'φωτογραφίες'}`;
    return it.source === 'device' ? it.files[0].name : it.file.name;
  };

  /* ───────── Πλακίδια ───────── */
  const Tile = ({ icon, title, sub, onClick, tint = C.accentSoft, color = C.accent }) => (
    <button onClick={onClick} className="hub-tile"
      style={{ display:'flex', flexDirection:'column', alignItems:'flex-start', gap:12, padding: isMobile ? '16px 14px' : '20px 18px', background:C.card, border:`1px solid ${C.line}`, borderRadius:16, cursor:'pointer', textAlign:'left', fontFamily:SANS, minWidth:0 }}>
      <span style={{ width:42, height:42, borderRadius:12, background:tint, color, display:'flex', alignItems:'center', justifyContent:'center' }}>{icon}</span>
      <span style={{ minWidth:0 }}>
        <span style={{ display:'block', fontSize:15, fontWeight:600, color:C.ink }}>{title}</span>
        <span style={{ display:'block', fontSize:12.5, color:C.muted, marginTop:3, lineHeight:1.4 }}>{sub}</span>
      </span>
    </button>
  );
  const Row = ({ icon, title, sub, onClick }) => (
    <button onClick={onClick} className="hub-tile"
      style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 16px', background:C.card, border:`1px solid ${C.line}`, borderRadius:14, cursor:'pointer', textAlign:'left', fontFamily:SANS, width:'100%' }}>
      <span style={{ width:38, height:38, borderRadius:10, background:C.sageSoft, color:C.sage, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{icon}</span>
      <span style={{ flex:1, minWidth:0 }}>
        <span style={{ display:'block', fontSize:14.5, fontWeight:600, color:C.ink }}>{title}</span>
        <span style={{ display:'block', fontSize:12.5, color:C.muted, marginTop:2 }}>{sub}</span>
      </span>
      <span style={{ color:C.faint, fontSize:18 }}>›</span>
    </button>
  );
  const Label = ({ children }) => (
    <div style={{ fontSize:12, fontWeight:600, color:C.muted, letterSpacing:0.3, margin:'0 2px 10px', fontFamily:SANS }}>{children}</div>
  );

  /* ───────── Επικάλυψη (sheet στο κινητό, διάλογος στο desktop) ───────── */
  const sheet = (title, onClose, children) => (
    <div onClick={onClose} style={{ position:'fixed', inset:0, background:'rgba(40,36,28,0.38)', zIndex:320, display:'flex', alignItems: isMobile ? 'flex-end' : 'center', justifyContent:'center', padding: isMobile ? 0 : 20, fontFamily:SANS }}>
      <div onClick={e => e.stopPropagation()} className="hub-sheet"
        style={{ background:C.paper, width:'100%', maxWidth:480, maxHeight: isMobile ? '88vh' : '86vh', overflowY:'auto', borderRadius: isMobile ? '20px 20px 0 0' : 20, boxShadow:'0 24px 60px rgba(40,36,28,0.22)', padding: isMobile ? '18px 16px calc(18px + env(safe-area-inset-bottom))' : '22px 22px 20px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
          <div style={{ flex:1, fontFamily:SERIF, fontSize:20, color:C.ink }}>{title}</div>
          <button onClick={onClose} title="Κλείσιμο" style={{ width:32, height:32, borderRadius:10, border:`1px solid ${C.line}`, background:C.card, color:C.muted, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>{I.close}</button>
        </div>
        {children}
      </div>
    </div>
  );

  const ActionBtn = ({ icon, title, sub, onClick, primary, disabled, loading }) => (
    <button onClick={onClick} disabled={disabled}
      style={{ display:'flex', alignItems:'center', gap:14, width:'100%', padding:'14px 16px', borderRadius:14, cursor: disabled ? 'default' : 'pointer', textAlign:'left', fontFamily:SANS,
        border: primary ? `1px solid ${C.accent}` : `1px solid ${C.line}`, background: primary ? C.accent : C.card, color: primary ? '#fff' : C.ink, opacity: disabled && !loading ? 0.5 : 1 }}>
      <span style={{ width:36, height:36, borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0,
        background: primary ? 'rgba(255,255,255,0.18)' : C.accentSoft, color: primary ? '#fff' : C.accent }}>{icon}</span>
      <span style={{ flex:1, minWidth:0 }}>
        <span style={{ display:'block', fontSize:15, fontWeight:600 }}>{loading ? '⏳ ' + loading : title}</span>
        {sub && <span style={{ display:'block', fontSize:12, marginTop:2, color: primary ? 'rgba(255,255,255,0.85)' : C.muted }}>{sub}</span>}
      </span>
    </button>
  );

  // Προεπισκόπηση υλικού στην κάρτα
  const preview = () => {
    if (!item) return null;
    if (item.source === 'photo') return (
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(78px,1fr))', gap:8 }}>
        {thumbs.map((u, i) => (
          <div key={u} style={{ position:'relative', borderRadius:10, overflow:'hidden', border:`1px solid ${C.line}`, background:C.card }}>
            <img src={u} alt={'Φωτογραφία ' + (i + 1)} style={{ width:'100%', height:86, objectFit:'cover', display:'block' }} />
            {item.files.length > 1 && <button onClick={() => setItem({ ...item, files: item.files.filter((_, j) => j !== i) })} disabled={!!busy} title="Αφαίρεση"
              style={{ position:'absolute', top:4, right:4, width:20, height:20, borderRadius:6, border:'none', background:'rgba(40,36,28,0.7)', color:'#fff', fontSize:11, cursor:'pointer', padding:0 }}>✕</button>}
          </div>
        ))}
        <button onClick={() => moreRef.current?.click()} disabled={!!busy}
          style={{ height:86, borderRadius:10, border:`1.5px dashed ${C.lineHi}`, background:'transparent', color:C.muted, fontSize:12, cursor:'pointer', fontFamily:SANS }}>+ φωτογραφία</button>
      </div>
    );
    const f = item.source === 'device' ? item.files[0] : item.file;
    const sub = item.source === 'device' ? ['Από τη συσκευή', fmtSize(f.size)].filter(Boolean).join(' · ')
      : item.source === 'drive' ? 'Από το Google Drive' : 'Από τη βιβλιοθήκη';
    return (
      <div style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:C.card, border:`1px solid ${C.line}`, borderRadius:14 }}>
        <span style={{ width:38, height:38, borderRadius:10, background:C.accentSoft, color:C.accent, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{I.file}</span>
        <span style={{ flex:1, minWidth:0 }}>
          <span style={{ display:'block', fontSize:14, fontWeight:600, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.name}</span>
          <span style={{ display:'block', fontSize:12, color:C.muted, marginTop:2 }}>{sub}</span>
        </span>
      </div>
    );
  };

  const folderPicker = () => folders.length === 0
    ? <div style={{ padding:12, color:C.muted, fontSize:13 }}>Δεν υπάρχουν φάκελοι — δημιούργησε πρώτα έναν στη Βιβλιοθήκη.</div>
    : <div style={{ display:'flex', flexDirection:'column', gap:6, maxHeight:240, overflowY:'auto', marginBottom:14 }}>
        {folders.map(fl => {
          const on = folderId === fl.id;
          return (
            <button key={fl.id} onClick={() => setFolderId(fl.id)} disabled={!!busy}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'11px 14px', borderRadius:12, cursor:'pointer', textAlign:'left', fontFamily:SANS,
                border:`1.5px solid ${on ? C.accent : C.line}`, background: on ? C.accentSoft : C.card, color: on ? C.accent : C.ink }}>
              <span style={{ display:'flex' }}>{I.folder}</span>
              <span style={{ flex:1, fontSize:14, fontWeight: on ? 600 : 500 }}>{fl.name}</span>
              {on && <span style={{ fontSize:14 }}>✓</span>}
            </button>
          );
        })}
      </div>;
  const backBtn = (to) => (
    <button onClick={() => setStep(to)} disabled={!!busy} title="Πίσω"
      style={{ padding:'12px 14px', borderRadius:12, border:`1px solid ${C.line}`, background:C.card, color:C.muted, cursor:'pointer', display:'flex', alignItems:'center' }}>{I.back}</button>
  );

  const libList = (libraryFiles || []).filter(f => (!libFolder || f.folderId === libFolder) && (!libSearch || (f.name || '').toLowerCase().includes(libSearch.toLowerCase())));
  const folderName = (id) => folders.find(f => f.id === id)?.name || '';

  return (
    <div style={{ maxWidth:760, margin:'0 auto', fontFamily:SANS, color:C.ink }}>
      <style>{`
        .hub-tile{transition:border-color .15s, box-shadow .15s, transform .15s;}
        .hub-tile:hover{border-color:${C.lineHi}!important;box-shadow:0 4px 16px rgba(40,36,28,0.06);transform:translateY(-1px);}
        .hub-tile:active{transform:scale(0.98);}
        .hub-sheet{animation:hubIn .18s ease-out;}
        @keyframes hubIn{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:none;}}
      `}</style>

      {/* Χαιρετισμός */}
      <div style={{ textAlign:'center', padding: isMobile ? '18px 0 22px' : '34px 0 34px' }}>
        <div style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:40, height:40, borderRadius:12, background:C.accentSoft, color:C.accent, marginBottom:14 }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" /></svg>
        </div>
        <h1 style={{ fontFamily:SERIF, fontWeight:400, fontSize: isMobile ? 27 : 36, letterSpacing:-0.3, margin:0, color:C.ink }}>
          {greeting()}{userName ? ', ' + userName : ''}
        </h1>
        <p style={{ margin:'8px 0 0', fontSize: isMobile ? 14 : 15, color:C.muted }}>Τι θα ετοιμάσουμε σήμερα;</p>
      </div>

      {/* Πηγές υλικού */}
      <Label>Φέρε υλικό</Label>
      <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: isMobile ? 10 : 12, marginBottom:28 }}>
        <Tile icon={I.device} title="Από τη συσκευή" sub="PDF, Word, PowerPoint" onClick={() => devRef.current?.click()} />
        <Tile icon={I.library} title="Από τη βιβλιοθήκη" sub="Τα αρχεία των φακέλων σου" onClick={() => { setLibMode('open'); setLibOpen(true); setLibFolder(null); setLibSearch(''); }} />
        <Tile icon={I.photo} title="Φωτογραφία" sub="Λήψη ή από τις φωτογραφίες" onClick={() => setPhotoChoice(true)} />
        <Tile icon={I.drive} title="Google Drive" sub="Αρχεία του Drive σου" onClick={pickDrive} />
      </div>
      <input ref={devRef} type="file" style={{ display:'none' }} onChange={e => pickFiles(e, 'device')}
        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" />
      <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display:'none' }} onChange={e => pickFiles(e, 'photo')} />
      <input ref={galRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e => pickFiles(e, 'photo')} />
      <input ref={moreRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e => pickFiles(e, 'photo')} />
      <input ref={mDevRef} type="file" style={{ display:'none' }} onChange={e => pickMergeFiles(e, 'device')}
        accept=".pdf,.doc,.docx,.ppt,.pptx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" />
      <input ref={mCamRef} type="file" accept="image/*" capture="environment" style={{ display:'none' }} onChange={e => pickMergeFiles(e, 'photo')} />
      <input ref={mGalRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e => pickMergeFiles(e, 'photo')} />

      {/* Δημιουργία */}
      <Label>Δημιουργία</Label>
      <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:24 }}>
        <Row icon={I.doc} title="Νέο έγγραφο" sub="Κενό ή από πρότυπο, στο Google Docs" onClick={onNewDoc} />
        <Row icon={I.merge} title="Συγχώνευση" sub="Ένωσε κείμενα σε ένα PDF, με ερωτήσεις" onClick={onMerge} />
      </div>

      {/* Επιλογή: λήψη ή από φωτογραφίες */}
      {photoChoice && (
        sheet("Φωτογραφία", () => setPhotoChoice(false), <>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <ActionBtn icon={I.photo} title="Λήψη με την κάμερα" onClick={() => camRef.current?.click()} />
            <ActionBtn icon={I.library} title="Από τις φωτογραφίες" sub="Μπορείς να διαλέξεις πολλές — γίνονται ένα PDF" onClick={() => galRef.current?.click()} />
          </div>
        </>)
      )}

      {/* Κάρτα υλικού → ενέργειες */}
      {item && (
        sheet(step === 'folder' ? 'Σε ποιον φάκελο;' : step.startsWith('merge') ? 'Συγχώνευση' : 'Τι να γίνει;', close, <>
          {preview()}
          {step === 'actions' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10, marginTop:16 }}>
              <ActionBtn icon={I.share} title="Κοινοποίηση" primary
                sub={isNew ? 'Αποθηκεύεται μόνιμα σε φάκελο της βιβλιοθήκης' : 'Το αρχείο μένει στον φάκελό του'}
                onClick={doShare} disabled={!!busy} loading={busy === 'share' ? 'Αποθήκευση…' : ''} />
              <ActionBtn icon={I.live} title="Live παρουσίαση"
                sub={(item.source === 'device' || item.source === 'photo') ? 'Προσωρινό — διαγράφεται αυτόματα σε 1 ημέρα' : 'Παρουσίαση με κωδικό για τους μαθητές'}
                onClick={doLive} disabled={!!busy || (item.source === 'photo' && !item.files.length)} loading={busy === 'live' ? 'Έναρξη Live…' : ''} />
              <ActionBtn icon={I.merge} title="Συγχώνευση"
                sub="Ένωσε με άλλο αρχείο σε ένα PDF — μένει μόνο το PDF"
                onClick={() => setStep('merge-pick')} disabled={!!busy || (item.source === 'photo' && !item.files.length)} />
            </div>
          )}
          {step === 'merge-pick' && (
            <div style={{ marginTop:16 }}>
              <div style={{ fontSize:13, color:C.muted, margin:'0 2px 10px' }}>Με ποιο αρχείο να συγχωνευτεί;</div>
              <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:14 }}>
                <ActionBtn icon={I.library} title="Από τη βιβλιοθήκη" onClick={() => { setLibMode('merge'); setLibFolder(null); setLibSearch(''); setLibOpen(true); }} />
                <ActionBtn icon={I.device} title="Από τη συσκευή" sub="PDF, Word, PowerPoint" onClick={() => mDevRef.current?.click()} />
                <ActionBtn icon={I.photo} title="Λήψη φωτογραφίας" onClick={() => mCamRef.current?.click()} />
                <ActionBtn icon={I.photo} title="Από τις φωτογραφίες" sub="Μπορείς να διαλέξεις πολλές" onClick={() => mGalRef.current?.click()} />
              </div>
              {backBtn('actions')}
            </div>
          )}
          {step === 'merge-save' && (
            <div style={{ marginTop:12 }}>
              <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', background:C.sageSoft, borderRadius:12, marginBottom:14, color:C.sage }}>
                <span style={{ display:'flex', flexShrink:0 }}>{I.merge}</span>
                <span style={{ flex:1, minWidth:0, fontSize:13, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>+ {itemLine(mergeWith)}</span>
              </div>
              <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>Όνομα PDF</div>
              <input value={mergeName} onChange={e => setMergeName(e.target.value)} disabled={!!busy}
                style={{ width:'100%', padding:'10px 14px', border:`1px solid ${C.line}`, borderRadius:12, fontSize: isMobile ? 16 : 14, background:C.card, marginBottom:14, boxSizing:'border-box', fontFamily:SANS }} />
              <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>Φάκελος</div>
              {folderPicker()}
              <div style={{ display:'flex', gap:8 }}>
                {backBtn('merge-pick')}
                <button onClick={doMerge} disabled={!!busy || !folderId || !mergeName.trim()}
                  style={{ flex:1, padding:'12px 16px', borderRadius:12, border:'none', background: folderId && mergeName.trim() ? C.accent : C.lineHi, color:'#fff', fontSize:15, fontWeight:600, cursor: folderId && !busy ? 'pointer' : 'default', fontFamily:SANS }}>
                  {busy === 'merge' ? '⏳ Συγχώνευση…' : 'Συγχώνευση & αποθήκευση'}
                </button>
              </div>
            </div>
          )}
          {step === 'folder' && (
            <div style={{ marginTop:16 }}>
              {folderPicker()}
              <div style={{ display:'flex', gap:8 }}>
                {backBtn('actions')}
                <button onClick={doShare} disabled={!!busy || !folderId}
                  style={{ flex:1, padding:'12px 16px', borderRadius:12, border:'none', background: folderId ? C.accent : C.lineHi, color:'#fff', fontSize:15, fontWeight:600, cursor: folderId && !busy ? 'pointer' : 'default', fontFamily:SANS }}>
                  {busy === 'share' ? '⏳ Αποθήκευση…' : 'Αποθήκευση & κοινοποίηση'}
                </button>
              </div>
            </div>
          )}
        </>)
      )}
      {/* Επιλογή αρχείου βιβλιοθήκης */}
      {libOpen && (
        sheet("Από τη βιβλιοθήκη", () => setLibOpen(false), <>
          <input type="search" value={libSearch} onChange={e => setLibSearch(e.target.value)} placeholder="Αναζήτηση…"
            style={{ width:'100%', padding:'10px 14px', border:`1px solid ${C.line}`, borderRadius:12, fontSize: isMobile ? 16 : 14, background:C.card, marginBottom:12, boxSizing:'border-box', fontFamily:SANS }} />
          <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:12 }}>
            {[{ id:null, name:'Όλα' }, ...folders].map(fl => {
              const on = libFolder === fl.id;
              return <button key={fl.id || 'all'} onClick={() => setLibFolder(fl.id)}
                style={{ padding:'6px 12px', borderRadius:999, border:`1px solid ${on ? C.accent : C.line}`, background: on ? C.accentSoft : C.card, color: on ? C.accent : C.muted, fontSize:12.5, fontWeight: on ? 600 : 500, cursor:'pointer', fontFamily:SANS }}>{fl.name}</button>;
            })}
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {libList.length === 0 && <div style={{ padding:16, textAlign:'center', color:C.faint, fontSize:13 }}>Κανένα αρχείο</div>}
            {libList.slice(0, 200).map(f => (
              <button key={f.id} onClick={() => { setLibOpen(false); if (libMode === 'merge') setSecond({ source:'library', file: f }); else open({ source:'library', file: f }); }}
                style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:12, border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', textAlign:'left', fontFamily:SANS }}>
                <span style={{ color:C.accent, flexShrink:0, display:'flex' }}>{I.file}</span>
                <span style={{ flex:1, minWidth:0 }}>
                  <span style={{ display:'block', fontSize:13.5, fontWeight:500, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.name}</span>
                  {!libFolder && folderName(f.folderId) && <span style={{ display:'block', fontSize:11.5, color:C.faint, marginTop:1 }}>{folderName(f.folderId)}</span>}
                </span>
              </button>
            ))}
          </div>
        </>)
      )}

    </div>
  );
}
