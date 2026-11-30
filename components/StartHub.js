// components/StartHub.js — Αρχική σελίδα «Τι θα ετοιμάσουμε σήμερα;»
// Πρώτα η ΕΝΕΡΓΕΙΑ, μετά το ΑΡΧΕΙΟ:
//   Ανέβασμα:         αρχεία από τη συσκευή → ΜΟΝΙΜΑ σε φάκελο της βιβλιοθήκης (μόνο αποθήκευση).
//   Διαμοιρασμός:     νέο υλικό αποθηκεύεται ΜΟΝΙΜΑ σε φάκελο της βιβλιοθήκης (με ερώτηση φακέλου).
//   Live παρουσίαση:  νέο υλικό ανεβαίνει στα «Προσωρινά» (διαγράφεται μετά από 1 ημέρα).
//   Επεξεργασία:      Καρτέλα αρχείου (ετικέτες, σχόλια, ερωτήσεις, συνδέσεις) · Συγχώνευση.
//   Συγχώνευση:       όσα αρχεία θέλεις, από οποιαδήποτε πηγή, με σειρά → μένει ΜΟΝΟ το PDF, σε φάκελο.
//   Δημιουργία (Google Doc) · Δημιουργία εφαρμογής (Δημιουργός εφαρμογών).
//   Live κουίζ · Ζωντανή συμμετοχή (ψηφοφορία / νέφος λέξεων / σύντομος λόγος) — μόνο όπου δίνονται onQuiz / onLiveExtra.
//   Ενεργό Live: πράσινο πλαίσιο κάτω από τον χαιρετισμό (Άνοιγμα · QR · Σύνδεσμος · Τερματισμός)·
//   κάθε νέα ζωντανή ενέργεια ρωτά «Προσθήκη στο ενεργό Live ή Νέο Live;».
//   Υλικό που ήδη ανήκει στη βιβλιοθήκη μένει όπου είναι.
// Πηγές: συσκευή · βιβλιοθήκη · φωτογραφία · Google Drive · εφαρμογές (δικές μου / άλλες / πολυμέσα — όχι στη συγχώνευση).
// Η λογική (ανέβασμα / μητρώο / live / διαμοιρασμός / συγχώνευση) βρίσκεται στο pages/index.js — εδώ μόνο UI.
import { useState, useRef, useEffect } from 'react';

// ── Χρώματα: ζεστό, ήρεμο ύφος (κρεμ φόντο, σερίφ τίτλοι, τερακότα έμφαση) ──
const C = {
  paper:  'var(--paper)',
  card:   'var(--card)',
  line:   'var(--line)',
  lineHi: 'var(--lineHi)',
  ink:    'var(--ink)',
  muted:  'var(--muted)',
  faint:  'var(--faint)',
  accent: 'var(--accent)',
  accentSoft: 'var(--accentSoft)',
  sage:   'var(--sage)',
  sageSoft: 'var(--sageSoft)',
};
const SERIF = "ui-serif, Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif";
const LS_FOLDER = 'lev_hub_folder';
const DOC_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation';

const svg = (d, size = 22) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const I = {
  device: svg(<><rect x="5" y="2.5" width="14" height="19" rx="2.5" /><path d="M10 18.5h4" /></>),
  library: svg(<><path d="M4 19.5V5a2 2 0 012-2h12v15H6a2 2 0 00-2 2zm0 0A2 2 0 006 21.5h12" /><path d="M9 7h6" /></>),
  photo: svg(<><path d="M4 8a2 2 0 012-2h1.5l1.4-2h6.2l1.4 2H18a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2z" /><circle cx="12" cy="12.5" r="3.5" /></>),
  gallery: svg(<><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M20.5 16l-5-5-8.5 8.5" /></>),
  drive: svg(<path d="M7.5 18.5h10a4 4 0 00.6-7.96A5.5 5.5 0 007.6 9.2 4.7 4.7 0 007.5 18.5z" />),
  doc: svg(<><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>),
  merge: svg(<><path d="M6 4v4a6 6 0 006 6h0a6 6 0 016 6" /><path d="M18 4v4a6 6 0 01-3 5.2" /><path d="M3.5 6.5L6 4l2.5 2.5M15.5 6.5L18 4l2.5 2.5" /></>),
  share: svg(<><circle cx="18" cy="5.5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="18.5" r="2.5" /><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" /></>),
  live: svg(<><circle cx="12" cy="12" r="2" /><path d="M16.2 7.8a6 6 0 010 8.4M7.8 16.2a6 6 0 010-8.4M19 5a10 10 0 010 14M5 19A10 10 0 015 5" /></>),
  close: svg(<path d="M6 6l12 12M18 6L6 18" />, 18),
  back: svg(<path d="M15 6l-6 6 6 6" />, 18),
  up: svg(<path d="M6 15l6-6 6 6" />, 16),
  down: svg(<path d="M6 9l6 6 6-6" />, 16),
  file: svg(<><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></>, 20),
  apps: svg(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.8" /></>),
  star: svg(<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />),
  globe: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" /></>),
  link: svg(<><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.2 1.2" /><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.2-1.2" /></>),
  media: svg(<><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M10 9.5v5l4.5-2.5z" /></>),
  upload: svg(<><path d="M12 15.5V4M7.5 8.5L12 4l4.5 4.5" /><path d="M4.5 15v3a2.5 2.5 0 002.5 2.5h10a2.5 2.5 0 002.5-2.5v-3" /></>),
  appNew: svg(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.8" /><path d="M17 14v6M14 17h6" /></>),
  quiz: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.5a2.5 2.5 0 014.8 1c0 1.7-2.4 2-2.4 3.5M12 16.8v.2" /></>),
  poll: svg(<><path d="M5 20V11M10 20V5M15 20v-6M20 20V9" /></>),
  cloud2: svg(<path d="M7.5 18.5h10a4 4 0 00.6-7.96A5.5 5.5 0 007.6 9.2 4.7 4.7 0 007.5 18.5z" />),
  pen: svg(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>),
  folder: svg(<path d="M3.5 7a2 2 0 012-2h4l2 2.5h7a2 2 0 012 2V17a2 2 0 01-2 2h-13a2 2 0 01-2-2z" />, 18),
};

const ACTIONS = {
  upload: { title: 'Ανέβασμα', icon: I.upload },
  share: { title: 'Διαμοιρασμός', icon: I.share },
  live:  { title: 'Live παρουσίαση', icon: I.live },
  merge: { title: 'Συγχώνευση αρχείων', icon: I.merge },
  edit:  { title: 'Επεξεργασία', icon: I.pen },
  card:  { title: 'Καρτέλα αρχείου', icon: I.pen },
  quiz:  { title: 'Live κουίζ', icon: I.quiz },
  join:  { title: 'Ζωντανή συμμετοχή', icon: I.poll },
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Καλημέρα' : h < 19 ? 'Καλησπέρα' : 'Καλό βράδυ';
};
const fmtSize = (n) => !n ? '' : n < 1024 * 1024 ? Math.round(n / 1024) + ' KB' : (n / 1024 / 1024).toFixed(1) + ' MB';
const isNewItem = (it) => it && (it.source === 'device' || it.source === 'photo' || it.source === 'drive');
const itemName = (it) => {
  if (!it) return '';
  if (it.source === 'photo') return `${it.files.length} ${it.files.length === 1 ? 'φωτογραφία' : 'φωτογραφίες'}`;
  if (it.source === 'gh' || it.source === 'url') return it.name;
  return it.source === 'device' ? it.files[0].name : (it.file.name || '').replace(/\.url$/i, '');
};
const itemSource = (it) => it.from ? it.from : it.source === 'device' ? 'Από τη συσκευή' + (it.files[0].size ? ' · ' + fmtSize(it.files[0].size) : '')
  : it.source === 'photo' ? 'Φωτογραφίες → ένα PDF' : it.source === 'drive' ? 'Από το Google Drive' : 'Από τη βιβλιοθήκη';
const baseName = (it) => it.source === 'photo' ? 'Φωτογραφίες' : itemName(it).replace(/\.[^.]+$/, '');

export default function StartHub({ onOpenCard, onSaveOpen, onMergeQuestions, activeLive, onLiveStop, onLiveQr, onQuiz, onLiveExtra, onUpload, onNewApp, userName, isMobile, folders, libraryFiles, myApps, appFolders, appsRootId, onEditApp, otherApps, mediaItems, extItems, onShare, onLive, onMergeMany, onPickDrive, onNewDoc, onMerge, onLiveCenter }) {
  const [action, setAction] = useState(null);     // share | live | merge
  const [step, setStep] = useState('source');     // source | ready | folder | merge-list | merge-save
  const [item, setItem] = useState(null);         // { source, files? , file? }  (διαμοιρασμός / live)
  const [mItems, setMItems] = useState([]);       // στοιχεία συγχώνευσης (με σειρά)
  const [upFiles, setUpFiles] = useState([]);     // αρχεία για «Ανέβασμα»
  const [mQ, setMQ] = useState(false);            // συγχώνευση «με σελίδα ερωτήσεων»
  const [pendingMode, setPendingMode] = useState(null); // { kind, fn } — αναμονή επιλογής «Προσθήκη / Νέο Live»
  const [livePill, setLivePill] = useState(false);       // ανοιχτές οι επιλογές του ενεργού Live
  const [hist, setHist] = useState(null);                // { type, items } — ιστορικό αποτελεσμάτων
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const [quizUrl, setQuizUrl] = useState('');     // Live κουίζ: σύνδεσμος (με #set=… αν υπάρχει)
  const [quizName, setQuizName] = useState('');
  const [jType, setJType] = useState(null);       // Ζωντανή συμμετοχή: poll | cloud | text
  const [jText, setJText] = useState('');         // ερώτηση / εκφώνηση
  const [jOpts, setJOpts] = useState(['', '']);   // επιλογές ψηφοφορίας
  const [liveMore, setLiveMore] = useState([]);   // επιπλέον αρχεία της Live παρουσίασης (καρτέλες)
  const [adding, setAdding] = useState(false);    // «+ Προσθήκη» άλλου αρχείου στη Live παρουσίαση
  const [mAdding, setMAdding] = useState(false);  // ανοιχτή η επιλογή πηγής για προσθήκη στη συγχώνευση
  const [mName, setMName] = useState('');
  const [folderId, setFolderId] = useState('');
  const [busy, setBusy] = useState('');
  const [libOpen, setLibOpen] = useState(false);
  const [libFolder, setLibFolder] = useState(null);
  const [libSearch, setLibSearch] = useState('');
  const [photoPick, setPhotoPick] = useState(false); // «Φωτογραφία» → Λήψη / Από φωτογραφίες
  const [appsPick, setAppsPick] = useState(false);   // «Εφαρμογές» → δικές μου / άλλες / πολυμέσα
  const [appsList, setAppsList] = useState(null);    // null | mine | other | media (ανοιχτή λίστα)
  const [appsSearch, setAppsSearch] = useState('');
  const [appsSub, setAppsSub] = useState(null);      // ανοιχτός υποφάκελος στη λίστα εφαρμογών { key, name }
  const [urlForm, setUrlForm] = useState(null);     // null | web — «Διεύθυνση» (μόνο στη Live παρουσίαση)
  const [urlVal, setUrlVal] = useState('');
  const [urlName, setUrlName] = useState('');
  const devRef = useRef(null), camRef = useRef(null), galRef = useRef(null), upRef = useRef(null);

  // Προεπιλογή φακέλου: ο τελευταίος που χρησιμοποιήθηκε, αλλιώς ο πρώτος
  const defaultFolder = () => {
    let last = '';
    try { last = localStorage.getItem(LS_FOLDER) || ''; } catch {}
    return folders.some(f => f.id === last) ? last : (folders[0]?.id || '');
  };
  const start = (a) => {
    setMQ(false);
    if (a === 'edit') { setAction('edit'); setStep('edit'); setBusy(''); setItem(null); setFolderId(defaultFolder()); return; }
    if (a === 'card') { setAction(a); setStep('source'); setBusy(''); setItem(null); setFolderId(defaultFolder()); return; }
    setPendingMode(null); setHist(null);
    setUpFiles([]); setQuizUrl(''); setQuizName(''); setJType(null); setJText(''); setJOpts(['', '']);
    if (a === 'quiz' || a === 'join') { setAction(a); setStep(a); setBusy(''); return; }
    if (a === 'upload') { setAction('upload'); setStep('upload'); setBusy(''); setFolderId(defaultFolder()); upRef.current?.click(); return; }
    setLiveMore([]); setAdding(false);
    setPhotoPick(false); setAppsPick(false); setUrlForm(null);
    setAction(a); setItem(null); setMItems([]); setMName(''); setBusy('');
    setFolderId(defaultFolder());
    setStep(a === 'merge' ? 'merge-list' : 'source');
    setMAdding(a === 'merge');
  };
  const close = () => { if (busy) return; setPendingMode(null); setHist(null); setAction(null); setItem(null); setMItems([]); setLibOpen(false); setAppsList(null); };

  // Μικρογραφίες φωτογραφιών (διαμοιρασμός / live)
  const [thumbs, setThumbs] = useState([]);
  useEffect(() => {
    if (item?.source !== 'photo') { setThumbs([]); return; }
    const urls = item.files.map(f => URL.createObjectURL(f));
    setThumbs(urls);
    return () => urls.forEach(u => { try { URL.revokeObjectURL(u); } catch {} });
  }, [item]);

  // Ό,τι επιλέχθηκε (από οποιαδήποτε πηγή) → στη ροή της τρέχουσας ενέργειας
  const gotItem = (it) => {
    if (action === 'card') {
      if (it.source === 'library') { run('card', () => onOpenCard(it.file)); return; }
      setItem(it); setStep('card-folder'); return;
    }
    if (action === 'live' && adding && item) { setLiveMore(p => [...p, it]); setAdding(false); setStep('ready'); return; }
    if (action === 'merge') { setMItems(p => [...p, it]); setMAdding(false); return; }
    if (it.source === 'photo' && item?.source === 'photo') setItem({ ...item, files: [...item.files, ...it.files] });
    else setItem(it);
    setStep('ready');
  };
  const pickFiles = (e, source) => {
    const fl = Array.from(e.target.files || []); e.target.value = '';
    if (!fl.length) return;
    if (source === 'photo') {
      const d = new Date(), p = (n) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}`;
      const named = fl.map((f, i) => (f.name && !/^image\.\w+$/i.test(f.name)) ? f
        : new File([f], `Φωτογραφία ${stamp}-${i + 1}.jpg`, { type: f.type || 'image/jpeg' }));
      gotItem({ source: 'photo', files: named });
    } else gotItem({ source: 'device', files: [fl[0]] });
  };
  const pickDrive = async () => {
    try {
      const docs = await onPickDrive();
      if (docs && docs[0]) gotItem({ source: 'drive', file: docs[0] });
    } catch (e) { alert('Google Drive: ' + (e.message || e)); }
  };

  // ── Εκτέλεση ──
  const run = async (kind, fn) => {
    setBusy(kind);
    try { await fn(); setPendingMode(null); setAction(null); setItem(null); setMItems([]); }
    catch (e) { alert('Σφάλμα: ' + (e.message || kind)); setPendingMode(null); }
    setBusy('');
  };
  const rememberFolder = () => { try { if (folderId) localStorage.setItem(LS_FOLDER, folderId); } catch {} };
  const pickUpload = (e) => {
    const fl = Array.from(e.target.files || []); e.target.value = '';
    if (fl.length) setUpFiles(p => [...p, ...fl]);
  };
  const doUpload = () => {
    if (!upFiles.length || !folderId) return;
    rememberFolder();
    run('upload', () => onUpload(upFiles, folderId));
  };
  // Αν υπάρχει ενεργό Live → ρώτα «Προσθήκη ή Νέο»· αλλιώς νέο
  const liveRun = (kind, fn) => { if (activeLive) setPendingMode({ kind, fn }); else run(kind, () => fn('new')); };
  const doQuiz = () => { if (quizUrl.trim()) liveRun('quiz', (mode) => onQuiz(quizUrl.trim(), mode)); };
  const jReady = jType && jText.trim() && (jType !== 'poll' || jOpts.filter(o => o.trim()).length >= 2);
  const doJoin = () => {
    if (!jReady) return;
    const body = jType === 'poll' ? { question: jText.trim(), options: jOpts.map(o => o.trim()).filter(Boolean) } : { prompt: jText.trim() };
    liveRun('join', (mode) => onLiveExtra(jType, body, mode));
  };
  const loadHist = async (type) => {
    if (hist?.type === type) { setHist(null); return; }
    try {
      const r = await fetch(type === 'poll' ? '/api/live-poll?history=1' : '/api/quiz-results?history=1');
      const d = await r.json();
      setHist({ type, items: d.items || [] });
    } catch { setHist({ type, items: [] }); }
  };
  const histBlock = (type) => (
    <div style={{ marginTop:14 }}>
      <button onClick={() => loadHist(type)}
        style={{ background:'none', border:'none', padding:'2px', color:C.muted, fontSize:13, fontWeight: hist?.type === type ? 700 : 500, cursor:'pointer', fontFamily:SANS }}>
        📜 {type === 'poll' ? 'Ιστορικό ψηφοφοριών' : 'Ιστορικό κουίζ'} {hist?.type === type ? '▾' : '▸'}
      </button>
      {hist?.type === type && (hist.items.length === 0
        ? <div style={{ fontSize:12, color:C.faint, margin:'6px 2px' }}>Δεν υπάρχουν αποθηκευμένα αποτελέσματα.</div>
        : <div style={{ display:'flex', flexDirection:'column', gap:4, marginTop:6, maxHeight:220, overflowY:'auto' }}>
            {hist.items.map(h => {
              const isPoll = type === 'poll';
              const href = (isPoll ? '/poll-view' : '/results') + `?code=${h.code}&t=${h.createdAt}`;
              const meta = isPoll ? `${h.totalVotes || 0} ψ.` : `${Object.keys(h.students || {}).length} μαθ.`;
              return (
                <button key={h.code + ':' + h.createdAt} onClick={() => window.open(href, '_blank')}
                  style={{ display:'flex', gap:8, alignItems:'center', padding:'8px 10px', background:C.card, border:`1px solid ${C.line}`, borderRadius:10, cursor:'pointer', fontSize:12, textAlign:'left', fontFamily:SANS }}>
                  <span style={{ flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', color:C.ink }}>{(isPoll ? h.question : h.quizName) || '—'}</span>
                  <span style={{ color:C.faint, flexShrink:0 }}>{meta} · {new Date(h.createdAt).toLocaleDateString('el-GR')}</span>
                </button>
              );
            })}
          </div>)}
    </div>
  );
  const doLive = () => liveRun('live', (mode) => onLive([item, ...liveMore], mode));
  const doShare = () => {
    if (isNewItem(item) && step !== 'folder') { setStep('folder'); return; }
    if (isNewItem(item) && !folderId) return;
    rememberFolder();
    run('share', () => onShare(item, isNewItem(item) ? folderId : null));
  };
  const doMerge = () => {
    if (mItems.length < 2 || !folderId || !mName.trim()) return;
    rememberFolder();
    run('merge', () => (mQ && onMergeQuestions) ? onMergeQuestions(mItems, folderId, mName.trim()) : onMergeMany(mItems, folderId, mName.trim()));
  };
  const moveM = (i, d) => setMItems(p => { const a = [...p]; const j = i + d; if (j < 0 || j >= a.length) return p; [a[i], a[j]] = [a[j], a[i]]; return a; });
  const toMergeSave = () => {
    setMName(mItems.slice(0, 3).map(baseName).join(' + ').slice(0, 120) + (mItems.length > 3 ? ' …' : ''));
    setStep('merge-save');
  };

  /* ───────── Δομικά στοιχεία ───────── */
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
  const LinkRow = ({ title, onClick }) => (
    <button onClick={onClick} style={{ background:'none', border:'none', padding:'4px 2px', color:C.muted, fontSize:13, cursor:'pointer', fontFamily:SANS, textDecoration:'underline', textDecorationColor:C.lineHi, textUnderlineOffset:3 }}>{title}</button>
  );
  const Label = ({ children }) => (
    <div style={{ fontSize:12, fontWeight:600, color:C.muted, letterSpacing:0.3, margin:'0 2px 10px', fontFamily:SANS }}>{children}</div>
  );
  // Επικάλυψη (sheet στο κινητό, διάλογος στο desktop) — συνάρτηση, ώστε τα πεδία να μη χάνουν την εστίαση
  const sheet = (title, onClose, children, icon) => (
    <div onClick={onClose} style={{ position:'fixed', inset:0, background:'rgba(40,36,28,0.38)', zIndex:320, display:'flex', alignItems: isMobile ? 'flex-end' : 'center', justifyContent:'center', padding: isMobile ? 0 : 20, fontFamily:SANS }}>
      <div onClick={e => e.stopPropagation()} className="hub-sheet"
        style={{ background:C.paper, width:'100%', maxWidth:480, maxHeight: isMobile ? '88vh' : '86vh', overflowY:'auto', borderRadius: isMobile ? '20px 20px 0 0' : 20, boxShadow:'0 24px 60px rgba(40,36,28,0.22)', padding: isMobile ? '18px 16px calc(18px + env(safe-area-inset-bottom))' : '22px 22px 20px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
          {icon && <span style={{ width:32, height:32, borderRadius:10, background:C.accentSoft, color:C.accent, display:'flex', alignItems:'center', justifyContent:'center' }}>{icon}</span>}
          <div style={{ flex:1, fontFamily:SERIF, fontSize:20, color:C.ink }}>{title}</div>
          <button onClick={onClose} title="Κλείσιμο" style={{ width:32, height:32, borderRadius:10, border:`1px solid ${C.line}`, background:C.card, color:C.muted, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>{I.close}</button>
        </div>
        {children}
      </div>
    </div>
  );
  const primaryBtn = (label, onClick, enabled, loading) => (
    <button onClick={onClick} disabled={!enabled || !!busy}
      style={{ flex:1, padding:'13px 16px', borderRadius:12, border:'none', background: enabled ? C.accent : C.lineHi, color:'#fff', fontSize:15, fontWeight:600, cursor: enabled && !busy ? 'pointer' : 'default', fontFamily:SANS }}>
      {loading ? '⏳ ' + loading : label}
    </button>
  );
  const backBtn = (onClick) => (
    <button onClick={onClick} disabled={!!busy} title="Πίσω"
      style={{ padding:'12px 14px', borderRadius:12, border:`1px solid ${C.line}`, background:C.card, color:C.muted, cursor:'pointer', display:'flex', alignItems:'center' }}>{I.back}</button>
  );
  // Οι πηγές («Με ποιο αρχείο;») — η «Φωτογραφία» ανοίγει επιλογή: Λήψη ή Από φωτογραφίες
  const srcBtn = (o) => (
    <button key={o.title} onClick={o.on} className="hub-tile"
      style={{ display:'flex', alignItems:'center', gap:10, padding:'12px', borderRadius:14, border:`1px solid ${o.active ? C.accent : C.line}`, background: o.active ? C.accentSoft : C.card, cursor:'pointer', textAlign:'left', fontFamily:SANS, minWidth:0 }}>
      <span style={{ width:34, height:34, borderRadius:10, background: o.active ? C.card : C.accentSoft, color:C.accent, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{o.icon}</span>
      <span style={{ minWidth:0 }}>
        <span style={{ display:'block', fontSize:13.5, fontWeight:600, color:C.ink }}>{o.title}</span>
        <span style={{ display:'block', fontSize:11.5, color:C.muted, marginTop:1 }}>{o.sub}</span>
      </span>
    </button>
  );
  const sources = () => (
    <>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
        {[
          { icon:I.device, title:'Συσκευή', sub:'PDF, Word, PowerPoint', on:() => { setPhotoPick(false); setAppsPick(false); setUrlForm(null); devRef.current?.click(); } },
          { icon:I.library, title:'Βιβλιοθήκη', sub:'Οι φάκελοί σου', on:() => { setPhotoPick(false); setAppsPick(false); setUrlForm(null); setLibFolder(null); setLibSearch(''); setLibOpen(true); } },
          { icon:I.photo, title:'Φωτογραφία', sub:'Λήψη ή από τις φωτογραφίες', on:() => { setAppsPick(false); setUrlForm(null); setPhotoPick(v => !v); }, active: photoPick },
          ...((action === 'merge' || action === 'card') ? [] : [{ icon:I.apps, title:'Εφαρμογές', sub:'Δικές μου, άλλες, πολυμέσα', on:() => { setPhotoPick(false); setUrlForm(null); setAppsPick(v => !v); }, active: appsPick }]),
          { icon:I.drive, title:'Google Drive', sub:'Αρχεία του Drive', on:() => { setPhotoPick(false); setAppsPick(false); setUrlForm(null); pickDrive(); } },
          ...(action === 'live' ? [{ icon:I.link, title:'Διεύθυνση', sub:'Ιστοσελίδα στο διαδίκτυο', on:() => { setPhotoPick(false); setAppsPick(false); setUrlVal(''); setUrlName(''); setUrlForm(f => f ? null : 'web'); }, active: !!urlForm }] : []),
        ].map(srcBtn)}
      </div>
      {photoPick && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:8 }}>
          {[
            { icon:I.photo, title:'Λήψη', sub:'Με την κάμερα', on:() => { setPhotoPick(false); camRef.current?.click(); } },
            { icon:I.gallery, title:'Από φωτογραφίες', sub:'Μία ή πολλές', on:() => { setPhotoPick(false); galRef.current?.click(); } },
          ].map(srcBtn)}
        </div>
      )}
      {appsPick && action !== 'merge' && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:8 }}>
          {[
            { icon:I.star, title:'Οι εφαρμογές μου', sub:'Στο Drive σου', on:() => { setAppsPick(false); setAppsSearch(''); setAppsSub(null); setAppsList('mine'); } },
            { icon:I.globe, title:'Συλλογή ΛΕΒΙΑΘΑΝ', sub:'Εφαρμογές της πλατφόρμας', on:() => { setAppsPick(false); setAppsSearch(''); setAppsSub(null); setAppsList('other'); } },
            ...(extItems ? [{ icon:I.apps, title:'Ξένες εφαρμογές', sub:'HTML και διευθύνσεις τρίτων', on:() => { setAppsPick(false); setAppsSearch(''); setAppsSub(null); setAppsList('ext'); } }] : []),
            { icon:I.media, title:'Πολυμέσα', sub:'Βίντεο, ήχος, σύνδεσμοι', on:() => { setAppsPick(false); setAppsSearch(''); setAppsSub(null); setAppsList('media'); } },
          ].map(srcBtn)}
        </div>
      )}
      {urlForm && action === 'live' && (() => {
        const add = () => {
          let u = urlVal.trim();
          if (!u) return;
          if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
          let host = '';
          try { host = new URL(u).hostname.replace(/^www\./, '').replace(/^m\./, ''); } catch { alert('Μη έγκυρη διεύθυνση.'); return; }
          const name = urlName.trim() || host;
          setUrlForm(null);
          gotItem({ source:'url', url:u, name, from: 'Διεύθυνση στο διαδίκτυο' });
        };
        return (
          <div style={{ marginTop:10, padding:'12px', background:C.card, border:`1px solid ${C.accent}`, borderRadius:14 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, fontWeight:600, color:C.accent, marginBottom:8 }}>
              <span style={{ display:'flex' }}>{I.link}</span>Διεύθυνση στο διαδίκτυο
            </div>
            <input value={urlVal} onChange={e => setUrlVal(e.target.value)} autoFocus inputMode="url"
              onKeyDown={e => { if (e.key === 'Enter') add(); }}
              placeholder="https://…"
              style={{ width:'100%', padding:'10px 12px', border:`1px solid ${C.line}`, borderRadius:10, fontSize: isMobile ? 16 : 14, background:'var(--card)', marginBottom:8, boxSizing:'border-box', fontFamily:SANS }} />
            <div style={{ display:'flex', gap:8 }}>
              <input value={urlName} onChange={e => setUrlName(e.target.value)} placeholder="Όνομα (προαιρετικό)"
                onKeyDown={e => { if (e.key === 'Enter') add(); }}
                style={{ flex:1, minWidth:0, padding:'10px 12px', border:`1px solid ${C.line}`, borderRadius:10, fontSize: isMobile ? 16 : 14, background:'var(--card)', boxSizing:'border-box', fontFamily:SANS }} />
              <button onClick={add} disabled={!urlVal.trim()}
                style={{ padding:'10px 16px', borderRadius:10, border:'none', background: urlVal.trim() ? C.accent : C.lineHi, color:'#fff', fontSize:14, fontWeight:600, cursor: urlVal.trim() ? 'pointer' : 'default', fontFamily:SANS }}>Προσθήκη</button>
            </div>
          </div>
        );
      })()}
    </>
  );
  const itemRow = (it, extra, key) => (
    <div key={key} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 14px', background:C.card, border:`1px solid ${C.line}`, borderRadius:14 }}>
      <span style={{ width:34, height:34, borderRadius:10, background:C.accentSoft, color:C.accent, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{it.source === 'photo' ? I.gallery : it.source === 'gh' ? I.apps : it.source === 'url' ? I.link : I.file}</span>
      <span style={{ flex:1, minWidth:0 }}>
        <span style={{ display:'block', fontSize:14, fontWeight:600, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{itemName(it)}</span>
        <span style={{ display:'block', fontSize:12, color:C.muted, marginTop:2 }}>{itemSource(it)}</span>
      </span>
      {extra}
    </div>
  );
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
  const hint = (t) => <div style={{ fontSize:13, color:C.muted, margin:'0 2px 12px', lineHeight:1.5 }}>{t}</div>;

  /* ───────── Περιεχόμενο της ροής ───────── */
  const flowBody = () => {
    if (pendingMode && activeLive) return <>
      {hint(`Υπάρχει ήδη ενεργό Live με κωδικό ${activeLive.code}. Πού να μπει;`)}
      <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:14 }}>
        <button onClick={() => run(pendingMode.kind, () => pendingMode.fn('add'))} disabled={!!busy}
          style={{ display:'flex', alignItems:'center', gap:12, padding:'14px 16px', borderRadius:14, border:`1px solid ${C.sage}`, background:C.sageSoft, cursor:'pointer', textAlign:'left', fontFamily:SANS }}>
          <span style={{ fontSize:20 }}>➕</span>
          <span style={{ flex:1 }}>
            <span style={{ display:'block', fontSize:15, fontWeight:600, color:C.ink }}>{busy ? '⏳ Προσθήκη…' : `Προσθήκη στο ενεργό Live (${activeLive.code})`}</span>
            <span style={{ display:'block', fontSize:12, color:C.muted, marginTop:2 }}>Οι μαθητές το βλέπουν ως νέα καρτέλα — ίδιος κωδικός</span>
          </span>
        </button>
        <button onClick={() => run(pendingMode.kind, () => pendingMode.fn('new'))} disabled={!!busy}
          style={{ display:'flex', alignItems:'center', gap:12, padding:'14px 16px', borderRadius:14, border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', textAlign:'left', fontFamily:SANS }}>
          <span style={{ fontSize:20 }}>🆕</span>
          <span style={{ flex:1 }}>
            <span style={{ display:'block', fontSize:15, fontWeight:600, color:C.ink }}>Νέο Live</span>
            <span style={{ display:'block', fontSize:12, color:C.muted, marginTop:2 }}>Νέος κωδικός για τους μαθητές</span>
          </span>
        </button>
      </div>
      {backBtn(() => setPendingMode(null))}
    </>;
    // Live κουίζ: εφαρμογή-κουίζ (συλλογή ή σύνδεσμος) → κουίζ + σελίδα αποτελεσμάτων στο Live, QR για τους μαθητές
    if (action === 'quiz') return <>
      {hint('Διάλεξε το κουίζ. Στους μαθητές εμφανίζεται QR για να απαντήσουν· στην παρουσίαση μπαίνουν το κουίζ και τα αποτελέσματα σε πραγματικό χρόνο.')}
      <div style={{ display:'grid', gridTemplateColumns:'1fr', gap:8, marginBottom:12 }}>
        {srcBtn({ icon:I.globe, title: quizName ? quizName : 'Από τις εφαρμογές', sub: quizName ? 'Επιλεγμένο κουίζ — πάτησε για αλλαγή' : 'Συλλογή ΛΕΒΙΑΘΑΝ', on:() => { setAppsSearch(''); setAppsSub(null); setAppsList('quiz'); }, active: !!quizName })}
      </div>
      <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>…ή επικόλλησε σύνδεσμο κουίζ</div>
      <input value={quizUrl} onChange={e => { setQuizUrl(e.target.value); setQuizName(''); }} inputMode="url" placeholder="π.χ. …/tropikotita_egkliseis.html#set=T027,T052,…"
        style={{ width:'100%', padding:'10px 12px', border:`1px solid ${C.line}`, borderRadius:10, fontSize: isMobile ? 16 : 13, background:'var(--card)', marginBottom:6, boxSizing:'border-box', fontFamily:SANS }} />
      <div style={{ fontSize:11.5, color:C.faint, margin:'0 2px 14px' }}>Με σταθερό σετ (#set=…) όλοι απαντούν τις ίδιες ερωτήσεις.</div>
      <div style={{ display:'flex', gap:8 }}>{primaryBtn('Έναρξη κουίζ', doQuiz, !!quizUrl.trim(), busy === 'quiz' && 'Έναρξη…')}</div>
      {histBlock('quiz')}
    </>;
    // Ζωντανή συμμετοχή: ψηφοφορία / νέφος λέξεων / σύντομος λόγος
    if (action === 'join') {
      if (!jType) return <>
        {hint('Οι μαθητές συμμετέχουν από το κινητό τους με QR· τα αποτελέσματα εμφανίζονται ζωντανά στην παρουσίαση.')}
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {[
            { k:'poll', icon:I.poll, title:'Ψηφοφορία', sub:'Ερώτηση με επιλογές' },
            { k:'cloud', icon:I.cloud2, title:'Νέφος λέξεων', sub:'Λέξεις που γίνονται σύννεφο' },
            { k:'text', icon:I.pen, title:'Σύντομος λόγος', sub:'Σύντομες γραπτές απαντήσεις' },
          ].map(o => srcBtn({ ...o, on:() => { setJType(o.k); setJText(''); setJOpts(['', '']); } }))}
        </div>
        {histBlock('poll')}
      </>;
      const lbl = jType === 'poll' ? 'Ερώτηση ψηφοφορίας' : 'Εκφώνηση';
      const ph = jType === 'poll' ? 'π.χ. Ποιο είναι το κεντρικό θέμα του ποιήματος;' : jType === 'cloud' ? 'π.χ. Ποιες έννοιες συνδέετε με τη μοναξιά;' : 'π.χ. Γράψε τη θεματική πρόταση της παραγράφου';
      return <>
        <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>{lbl}</div>
        <textarea value={jText} onChange={e => setJText(e.target.value)} placeholder={ph} rows={2} autoFocus
          style={{ width:'100%', padding:'10px 12px', border:`1px solid ${C.line}`, borderRadius:10, fontSize: isMobile ? 16 : 14, background:'var(--card)', marginBottom:12, boxSizing:'border-box', fontFamily:SANS, resize:'vertical' }} />
        {jType === 'poll' && <>
          <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>Επιλογές</div>
          <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:8 }}>
            {jOpts.map((o, i) => (
              <div key={i} style={{ display:'flex', gap:6 }}>
                <input value={o} onChange={e => setJOpts(p => p.map((x, j) => j === i ? e.target.value : x))} placeholder={'Επιλογή ' + (i + 1)}
                  style={{ flex:1, minWidth:0, padding:'9px 12px', border:`1px solid ${C.line}`, borderRadius:10, fontSize: isMobile ? 16 : 14, background:'var(--card)', boxSizing:'border-box', fontFamily:SANS }} />
                {jOpts.length > 2 && <button onClick={() => setJOpts(p => p.filter((_, j) => j !== i))} title="Αφαίρεση"
                  style={{ border:'none', background:'none', color:C.faint, cursor:'pointer', fontSize:13, padding:'0 6px' }}>✕</button>}
              </div>
            ))}
          </div>
          {jOpts.length < 8 && <button onClick={() => setJOpts(p => [...p, ''])}
            style={{ background:'none', border:'none', color:C.accent, fontSize:13, fontWeight:600, cursor:'pointer', padding:'2px 2px 12px', fontFamily:SANS }}>+ επιλογή</button>}
        </>}
        <div style={{ display:'flex', gap:8 }}>
          {backBtn(() => setJType(null))}
          {primaryBtn('Έναρξη', doJoin, !!jReady, busy === 'join' && 'Έναρξη…')}
        </div>
      </>;
    }
    // Επεξεργασία: μενού τριών επιλογών
    if (action === 'edit') return <>
      {hint('Δουλειά πάνω σε αρχείο: τα στοιχεία του ή ένωση με άλλα.')}
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {srcBtn({ icon:I.pen, title:'Καρτέλα αρχείου', sub:'Ετικέτες, σχόλια, ερωτήσεις, συνδέσεις', on:() => start('card') })}
        {srcBtn({ icon:I.merge, title:'Συγχώνευση αρχείων', sub:'Ένωση δύο ή περισσότερων σε ένα PDF', on:() => start('merge') })}
        {onEditApp && srcBtn({ icon:I.appNew, title:'Επεξεργασία εφαρμογής', sub:'Εφαρμογές του Δημιουργού — αλλαγές σε ερωτήσεις και ενότητες', on:() => { setAppsSearch(''); setAppsSub(null); setAppsList('mineEdit'); } })}
      </div>
    </>;
    // Καρτέλα αρχείου
    if (action === 'card') {
      if (step === 'card-folder' && item) return <>
        {itemRow(item)}
        <div style={{ fontSize:12, color:C.muted, margin:'12px 2px 8px', lineHeight:1.5 }}>Τα σχόλια και οι ερωτήσεις αποθηκεύονται σε αρχεία της βιβλιοθήκης — σε ποιον φάκελο να μπει;</div>
        {folderPicker()}
        <div style={{ display:'flex', gap:8 }}>
          {backBtn(() => { setItem(null); setStep('source'); })}
          {primaryBtn('Αποθήκευση & άνοιγμα', () => { rememberFolder(); run('card', () => onSaveOpen(item, folderId)); }, !!folderId, busy === 'card' && 'Αποθήκευση…')}
        </div>
      </>;
      return <>
        {hint('Ποιο αρχείο; Ανοίγει η Καρτέλα αρχείου με ετικέτες, σχόλια, ερωτήσεις και συνδέσεις.')}
        {sources()}
        <div style={{ marginTop:14 }}>{backBtn(() => start('edit'))}</div>
      </>;
    }
    // Ανέβασμα: αρχεία συσκευής → φάκελος βιβλιοθήκης
    if (action === 'upload') return <>
      {hint('Αρχεία από τη συσκευή σου — αποθηκεύονται μόνιμα σε φάκελο της βιβλιοθήκης.')}
      {upFiles.length > 0 && (
        <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:10 }}>
          {upFiles.map((f, i) => itemRow({ source:'device', files:[f] }, (
            <button onClick={() => setUpFiles(p => p.filter((_, j) => j !== i))} disabled={!!busy} title="Αφαίρεση"
              style={{ border:'none', background:'none', color:C.faint, cursor:'pointer', padding:3, fontSize:13, flexShrink:0 }}>✕</button>
          ), 'u' + i))}
        </div>
      )}
      <button onClick={() => upRef.current?.click()} disabled={!!busy}
        style={{ width:'100%', padding:'12px', borderRadius:14, border:`1.5px dashed ${C.lineHi}`, background:'transparent', color:C.accent, fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:SANS, marginBottom:14 }}>
        {upFiles.length ? '+ Κι άλλα αρχεία' : 'Επιλογή αρχείων από τη συσκευή'}
      </button>
      {upFiles.length > 0 && <>
        <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 8px' }}>Σε ποιον φάκελο;</div>
        {folderPicker()}
        <div style={{ display:'flex', gap:8 }}>
          {primaryBtn(`Ανέβασμα ${upFiles.length === 1 ? 'αρχείου' : upFiles.length + ' αρχείων'}`, doUpload, !!folderId, busy === 'upload' && 'Ανέβασμα…')}
        </div>
      </>}
    </>;
    // Διαμοιρασμός / Live
    if (action === 'share' || action === 'live') {
      if (step === 'source' && adding) return <>
        {hint('Πρόσθεσε κι άλλο αρχείο στην παρουσίαση — θα εμφανιστεί ως επιπλέον καρτέλα.')}
        {sources()}
        <div style={{ marginTop:14 }}>{backBtn(() => { setAdding(false); setStep('ready'); })}</div>
      </>;
      if (step === 'source') return <>
        {hint(action === 'live' ? 'Με ποιο αρχείο; Νέο υλικό μένει προσωρινά και διαγράφεται αυτόματα σε 1 ημέρα.' : 'Με ποιο αρχείο; Νέο υλικό αποθηκεύεται μόνιμα σε φάκελο της βιβλιοθήκης.')}
        {sources()}
      </>;
      if (step === 'ready' && item) return <>
        {item.source === 'photo' ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(78px,1fr))', gap:8 }}>
            {thumbs.map((u, i) => (
              <div key={u} style={{ position:'relative', borderRadius:10, overflow:'hidden', border:`1px solid ${C.line}`, background:C.card }}>
                <img src={u} alt={'Φωτογραφία ' + (i + 1)} style={{ width:'100%', height:86, objectFit:'cover', display:'block' }} />
                {item.files.length > 1 && <button onClick={() => setItem({ ...item, files: item.files.filter((_, j) => j !== i) })} disabled={!!busy} title="Αφαίρεση"
                  style={{ position:'absolute', top:4, right:4, width:20, height:20, borderRadius:6, border:'none', background:'rgba(40,36,28,0.7)', color:'#fff', fontSize:11, cursor:'pointer', padding:0 }}>✕</button>}
              </div>
            ))}
            <button onClick={() => camRef.current?.click()} disabled={!!busy}
              style={{ height:86, borderRadius:10, border:`1.5px dashed ${C.lineHi}`, background:'transparent', color:C.muted, fontSize:12, cursor:'pointer', fontFamily:SANS }}>+ λήψη</button>
            <button onClick={() => galRef.current?.click()} disabled={!!busy}
              style={{ height:86, borderRadius:10, border:`1.5px dashed ${C.lineHi}`, background:'transparent', color:C.muted, fontSize:12, cursor:'pointer', fontFamily:SANS }}>+ από φωτογραφίες</button>
          </div>
        ) : itemRow(item)}
        {action === 'live' && liveMore.length > 0 && (
          <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
            {liveMore.map((it, i) => itemRow(it, (
              <button onClick={() => setLiveMore(p => p.filter((_, j) => j !== i))} disabled={!!busy} title="Αφαίρεση"
                style={{ border:'none', background:'none', color:C.faint, cursor:'pointer', padding:3, fontSize:13, flexShrink:0 }}>✕</button>
            ), 'lm' + i))}
          </div>
        )}
        <div style={{ fontSize:12, color:C.muted, margin:'12px 2px 14px' }}>
          {action === 'live'
            ? (item.source === 'device' || item.source === 'photo' ? 'Προσωρινό — διαγράφεται αυτόματα σε 1 ημέρα.' : 'Παρουσίαση με κωδικό για τους μαθητές.')
            : (isNewItem(item) ? 'Στο επόμενο βήμα διαλέγεις φάκελο — αποθηκεύεται μόνιμα.' : 'Το αρχείο μένει στον φάκελό του.')}
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {backBtn(() => { setItem(null); setLiveMore([]); setStep('source'); })}
          {action === 'live' && (
            <button onClick={() => { setAdding(true); setStep('source'); }} disabled={!!busy} title="Προσθήκη άλλου αρχείου"
              style={{ padding:'12px 14px', borderRadius:12, border:`1px solid ${C.accent}`, background:C.card, color:C.accent, fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:SANS, whiteSpace:'nowrap' }}>+ Προσθήκη</button>
          )}
          {action === 'live'
            ? primaryBtn(liveMore.length ? `Έναρξη Live (${liveMore.length + 1})` : 'Έναρξη Live', doLive, !(item.source === 'photo' && !item.files.length), busy === 'live' && 'Έναρξη Live…')
            : primaryBtn(isNewItem(item) ? 'Συνέχεια' : 'Διαμοιρασμός', doShare, true, busy === 'share' && 'Διαμοιρασμός…')}
        </div>
      </>;
      if (step === 'folder' && item) return <>
        {itemRow(item)}
        <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'14px 2px 8px' }}>Σε ποιον φάκελο;</div>
        {folderPicker()}
        <div style={{ display:'flex', gap:8 }}>
          {backBtn(() => setStep('ready'))}
          {primaryBtn('Αποθήκευση & διαμοιρασμός', doShare, !!folderId, busy === 'share' && 'Αποθήκευση…')}
        </div>
      </>;
    }
    // Συγχώνευση
    if (action === 'merge') {
      if (step === 'merge-list') return <>
        {hint('Πρόσθεσε τα αρχεία με τη σειρά που θα μπουν στο PDF. Μένει μόνο το συγχωνευμένο PDF.')}
        {mItems.length > 0 && (
          <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:12 }}>
            {mItems.map((it, i) => itemRow(it, (
              <span style={{ display:'flex', alignItems:'center', gap:2, flexShrink:0 }}>
                <span style={{ fontSize:11, color:C.faint, marginRight:4 }}>{i + 1}</span>
                <button onClick={() => moveM(i, -1)} disabled={i === 0} title="Πάνω" style={{ border:'none', background:'none', color: i === 0 ? C.lineHi : C.muted, cursor:'pointer', padding:3, display:'flex' }}>{I.up}</button>
                <button onClick={() => moveM(i, 1)} disabled={i === mItems.length - 1} title="Κάτω" style={{ border:'none', background:'none', color: i === mItems.length - 1 ? C.lineHi : C.muted, cursor:'pointer', padding:3, display:'flex' }}>{I.down}</button>
                <button onClick={() => setMItems(p => p.filter((_, j) => j !== i))} title="Αφαίρεση" style={{ border:'none', background:'none', color:C.faint, cursor:'pointer', padding:3, fontSize:13 }}>✕</button>
              </span>
            ), 'm' + i))}
          </div>
        )}
        {mAdding
          ? <div style={{ marginBottom:14 }}>{sources()}</div>
          : <button onClick={() => setMAdding(true)}
              style={{ width:'100%', padding:'12px', borderRadius:14, border:`1.5px dashed ${C.lineHi}`, background:'transparent', color:C.accent, fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:SANS, marginBottom:14 }}>+ Προσθήκη αρχείου</button>}
        <div style={{ display:'flex', gap:8 }}>
          {backBtn(() => start('edit'))}
          {primaryBtn(mItems.length < 2 ? 'Χρειάζονται τουλάχιστον 2 αρχεία' : 'Συνέχεια', toMergeSave, mItems.length >= 2, '')}
        </div>
      </>;
      if (step === 'merge-save') return <>
        <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>Όνομα PDF</div>
        <input value={mName} onChange={e => setMName(e.target.value)} disabled={!!busy}
          style={{ width:'100%', padding:'10px 14px', border:`1px solid ${C.line}`, borderRadius:12, fontSize: isMobile ? 16 : 14, background:C.card, marginBottom:14, boxSizing:'border-box', fontFamily:SANS }} />
        <div style={{ fontSize:12, fontWeight:600, color:C.muted, margin:'0 2px 6px' }}>Φάκελος</div>
        {folderPicker()}
        {onMergeQuestions && (
          <label style={{ display:'flex', alignItems:'flex-start', gap:10, padding:'10px 12px', background:C.card, border:`1px solid ${mQ ? C.accent : C.line}`, borderRadius:12, marginBottom:14, cursor:'pointer' }}>
            <input type="checkbox" checked={mQ} onChange={e => setMQ(e.target.checked)} style={{ marginTop:3, accentColor:C.accent }} />
            <span>
              <span style={{ display:'block', fontSize:14, fontWeight:600, color:C.ink }}>Με σελίδα ερωτήσεων</span>
              <span style={{ display:'block', fontSize:12, color:C.muted, marginTop:2 }}>Συνεχίζει στη Συγχώνευση με ερωτήσεις (Δίκτυα κειμένων). Τα νέα αρχεία αποθηκεύονται στον φάκελο.</span>
            </span>
          </label>
        )}
        <div style={{ display:'flex', gap:8 }}>
          {backBtn(() => setStep('merge-list'))}
          {primaryBtn(mQ ? 'Συνέχεια στις ερωτήσεις' : `Συγχώνευση ${mItems.length} αρχείων`, doMerge, !!folderId && !!mName.trim(), busy === 'merge' && 'Συγχώνευση…')}
        </div>
      </>;
    }
    return null;
  };

  const libList = (libraryFiles || []).filter(f => (!libFolder || f.folderId === libFolder) && (!libSearch || (f.name || '').toLowerCase().includes(libSearch.toLowerCase())));
  const folderName = (id) => folders.find(f => f.id === id)?.name || '';

  return (
    <div style={{ maxWidth:760, margin:'0 auto', fontFamily:SANS, color:C.ink }}>
      <style>{`
        .hub-tile{transition:border-color .15s, box-shadow .15s, transform .15s;}
        .hub-tile:hover{border-color:${C.lineHi}!important;box-shadow:0 4px 16px rgba(40,36,28,0.06);transform:translateY(-1px);}
        .hub-tile:active{transform:scale(0.98);}
        .hub-sheet{animation:hubIn .18s ease-out;}
        @keyframes hubPulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:0.4;transform:scale(0.7);}}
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

      {/* Ενεργό Live */}
      {activeLive && (() => {
        const left = activeLive.expiresAt ? activeLive.expiresAt - now : null;
        if (left !== null && left <= 0) return null;
        const mins = left !== null ? Math.ceil(left / 60000) : null;
        const leftTxt = mins === null ? '' : mins >= 60 ? `λήγει σε ${Math.floor(mins / 60)}ω ${mins % 60}′` : `λήγει σε ${mins}′`;
        const url = (typeof window !== 'undefined' ? window.location.origin : '') + '/live?code=' + activeLive.code;
        const act = (label, onClick, danger) => (
          <button onClick={onClick}
            style={{ flex:1, minWidth:0, padding:'9px 6px', borderRadius:10, border:`1px solid ${danger ? 'var(--badLine)' : 'var(--okLine)'}`, background:'var(--card)', color: danger ? 'var(--badInk)' : 'var(--okInk)', fontSize:12.5, fontWeight:600, cursor:'pointer', fontFamily:SANS, whiteSpace:'nowrap' }}>{label}</button>
        );
        return (
          <div style={{ margin: isMobile ? '-6px 0 20px' : '-10px auto 26px', maxWidth:520, background:'var(--okSoft)', border:'1px solid var(--okLine)', borderRadius:14, overflow:'hidden' }}>
            <button onClick={() => setLivePill(v => !v)}
              style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'10px 14px', background:'none', border:'none', cursor:'pointer', fontFamily:SANS, textAlign:'left' }}>
              <span style={{ width:9, height:9, borderRadius:'50%', background:'#16a34a', flexShrink:0, animation:'hubPulse 1.5s infinite' }} />
              <span style={{ fontSize:14, fontWeight:700, color:'var(--okInk)' }}>Live {activeLive.code}</span>
              <span style={{ flex:1, fontSize:12, color:'var(--okInk)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                {activeLive.count ? `· ${activeLive.count} ${activeLive.count === 1 ? 'στοιχείο' : 'στοιχεία'}` : ''}{leftTxt ? ' · ' + leftTxt : ''}
              </span>
              <span style={{ color:'var(--okInk)', fontSize:12 }}>{livePill ? '▾' : '▸'}</span>
            </button>
            {livePill && (
              <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap:6, padding:'0 12px 12px' }}>
                {act('Άνοιγμα', () => window.open(url, '_blank'))}
                {act('QR', () => onLiveQr && onLiveQr())}
                {act('Σύνδεσμος', () => { try { navigator.clipboard.writeText(url); } catch {} })}
                {onLiveStop && act('Τερματισμός', () => { setLivePill(false); onLiveStop(); }, true)}
              </div>
            )}
          </div>
        );
      })()}

      {/* Ενέργειες */}
      <Label>Τι θέλεις να κάνεις;</Label>
      <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : ((onQuiz || onLiveExtra) ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)'), gap: isMobile ? 10 : 12, marginBottom:14 }}>
        <Tile icon={I.upload} title="Ανέβασμα" sub="Αρχεία από τη συσκευή στη βιβλιοθήκη σου" onClick={() => start('upload')} />
        <Tile icon={I.share} title="Διαμοιρασμός" sub="Στείλε υλικό σε μαθητές και συνδέσεις" onClick={() => start('share')} />
        <Tile icon={I.live} title="Live παρουσίαση" sub="Παρουσίαση με κωδικό για την τάξη" onClick={() => start('live')} />
        <Tile icon={I.pen} title="Επεξεργασία" sub="Καρτέλα αρχείου · Συγχώνευση · Εφαρμογή" onClick={() => start('edit')} />
        <Tile icon={I.doc} title="Δημιουργία" sub="Νέο αρχείο — κενό ή από πρότυπο, στο Google Docs" onClick={onNewDoc} tint={C.sageSoft} color={C.sage} />
        <Tile icon={I.appNew} title="Δημιουργία εφαρμογής" sub="Κουίζ και δραστηριότητες από πρότυπα" onClick={onNewApp} tint={C.sageSoft} color={C.sage} />
        {onQuiz && <Tile icon={I.quiz} title="Live κουίζ" sub="Κουίζ με αποτελέσματα σε πραγματικό χρόνο" onClick={() => start('quiz')} tint="var(--plumSoft)" color="var(--plum)" />}
        {onLiveExtra && <Tile icon={I.poll} title="Ζωντανή συμμετοχή" sub="Ψηφοφορία · Νέφος λέξεων · Σύντομος λόγος" onClick={() => start('join')} tint="var(--plumSoft)" color="var(--plum)" />}
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 18px', justifyContent:'center', marginBottom:24 }}>
        {onLiveCenter && <LinkRow title="Κέντρο Live" onClick={onLiveCenter} />}
        {onMerge && <LinkRow title="Συγχώνευση με ερωτήσεις" onClick={onMerge} />}
      </div>

      {/* Λογότυπο ΛΕΒΙΑΘΑΝ στο κάτω μέρος της Αρχικής */}
      <div style={{ textAlign:'center', padding: isMobile ? '8px 0 18px' : '16px 0 28px' }}>
        <img className="lg-l" src="/logo-hub.png" alt="Leviathan" style={{ height: isMobile ? 72 : 96, objectFit:'contain' }} /><img className="lg-d" src="/logo-hub-dark.png" alt="Leviathan" style={{ height: isMobile ? 72 : 96, objectFit:'contain' }} />
        {/* Ο υπότιτλος ως κείμενο (όχι μέσα στην εικόνα) ώστε να διαβάζεται καθαρά σε κάθε μέγεθος */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:10, marginTop:6 }}>
          <span style={{ width: isMobile ? 26 : 36, height:1.5, background:C.sage, opacity:0.6 }} />
          <span style={{ fontFamily:SANS, fontSize: isMobile ? 11 : 12, fontWeight:700, letterSpacing: isMobile ? 2.5 : 3, color:C.sage }}>EDUCATIONAL CLOUD</span>
          <span style={{ width: isMobile ? 26 : 36, height:1.5, background:C.sage, opacity:0.6 }} />
        </div>
      </div>

      <input ref={upRef} type="file" multiple style={{ display:'none' }} onChange={pickUpload} />
      <input ref={devRef} type="file" accept={DOC_ACCEPT} style={{ display:'none' }} onChange={e => pickFiles(e, 'device')} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display:'none' }} onChange={e => pickFiles(e, 'photo')} />
      <input ref={galRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e => pickFiles(e, 'photo')} />

      {/* Ροή της ενέργειας */}
      {action && sheet(ACTIONS[action].title, close, flowBody(), ACTIONS[action].icon)}

      {/* Επιλογή αρχείου βιβλιοθήκης (πάνω από τη ροή) */}
      {libOpen && sheet('Από τη βιβλιοθήκη', () => setLibOpen(false), <>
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
            <button key={f.id} onClick={() => { setLibOpen(false); gotItem({ source:'library', file: f }); }}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:12, border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', textAlign:'left', fontFamily:SANS }}>
              <span style={{ color:C.accent, flexShrink:0, display:'flex' }}>{I.file}</span>
              <span style={{ flex:1, minWidth:0 }}>
                <span style={{ display:'block', fontSize:13.5, fontWeight:500, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.name}</span>
                {!libFolder && folderName(f.folderId) && <span style={{ display:'block', fontSize:11.5, color:C.faint, marginTop:1 }}>{folderName(f.folderId)}</span>}
              </span>
            </button>
          ))}
        </div>
      </>)}

      {/* Επιλογή εφαρμογής / πολυμέσου (πάνω από τη ροή) */}
      {appsList && (() => {
        const q = appsSearch.toLowerCase();
        const rows = appsList === 'quiz'
          ? (otherApps || []).map(a => ({ key:a.path, name:a.name, sub:a.folder || '', group:a.folder || '', quiz:a }))
          : (appsList === 'mine' || appsList === 'mineEdit')
          ? (myApps || []).filter(f => appsList !== 'mineEdit' || f.creator).map(f => {
              const g = f.folderId && f.folderId !== appsRootId ? f.folderId : '';
              const gName = g ? ((appFolders || []).find(x => x.id === g)?.name || '') : '';
              return { key:f.id, name:(f.name || '').replace(/\.html?$/i, ''), sub:gName, group:g, groupName:gName, edit: appsList === 'mineEdit' ? f : null, it:{ source:'library', file:f, from:'Οι εφαρμογές μου' } };
            })
          : appsList === 'ext'
          ? (extItems || []).map(f => ({ key:f.id, name:(f.name || '').replace(/\.(url|html?)$/i, ''), sub: f.linkUrl ? (() => { try { return new URL(f.linkUrl).hostname.replace(/^www\./, ''); } catch { return 'Διεύθυνση'; } })() : 'Αρχείο HTML', it:{ source:'library', file:f, from:'Ξένες εφαρμογές' } }))
          : appsList === 'media'
          ? (mediaItems || []).map(f => ({ key:f.id, name:(f.name || '').replace(/\.url$/i, ''), sub: f.linkUrl ? (() => { try { return new URL(f.linkUrl).hostname.replace(/^www\./, ''); } catch { return 'Σύνδεσμος'; } })() : '', it:{ source:'library', file:f, from:'Πολυμέσα' } }))
          : (otherApps || []).map(a => ({ key:a.path, name:a.name, sub:a.folder || '', group:a.folder || '', it:{ source:'gh', app:a, name:a.name, from:'Συλλογή ΛΕΒΙΑΘΑΝ' } }));
        // Υποφάκελοι: χωρίς αναζήτηση → πρώτα οι φάκελοι, μετά οι εφαρμογές της ρίζας· μέσα σε φάκελο → μόνο οι δικές του
        const grouped = rows.some(r => r.group);
        const groups = [];
        if (grouped) rows.forEach(r => { if (r.group && !groups.some(g => g.key === r.group)) groups.push({ key: r.group, name: r.groupName || r.group, n: rows.filter(x => x.group === r.group).length }); });
        groups.sort((a, b) => a.name.localeCompare(b.name, 'el'));
        const shown = q ? rows.filter(r => (r.name || '').toLowerCase().includes(q) || (r.sub || '').toLowerCase().includes(q))
          : !grouped ? rows
          : appsSub ? rows.filter(r => r.group === appsSub.key).map(r => ({ ...r, sub:'' }))
          : rows.filter(r => !r.group);
        const showGroups = grouped && !q && !appsSub;
        const title = appsSub ? appsSub.name : appsList === 'mineEdit' ? 'Επεξεργασία εφαρμογής' : appsList === 'quiz' ? 'Διάλεξε κουίζ' : appsList === 'ext' ? 'Ξένες εφαρμογές' : appsList === 'mine' ? 'Οι εφαρμογές μου' : appsList === 'media' ? 'Πολυμέσα' : 'Συλλογή ΛΕΒΙΑΘΑΝ';
        const icon = appsList === 'mineEdit' ? I.appNew : appsList === 'ext' ? I.apps : appsList === 'mine' ? I.star : appsList === 'media' ? I.media : I.globe;
        return sheet(title, () => { setAppsList(null); setAppsSub(null); }, <>
          {appsSub && !q && (
            <button onClick={() => setAppsSub(null)}
              style={{ display:'inline-flex', alignItems:'center', gap:4, background:'none', border:'none', color:C.muted, fontSize:13, cursor:'pointer', padding:'0 2px 10px', fontFamily:SANS }}>{I.back} Όλοι οι φάκελοι</button>
          )}
          <input type="search" value={appsSearch} onChange={e => setAppsSearch(e.target.value)} placeholder="Αναζήτηση…"
            style={{ width:'100%', padding:'10px 14px', border:`1px solid ${C.line}`, borderRadius:12, fontSize: isMobile ? 16 : 14, background:C.card, marginBottom:12, boxSizing:'border-box', fontFamily:SANS }} />
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {showGroups && groups.map(g => (
              <button key={'g:' + g.key} onClick={() => setAppsSub({ key: g.key, name: g.name })}
                style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:12, border:`1px solid ${C.lineHi}`, background:'var(--soft)', cursor:'pointer', textAlign:'left', fontFamily:SANS }}>
                <span style={{ color:'var(--olive)', flexShrink:0, display:'flex' }}>{I.folder}</span>
                <span style={{ flex:1, minWidth:0, fontSize:13.5, fontWeight:600, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{g.name}</span>
                <span style={{ fontSize:11.5, color:C.faint, flexShrink:0 }}>{g.n} ›</span>
              </button>
            ))}
            {shown.length === 0 && !(showGroups && groups.length) && <div style={{ padding:16, textAlign:'center', color:C.faint, fontSize:13 }}>{appsList === 'mineEdit' ? 'Δεν υπάρχουν εφαρμογές του Δημιουργού εδώ' : 'Δεν υπάρχει τίποτα εδώ'}</div>}
            {shown.slice(0, 300).map(r => (
              <button key={r.key} onClick={() => { setAppsList(null); setAppsSub(null); if (r.edit) { onEditApp(r.edit); return; } if (r.quiz) { setQuizUrl(window.location.origin + '/apps/' + String(r.quiz.path || '').split('/').map(encodeURIComponent).join('/')); setQuizName(r.name); } else gotItem(r.it); }}
                style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:12, border:`1px solid ${C.line}`, background:C.card, cursor:'pointer', textAlign:'left', fontFamily:SANS }}>
                <span style={{ color:C.accent, flexShrink:0, display:'flex' }}>{icon}</span>
                <span style={{ flex:1, minWidth:0 }}>
                  <span style={{ display:'block', fontSize:13.5, fontWeight:500, color:C.ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.name}</span>
                  {r.sub && <span style={{ display:'block', fontSize:11.5, color:C.faint, marginTop:1 }}>{r.sub}</span>}
                </span>
              </button>
            ))}
          </div>
        </>, icon);
      })()}
    </div>
  );
}
