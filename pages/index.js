// pages/index.js
import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/router';
import { toEmbedUrl } from '../lib/embed';
import StartHub from '../components/StartHub';

// ── Energy Insights palette (από το παλιό ΛΕΒΙΑΘΑΝ) ──
const PALETTE = {
  // Ύφος Claude: κρεμ χαρτί, τερακότα έμφαση, φασκόμηλο (ίδιοι τόνοι με την Αρχική / StartHub)
  cream:   { bg:'var(--soft2)', bgSoft:'var(--paper)', accent:'var(--line)', text:'var(--ink)', deep:'var(--muted)' },
  peach:   { bg:'var(--accentSoft)', bgSoft:'var(--accentFaint)', accent:'var(--accentLine)', text:'var(--ink)', deep:'var(--accent)' },
  mustard: { bg:'var(--sageSoft)', bgSoft:'var(--sageFaint)', accent:'var(--sageLine)', text:'var(--ink)', deep:'var(--sage)' },
};
const TONES = ['cream', 'peach', 'mustard'];
// Χρωματιστές κάρτες εφαρμογών: σταθερό χρώμα ανά εφαρμογή (τερακότα / φασκόμηλο / πετρόλ)
const APP_TONES = [
  { soft:'var(--accentSoft)', line:'var(--accentLine)', deep:'var(--accent)' },
  { soft:'var(--sageSoft)',   line:'var(--sageLine)',   deep:'var(--sage)' },
  { soft:'var(--tealSoft)',   line:'var(--tealSoft)',   deep:'var(--teal)' },
];
const appTone = (key) => { let h = 0; for (const c of String(key || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return APP_TONES[h % APP_TONES.length]; };
const appCardStyle = (key) => { const t = appTone(key); return { '--atc':t.deep, background:`linear-gradient(160deg, ${t.soft} 0%, var(--card) 75%)`, border:`1px solid ${t.line}`, borderTop:`4px solid ${t.deep}` }; };
const appIconStyle = (key) => { const t = appTone(key); return { background:t.deep, color:'#fff', fontSize:18, boxShadow:'0 3px 10px rgba(0,0,0,0.12)' }; };

const SUGGESTED_TAGS = [
  'Γλώσσα','Λογοτεχνία','Ιστορία','Αρχαία','Λατινικά',
  'Έκθεση','Γραμματική','Λεξιλόγιο','Ανάλυση','Αξιολόγηση',
  'Α΄ Λυκείου','Β΄ Λυκείου','Γ΄ Λυκείου',
];
const SUGGESTED_URLS = [
  { name:'YouTube', url:'https://www.youtube.com' },
  { name:'Wikipedia', url:'https://el.wikipedia.org' },
  { name:'Λεξικό Τριανταφυλλίδη (Ηλεκτρονικό)', url:'http://www.greek-language.gr/greekLang/modern_greek/tools/lexica/triantafyllides/' },
  { name:'Χρηστικό λεξικό – Ακαδημία Αθηνών', url:'https://www.lexikon.academyofathens.gr' },
  { name:'Ψηφιακό φροντιστήριο', url:'https://dschool.edu.gr' },
  { name:'Study4exams', url:'https://www.study4exams.gr' },
  { name:'ΕΡΤ', url:'https://www.ert.gr' },
  { name:'Πύλη για την Ελληνική Γλώσσα', url:'http://www.greek-language.gr' },
  { name:'Φωτόδεντρο', url:'http://photodentro.edu.gr' },
  { name:'Μελίσπη – Ψηφιακή Βιβλιοθήκη', url:'https://melispe.gr' },
];
const TAG_COLORS = [
  { bg:'#ede9fe', text:'#6d28d9' }, { bg:'#dcfce7', text:'var(--okInk)' },
  { bg:'#fef3c7', text:'#b45309' }, { bg:'#dbeafe', text:'#1d4ed8' },
  { bg:'#fce7f3', text:'#9d174d' }, { bg:'#e0f2fe', text:'#0369a1' },
  { bg:'var(--soft)', text:'var(--ink)' },
];
const tagColor = (tag) => TAG_COLORS[Math.abs([...tag].reduce((a,c)=>a+c.charCodeAt(0),0)) % TAG_COLORS.length];

// Μετατροπή ΛΕΒΙΑΘΑΝ link /api/file/{id} → δημόσιο /api/student-file (κρατά το #set=…).
// Εξωτερικά URLs (synoxi κ.λπ.) μένουν ως έχουν. Χρησιμοποιείται σε ΟΛΑ τα σημεία που δέχονται URL.
// Επιστρέφει τον σύνδεσμο αν είναι YouTube (youtube.com / youtu.be), αλλιώς null
function ytLink(raw) {
  let u = (raw || '').trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try { const h = new URL(u).hostname.replace(/^www\./, '').replace(/^m\./, ''); return (h === 'youtu.be' || h.endsWith('youtube.com')) ? u : null; } catch { return null; }
}
function toPublicLink(raw) {
  if (!raw) return raw;
  let url = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
  const m = url.match(/\/api\/file\/([^?#]+)(#.*)?$/);
  if (m) {
    const origin = (typeof window !== 'undefined') ? window.location.origin : 'https://leviathan-olive.vercel.app';
    url = `${origin}/api/student-file?id=${m[1]}${m[2] || ''}`;
  }
  return url;
}
const newQid = () => Math.random().toString(36).slice(2, 8);
const Q_CODES = ['Α', 'Β1', 'Β2', 'Β3', 'Γ', 'Δ'];
function parseQuestions(raw) {
  if (!raw) return Q_CODES.map(code => ({ code, text: '' }));
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(arr)) return Q_CODES.map(code => ({ code, text: (arr.find(q => q.code === code) || {}).text || '' }));
  } catch {}
  return Q_CODES.map((code, i) => ({ code, text: i === 0 ? String(raw) : '' }));
}
function serializeQuestions(qArr) { return JSON.stringify(qArr.filter(q => q.text?.trim())); }
function hasAnyQuestions(raw) {
  if (!raw || !String(raw).trim()) return false;
  try { const a = JSON.parse(raw); return Array.isArray(a) && a.some(q => q.text?.trim()); } catch { return !!String(raw).trim(); }
}
const trunc = (s, max = 15) => s && s.length > max ? s.slice(0, max) + '…' : s || '';
const getFileUrl = (f) => `https://drive.google.com/file/d/${f.id}/view`;
// ── Άνοιγμα εξωτερικού συνδέσμου (π.χ. προβολή Drive) ──
// Σε εγκατεστημένο PWA (standalone) το window.open('_blank') αφήνει κενό ενδιάμεσο
// παράθυρο (λευκή σελίδα με «✕») → διπλό πάτημα για επιστροφή. Με window.location.href
// το iOS ανοίγει τον cross-origin σύνδεσμο ως in-app browser πάνω από την εφαρμογή,
// οπότε το «◀» επιστρέφει μονοβηματικά. Στον Safari κρατάμε τη νέα καρτέλα.
const isStandalonePWA = () =>
  (typeof navigator !== 'undefined' && navigator.standalone === true) ||
  (typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
const openExternal = (url) => {
  if (isStandalonePWA()) { window.location.href = url; }
  else { window.open(url, '_blank'); }
};

// ── Μικρό toast (εκτός React — καλείται από τους helpers εκτύπωσης/προβολής) ──
let _printToastEl = null;
function showPrintToast(text = '⏳ Προετοιμασία εκτύπωσης…') {
  hidePrintToast();
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:fixed;bottom:calc(28px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 18px;border-radius:12px;font-size:13px;font-weight:600;z-index:9999;box-shadow:0 6px 20px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;white-space:nowrap;';
  document.body.appendChild(el);
  _printToastEl = el;
}
function hidePrintToast() {
  if (_printToastEl) { try { _printToastEl.remove(); } catch {} _printToastEl = null; }
}

// ── Κουμπί «Έτοιμο για εκτύπωση» (κινητό/PWA) ──
// Το navigator.share απαιτεί φρέσκο user gesture: αν χάθηκε όσο ετοιμαζόταν το PDF,
// δείχνουμε κουμπί — το πάτημά του δίνει νέο gesture και το φύλλο κοινής χρήσης ανοίγει.
let _printBtnEl = null;
function hidePrintReadyButton() {
  if (_printBtnEl) { try { _printBtnEl.remove(); } catch {} _printBtnEl = null; }
}
function showPrintReadyButton(file, fname) {
  hidePrintToast(); hidePrintReadyButton();
  if (typeof document === 'undefined') return;
  const el = document.createElement('button');
  el.textContent = '🖨️ Έτοιμο — πάτησε για εκτύπωση';
  el.style.cssText = 'position:fixed;bottom:calc(28px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);background:#16a34a;color:#fff;padding:14px 22px;border:none;border-radius:14px;font-size:15px;font-weight:700;z-index:9999;box-shadow:0 6px 20px rgba(0,0,0,0.3);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;white-space:nowrap;cursor:pointer;';
  el.onclick = () => {
    hidePrintReadyButton();
    try { navigator.share({ files: [file], title: fname }).catch(() => {}); } catch {}
  };
  document.body.appendChild(el);
  _printBtnEl = el;
  setTimeout(() => { if (_printBtnEl === el) hidePrintReadyButton(); }, 45000);
}

// Safari σε Mac (όχι Chrome/Firefox/Edge, όχι κινητό): η εκτύπωση PDF μέσα από
// iframe έχει γνωστό bug WebKit — προειδοποίηση «δεν επιτρέπεται η εκτύπωση» και
// εκτύπωση μόνο της 1ης σελίδας. Εκεί ανοίγουμε το PDF σε καρτέλα και η εκτύπωση
// γίνεται από τον native PDF viewer του Safari (⌘P) — όλες οι σελίδες, χωρίς προειδοποίηση.
const isSafariDesktop = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return false;
  return /safari/i.test(ua) && !/chrome|crios|chromium|edg|opr|fxios/i.test(ua);
};

// ── Εκτύπωση χωρίς «παράθυρο-παγίδα» στο PWA ──
// Κινητό/PWA: navigator.share με το ίδιο το αρχείο → φύλλο κοινής χρήσης iOS/Android
//   με επιλογή «Εκτύπωση» (AirPrint κ.λπ.) — και καθαρή επιστροφή στην εφαρμογή.
// Desktop Chrome/Firefox/Edge: κρυφό iframe → print() → κατευθείαν ο διάλογος εκτυπωτή.
// Desktop Safari: preWin (προανοιγμένη καρτέλα) → native PDF viewer.
async function printPdfBlob(blob, name, preWin) {
  hidePrintToast(); // το αρχείο είναι έτοιμο — το φύλλο/διάλογος αναλαμβάνει
  // Σεβόμαστε τον πραγματικό τύπο: το /api/file στέλνει PDF για Office/PDF, εικόνες ως έχουν.
  const isImage = (blob.type || '').startsWith('image/');
  const type = isImage ? blob.type : 'application/pdf';
  const fname = isImage ? name : (/\.pdf$/i.test(name) ? name : name.replace(/\.(docx?|pptx?|xlsx?)$/i, '') + '.pdf');
  const outBlob = blob.type === type ? blob : new Blob([blob], { type });
  const isMobileUA = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (isMobileUA || isStandalonePWA()) {
    // Σε κινητό/PWA ΔΕΝ χρησιμοποιούμε ποτέ iframe print (WebKit: προειδοποίηση
    // «αυτόματη εκτύπωση» + μόνο 1η σελίδα). Μόνο share sheet — με κουμπί αν χρειάζεται.
    const file = new File([outBlob], fname, { type });
    const canShareFiles = navigator.canShare && navigator.canShare({ files: [file] });
    if (canShareFiles) {
      try { await navigator.share({ files: [file], title: fname }); return; }
      catch (e) {
        if (e && e.name === 'AbortError') return; // ο χρήστης έκλεισε το φύλλο — ΟΚ
        // NotAllowedError κ.ά.: χάθηκε το user gesture όσο ετοιμαζόταν το PDF
        showPrintReadyButton(file, fname);
        return;
      }
    }
    // Χωρίς υποστήριξη Web Share αρχείων: άνοιξε το PDF — εκτύπωση από τον viewer
    openExternal(URL.createObjectURL(outBlob));
    return;
  }
  // Desktop / fallback
  const url = URL.createObjectURL(outBlob);
  // Safari (Mac): προανοιγμένη καρτέλα → native PDF viewer (αποφυγή του iframe bug)
  if (preWin && !preWin.closed) { preWin.location.href = url; return; }
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;border:0;visibility:hidden;';
  fr.src = url;
  fr.onload = () => {
    try { fr.contentWindow.focus(); fr.contentWindow.print(); }
    catch { openExternal(url); }
    setTimeout(() => { try { URL.revokeObjectURL(url); fr.remove(); } catch {} }, 60000);
  };
  document.body.appendChild(fr);
}

// Εκτύπωση αρχείου βιβλιοθήκης: το /api/file σερβίρει ΔΙΚΑ μας αρχεία με το token
// του χρήστη και μετατρέπει Office → PDF on-the-fly — δουλεύει και για μη δημοσιευμένα.
async function printFileById(f) {
  // Safari (Mac): άνοιγμα του PDF απευθείας σε καρτέλα (συγχρονισμένα — δεν
  // μπλοκάρεται ως popup) και εκτύπωση από τον native viewer με ⌘P.
  if (isSafariDesktop()) { window.open('/api/file/' + f.id, '_blank'); return; }
  showPrintToast();
  try {
    const r = await fetch('/api/file/' + f.id);
    if (!r.ok) throw new Error('αποτυχία λήψης του αρχείου');
    await printPdfBlob(await r.blob(), f.name || 'αρχείο');
  } catch (e) { alert('Σφάλμα εκτύπωσης: ' + e.message); }
  finally { hidePrintToast(); }
}
// ── Κοινή χρήση εφαρμογών: HTML αρχεία ανοίγουν ΖΩΝΤΑΝΑ μέσω /api/student-file (όχι προεπισκόπηση Drive) ──
const isHtmlApp = (f) => /\.html?$/i.test(f?.name || '') || (f?.mimeType || '') === 'text/html';
// native Google editor (Docs/Sheets/Slides): δεν έχουν κατάληξη — ανίχνευση από mimeType.
// Επιστρέφει το path για read-only cross-origin preview (docs.google.com/{type}/d/{id}/preview) ή '' αν δεν είναι Google editor.
const gEditorType = (m) => m === 'application/vnd.google-apps.spreadsheet' ? 'spreadsheets'
  : m === 'application/vnd.google-apps.presentation' ? 'presentation'
  : m === 'application/vnd.google-apps.document' ? 'document' : '';
// Δημόσιο URL εφαρμογής GitHub (public/apps) — από το path του apps-manifest.json
const ghUrl = (app) => (((typeof window !== 'undefined') ? window.location.origin : 'https://leviathan-olive.vercel.app') + '/apps/' + String(app.path || '').split('/').map(encodeURIComponent).join('/'));
const getShareUrl = (f) => {
  if (!f) return '';
  if (f._ghUrl) return f._ghUrl; // εφαρμογή GitHub — άμεσο στατικό λινκ
  if (isHtmlApp(f)) {
    const origin = (typeof window !== 'undefined') ? window.location.origin : 'https://leviathan-olive.vercel.app';
    return `${origin}/api/student-file?id=${f.id}`;
  }
  return getFileUrl(f);
};
// Σύντομη ένδειξη κατάστασης διαμοιρασμού (visibility)
const shareLabel = (v) => !v || v === 'none' ? null
  : v === 'public' ? '🌍 Δημόσιο'
  : v === 'connections' ? '👥 Συνδέσεις'
  : '👤 Επιλεγμένοι';
// Υποφάκελοι Drive μέσα στον φάκελο «Εφαρμογές»
const isDriveFolder = (f) => (f?.mimeType || '') === 'application/vnd.google-apps.folder';
// toEmbedUrl (YouTube / Vimeo → embed): κοινό helper στο lib/embed.js
const QrIcon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/></svg>;

const getEditUrl = (f) => {
  if (!f) return null;
  const m = f.mimeType || '';
  if (m === 'application/vnd.google-apps.document' || m === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || m === 'application/msword')
    return `https://docs.google.com/document/d/${f.id}/edit`;
  if (m === 'application/vnd.google-apps.presentation' || m === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' || m === 'application/vnd.ms-powerpoint')
    return `https://docs.google.com/presentation/d/${f.id}/edit`;
  if (m === 'application/vnd.google-apps.spreadsheet' || m === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || m === 'application/vnd.ms-excel')
    return `https://docs.google.com/spreadsheets/d/${f.id}/edit`;
  return null;
};

// ── SVG εικονίδια (ίδια με το παλιό) ──
const Icon = {
  home:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z"/><path d="M9 21V12h6v9"/></svg>,
  net:     <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><line x1="12" y1="7" x2="5" y2="17"/><line x1="12" y1="7" x2="19" y2="17"/><line x1="5" y1="19" x2="19" y2="19"/></svg>,
  netAdd:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/><circle cx="12" cy="12" r="9"/></svg>,
  apps:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  student: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M3 12h18M3 18h18"/><rect x="1" y="3" width="4" height="4" rx="0.5"/><rect x="1" y="9" width="4" height="4" rx="0.5"/><rect x="1" y="15" width="4" height="4" rx="0.5"/></svg>,
  logout:  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  star:    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  newDoc:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>,
  search:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>,
  folder:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  clock:   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ color:PALETTE.peach.deep }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  bolt:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ color:PALETTE.mustard.deep }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>,
  collapseL:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>,
  collapseR:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>,
  live:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M16.24 7.76a6 6 0 010 8.49"/><path d="M7.76 16.24a6 6 0 010-8.49"/><path d="M19.07 4.93a10 10 0 010 14.14"/><path d="M4.93 19.07a10 10 0 010-14.14"/></svg>,
  book:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>,
  filePdf: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15h1.5a1.5 1.5 0 000-3H9v6"/><path d="M15.5 12H14v6M14 15h1.2"/></svg>,
  send:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>,
  globe:   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>,
};

function EmbedFrame({ src, title, style }) {
  const [blocked, setBlocked] = useState(false);
  const isExternal = src && !src.startsWith('/');
  useEffect(() => { setBlocked(false); }, [src]);
  if (!isExternal) return <iframe src={src} style={{ ...style, width:'100%', height:'100%' }} title={title} />;
  return (
    <div style={{ position:'relative', width:'100%', height:'100%' }}>
      <iframe src={src} style={{ ...style, width:'100%', height:'100%' }} title={title}
        onLoad={(e) => {
          try { const d = e.target.contentDocument; if (d && d.body && d.body.innerHTML === '') setBlocked(true); } catch { /* cross-origin = φόρτωσε κάτι */ }
        }}
        onError={() => setBlocked(true)} />
      {blocked && (
        <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(255,255,255,0.95)', gap:12 }}>
          <div style={{ fontSize:14, color:'var(--muted)', textAlign:'center', maxWidth:280 }}>Ο ιστότοπος δεν επιτρέπει ενσωμάτωση σε πλαίσιο.</div>
          <button onClick={() => window.open(src, '_blank')}
            style={{ padding:'10px 22px', borderRadius:12, border:'1.5px solid var(--olive)', background:PALETTE.cream.bgSoft, color:'var(--ink2)', fontSize:13, fontWeight:600, cursor:'pointer' }}>
            Άνοιγμα σε νέο παράθυρο ↗
          </button>
        </div>
      )}
      {!blocked && (
        <button onClick={() => window.open(src, '_blank')}
          style={{ position:'absolute', bottom:10, right:10, padding:'6px 14px', borderRadius:10, border:'1px solid rgba(0,0,0,0.15)', background:'rgba(255,255,255,0.9)', color:'var(--ink2)', fontSize:11, fontWeight:600, cursor:'pointer', boxShadow:'0 1px 4px rgba(0,0,0,0.1)', zIndex:2 }}>
          ↗ Νέο παράθυρο
        </button>
      )}
    </div>
  );
}

function loadPickerApi() {
  return new Promise((resolve, reject) => {
    if (window.google?.picker) return resolve();
    const existing = document.getElementById('gapi-script');
    const onload = () => window.gapi.load('picker', { callback: resolve });
    if (existing) { onload(); return; }
    const s = document.createElement('script');
    s.id = 'gapi-script'; s.src = 'https://apis.google.com/js/api.js';
    s.onload = onload; s.onerror = reject; document.body.appendChild(s);
  });
}

/* ── Φωτογραφίες → PDF (client-side, χωρίς εξωτερική βιβλιοθήκη) ──
   Κάθε φωτογραφία γίνεται μία σελίδα A4 σε ενιαίο PDF (JPEG/DCTDecode) */
const fileToJpeg = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const MAX = 1600;
    let w = img.naturalWidth, h = img.naturalHeight;
    const sc = Math.min(1, MAX / Math.max(w, h));
    w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    cv.toBlob(async b => {
      if (!b) { reject(new Error('jpeg fail')); return; }
      resolve({ data: new Uint8Array(await b.arrayBuffer()), w, h });
    }, 'image/jpeg', 0.85);
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img load fail')); };
  img.src = url;
});

const buildPdfFromJpegs = (images) => {
  const enc = new TextEncoder();
  const chunks = []; let offset = 0; const xrefArr = [];
  const push = (s) => { const b = typeof s === 'string' ? enc.encode(s) : s; chunks.push(b); offset += b.length; };
  push('%PDF-1.4\n');
  const objCount = 2 + images.length * 3;
  const addObj = (num, body) => { xrefArr[num] = offset; push(`${num} 0 obj\n${body}\nendobj\n`); };
  const pageNums = images.map((_, i) => 3 + i * 3);
  addObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObj(2, `<< /Type /Pages /Kids [${pageNums.map(n => n + ' 0 R').join(' ')}] /Count ${images.length} >>`);
  images.forEach((im, i) => {
    const pn = 3 + i * 3, cn = pn + 1, xn = pn + 2;
    const A4W = 595, A4H = 842;
    const scale = Math.min(A4W / im.w, A4H / im.h);
    const w = im.w * scale, h = im.h * scale, x = (A4W - w) / 2, y = (A4H - h) / 2;
    addObj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4W} ${A4H}] /Resources << /XObject << /Im${i} ${xn} 0 R >> >> /Contents ${cn} 0 R >>`);
    const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${i} Do Q`;
    addObj(cn, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    xrefArr[xn] = offset;
    push(`${xn} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`);
    push(im.data);
    push('\nendstream\nendobj\n');
  });
  const xrefStart = offset;
  let xr = `xref\n0 ${objCount + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= objCount; n++) xr += String(xrefArr[n]).padStart(10, '0') + ' 00000 n \n';
  xr += `trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  push(xr);
  return new Blob(chunks, { type: 'application/pdf' });
};

async function photosToPdfFile(files) {
  const jpegs = [];
  for (const f of files) jpegs.push(await fileToJpeg(f));
  const blob = buildPdfFromJpegs(jpegs);
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  const name = `Φωτογραφίες_${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.pdf`;
  return new File([blob], name, { type: 'application/pdf' });
}

export default function Home() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [folders, setFolders] = useState([]);
  const [appsFolderId, setAppsFolderId] = useState(null);
  // «Πολυμέσα»: ειδικός φάκελος μέσα στον «Εφαρμογές» (δημιουργείται αυτόματα από το /api/folders)
  const [mediaFolderId, setMediaFolderId] = useState(null);
  const mediaUploadRef = useRef(null);
  const [extFolderId, setExtFolderId] = useState(null); // «Εφαρμογές / Ξένες εφαρμογές»
  const extUploadRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [minLoadDone, setMinLoadDone] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  // Κάτω μπάρα (κινητό): τοποθέτηση στο κάτω άκρο της ΟΡΑΤΗΣ οθόνης. Στο iOS (εγκατεστημένη εφαρμογή)
  // η «σταθερή» περιοχή μένει μερικές φορές κοντύτερη (π.χ. μετά το πληκτρολόγιο ή την επιστροφή από άλλη σελίδα)
  // και η μπάρα «ανεβαίνει» στη μέση της οθόνης — εδώ τη στερεώνουμε με βάση το visualViewport.
  const bottomNavRef = useRef(null);
  useEffect(() => {
    if (!isMobile) return;
    const vv = window.visualViewport;
    if (!vv) return;
    let raf = 0;
    const place = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = bottomNavRef.current; if (!el) return;
        const tag = document.activeElement?.tagName;
        const typing = (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && vv.height < window.innerHeight * 0.8;
        el.style.visibility = typing ? 'hidden' : '';
        el.style.top = Math.round(vv.offsetTop + vv.height - el.offsetHeight) + 'px';
        el.style.bottom = 'auto';
      });
    };
    const nudge = () => { try { window.scrollTo(window.scrollX, window.scrollY); } catch {} place(); setTimeout(place, 350); };
    vv.addEventListener('resize', place); vv.addEventListener('scroll', place);
    window.addEventListener('resize', place); window.addEventListener('scroll', place, { passive:true });
    window.addEventListener('orientationchange', nudge); window.addEventListener('pageshow', nudge);
    window.addEventListener('focusout', nudge); window.addEventListener('focusin', place);
    document.addEventListener('visibilitychange', nudge);
    place();
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener('resize', place); vv.removeEventListener('scroll', place);
      window.removeEventListener('resize', place); window.removeEventListener('scroll', place);
      window.removeEventListener('orientationchange', nudge); window.removeEventListener('pageshow', nudge);
      window.removeEventListener('focusout', nudge); window.removeEventListener('focusin', place);
      document.removeEventListener('visibilitychange', nudge);
    };
  }, [isMobile]);
  const [themePref, setThemePref] = useState('auto'); // auto | light | dark
  const [walletActive, setWalletActive] = useState(null);
  const [statActive, setStatActive] = useState(null);
  const [activeView, setActiveView] = useState('start'); // start (Αρχική) | home (Βιβλιοθήκη) | folder | favorites | newFiles | tagSearch | netBuilder
  const [openFolder, setOpenFolder] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [mobileZoom, setMobileZoom] = useState(1);
  const [busy, setBusy] = useState('');
  const uploadRef = useRef(null);

  // Ετικέτες & σχόλια στο viewer
  const [showMetaPanel, setShowMetaPanel] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [metaSaving, setMetaSaving] = useState(false);
  const [activeTagFilter, setActiveTagFilter] = useState(null);
  const saveTimer = useRef(null);
  const saveTimerQ = useRef(null);
  const saveTimerI = useRef(null);
  const saveTimerNetC = useRef(null);
  const saveTimerNetI = useRef(null);
  const saveTimerPdf = useRef(null);
  const currentNetRef = useRef(null);
  const networksRef = useRef([]);

  // Αναζήτηση με ετικέτες
  const [searchTags, setSearchTags] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [searchCategory, setSearchCategory] = useState('texts'); // 'texts' | 'networks' | 'apps'
  const [folderSearch, setFolderSearch] = useState('');

  // ── Προβολή «Εφαρμογές» ως κάρτες-φάκελοι ──
  const [appsFilter, setAppsFilter] = useState(null);     // null | 'favorites' | 'popular'
  const [appsSearchOn, setAppsSearchOn] = useState(false);
  const [appsSearchText, setAppsSearchText] = useState('');
  const [appsTagFilter, setAppsTagFilter] = useState(null);
  const [appsStatActive, setAppsStatActive] = useState(null);   // wallet (κινητό) — ποια στατιστική κάρτα
  const [appsWalletActive, setAppsWalletActive] = useState(null); // wallet (κινητό) — ποια εφαρμογή

  // ── Εφαρμογές GitHub (public/apps → apps-manifest.json) ──
  const [ghApps, setGhApps] = useState(null);        // null = φόρτωση · {folders, root}
  const [ghAppsError, setGhAppsError] = useState(false);
  const [ghOpenFolder, setGhOpenFolder] = useState(null); // όνομα ανοιχτού υποφακέλου GitHub
  const [myAppsSub, setMyAppsSub] = useState(null); // {id,name} — ανοιχτός υποφάκελος στο «Οι εφαρμογές μου»
  const [ghSearch, setGhSearch] = useState('');
  const [ghCopied, setGhCopied] = useState(null);    // path εφαρμογής που μόλις αντιγράφηκε
  const [ghAppVis, setGhAppVis] = useState({});      // { 'gh:<path>': visibility } — κατάσταση μοιράσματος εφαρμογών

  // Live & Συνδέσεις
  const [liveFile, setLiveFile] = useState(null);
  const [activeLiveTab, setActiveLiveTab] = useState(0);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkNameInput, setLinkNameInput] = useState('');
  const [customUrls, setCustomUrls] = useState([]);
  const [modalPickerSection, setModalPickerSection] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [liveSending, setLiveSending] = useState(false);
  const [liveToast, setLiveToast] = useState(null);
  const [visibilityPicker, setVisibilityPicker] = useState(null);
  const [visibilityDraft, setVisibilityDraft] = useState('none'); // πρόχειρη επιλογή — αποθηκεύεται μόνο με «Αποθήκευση»
  const [customRecipient, setCustomRecipient] = useState(''); // ψευδομέιλ εκτός συνδέσεων (όπως στη Light)
  const [shareMessage, setShareMessage] = useState('');
  const [networkData, setNetworkData] = useState({ connections:[], received:[], sent:[], inbox:[], unseenCount:0 });
  const [networkInviteEmail, setNetworkInviteEmail] = useState('');
  const [networkLoading, setNetworkLoading] = useState(false);
  const [expandedInbox, setExpandedInbox] = useState(null);
  const [inboxFilter, setInboxFilter] = useState(null); // null=όλα, string email, ή array emails (ομάδα)
  const [inboxShowAll, setInboxShowAll] = useState(false); // 10 + Περισσότερα
  const [liveItems, setLiveItems] = useState([]); // [{kind:'file'|'app'|'url', id?, name, url?}]
  const [liveUrlInput, setLiveUrlInput] = useState('');
  const [liveUrlName, setLiveUrlName] = useState('');
  const [liveYtInput, setLiveYtInput] = useState('');
  const [liveYtName, setLiveYtName] = useState('');
  const [liveCenterCode, setLiveCenterCode] = useState(null);
  const [liveExpiresAt, setLiveExpiresAt] = useState(null); // πότε λήγει το ενεργό Live (2 ώρες από την έναρξη)
  const [liveCenterBusy, setLiveCenterBusy] = useState(false);
  // ── Κουίζ + Live αποτελέσματα ──
  const [quizLinkInput, setQuizLinkInput] = useState('');
  const [quizLiveBusy, setQuizLiveBusy] = useState(false);
  // Ενεργοποιεί συνεδρία αποτελεσμάτων: προσθέτει στο Live το κουίζ (με #set+session)
  // και τη σελίδα αποτελεσμάτων. Απαιτεί σύνδεσμο κουίζ (κατά προτίμηση με #set=IDs).
  const activateQuizLive = async () => {
    const raw = quizLinkInput.trim();
    if (!raw || quizLiveBusy) return;
    setQuizLiveBusy(true);
    try {
      // Όνομα κουίζ από το τελευταίο τμήμα του path
      let quizName = 'Κουίζ';
      try { const u = new URL(raw, window.location.origin); quizName = decodeURIComponent((u.pathname.split('/').pop() || '').replace(/\.html?$/i, '')) || 'Κουίζ'; } catch (e) {}
      const r = await fetch('/api/quiz-results?start', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quizName }),
      });
      const d = await r.json();
      if (!d.code) { alert('Δεν ήταν δυνατή η έναρξη του κουίζ.'); return; }
      // Πρόσθεσε το session στο link του κουίζ, διατηρώντας το τυχόν #set=...
      const hasHash = raw.includes('#');
      const sep = hasHash ? (/[#&]$/.test(raw) ? '' : '&') : '#';
      const quizUrl = raw + sep + 'session=' + d.code;
      const resultsUrl = (typeof window !== 'undefined' ? window.location.origin : '') + '/results?code=' + d.code;
      addLiveItem({ kind: 'url', url: quizUrl, name: quizName });
      addLiveItem({ kind: 'url', url: resultsUrl, name: '📊 Αποτελέσματα · ' + d.code });
      setQuizLinkInput('');
      // Εμφάνισε ΑΜΕΣΩΣ το QR που θα σκανάρουν τα παιδιά (μέσω του υπάρχοντος QR popup / _ghUrl)
      setQrFile({ id: 'quizlive:' + d.code, name: 'Κουίζ ' + quizName + ' — κωδικός ' + d.code, _ghUrl: quizUrl });
    } catch (e) {
      alert('Σφάλμα ενεργοποίησης Κουίζ Live.');
    } finally {
      setQuizLiveBusy(false);
    }
  };

  // ── Ζωντανά στοιχεία: Ψηφοφορία · Νέφος λέξεων · Σύντομος λόγος ──
  // Ίδιο πρότυπο με activateQuizLive: start → κωδικός → προβολή στο Live + QR εισόδου.
  const [liveExtraBusy, setLiveExtraBusy] = useState(false);
  // 📜 Ιστορικό αποτελεσμάτων: { type:'poll'|'quiz', items:[...] }
  const [liveHistory, setLiveHistory] = useState(null);
  const loadLiveHistory = async (type) => {
    if (liveHistory?.type === type) { setLiveHistory(null); return; }
    try {
      const r = await fetch(type === 'poll' ? '/api/live-poll?history=1' : '/api/quiz-results?history=1');
      const d = await r.json();
      setLiveHistory({ type, items: d.items || [] });
    } catch { setLiveHistory({ type, items: [] }); }
  };
  const activateLiveExtra = async (type, body, viewPath, label) => {
    if (liveExtraBusy) return;
    setLiveExtraBusy(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const r = await fetch(`/api/live-${type}?start`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!d.code) { alert('Δεν ήταν δυνατή η έναρξη.'); return; }
      const joinUrl = `${origin}/join?type=${type}&code=${d.code}`;
      const viewUrl = `${origin}/${viewPath}?code=${d.code}` + (type === 'text' ? '&host=1' : '');
      addLiveItem({ kind: 'url', url: viewUrl, name: `${label} · ${d.code}` });
      setQrFile({ id: `${type}live:${d.code}`, name: `${label} — κωδικός ${d.code}`, _ghUrl: joinUrl });
    } catch (e) {
      alert('Σφάλμα ενεργοποίησης.');
    } finally {
      setLiveExtraBusy(false);
    }
  };
  const activatePoll = async () => {
    const question = window.prompt('Ερώτηση ψηφοφορίας:');
    if (!question) return;
    const raw = window.prompt('Επιλογές, χωρισμένες με κόμμα (π.χ. Ναι, Όχι, Ίσως):');
    if (!raw) return;
    const options = raw.split(',').map(s => s.trim()).filter(Boolean);
    if (options.length < 2) { alert('Χρειάζονται τουλάχιστον 2 επιλογές.'); return; }
    await activateLiveExtra('poll', { question, options }, 'poll-view', '🗳️ Ψηφοφορία');
  };
  const activateCloud = async () => {
    const prompt = window.prompt('Εκφώνηση νέφους (π.χ. «Ποιες έννοιες συνδέετε με τη μοναξιά;»):');
    if (!prompt) return;
    await activateLiveExtra('cloud', { prompt }, 'cloud-view', '☁️ Νέφος λέξεων');
  };
  const activateText = async () => {
    const prompt = window.prompt('Εκφώνηση (π.χ. «Γράψε τη θεματική πρόταση της παραγράφου»):');
    if (!prompt) return;
    await activateLiveExtra('text', { prompt }, 'text-view', '✍️ Σύντομες απαντήσεις');
  };

  const [liveSentItems, setLiveSentItems] = useState([]); // στοιχεία που βρίσκονται ΗΔΗ στο ενεργό live
  const [liveAddBusy, setLiveAddBusy] = useState(false);   // αποστολή προσθήκης σε εξέλιξη
  const [liveCenterSection, setLiveCenterSection] = useState(null); // ποιος φάκελος/εφαρμογές ανοιχτός
  // 📷 Φωτογραφίες → PDF για την παρουσίαση Live
  const [livePhotos, setLivePhotos] = useState([]); // [{file,url}]
  const [livePhotoBusy, setLivePhotoBusy] = useState(false);
  // 📄 Αρχεία από τη συσκευή (PDF / Word) → Drive → Live
  const [liveDocBusy, setLiveDocBusy] = useState('');
  const [createMenu, setCreateMenu] = useState(false); // μενού: Εικόνα / Αρχείο συσκευής / Νέο / Συγχώνευση
  const [createUpFolder, setCreateUpFolder] = useState(''); // φάκελος για εικόνα/αρχείο από το μενού
  const [createImgChoice, setCreateImgChoice] = useState(false); // εμφάνιση «Λήψη» / «Από φωτογραφίες»
  const camInputRef = useRef(null), galInputRef = useRef(null), devInputRef = useRef(null);
  const [createMenuFolder, setCreateMenuFolder] = useState(''); // προεπιλεγμένος φάκελος (αν ανοίγει από φάκελο)
  const [newDocForm, setNewDocForm] = useState(false); // φόρμα νέου εγγράφου
  const [newDocName, setNewDocName] = useState('');
  const [newDocFolder, setNewDocFolder] = useState('');
  const [newDocTemplate, setNewDocTemplate] = useState(''); // '' = κενό, αλλιώς id προτύπου
  const [newDocBusy, setNewDocBusy] = useState(false);
  const [inboxSaveTarget, setInboxSaveTarget] = useState(null); // fileId+i for which item shows folder picker
  const [userRole, setUserRole] = useState(null); // 'teacher'
  const [contactInfo, setContactInfo] = useState({}); // { email: {firstName,lastName,email,school,roleTitle,phone,note} }
  const [contactPicker, setContactPicker] = useState(null); // email του χρήστη που επεξεργαζόμαστε
  const [contactDraft, setContactDraft] = useState({});

  // ── Network Builder (Δίκτυα Κειμένων) ──
  const [networks, setNetworks] = useState([]);
  const [currentNetwork, setCurrentNetwork] = useState(null);
  const [netSaving, setNetSaving] = useState(false);
  const [netMsg, setNetMsg] = useState('');
  const [merging, setMerging] = useState(false);
  const [showNewNetForm, setShowNewNetForm] = useState(false);
  const [newNetName, setNewNetName] = useState('');
  const [newNetFolder, setNewNetFolder] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerMode, setPickerMode] = useState('texts'); // 'texts' | 'apps'
  const [netTagInput, setNetTagInput] = useState('');
  const [openAccordions, setOpenAccordions] = useState({});
  const [qrFile, setQrFile] = useState(null);
  const [qrCopied, setQrCopied] = useState(false);
  useEffect(() => { setQrCopied(false); }, [qrFile]);
  const [appsSubfolder, setAppsSubfolder] = useState(null); // {id,name} — ανοιχτός υποφάκελος στις Εφαρμογές
  // ── Ομάδες χρηστών + όψη «Εισερχ./Απεστ.» ──
  const [groups, setGroups] = useState([]);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState([]);
  const [newGroupPseudo, setNewGroupPseudo] = useState(''); // ψευδομέιλ για προσθήκη σε ομάδα
  const [groupMsg, setGroupMsg] = useState('');
  const [msgFolder, setMsgFolder] = useState(null); // {type:'inbox'|'sent'|'search'|'user'|'group', email?, group?, name}
  const [msgSearch, setMsgSearch] = useState('');
  const [msgWalletActive, setMsgWalletActive] = useState(null);
  const [msgSending, setMsgSending] = useState(false);      // αποστολή αρχείου από φάκελο χρήστη/ομάδας
  const [msgPhotoMode, setMsgPhotoMode] = useState(false);  // modal «Φωτογραφίες → PDF»
  const [msgPhotos, setMsgPhotos] = useState([]);           // [{file,url}]
  const [msgPhotoBusy, setMsgPhotoBusy] = useState(false);
  const [msgStatActive, setMsgStatActive] = useState(null);
  const isTeacher = userRole === 'teacher';

  const authErrRef = useRef(0);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
    // Μην αποσυνδέεις στο πρώτο σφάλμα: ένα παροδικό glitch ανανέωσης δεν πρέπει
    // να σε πετάει στο login. Δώσε μία ευκαιρία επανα-ανανέωσης· αποσύνδεση μόνο
    // αν το σφάλμα επιμείνει στον επόμενο κύκλο.
    if (session?.error === 'RefreshAccessTokenError') {
      authErrRef.current += 1;
      if (authErrRef.current >= 2) { signOut({ callbackUrl: '/login' }); return; }
      const t = setTimeout(() => { fetch('/api/auth/session?update=' + Date.now(), { cache: 'no-store' }).catch(() => {}); }, 4000);
      return () => clearTimeout(t);
    }
    authErrRef.current = 0;
  }, [status, session, router]);

  useEffect(() => { const t = setTimeout(() => setMinLoadDone(true), 1500); return () => clearTimeout(t); }, []);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    try { setThemePref(localStorage.getItem('lev_theme') || 'auto'); } catch {}
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // ── Θέμα: Αυτόματο (όπως η συσκευή) · Φωτεινό · Νυχτερινό — ισχύει μόνο σε αυτή τη σελίδα ──
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = themePref === 'auto' ? (mq.matches ? 'dark' : 'light') : themePref;
      document.documentElement.dataset.theme = t;
      const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'dark' ? '#1f1e1d' : '#f3f1ea';
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => { mq.removeEventListener?.('change', apply); };
  }, [themePref]);
  useEffect(() => () => { delete document.documentElement.dataset.theme; }, []);
  const cycleTheme = () => {
    const order = ['auto', 'light', 'dark'];
    const n = order[(order.indexOf(themePref) + 1) % order.length];
    setThemePref(n); try { localStorage.setItem('lev_theme', n); } catch {}
  };
  const themeLabel = themePref === 'dark' ? 'Νυχτερινό' : themePref === 'light' ? 'Φωτεινό' : 'Αυτόματο';
  const themeIcon = themePref === 'dark'
    ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>
    : themePref === 'light'
      ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>
      : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 010 17z" fill="currentColor"/></svg>;

  useEffect(() => { currentNetRef.current = currentNetwork; }, [currentNetwork]);
  useEffect(() => { networksRef.current = networks; }, [networks]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rf, rr] = await Promise.all([fetch('/api/folders'), fetch('/api/registry')]);
      const df = await rf.json(); const dr = await rr.json();
      setFolders(Array.isArray(df.folders) ? df.folders : []);
      setAppsFolderId(df.appsFolderId || null);
      setMediaFolderId(df.mediaFolderId || null);
      setExtFolderId(df.extFolderId || null);
      const allFiles = Array.isArray(dr.files) ? dr.files : [];
      setFiles(allFiles);
      // Ανασύσταση κατάστασης μοιράσματος εφαρμογών GitHub (entries με id 'gh:…')
      const appVis = {};
      allFiles.forEach((f) => { if (typeof f.id === 'string' && f.id.startsWith('gh:') && f.visibility && f.visibility !== 'none') appVis[f.id] = f.visibility; });
      setGhAppVis(appVis);
    } catch (e) {}
    setLoading(false);
  }, []);

  // ── Ανανέωση όταν το PWA επανέρχεται στο προσκήνιο ──
  // Το εγκατεστημένο PWA μένει «ζωντανό» στο παρασκήνιο για μέρες: χωρίς αυτό,
  // αρχεία που ανέβηκαν από άλλη συσκευή (π.χ. desktop) δεν φαίνονται παρά μόνο
  // με πλήρη επανεκκίνηση της εφαρμογής.
  useEffect(() => {
    if (status !== 'authenticated') return;
    let last = Date.now();
    const onVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (Date.now() - last < 5000) return; // όχι καταιγισμός σε γρήγορα tab switches
      last = Date.now();
      loadAll();
      loadNetworks(); // και τα δίκτυα — αλλιώς αποτυχία στο κρύο ξεκίνημα τα αφήνει άδεια για πάντα
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('pageshow', onVisible); // επιστροφή από bfcache (Safari)
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [status, loadAll]);
  const loadRole = async () => {
    try {
      const r = await fetch('/api/role');
      const d = await r.json();
      if (d.role) {
        // Η εφαρμογή μαθητή καταργήθηκε → το /login δείχνει μήνυμα παραπομπής στη σελίδα τάξης
        if (d.role === 'student') { router.replace('/login'); return; }
        setUserRole(d.role);
      } else {
        // Χωρίς ρόλο → αυτόματα «εκπαιδευτικός» (δεν υπάρχει πλέον επιλογή ρόλου)
        setUserRole('teacher');
        fetch('/api/role', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ role:'teacher' }) }).catch(() => {});
      }
    } catch {}
  };
  const loadCustomUrls = async () => {
    try { const r = await fetch('/api/custom-urls'); const d = await r.json(); setCustomUrls(d.urls || []); } catch {}
  };
  const addCustomUrl = async (name, url) => {
    const entry = { name: name.trim(), url: url.trim() };
    if (!entry.name || !entry.url) return;
    try {
      const r = await fetch('/api/custom-urls', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(entry) });
      const d = await r.json(); if (d.urls) setCustomUrls(d.urls);
    } catch {}
  };
  const removeCustomUrl = async (url) => {
    try {
      const r = await fetch('/api/custom-urls', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ url }) });
      const d = await r.json(); if (d.urls) setCustomUrls(d.urls);
    } catch {}
  };
  const resetCustomUrls = async () => {
    try {
      const r = await fetch('/api/custom-urls', { method:'PUT' });
      const d = await r.json(); if (d.urls) setCustomUrls(d.urls);
    } catch {}
  };
  // customUrls = πλήρης λίστα ιστοτόπων (defaults + custom), fallback σε SUGGESTED_URLS
  const allSuggestedUrls = customUrls.length > 0 ? customUrls : SUGGESTED_URLS;

  // Φόρτωση manifest εφαρμογών GitHub — παράγεται σε κάθε build από το scripts/generate-apps-manifest.js.
  // Καλείται στο άνοιγμα της σελίδας ΚΑΙ κάθε φορά που ανοίγει η προβολή «Εφαρμογές» (φρέσκια λίστα, παρακάμπτει κάθε cache).
  const loadGhApps = useCallback(() => {
    fetch('/apps-manifest.json?ts=' + Date.now(), { cache: 'no-store' })
      .then((r) => r.ok ? r.json() : Promise.reject(new Error('missing')))
      .then((d) => { setGhApps({ folders: d.folders || [], root: d.root || [] }); setGhAppsError(false); })
      .catch(() => { setGhApps((prev) => prev || { folders: [], root: [] }); setGhAppsError(true); });
  }, []);
  useEffect(() => { loadGhApps(); }, [loadGhApps]);

  useEffect(() => { if (status === 'authenticated') { loadAll(); loadNetwork(); loadNetworks(); loadRole(); loadCustomUrls(); loadContacts(); } }, [status, loadAll]);

  // ── Επαναφορά ενεργού Live (π.χ. μετά από ανανέωση σελίδας): ο server ξέρει το live_active:{email} ──
  useEffect(() => {
    if (status !== 'authenticated') return;
    (async () => {
      try {
        const r = await fetch('/api/live?active=1');
        if (!r.ok) return;
        const d = await r.json();
        if (!d.code) return;
        setLiveCenterCode(d.code);
        setLiveExpiresAt(d.data?.expiresAt || null);
        // Ανασύσταση των στοιχείων του live → σήμανση «σε live» + αποφυγή διπλοεγγραφών
        if (d.data) {
          const sent = [];
          if (d.data.fileId) sent.push({ kind:'file', id:d.data.fileId, name:d.data.title });
          else if (d.data.isUrl && d.data.src) sent.push({ kind:'url', url:d.data.src, name:d.data.title });
          (d.data.links || []).forEach(l => sent.push(l.type === 'url'
            ? { kind:'url', url:l.url, name:l.name }
            : { kind:'file', id:l.targetId, name:l.name }));
          setLiveSentItems(sent);
          setLiveItems(p => p.length ? p : sent); // αν η λίστα είναι κενή, δείξε το περιεχόμενο του live
        }
      } catch {}
    })();
  }, [status]);
  // Περιοδική ανανέωση δικτύου ώστε να εμφανίζεται το κόκκινο σήμα όταν έρχεται νέα αποστολή
  useEffect(() => { if (status !== 'authenticated') return; const iv = setInterval(() => { loadNetwork(); }, 30000); return () => clearInterval(iv); }, [status]);

  // ── Φάκελοι ──
  const addFolder = async () => {
    const name = prompt('Όνομα νέου φακέλου:');
    if (!name || !name.trim()) return;
    setBusy('folder');
    try {
      const r = await fetch('/api/folders', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name: name.trim() }) });
      const d = await r.json();
      if (!r.ok) alert(d.error || 'Σφάλμα δημιουργίας φακέλου'); else setFolders(d.folders);
    } catch (e) { alert('Σφάλμα: ' + e.message); }
    setBusy('');
  };
  const removeFolder = async (folder) => {
    const choice = prompt(`Διαγραφή του φακέλου «${folder.name}».\n\n  1 = αφαίρεση μόνο από τη λίστα (τα αρχεία μένουν στο Drive)\n  2 = διαγραφή και από το Google Drive (στον κάδο)\n\n(Άκυρο για ακύρωση)`, '1');
    if (choice !== '1' && choice !== '2') return;
    setBusy('folder');
    try {
      const r = await fetch('/api/folders', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: folder.id, deleteFromDrive: choice === '2' }) });
      const d = await r.json();
      if (d.folders) setFolders(d.folders);
      setFiles((prev) => prev.filter((f) => f.folderId !== folder.id));
      if (openFolder?.id === folder.id) { setOpenFolder(null); setActiveView('home'); }
    } catch (e) { alert('Σφάλμα: ' + e.message); }
    setBusy('');
  };
  const renameFolder = async (folder) => {
    const name = prompt('Νέο όνομα φακέλου:', folder.name);
    if (!name || !name.trim() || name.trim() === folder.name) return;
    const newName = name.trim();
    setBusy('folder');
    // optimistic ενημέρωση UI
    setFolders((prev) => prev.map((f) => f.id === folder.id ? { ...f, name: newName } : f));
    if (openFolder?.id === folder.id) setOpenFolder((o) => o ? { ...o, name: newName } : o);
    try {
      // Μετονομασία του πραγματικού φακέλου στο Drive
      try { await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}`, { method:'PATCH', headers:{ Authorization:'Bearer ' + session.accessToken, 'Content-Type':'application/json' }, body: JSON.stringify({ name: newName }) }); } catch {}
      // Ενημέρωση μητρώου (χρειάζεται PATCH στο /api/folders για μόνιμη αποθήκευση)
      const r = await fetch('/api/folders', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: folder.id, name: newName }) });
      if (r.ok) { const d = await r.json(); if (d.folders) setFolders(d.folders); }
    } catch (e) {}
    setBusy('');
  };

  // ── Μητρώο ──
  const registerFiles = async (items) => {
    const r = await fetch('/api/registry', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ files: items }) });
    const d = await r.json(); if (d.files) setFiles(d.files);
  };

  // ── Νέο έγγραφο: κενό Google Doc ή αντίγραφο προτύπου → register → άνοιγμα ──
  const createNewDoc = async () => {
    const name = newDocName.trim();
    if (!name || !newDocFolder || newDocBusy) return;
    setNewDocBusy(true);
    try {
      let doc;
      if (newDocTemplate) {
        // Αντιγραφή προτύπου με νέο όνομα, στον επιλεγμένο φάκελο
        const res = await fetch(`https://www.googleapis.com/drive/v3/files/${newDocTemplate}/copy?fields=id,name,mimeType`,
          { method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken, 'Content-Type':'application/json' }, body: JSON.stringify({ name, parents:[newDocFolder] }) });
        doc = await res.json();
      } else {
        // Κενό Google Doc
        const meta = { name, mimeType: 'application/vnd.google-apps.document', parents: [newDocFolder] };
        const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType',
          { method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken, 'Content-Type':'application/json' }, body: JSON.stringify(meta) });
        doc = await res.json();
      }
      if (doc.id) {
        await registerFiles([{ id:doc.id, name:doc.name, mimeType:doc.mimeType, folderId:newDocFolder }]);
        window.open(`https://docs.google.com/document/d/${doc.id}/edit`, '_blank');
        setNewDocForm(false); setNewDocName(''); setNewDocFolder(''); setNewDocTemplate('');
      } else {
        alert('Σφάλμα δημιουργίας εγγράφου');
      }
    } catch (e) { alert('Σφάλμα: ' + e.message); }
    setNewDocBusy(false);
  };
  const patchMeta = async (id, body) => {
    setMetaSaving(true);
    try {
      await fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id, ...body }) });
    } catch (e) {}
    setMetaSaving(false);
  };

  // ── Ετικέτες & σχόλια ──
  const fileOf = (id) => files.find((f) => f.id === id) || {};
  const fileTags = (id) => fileOf(id).tags || [];
  const fileComment = (id) => fileOf(id).comment || '';
  const addTag = (id, tag) => {
    const t = (tag||'').trim(); if (!t) return;
    const cur = fileTags(id); if (cur.includes(t)) return;
    const next = [...cur, t];
    setFiles((p) => p.map((f) => f.id === id ? { ...f, tags: next } : f));
    patchMeta(id, { tags: next }); setTagInput('');
  };
  const removeTag = (id, tag) => {
    const next = fileTags(id).filter((t) => t !== tag);
    setFiles((p) => p.map((f) => f.id === id ? { ...f, tags: next } : f));
    patchMeta(id, { tags: next });
  };
  const updateComment = (id, value) => {
    setFiles((p) => p.map((f) => f.id === id ? { ...f, comment: value } : f));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => patchMeta(id, { comment: value }), 800);
  };
  const fileInfo = (id) => fileOf(id).info || '';
  const updateInfo = (id, value) => {
    setFiles((p) => p.map((f) => f.id === id ? { ...f, info: value } : f));
    if (saveTimerI.current) clearTimeout(saveTimerI.current);
    saveTimerI.current = setTimeout(() => patchMeta(id, { info: value }), 800);
  };
  const fileQuestions = (id) => fileOf(id).questions || '';
  const updateQuestions = (id, value) => {
    setFiles((p) => p.map((f) => f.id === id ? { ...f, questions: value } : f));
    if (saveTimerQ.current) clearTimeout(saveTimerQ.current);
    saveTimerQ.current = setTimeout(() => patchMeta(id, { questions: value }), 800);
    // Αν το αρχείο είναι PDF δικτύου, αναγέννησε το PDF μετά από μεγαλύτερη καθυστέρηση
    // Αναγνώριση: με pdfFileId, με μόνιμη ταυτότητα networkId, ή με τη σύμβαση ονόματος {δίκτυο}.pdf
    const fObj = fileOf(id);
    const qNet = networksRef.current.find(n => n.pdfFileId === id || (fObj?.networkId && n.id === fObj.networkId) || (fObj?.name && fObj.name === n.name + '.pdf'));
    if (qNet) {
      if (saveTimerPdf.current) clearTimeout(saveTimerPdf.current);
      saveTimerPdf.current = setTimeout(() => regenerateNetworkPdf(id, value, qNet), 2000);
    }
  };
  const fileLinks = (id) => fileOf(id).links || [];
  const addLink = (id, link) => {
    const cur = fileLinks(id);
    const next = [...cur, link];
    setFiles((p) => p.map((f) => f.id === id ? { ...f, links: next } : f));
    patchMeta(id, { links: next });
  };
  const removeLink = (id, idx) => {
    const next = fileLinks(id).filter((_, i) => i !== idx);
    setFiles((p) => p.map((f) => f.id === id ? { ...f, links: next } : f));
    patchMeta(id, { links: next });
  };
  const loadNetwork = async () => {
    try { const r = await fetch('/api/network'); const d = await r.json(); setNetworkData(d); } catch(e) {}
  };

  // ── Στοιχεία επικοινωνίας συνδέσεων ──
  const loadContacts = async () => {
    try { const r = await fetch('/api/contact-info'); const d = await r.json(); setContactInfo(d.contacts || {}); } catch(e) {}
  };
  const openContactPicker = (email) => {
    const existing = contactInfo[email] || {};
    const conn = (networkData.connections||[]).find(c=>c.email===email);
    setContactDraft({
      firstName: existing.firstName || '',
      lastName: existing.lastName || (conn?.name && !conn.name.includes('@') ? conn.name : ''),
      email,
      school: existing.school || '',
      roleTitle: existing.roleTitle || '',
      phone: existing.phone || '',
      note: existing.note || '',
    });
    setContactPicker(email);
  };
  const saveContact = async () => {
    const email = contactPicker;
    if (!email) return;
    setContactInfo(prev => ({ ...prev, [email]: { ...contactDraft } }));
    try { await fetch('/api/contact-info', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ email, info: contactDraft }) }); } catch(e) {}
    setContactPicker(null);
  };

  // ── Network Builder (Δίκτυα Κειμένων) ─────────────────────────────────
  const loadNetworks = async () => {
    try {
      const r = await fetch('/api/networks');
      const d = await r.json();
      if (!r.ok) return null; // π.χ. 401 στο κρύο ξεκίνημα — ΜΗΝ μηδενίσεις τη λίστα
      const normalized = (d.networks || []).map(n => ({ ...n, items: Array.isArray(n.items) ? n.items : [], tags: Array.isArray(n.tags) ? n.tags : [], comment: n.comment || '', info: n.info || '' }));
      setNetworks(normalized);
      return normalized;
    } catch (e) { return null; } // αποτυχία δικτύου: κράτα ό,τι υπάρχει, θα ξαναδοκιμαστεί
  };
  const saveNetworkData = async (net) => {
    setNetSaving(true); setNetMsg('');
    try {
      const r = await fetch('/api/networks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(net) });
      const d = await r.json();
      if (r.ok) { setNetMsg('✓ Αποθηκεύτηκε'); setTimeout(() => setNetMsg(''), 2000); setNetSaving(false); return d.driveFileId; }
      else setNetMsg('✗ Σφάλμα');
    } catch { setNetMsg('✗ Σφάλμα'); }
    setNetSaving(false);
    return null;
  };
  const createNetworkItem = async () => {
    if (!newNetName.trim() || !newNetFolder) return;
    const net = { id: Date.now().toString(), name: newNetName.trim(), folderId: newNetFolder, items: [], tags: [], comment: '', info: '', pdfFileId: null, driveFileId: null };
    setNewNetName(''); setShowNewNetForm(false);
    const driveFileId = await saveNetworkData(net);
    if (!driveFileId) { setNetMsg('✗ Αποτυχία δημιουργίας'); return; }
    const newNet = { ...net, driveFileId };
    setNetworks(prev => [newNet, ...prev]);
    setCurrentNetwork(newNet);
  };
  const deleteNetworkItem = async (net) => {
    if (!confirm(`Διαγραφή δικτύου «${net.name}»;`)) return;
    if (!net.driveFileId) { setNetworks(prev => prev.filter(n => n.id !== net.id)); if (currentNetwork?.id === net.id) setCurrentNetwork(null); return; }
    try {
      await fetch('/api/networks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: net.id, driveFileId: net.driveFileId }) });
      setNetworks(prev => prev.filter(n => n.id !== net.id));
      if (currentNetwork?.id === net.id) setCurrentNetwork(null);
    } catch { alert('Σφάλμα διαγραφής'); }
  };
  const updateNet = (updated) => {
    const safe = { ...updated, items: Array.isArray(updated.items) ? updated.items : [], tags: Array.isArray(updated.tags) ? updated.tags : [], comment: updated.comment || '', info: updated.info || '' };
    setCurrentNetwork(safe);
    setNetworks(prev => prev.map(n => n.id === safe.id ? safe : n));
  };
  const addFileToNetwork = (file) => {
    if (!currentNetwork) return;
    const currentItems = currentNetwork.items || [];
    if (currentItems.some(i => i.fileId === file.id)) return;
    // Εισαγωγή δομημένων ερωτήσεων
    const metaQ = fileQuestions(file.id);
    let importedQs = [];
    try {
      const parsed = JSON.parse(metaQ);
      if (Array.isArray(parsed)) {
        importedQs = parsed.filter(q => q.text?.trim()).map(q => ({ id: newQid(), code: q.code || '', text: q.text, selected: false }));
      }
    } catch {
      if (metaQ && typeof metaQ === 'string' && metaQ.trim()) {
        importedQs = [{ id: newQid(), code: '', text: metaQ.trim(), selected: false }];
      }
    }
    // Συγκέντρωση ετικετών, σχολίων, πληροφοριών από το αρχείο
    const srcTags = fileTags(file.id);
    const srcComment = fileComment(file.id);
    const srcInfo = fileInfo(file.id);
    const mergedTags = [...new Set([...(currentNetwork.tags || []), ...srcTags])];
    const shortName = (file.name || '').replace(/\.[^.]+$/, '');
    let mergedComment = currentNetwork.comment || '';
    if (srcComment.trim()) {
      mergedComment = mergedComment ? mergedComment + '\n\n' + '▸ ' + shortName + ':\n' + srcComment.trim() : '▸ ' + shortName + ':\n' + srcComment.trim();
    }
    let mergedInfo = currentNetwork.info || '';
    if (srcInfo.trim()) {
      mergedInfo = mergedInfo ? mergedInfo + '\n\n' + '▸ ' + shortName + ':\n' + srcInfo.trim() : '▸ ' + shortName + ':\n' + srcInfo.trim();
    }
    const item = { fileId: file.id, name: file.name, questions: importedQs };
    const updated = { ...currentNetwork, items: [...currentItems, item], tags: mergedTags, comment: mergedComment, info: mergedInfo };
    updateNet(updated); saveNetworkData(updated);
    setOpenAccordions(prev => ({ ...prev, [file.id]: true }));
  };
  const removeFromNetwork = (fileId) => {
    const updated = { ...currentNetwork, items: currentNetwork.items.filter(i => i.fileId !== fileId) };
    updateNet(updated); saveNetworkData(updated);
  };
  const moveNetItem = (idx, dir) => {
    const items = [...currentNetwork.items]; const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    [items[idx], items[target]] = [items[target], items[idx]];
    const updated = { ...currentNetwork, items };
    updateNet(updated); saveNetworkData(updated);
  };
  const addNetQuestion = (fileId, code) => {
    const targetFileId = fileId || (currentNetwork.items[0]?.fileId);
    if (!targetFileId) return;
    const items = currentNetwork.items.map(item => item.fileId !== targetFileId ? item : { ...item, questions: [...item.questions, { id: newQid(), code: code || '', text: '', selected: false }] });
    updateNet({ ...currentNetwork, items });
  };
  const updateNetQuestion = (fileId, qid, field, value) => {
    const items = currentNetwork.items.map(item => item.fileId !== fileId ? item : { ...item, questions: item.questions.map(q => q.id === qid ? { ...q, [field]: value } : q) });
    updateNet({ ...currentNetwork, items });
  };
  const removeNetQuestion = (fileId, qid) => {
    const items = currentNetwork.items.map(item => item.fileId !== fileId ? item : { ...item, questions: item.questions.filter(q => q.id !== qid) });
    const updated = { ...currentNetwork, items };
    updateNet(updated); saveNetworkData(updated);
  };
  const toggleNetQuestionSelected = (fileId, qid) => {
    const items = currentNetwork.items.map(item => item.fileId !== fileId ? item : { ...item, questions: item.questions.map(q => q.id === qid ? { ...q, selected: !q.selected } : q) });
    const updated = { ...currentNetwork, items };
    updateNet(updated); saveNetworkData(updated);
  };
  const saveNetQuestionsNow = () => { if (currentNetwork) saveNetworkData(currentNetwork); };

  // ── Αναγέννηση PDF δικτύου όταν αλλάζουν ερωτήσεις από κάρτα/modal ──
  const regenerateNetworkPdf = async (fileId, questionsRaw, netArg) => {
    const net = netArg || networksRef.current.find(n => n.pdfFileId === fileId);
    if (!net || !net.items?.length) return;
    const parsedQs = parseQuestions(questionsRaw);
    const nonEmptyQs = parsedQs.filter(q => q.text?.trim());
    const filteredItems = net.items.map((item, idx) => ({
      ...item,
      questions: idx === 0
        ? nonEmptyQs.map(q => ({ id: 'final_' + q.code, code: q.code, text: q.text, selected: true }))
        : [],
    }));
    // Στόχος του merge: ΤΟ ΑΡΧΕΙΟ ΠΟΥ ΑΓΓΙΞΕ ο χρήστης (fileId) — όχι το τυχόν
    // ξεπερασμένο net.pdfFileId. Έτσι ο δεσμός συγκλίνει στο σωστό αντίγραφο.
    const filteredNetwork = { ...net, pdfFileId: fileId, items: filteredItems };
    try {
      const r = await fetch('/api/networks/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ network: filteredNetwork }),
      });
      const d = await r.json();
      if (r.ok) {
        const updated = { ...net, pdfFileId: d.pdfFileId, pdfFilename: d.pdfFilename };
        setNetworks(prev => prev.map(n => n.id === net.id ? updated : n));
        saveNetworkData(updated); // μονιμοποίηση του νέου pdfFileId — αλλιώς μετά από reload το δίκτυο «χάνει» το PDF του
        // Σφράγισε το ΝΕΟ συγχωνευμένο αρχείο με τη μόνιμη ταυτότητα του δικτύου
        // (νέο fileId μετά την αναγέννηση → αλλιώς χάνει networkId/ετικέτα «Δίκτυο» και το 🔄 δεν το ξαναβρίσκει)
        try {
          await fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ id: d.pdfFileId, networkId: net.id, _isNetwork: true, tags: [...new Set(['Δίκτυο', ...(net.tags||[])])] }) });
        } catch {}
        setNetMsg('✓ PDF ενημερώθηκε');
        setTimeout(() => setNetMsg(''), 2500);
        return d.pdfFileId; // νέο id του συγχωνευμένου PDF
      } else {
        setNetMsg('✗ Αποτυχία αναγέννησης PDF');
        setTimeout(() => setNetMsg(''), 2500);
      }
    } catch {
      setNetMsg('✗ Σφάλμα αναγέννησης PDF');
      setTimeout(() => setNetMsg(''), 2500);
    }
    return null;
  };

  // ── Ανανέωση συγχωνευμένου PDF με το ΤΡΕΧΟΝ περιεχόμενο των πηγαίων κειμένων ──
  // Ο server ξαναδιαβάζει τα πηγαία αρχεία σε κάθε συγχώνευση, οπότε τυχόν αλλαγές
  // στα κείμενα ενσωματώνονται. Οι αποθηκευμένες ερωτήσεις του PDF διατηρούνται.
  const [netRefreshing, setNetRefreshing] = useState(null); // id δικτύου σε ανανέωση
  const refreshNetworkPdf = async (net, srcFile) => {
    if ((!net?.pdfFileId && !srcFile?.id) || netRefreshing) return null;
    setNetRefreshing(net.id);
    showPrintToast('⏳ Ανανέωση από τα πηγαία κείμενα…');
    // Στόχος: το αρχείο που πατήθηκε. Ερωτήσεις: ΠΑΝΤΑ από τη ζωντανή κατάσταση
    // (το srcFile μπορεί να είναι παγωμένο στιγμιότυπο του modal με παλιές ερωτήσεις —
    // αν περάσει, η αναγέννηση επαναφέρει/ξαναγράφει τα αρχικά ερωτήματα).
    const targetId = srcFile?.id || net.pdfFileId;
    const fresh = files.find((x) => x.id === targetId);
    const newId = await regenerateNetworkPdf(targetId, (fresh?.questions ?? srcFile?.questions) || '', net);
    await loadAll(); // το pdfFileId μπορεί να άλλαξε — φρέσκια λίστα αρχείων
    hidePrintToast();
    showPrintToast(newId ? '✓ Το PDF ενημερώθηκε' : '✗ Αποτυχία ανανέωσης — δοκίμασε ξανά');
    setTimeout(hidePrintToast, 2500);
    setNetRefreshing(null);
    return newId;
  };
  // Ανανέωση με αφετηρία την ΚΑΡΤΑ ή το modal του συγχωνευμένου αρχείου
  // Εύρεση δικτύου: μόνιμη ταυτότητα networkId → pdfFileId → αποθηκευμένο pdfFilename
  // → σύμβαση ονόματος {όνομα δικτύου}.pdf (καλύπτει παλιά αντίγραφα χωρίς μεταδεδομένα).
  // Ανθεκτική σύγκριση ονομάτων: αγνοεί πεζά/κεφαλαία, την κατάληξη .pdf,
  // κενά και τυχόν αριθμητικό επίθεμα του Drive (π.χ. « (1)») που σπάει την ακριβή ισότητα.
  const normName = (s) => (s || '').toLowerCase().replace(/\.pdf$/i, '').replace(/\s*\(\d+\)\s*$/, '').trim();
  const matchNet = (list, id, name, nid) =>
    (nid ? list.find((n) => n.id === nid) : null)
    || list.find((n) => n.pdfFileId === id)
    || (name ? list.find((n) => (n.pdfFilename && n.pdfFilename === name) || name === n.name + '.pdf') : null)
    || (name ? list.find((n) => (n.pdfFilename && normName(n.pdfFilename) === normName(name)) || normName(name) === normName(n.name)) : null)
    || null;
  const netOfFile = (id, name, nid) => matchNet(networks, id, name, nid);
  const netRefreshByFile = async (f) => {
    let net = netOfFile(f.id, f.name, f.networkId);
    if (!net) {
      // Η λίστα δικτύων μπορεί να μη φορτώθηκε (π.χ. 401 στο κρύο ξεκίνημα του PWA) —
      // φρέσκια φόρτωση και δεύτερη προσπάθεια πριν παραδοθούμε.
      const fresh = await loadNetworks();
      if (fresh) net = matchNet(fresh, f.id, f.name, f.networkId);
    }
    if (!net) { alert('Δεν βρέθηκε το δίκτυο αυτού του αρχείου. Άνοιξε το δίκτυο στα «Δίκτυα» και πάτησε Συγχώνευση για να ξαναδεθεί.'); return null; }
    return refreshNetworkPdf(net, f);
  };
  const refreshViewingNetwork = async () => {
    if (!viewing) return;
    const newId = await netRefreshByFile(viewing);
    if (newId) setViewing((v) => v ? { ...v, id: newId, previewUrl: undefined } : v);
  };

  // ── Αυτο-επιδιόρθωση δεσμού δικτύου↔PDF μετά τη φόρτωση ──
  // Δίκτυα από παλαιότερες εκδόσεις δεν έχουν αποθηκευμένο pdfFileId/pdfFilename
  // στο JSON τους → μετά από reload η κάρτα «ξεχνά» ότι το PDF είναι δίκτυο
  // (χάνει το 🔄, εμφανίζει διπλή εκτύπωση+ερωτήσεις). Εδώ ο δεσμός ξαναχτίζεται
  // με τη σύμβαση ονομασίας του merge ({όνομα δικτύου}.pdf) και ΑΠΟΘΗΚΕΥΕΤΑΙ — μία φορά.
  const netHealRan = useRef(false);
  useEffect(() => {
    if (netHealRan.current || !networks.length || !files.length) return;
    netHealRan.current = true;
    const fixes = [];
    for (const n of networks) {
      if (n.pdfFileId && files.some((f) => f.id === n.pdfFileId)) continue; // δεσμός υγιής
      const pdfName = `${n.name}.pdf`;
      const cand = files.find((f) => f.networkId === n.id)
        || files.find((f) => f.name === pdfName && ((f.tags || []).includes('Δίκτυο') || (f.comment || '').startsWith('Δίκτυο:') || f._isNetwork))
        || files.find((f) => f.name === pdfName);
      if (cand && cand.id !== n.pdfFileId) fixes.push({ ...n, pdfFileId: cand.id, pdfFilename: cand.name });
    }
    if (fixes.length) {
      setNetworks((prev) => prev.map((p) => fixes.find((x) => x.id === p.id) || p));
      fixes.forEach((x) => {
        saveNetworkData(x);
        // Σφράγισε και το ίδιο το αρχείο με τη μόνιμη ταυτότητα → μελλοντικά matchNet
        // το βρίσκει από το networkId, ανεξάρτητα από όνομα ή αλλαγή pdfFileId.
        fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ id: x.pdfFileId, networkId: x.id, _isNetwork: true }) }).catch(() => {});
      });
    }
  }, [networks, files]);

  // ── Φρέσκια λίστα δικτύων κάθε φορά που ανοίγει η «Δημιουργία Δικτύων» ──
  // Χωρίς αυτό, αν το αρχικό loadNetworks απέτυχε (π.χ. 401 σε κρύο ξεκίνημα του PWA)
  // ή αν δημιουργήθηκε δίκτυο από άλλη συσκευή, η οθόνη έδειχνε «Δεν υπάρχουν δίκτυα
  // ακόμα» παρόλο που υπάρχουν στο Drive. Τώρα η λίστα ανανεώνεται με το που την ανοίγεις.
  useEffect(() => {
    if (activeView === 'netBuilder' && status === 'authenticated') loadNetworks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, status]);

  // ── Μεταδεδομένα δικτύου (ετικέτες, σχόλια, πληροφορίες) ──
  const addNetTag = (tag) => {
    if (!currentNetwork) return;
    const t = (tag || '').trim(); if (!t) return;
    const cur = currentNetwork.tags || [];
    if (cur.includes(t)) return;
    const updated = { ...currentNetwork, tags: [...cur, t] };
    updateNet(updated); saveNetworkData(updated);
  };
  const removeNetTag = (tag) => {
    if (!currentNetwork) return;
    const updated = { ...currentNetwork, tags: (currentNetwork.tags || []).filter(t => t !== tag) };
    updateNet(updated); saveNetworkData(updated);
  };
  const updateNetComment = (value) => {
    if (!currentNetwork) return;
    const updated = { ...currentNetwork, comment: value };
    updateNet(updated);
    if (saveTimerNetC.current) clearTimeout(saveTimerNetC.current);
    saveTimerNetC.current = setTimeout(() => { if (currentNetRef.current) saveNetworkData(currentNetRef.current); }, 800);
  };
  const updateNetInfo = (value) => {
    if (!currentNetwork) return;
    const updated = { ...currentNetwork, info: value };
    updateNet(updated);
    if (saveTimerNetI.current) clearTimeout(saveTimerNetI.current);
    saveTimerNetI.current = setTimeout(() => { if (currentNetRef.current) saveNetworkData(currentNetRef.current); }, 800);
  };
  const toggleAccordion = (fileId) => setOpenAccordions(prev => ({ ...prev, [fileId]: !prev[fileId] }));
  const mergeAndSave = async () => {
    if (!currentNetwork?.items?.length) { alert('Προσθέστε κείμενα πρώτα.'); return; }
    setMerging(true); setNetMsg('');
    // ── Συγκέντρωση μεταδεδομένων ΠΡΙΝ τη δημιουργία ──
    const allTags = [...new Set(currentNetwork.items.flatMap(item => fileTags(item.fileId)))];
    const allComment = currentNetwork.items
      .map(item => { const c = fileComment(item.fileId); return c.trim() ? '▸ ' + (item.name || '').replace(/\.[^.]+$/, '') + ':\n' + c.trim() : ''; })
      .filter(Boolean).join('\n\n');
    const allInfo = currentNetwork.items
      .map(item => { const inf = fileInfo(item.fileId); return inf.trim() ? '▸ ' + (item.name || '').replace(/\.[^.]+$/, '') + ':\n' + inf.trim() : ''; })
      .filter(Boolean).join('\n\n');
    // Φιλτραρισμένο δίκτυο: μόνο τσεκαρισμένες, ομαδοποιημένες ερωτήσεις → server
    const selectedQs = currentNetwork.items.flatMap(item =>
      (item.questions || []).filter(q => q.selected && q.text?.trim()).map(q => ({ code: q.code || '', text: q.text.trim(), selected: true }))
    );
    const finalQuestions = Q_CODES.map(code => {
      const texts = selectedQs.filter(q => q.code === code).map(q => q.text);
      return { code, text: texts.join('\n\n') };
    }).filter(q => q.text);
    const filteredItems = currentNetwork.items.map((item, idx) => ({
      ...item,
      questions: idx === 0
        ? finalQuestions.map(q => ({ id: 'final_' + q.code, code: q.code, text: q.text, selected: true }))
        : []
    }));
    const filteredNetwork = { ...currentNetwork, items: filteredItems };
    try {
      const r = await fetch('/api/networks/merge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ network: filteredNetwork }) });
      const d = await r.json();
      if (r.ok) {
        const updated = { ...currentNetwork, pdfFileId: d.pdfFileId, pdfFilename: d.pdfFilename };
        updateNet(updated);
        saveNetworkData(updated);
        // Ο server αποθήκευσε ήδη τις ερωτήσεις (ομαδοποιημένες) στο registry.
        // PATCH μόνο tags/comment/info — ΟΧΙ questions (τα χειρίζεται ο server).
        const metaPatch = { _isNetwork: true, networkId: currentNetwork.id };
        // ΠΡΟΣΟΧΗ: διατήρηση της ετικέτας «Δίκτυο» — χωρίς αυτήν η κάρτα «ξεχνά»
        // ότι είναι δίκτυο μετά από reload (χάνει το 🔄, εμφανίζει διπλή εκτύπωση+ερωτήσεις)
        if (allTags.length) metaPatch.tags = [...new Set(['Δίκτυο', ...allTags])];
        if (allComment) metaPatch.comment = allComment;
        if (allInfo) metaPatch.info = allInfo;
        if (Object.keys(metaPatch).length) {
          const pr = await fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: d.pdfFileId, ...metaPatch }) });
          const pd = await pr.json();
          if (pd.files) setFiles(pd.files);
        } else {
          await loadAll();
        }
        setNetMsg('✓ PDF + μεταδεδομένα αποθηκεύτηκαν');
      }
      else setNetMsg(`✗ ${d.error || 'Σφάλμα'}`);
    } catch { setNetMsg('✗ Σφάλμα σύνδεσης'); }
    setMerging(false); setTimeout(() => setNetMsg(''), 4000);
  };
  const printWithQuestions = async (f) => {
    const qs = f.questions;
    if (!hasAnyQuestions(qs)) return;
    // Χωρίς window.open: το PDF πάει κατευθείαν στο φύλλο κοινής χρήσης (κινητό)
    // ή στον διάλογο εκτυπωτή (desktop). Στον Safari (Mac) προανοίγουμε καρτέλα
    // (σύγχρονα, στο user gesture) όπου θα φορτωθεί το PDF για εκτύπωση με ⌘P.
    let preWin = null;
    if (isSafariDesktop()) {
      preWin = window.open('', '_blank');
      if (preWin) preWin.document.write('<html><head><title>Εκτύπωση…</title></head><body style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;color:#888">⏳ Δημιουργία PDF…</body></html>');
    }
    showPrintToast();
    try {
      const r = await fetch('/api/print-with-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId: f.id, fileName: f.name, questions: qs }),
      });
      if (!r.ok) { if (preWin) preWin.close(); alert('✗ Σφάλμα δημιουργίας PDF'); return; }
      const blob = await r.blob();
      await printPdfBlob(blob, (f.name || 'αρχείο').replace(/\.[^.]+$/, '') + ' — ερωτήσεις', preWin);
    } catch (e) { if (preWin) preWin.close(); alert('✗ ' + e.message); }
    finally { hidePrintToast(); }
  };

  const openLive = async (f) => {
    if (liveSending) return;
    const fLinks = fileLinks(f.id); // μπορεί να είναι κενό — επιτρέπεται live μεμονωμένου
    setLiveSending(true);
    try {
      const r = await fetch('/api/live', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ file:{ id:f.id, name:f.name, tags:f.tags||[], questions:f.questions||'' }, links:fLinks }) });
      const d = await r.json();
      if (d.code) {
        const url = `${window.location.origin}/live?code=${d.code}`;
        try { await navigator.clipboard.writeText(url); } catch(e) {}
        setLiveToast({ code:d.code, url });
        setTimeout(() => setLiveToast(null), 8000);
        // Συγχρονισμός πίνακα ελέγχου: αυτό είναι πλέον το ενεργό live
        const its = [{ kind:'file', id:f.id, name:f.name }, ...linksToItems(fLinks)];
        setLiveCenterCode(d.code); setLiveExpiresAt(Date.now() + 2 * 3600 * 1000);
        setLiveSentItems(its);
        setLiveItems(its);
      }
    } catch(e) {}
    setLiveSending(false);
  };

  // ── Κέντρο Live: δημιουργία από πολλαπλά στοιχεία (αρχεία/εφαρμογές/URLs) ──
  const linksToItems = (ls) => (ls || []).map(l => l.type === 'url'
    ? { kind:'url', url:l.url, name:l.name }
    : { kind:'file', id:l.targetId, name:l.name });
  const isInLive = (it) => liveSentItems.some(x => (it.id && x.id === it.id) || (it.url && x.url === it.url));
  const addLiveItem = (it) => setLiveItems(p => p.find(x => (x.id&&x.id===it.id)||(x.url&&x.url===it.url)) ? p : [...p, it]);
  const removeLiveItem = (i) => setLiveItems(p => p.filter((_, idx) => idx !== i));
  const addLiveUrl = () => {
    const u = liveUrlInput.trim();
    if (!u) return;
    const url = toPublicLink(u);
    // Αν δεν δοθεί όνομα, φτιάξε σύντομη ετικέτα (domain) αντί για ολόκληρο το URL
    let label = liveUrlName.trim();
    if (!label) {
      try { const h = new URL(url).hostname.replace('www.',''); label = h + ' …'; } catch { label = url.slice(0, 40) + '…'; }
    }
    addLiveItem({ kind:'url', url, name: label });
    setLiveUrlInput(''); setLiveUrlName('');
  };
  const addLiveYt = () => {
    let u = liveYtInput.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    let host = '';
    try { host = new URL(u).hostname.replace(/^www\./, '').replace(/^m\./, ''); } catch {}
    if (host !== 'youtu.be' && !host.endsWith('youtube.com')) { alert('Ο σύνδεσμος δεν είναι του YouTube.'); return; }
    addLiveItem({ kind:'url', url:u, name: liveYtName.trim() || '▶️ YouTube' });
    setLiveYtInput(''); setLiveYtName('');
  };
  const createLiveFromItems = async () => {
    if (!liveItems.length || liveCenterBusy) return;
    setLiveCenterBusy(true); setLiveCenterCode(null);
    try {
      const r = await fetch('/api/live', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ items: liveItems, title: liveItems[0].name }) });
      const d = await r.json();
      if (d.code) { setLiveCenterCode(d.code); setLiveExpiresAt(Date.now() + 2 * 3600 * 1000); setLiveSentItems([...liveItems]); }
    } catch(e) {}
    setLiveCenterBusy(false);
  };

  // ── Προσθήκη ΝΕΩΝ στοιχείων στο ήδη ενεργό live (PATCH /api/live) ──
  const addNewItemsToLive = async () => {
    const fresh = liveItems.filter(it => !isInLive(it));
    if (!fresh.length || liveAddBusy) return;
    setLiveAddBusy(true);
    try {
      for (const it of fresh) {
        const r = await fetch('/api/live', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ item: it, code: liveCenterCode }) });
        if (r.ok) {
          setLiveSentItems(p => [...p, it]);
        } else {
          const d = await r.json().catch(() => ({}));
          alert('✗ ' + (d.error || 'Σφάλμα προσθήκης στο live'));
          if (r.status === 404) { setLiveCenterCode(null); setLiveSentItems([]); } // το live έληξε
          break;
        }
      }
    } catch(e) {}
    setLiveAddBusy(false);
  };

  // ── Τερματισμός ενεργού live (DELETE /api/live) ──
  const stopLive = async () => {
    if (!confirm('Να τερματιστεί το ενεργό Live; Οι θεατές θα χάσουν την πρόσβαση.')) return;
    try { await fetch('/api/live', { method:'DELETE' }); } catch(e) {}
    setLiveCenterCode(null);
    setLiveExpiresAt(null);
    setLiveSentItems([]); setLiveItems([]);
  };
  // Ίδια λογική με τον server (publish.js): ημερομηνία αποστολής ανά παραλήπτη
  const visRecipients = (v) => {
    if (!v || v === 'none') return [];
    if (v === 'public' || v === 'connections') return (networkData.connections || []).map(c => c.email);
    if (v.startsWith('user:')) return [v.slice(5)];
    if (v.startsWith('users:')) { try { return JSON.parse(v.slice(6)) || []; } catch { return []; } }
    return [];
  };
  const nextSentTo = (f, visibility) => {
    const prevR = visRecipients(f.visibility), old = f.sentTo || {}, now = new Date().toISOString(), st = {};
    visRecipients(visibility).forEach(e => { st[e] = (prevR.includes(e) && old[e]) ? old[e] : now; });
    return st;
  };
  const setVisibility = async (id, visibility, appMeta) => {
    setPublishing(true);
    let ok = false;
    try {
      // appMeta (εφαρμογή GitHub): { app:true, ghUrl, name } — ο server καταχωρεί
      // την εφαρμογή στο registry ΧΩΡΙΣ ενέργειες Drive (είναι ήδη δημόσια στο Vercel).
      const body = { id, visibility, message: shareMessage.trim() || undefined, ...(appMeta || {}) };
      const r = await fetch('/api/publish', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
      if (r.ok) {
        setFiles((p) => p.map((f) => f.id === id ? { ...f, visibility, published: visibility !== 'none', publishedAt: visibility === 'none' ? null : ((f.visibility && f.visibility !== 'none' && f.publishedAt) ? f.publishedAt : new Date().toISOString()), sentTo: nextSentTo(f, visibility) } : f));
        if (appMeta?.app) setGhAppVis((prev) => ({ ...prev, [id]: visibility })); // ενημέρωση ένδειξης κάρτας εφαρμογής
        ok = true;
      }
    } catch(e) {}
    setPublishing(false);
    if (ok) { setVisibilityPicker(null); setShareMessage(''); }
    else alert('Σφάλμα αποθήκευσης — δοκιμάστε ξανά.');
    return ok;
  };
  const togglePublish = (id) => {
    setShareMessage('');
    setVisibilityDraft(fileOf(id).visibility || 'none'); // ξεκίνα από την αποθηκευμένη κατάσταση
    setVisibilityPicker(id);
  };
  // Μοίρασμα εφαρμογής GitHub — ανοίγει το ΙΔΙΟ modal ορατότητας με app object
  const togglePublishApp = (app) => {
    const savedV = ghAppVis[app.id] || 'none';
    setShareMessage('');
    setVisibilityDraft(savedV);
    setVisibilityPicker({ _shareApp: true, id: app.id, name: app.name, _ghUrl: app._ghUrl, visibility: savedV });
  };
  const openNetwork = async () => {
    setActiveView('network');
    setNetworkLoading(true);
    await loadNetwork();
    setNetworkLoading(false);
  };
  const sendInvite = async () => {
    if (!networkInviteEmail.trim()) return;
    setNetworkLoading(true);
    try {
      const r = await fetch('/api/network', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ toEmail:networkInviteEmail.trim() }) });
      const d = await r.json();
      if (d.ok) { setNetworkInviteEmail(''); await loadNetwork(); }
      else alert(d.error || 'Σφάλμα');
    } catch(e) {}
    setNetworkLoading(false);
  };
  const respondInvite = async (fromEmail, action) => {
    try { await fetch('/api/network', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ fromEmail, action }) }); await loadNetwork(); } catch(e) {}
  };
  const disconnect = async (email) => {
    if (!confirm(`Αποσύνδεση από ${email};`)) return;
    try { await fetch('/api/network', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ email }) }); await loadNetwork(); } catch(e) {}
  };
  const markInboxSeen = async (fileId) => {
    try { await fetch('/api/network', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ action:'seen', fileId }) }); await loadNetwork(); } catch(e) {}
  };
  // Αφαίρεση εισερχομένου ΜΟΝΟ από τα δικά μου εισερχόμενα
  const removeInboxItem = async (item) => {
    if (!confirm('Αφαίρεση του «' + (item.fileName || 'στοιχείου') + '» από τα εισερχόμενά σου;\n\nΟ αποστολέας δεν επηρεάζεται. Αν το έχεις αποθηκεύσει σε φάκελο, το αντίγραφό σου μένει.')) return;
    setNetworkData((p) => ({ ...p, inbox: (p.inbox || []).filter((i) => !(i.fileId === item.fileId && i.fromEmail === item.fromEmail)) }));
    try { await fetch('/api/network', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ action:'removeInbox', fileId: item.fileId, fromEmail: item.fromEmail }) }); } catch (e) {}
    loadNetwork();
  };
  const saveInboxToDrive = async (fileId, fileName, targetFolderId) => {
    if (!session?.accessToken) return;
    setBusy('inbox-save');
    try {
      // Server-side αντιγραφή: ο server κατεβάζει το αρχείο και το ανεβάζει στον φάκελο του χρήστη
      const res = await fetch('/api/inbox/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId, fileName, targetFolderId }),
      });
      const doc = await res.json();
      if (doc.id) {
        await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId: targetFolderId }]);
        markInboxSeen(fileId);
        setInboxSaveTarget(null);
        alert('✓ Αποθηκεύτηκε στον φάκελο!');
      } else {
        alert('Σφάλμα αντιγραφής: ' + (doc.error || 'Άγνωστο'));
      }
    } catch (err) { alert('Σφάλμα: ' + err.message); }
    setBusy('');
  };
  const toggleFavorite = (id, e) => {
    if (e) e.stopPropagation();
    const cur = !!fileOf(id).favorite;
    setFiles((p) => p.map((f) => f.id === id ? { ...f, favorite: !cur } : f));
    patchMeta(id, { favorite: !cur });
  };

  // ── Picker / Upload (στον τρέχοντα φάκελο) ──
  // targetId (string): φάκελος από το μενού «Δημιουργία αρχείου»· αλλιώς ο ανοιχτός φάκελος
  const openPicker = async (targetId) => {
    const fromMenu = typeof targetId === 'string' && targetId;
    const fid = fromMenu ? targetId : openFolder?.id;
    if (!fid) return;
    try {
      setBusy('picker'); await loadPickerApi();
      const MIMES = 'application/pdf,application/vnd.google-apps.document,application/vnd.google-apps.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/html';
      // Καρτέλα 1: «Το Drive μου» — πλοήγηση σε φακέλους (οι φάκελοι ανοίγουν, δεν επιλέγονται)
      const folderView = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS)
        .setParent('root').setIncludeFolders(true).setSelectFolderEnabled(false)
        .setMimeTypes('application/vnd.google-apps.folder,' + MIMES).setLabel('Το Drive μου');
      // Καρτέλα 2: όλα τα αρχεία σε μία λίστα (με αναζήτηση)
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS).setIncludeFolders(false)
        .setMimeTypes(MIMES).setLabel('Όλα τα αρχεία');
      const picker = new window.google.picker.PickerBuilder().addView(folderView).addView(view)
        .enableFeature(window.google.picker.Feature.MULTISELECT_ENABLED)
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(process.env.NEXT_PUBLIC_GOOGLE_API_KEY)
        .setAppId(process.env.NEXT_PUBLIC_GOOGLE_APP_ID)
        .setCallback(async (data) => {
          if (data.action === window.google.picker.Action.PICKED) {
            const items = (data.docs || []).map((d) => ({ id:d.id, name:d.name, mimeType:d.mimeType, folderId: fid }));
            if (items.length) await registerFiles(items);
            if (fromMenu && items.length) { const fl = folders.find((f) => f.id === fid); if (fl) openFolderView(fl); }
          }
          setBusy('');
        }).build();
      picker.setVisible(true);
    } catch (e) { alert('Σφάλμα Picker: ' + e.message + '\n\n(Αν χρησιμοποιείς Safari, ίσως χρειάζεται να επιτρέψεις cookies τρίτων. Εναλλακτικά, χρησιμοποίησε το «Ανέβασμα αρχείου».)'); setBusy(''); }
  };
  // ── «Οι εφαρμογές μου» → «＋ Από Drive»: επιλογή υπαρχόντων αρχείων HTML ──
  // Με drive.file ο ΛΕΒΙΑΘΑΝ βλέπει μόνο ό,τι δημιούργησε ο ίδιος. Η επιλογή μέσω Picker
  // δίνει πρόσβαση στο συγκεκριμένο αρχείο· μετά το καταχωρίζουμε στον φάκελο-στόχο
  // (ρίζα «Εφαρμογές» ή ανοιχτός υποφάκελος). Το αρχείο ΔΕΝ μετακινείται στο Drive.
  const openAppsPicker = async (targetId) => {
    const fid = targetId || appsFolderId;
    if (!fid || !session?.accessToken) return;
    try {
      setBusy('picker'); await loadPickerApi();
      const HTML = 'text/html';
      const appsView = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS)
        .setParent(appsFolderId || 'root').setIncludeFolders(true).setSelectFolderEnabled(false)
        .setMimeTypes('application/vnd.google-apps.folder,' + HTML).setLabel('Εφαρμογές');
      const allView = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS).setIncludeFolders(false)
        .setMimeTypes(HTML).setLabel('Όλα τα HTML');
      const picker = new window.google.picker.PickerBuilder().addView(appsView).addView(allView)
        .enableFeature(window.google.picker.Feature.MULTISELECT_ENABLED)
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(process.env.NEXT_PUBLIC_GOOGLE_API_KEY)
        .setAppId(process.env.NEXT_PUBLIC_GOOGLE_APP_ID)
        .setCallback(async (data) => {
          if (data.action === window.google.picker.Action.PICKED) {
            const items = (data.docs || []).filter((d) => /\.html?$/i.test(d.name || '') || d.mimeType === HTML)
              .map((d) => ({ id:d.id, name:d.name, mimeType:d.mimeType || HTML, folderId: fid }));
            if (items.length) await registerFiles(items);
          }
          setBusy('');
        }).build();
      picker.setVisible(true);
    } catch (e) { alert('Σφάλμα Picker: ' + e.message + '\n\n(Αν χρησιμοποιείς Safari, ίσως χρειάζεται να επιτρέψεις cookies τρίτων.)'); setBusy(''); }
  };
  const onUpload = async (e) => {
    const list = Array.from(e.target.files || []); e.target.value = '';
    if (!list.length || !openFolder) return;
    await uploadFilesTo(list, openFolder.id);
  };
  // Ανέβασμα αρχείων συσκευής σε συγκεκριμένο φάκελο (κοινό: κουμπί «Ανέβασμα» + μενού «Δημιουργία αρχείου»)
  const uploadFilesTo = async (list, folderId) => {
    setBusy('upload');
    try {
      const added = [];
      for (const file of list) {
        const metadata = { name: file.name, mimeType: file.type || 'application/octet-stream', parents: [folderId] };
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', file);
        const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType',
          { method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken }, body: form });
        const doc = await res.json();
        if (doc.id) added.push({ id:doc.id, name:doc.name, mimeType:doc.mimeType, folderId });
      }
      if (added.length) await registerFiles(added);
      // Προθέρμανση: για Office αρχεία η δημιουργία του PDF αντιγράφου ξεκινά ΤΩΡΑ
      // (fire-and-forget), ώστε το πρώτο άνοιγμα/εκτύπωση από κινητό να είναι άμεσο
      // και να μη σκοντάφτει σε timeout της πρώτης μετατροπής.
      for (const a of added) {
        if (/\.(docx?|pptx?|xlsx?)$/i.test(a.name || '')) {
          fetch('/api/pdf-copy', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: a.id, name: a.name }) })
            .then((r) => r.json())
            .then((d) => { if (d.pdfId) setFiles((p) => p.map((x) => x.id === a.id ? { ...x, pdfId: d.pdfId } : x)); })
            .catch(() => {});
        }
      }
    } catch (err) { alert('Σφάλμα ανεβάσματος: ' + err.message); }
    setBusy('');
  };
  // Μενού «Δημιουργία αρχείου» → προεπιλογή φακέλου (ο ανοιχτός ή ο πρώτος)
  useEffect(() => {
    if (!createMenu) return;
    setCreateUpFolder(createMenuFolder || folders[0]?.id || '');
    setCreateImgChoice(false);
  }, [createMenu]); // eslint-disable-line react-hooks/exhaustive-deps
  // Εικόνα (λήψη/φωτογραφίες) ή αρχείο από συσκευή → ανέβασμα στον επιλεγμένο φάκελο → άνοιγμα φακέλου
  const onCreateUpload = async (e, isCamera) => {
    let list = Array.from(e.target.files || []); e.target.value = '';
    const fid = createUpFolder;
    if (!list.length || !fid) return;
    if (isCamera) {
      // Η κάμερα δίνει γενικό όνομα (image.jpg) → μοναδικό όνομα με ημερομηνία/ώρα
      const d = new Date(), p = (n) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
      list = list.map((f, i) => new File([f], `Φωτογραφία ${stamp}${list.length > 1 ? '-' + (i+1) : ''}.${(f.type.split('/')[1] || 'jpg').replace('jpeg','jpg')}`, { type: f.type || 'image/jpeg' }));
    }
    setCreateMenu(false); setCreateImgChoice(false);
    await uploadFilesTo(list, fid);
    const fl = folders.find((f) => f.id === fid);
    if (fl) openFolderView(fl);
  };
  const removeFile = async (id) => {
    const choice = prompt('Αφαίρεση αρχείου.\n\n  1 = αφαίρεση μόνο από τη λίστα (μένει στο Drive)\n  2 = διαγραφή και από το Drive (στον κάδο)\n\n(Άκυρο για ακύρωση)', '1');
    if (choice !== '1' && choice !== '2') return;
    const r = await fetch('/api/registry', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id, deleteFromDrive: choice === '2' }) });
    const d = await r.json(); if (d.files) setFiles(d.files);
  };
  // ── Μετονομασία αρχείου (μητρώο + πραγματικό αρχείο στο Drive) ──
  // Η κατάληξη (.pdf, .docx, .html, .url …) διατηρείται αυτόματα, ώστε το αρχείο να ανοίγει σωστά.
  const renameFile = async (f) => {
    if (!f?.id) return;
    const cur = f.name || '';
    const isGNative = /^application\/vnd\.google-apps\./.test(f.mimeType || '');
    const m = isGNative ? null : cur.match(/\.(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{1,5}$/);
    const ext = m ? m[0] : '';
    const base = ext ? cur.slice(0, -ext.length) : cur;
    const input = prompt('Νέο όνομα αρχείου:', base);
    if (input == null) return;
    let nn = input.trim();
    if (!nn) return;
    if (ext && !nn.toLowerCase().endsWith(ext.toLowerCase())) nn += ext;
    if (nn === cur) return;
    setFiles((p) => p.map((x) => x.id === f.id ? { ...x, name: nn } : x)); // άμεση ενημέρωση
    try {
      const r = await fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, name: nn }) });
      const d = await r.json();
      if (d.files) setFiles(d.files);
      if (!r.ok) alert('Σφάλμα μετονομασίας: ' + (d.error || r.status));
      else if (d.driveRenamed === false) alert('Το όνομα άλλαξε στο ΛΕΒΙΑΘΑΝ, αλλά όχι στο Google Drive (το αρχείο δεν ανήκει σε σένα ή δεν βρέθηκε).');
    } catch (e) { alert('Σφάλμα μετονομασίας: ' + e.message); }
  };

  // ── Άνοιγμα αρχείου (καταγραφή open) ──
  const openViewer = (f) => {
    // optimistic local bump + server record
    setFiles((p) => p.map((x) => x.id === f.id ? { ...x, openCount:(x.openCount||0)+1, openedAt: Date.now() } : x));
    fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, recordOpen: true }) }).catch(()=>{});
  if (isMobile) {
      const isHtml = /\.html?$/i.test(f.name);
      const isOffice = /\.(docx?|pptx?|xlsx?)$/i.test(f.name);
      const isGNative = !!gEditorType(f.mimeType || ''); // native Google: PDF ροή (το docs.google.com σε iOS ανοίγει επεξεργαστή)
      if (!isHtml) {
        // Όλα προβάλλονται ως PDF μέσω Drive preview (cross-origin → μονοβηματική
        // επιστροφή «◀» στο PWA). Office/native Google χωρίς έτοιμο αντίγραφο: δημιουργία
        // on-demand μέσω /api/pdf-copy (με το token του χρήστη — δουλεύει και για μη δημοσιευμένα).
        if ((isOffice || isGNative) && !f.pdfId) {
          // Με αυτόματο retry: αν η πρώτη μετατροπή κοπεί από timeout, η επόμενη
          // προσπάθεια βρίσκει/ολοκληρώνει το αντίγραφο και ανοίγει κανονικά.
          showPrintToast('⏳ Προετοιμασία προβολής…');
          const tryCopy = (left) => {
            fetch('/api/pdf-copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: f.id, name: f.name, mimeType: f.mimeType || '' }) })
              .then((r) => r.json())
              .then((d) => {
                if (d.pdfId) {
                  hidePrintToast();
                  setFiles((p) => p.map((x) => x.id === f.id ? { ...x, pdfId: d.pdfId } : x));
                  window.location.href = `https://drive.google.com/file/d/${d.pdfId}/preview`;
                } else if (left > 0) {
                  showPrintToast('⏳ Η μετατροπή αργεί — νέα προσπάθεια…');
                  setTimeout(() => tryCopy(left - 1), 1200);
                } else { hidePrintToast(); alert('Δεν ήταν δυνατή η προετοιμασία PDF για προβολή. Δοκίμασε ξανά σε λίγο.'); }
              })
              .catch(() => {
                if (left > 0) { showPrintToast('⏳ Η μετατροπή αργεί — νέα προσπάθεια…'); setTimeout(() => tryCopy(left - 1), 1200); }
                else { hidePrintToast(); alert('Σφάλμα προετοιμασίας προβολής. Δοκίμασε ξανά σε λίγο.'); }
              });
          };
          tryCopy(2);
          return;
        }
        const url = (isOffice || isGNative)
          ? `https://drive.google.com/file/d/${f.pdfId}/preview`
          : `https://drive.google.com/file/d/${f.id}/preview`;
        openExternal(url); return;
      }
      // HTML εφαρμογές: παραμένουν same-origin → πέφτουν στον in-app viewer παρακάτω.
    }
    setViewing(f); setShowMetaPanel(false); setTagInput(''); setMobileZoom(1);
  };

  // ── Εφαρμογές του Δημιουργού: αναγνώριση όσων αποθηκεύτηκαν πριν υπάρξει το σημάδι «creator» ──
  const creatorChecked = useRef(new Set());
  useEffect(() => {
    if ((activeView !== 'apps' && activeView !== 'start') || !session?.accessToken) return;
    // εφαρμογές του χρήστη: στον φάκελο «Εφαρμογές» ή σε υποφάκελό του (υπολογίζεται εδώ από τα files)
    const subs = new Set(files.filter((x) => appsFolderId && x.folderId === appsFolderId && x.mimeType === 'application/vnd.google-apps.folder').map((x) => x.id));
    const todo = files.filter((f) => (f.folderId === appsFolderId || subs.has(f.folderId)) && typeof f.creator !== 'string' && /\.html?$/i.test(f.name || '') && !creatorChecked.current.has(f.id));
    if (!todo.length) return;
    todo.forEach((f) => creatorChecked.current.add(f.id));
    (async () => {
      for (const f of todo) {
        try {
          const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}?alt=media`, { headers: { Authorization: 'Bearer ' + session.accessToken } });
          if (!r.ok) continue;
          const mark = (await r.text()).includes('/*QUIZ_DATA_START*/') ? 'yes' : '';
          setFiles((p) => p.map((x) => x.id === f.id ? { ...x, creator: mark } : x));
          fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, creator: mark }) }).catch(() => {});
        } catch {}
      }
    })();
  }, [activeView, files.length, appsFolderId, session?.accessToken]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Κάρτα αρχείου: «Άνοιγμα» = πλήρης σελίδα · «Επεξεργασία» = Καρτέλα αρχείου ──
  const openFullPage = (f) => {
    const isHtml = /\.html?$/i.test(f.name || '');
    if (isMobile && !isHtml) { openViewer(f); return; } // στο κινητό η προβολή ανοίγει ήδη σε πλήρη σελίδα
    setFiles((p) => p.map((x) => x.id === f.id ? { ...x, openCount:(x.openCount||0)+1, openedAt: Date.now() } : x));
    fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, recordOpen: true }) }).catch(()=>{});
    const url = '/api/file/' + encodeURIComponent(f.id);
    if (isMobile) openExternal(window.location.origin + url); else window.open(url, '_blank');
  };
  // Καρτέλα αρχείου: στον υπολογιστή το παράθυρο με το πλαϊνό πάνελ (ετικέτες, σχόλια, ερωτήσεις, συνδέσεις)·
  // στο κινητό η κάρτα του αρχείου ανοίγει στη λίστα του φακέλου, σε λειτουργία επεξεργασίας
  const [cardEditId, setCardEditId] = useState(null);
  const openCard = (f) => {
    if (isMobile) {
      const full = fileOf(f.id);
      const fl = folders.find((x) => x.id === (full.folderId || f.folderId));
      setCardEditId(f.id);
      if (fl) openFolderView(fl);
      return;
    }
    openViewer(f); setShowMetaPanel(true);
  };

  // ── Ομάδες χρηστών (hybrid: server /api/user-groups + localStorage) ──
  const GROUPS_LSKEY = () => 'lev_groups_' + (session?.user?.email || '');
  useEffect(() => {
    if (status !== 'authenticated') return;
    const LS = GROUPS_LSKEY();
    try { const r = localStorage.getItem(LS); const loc = r ? JSON.parse(r) || [] : []; if (loc.length) setGroups(loc); } catch {}
    (async () => {
      try {
        const r = await fetch('/api/user-groups'); const d = await r.json();
        if (Array.isArray(d.groups) && d.groups.length) { setGroups(d.groups); try { localStorage.setItem(LS, JSON.stringify(d.groups)); } catch {} }
      } catch {}
    })();
  }, [status]);
  const saveGroups = async (g) => {
    setGroups(g);
    try { localStorage.setItem(GROUPS_LSKEY(), JSON.stringify(g)); } catch {}
    setGroupMsg('Αποθήκευση…');
    try {
      const r = await fetch('/api/user-groups', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ groups: g }) });
      setGroupMsg(r.ok ? '✓ Αποθηκεύτηκε (συγχρονίζεται)' : '✗ Ο server απάντησε ' + r.status);
    } catch { setGroupMsg('✗ Χωρίς server — μόνο τοπικά'); }
    setTimeout(() => setGroupMsg(''), 6000);
  };
  const toggleGroupMember = (email) => setNewGroupMembers(p => p.includes(email) ? p.filter(e => e !== email) : [...p, email]);
  const createGroup = () => {
    if (!newGroupName.trim() || newGroupMembers.length === 0) return;
    saveGroups([{ id: Date.now().toString(), name: newGroupName.trim(), members: newGroupMembers }, ...groups]);
    setNewGroupName(''); setNewGroupMembers([]); setShowNewGroup(false);
  };
  const deleteGroup = (id) => { if (!confirm('Διαγραφή ομάδας;')) return; saveGroups(groups.filter(g => g.id !== id)); };

  // ── Εισερχόμενα / Απεσταλμένα ανά χρήστη ή ομάδα ──
  // Απεσταλμένα = δημοσιευμένα αρχεία του εκπαιδευτικού με βάση το visibility
  const visTargets = (f) => {
    const v = f.visibility;
    if (!v || v === 'none') return null;
    if (v === 'public') return { pub: true };
    if (v === 'connections') return { all: true };
    if (v.startsWith('user:')) return [v.slice(5)];
    if (v.startsWith('users:')) { try { return JSON.parse(v.slice(6)); } catch { return []; } }
    return null;
  };
  // Νεότερο πρώτα: απεσταλμένα κατά δημοσίευση, εισερχόμενα κατά παραλαβή
  // Χρόνος αποστολής: ημερομηνία δημοσίευσης· αν λείπει, η ημερομηνία προσθήκης
  const sentTime = (f) => (f.publishedAt ? Date.parse(f.publishedAt) : 0) || f.addedAt || 0;
  const byNewestSent = (a, b) => sentTime(b) - sentTime(a);
  const byNewestInbox = (a, b) => (b.sentAt || 0) - (a.sentAt || 0);
  // Ημερομηνία αποστολής σε συγκεκριμένους παραλήπτες (πιο πρόσφατη)· αλλιώς η γενική
  const sentTimeTo = (f, emails) => { const st = f.sentTo || {}; const ts = emails.map(e => st[e] ? Date.parse(st[e]) : 0); const m = Math.max(0, ...ts); return m || sentTime(f); };
  const sentToUser = (email) => files.filter(f => { const t = visTargets(f); if (!t) return false; if (t.all) return true; if (Array.isArray(t)) return t.includes(email); return false; }).sort((a, b) => sentTimeTo(b, [email]) - sentTimeTo(a, [email]));
  // Ομάδα: μετρά η ΚΟΙΝΗ αποστολή — η ημερομηνία που έλαβαν τα περισσότερα μέλη μαζί
  // (ισοπαλία → η νεότερη)· μεμονωμένη μεταγενέστερη αποστολή σε ένα μέλος δεν αλλάζει τη θέση.
  const groupSentTime = (f, members) => {
    const st = f.sentTo || {}; const cnt = {};
    members.forEach(e => { if (st[e]) cnt[st[e]] = (cnt[st[e]] || 0) + 1; });
    const dates = Object.keys(cnt);
    if (!dates.length) return sentTime(f);
    dates.sort((x, y) => (cnt[y] - cnt[x]) || (Date.parse(y) - Date.parse(x)));
    return Date.parse(dates[0]);
  };
  const sentToGroup = (g) => files.filter(f => { const t = visTargets(f); if (!t) return false; if (t.all) return true; if (Array.isArray(t)) return t.some(e => (g.members || []).includes(e)); return false; }).sort((a, b) => groupSentTime(b, g.members || []) - groupSentTime(a, g.members || []));
  // Ψευδομέιλ (κωδικοί τάξης): δεν αποθηκεύονται ως επαφές — συγκεντρώνονται από τα απεσταλμένα
  // αρχεία (visibility user:/users:) όσοι παραλήπτες δεν είναι συνδέσεις.
  const pseudoRecipients = () => {
    const conn = new Set((networkData.connections || []).map(c => c.email));
    const set = new Set();
    files.forEach(f => { const t = visTargets(f); if (Array.isArray(t)) t.forEach(e => { if (e && !conn.has(e)) set.add(e); }); });
    return [...set].sort();
  };
  const allSentFiles = () => files.filter(f => { const v = f.visibility; return v && v !== 'none'; }).sort(byNewestSent);
  const msgInbox = () => [...(networkData.inbox || [])].sort(byNewestInbox);
  const inboxFromUser = (email) => (networkData.inbox || []).filter(i => i.fromEmail === email).sort(byNewestInbox);
  const inboxFromGroup = (g) => (networkData.inbox || []).filter(i => (g.members || []).includes(i.fromEmail)).sort(byNewestInbox);
  const unseenInbox = (list) => list.filter(i => !i.seen).length;
  // Συνολικά νέα εισερχόμενα: υπολογίζεται και client-side (από το seen flag) ώστε το σήμα να δουλεύει πάντα
  const unseenTotal = Math.max(networkData.unseenCount || 0, unseenInbox(networkData.inbox || []));
  const openMessages = async () => { setActiveView('messages'); setOpenFolder(null); setMsgFolder(null); setMsgSearch(''); setMsgWalletActive(null); setMsgStatActive(null); setNetworkLoading(true); await loadNetwork(); setNetworkLoading(false); };

  // ── Αποστολή από φάκελο χρήστη/ομάδας (Εισερχ./Απεστ.): upload → register → publish ──
  const msgRecipients = () => {
    if (msgFolder?.type === 'user') return [msgFolder.email];
    if (msgFolder?.type === 'group') return (msgFolder.group?.members) || [];
    return [];
  };
  const teacherSendFile = async (file, recipients) => {
    const parent = folders[0]?.id;
    const metadata = { name: file.name, mimeType: file.type || 'application/octet-stream', ...(parent ? { parents: [parent] } : {}) };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', file);
    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType',
      { method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken }, body: form });
    const doc = await res.json();
    if (!doc.id) throw new Error(doc.error?.message || 'Σφάλμα ανεβάσματος');
    await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId: parent || '' }]);
    const visibility = recipients.length === 1 ? 'user:' + recipients[0] : 'users:' + JSON.stringify(recipients);
    const r = await fetch('/api/publish', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: doc.id, visibility }) });
    if (!r.ok) throw new Error('Σφάλμα δημοσίευσης');
    setFiles(p => p.map(f => f.id === doc.id ? { ...f, visibility, published: true, publishedAt: new Date().toISOString(), sentTo: nextSentTo(f, visibility) } : f));
    return doc;
  };
  const handleMsgFileSelect = async (e) => {
    const list = Array.from(e.target.files || []); e.target.value = '';
    if (!list.length || !msgFolder) return;
    const rcp = msgRecipients();
    if (!rcp.length) { alert('Ο φάκελος δεν έχει παραλήπτες.'); return; }
    setMsgSending(true);
    try { for (const f of list) await teacherSendFile(f, rcp); alert('✅ Εστάλη!'); }
    catch (err) { alert('❌ ' + err.message); }
    setMsgSending(false);
  };
  // Φωτογραφίες → PDF (χωρίς όριο πλήθους)
  const addMsgPhoto = (e) => {
    const fs = Array.from(e.target.files || []);
    if (fs.length) setMsgPhotos(p => [...p, ...fs.map(f => ({ file: f, url: URL.createObjectURL(f) }))]);
    e.target.value = '';
  };
  const removeMsgPhoto = (i) => setMsgPhotos(p => { try { URL.revokeObjectURL(p[i].url); } catch {} return p.filter((_, j) => j !== i); });
  const closeMsgPhotos = () => { msgPhotos.forEach(p => { try { URL.revokeObjectURL(p.url); } catch {} }); setMsgPhotos([]); setMsgPhotoMode(false); };
  const sendMsgPhotosPdf = async () => {
    if (msgPhotos.length === 0 || msgPhotoBusy) return;
    const rcp = msgRecipients();
    if (!rcp.length) { alert('Ο φάκελος δεν έχει παραλήπτες.'); return; }
    setMsgPhotoBusy(true);
    try {
      const pdf = await photosToPdfFile(msgPhotos.map(p => p.file));
      await teacherSendFile(pdf, rcp);
      closeMsgPhotos();
      alert('✅ Εστάλη: ' + pdf.name);
    } catch (err) { alert('❌ Σφάλμα δημιουργίας/αποστολής PDF'); }
    setMsgPhotoBusy(false);
  };

  // ── Live: φωτογραφίες → ενιαίο PDF → ανέβασμα → προσθήκη στη σύνθεση ──
  const addLivePhoto = (e) => {
    const fs = Array.from(e.target.files || []);
    if (fs.length) setLivePhotos(p => [...p, ...fs.map(f => ({ file: f, url: URL.createObjectURL(f) }))]);
    e.target.value = '';
  };
  const removeLivePhoto = (i) => setLivePhotos(p => { try { URL.revokeObjectURL(p[i].url); } catch {} return p.filter((_, j) => j !== i); });
  const clearLivePhotos = () => { livePhotos.forEach(p => { try { URL.revokeObjectURL(p.url); } catch {} }); setLivePhotos([]); };
  const finishLivePhotos = async () => {
    if (!livePhotos.length || livePhotoBusy) return;
    setLivePhotoBusy(true);
    try {
      const pdf = await photosToPdfFile(livePhotos.map(p => p.file));
      const parent = folders[0]?.id;
      const metadata = { name: pdf.name, mimeType: 'application/pdf', ...(parent ? { parents: [parent] } : {}) };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', pdf);
      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType',
        { method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken }, body: form });
      const doc = await res.json();
      if (!doc.id) throw new Error(doc.error?.message || 'Αποτυχία ανεβάσματος');
      await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId: parent || '' }]);
      addLiveItem({ kind: 'file', id: doc.id, name: doc.name });
      clearLivePhotos();
    } catch (err) { alert('Σφάλμα: ' + (err.message || 'δημιουργίας PDF')); }
    setLivePhotoBusy(false);
  };

  // ── Live: αρχεία από τη συσκευή (iCloud, Αρχεία, Λήψεις…) → Drive → σύνθεση ──
  const uploadToDrive = async (file, parent) => {
    const metadata = { name: file.name, mimeType: file.type || undefined, ...(parent ? { parents: [parent] } : {}) };
    const auth = { Authorization: 'Bearer ' + session.accessToken };
    if (file.size <= 5 * 1024 * 1024) {
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', file);
      const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType', { method:'POST', headers:auth, body:form });
      return r.json();
    }
    // Μεγάλα αρχεία (> 5 MB): resumable upload
    const init = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType', {
      method:'POST', headers:{ ...auth, 'Content-Type':'application/json; charset=UTF-8' }, body: JSON.stringify(metadata) });
    const loc = init.headers.get('Location');
    if (!loc) throw new Error('Αποτυχία έναρξης ανεβάσματος');
    const r = await fetch(loc, { method:'PUT', body:file });
    return r.json();
  };
  const addLiveDocs = async (e) => {
    const fs = Array.from(e.target.files || []);
    e.target.value = '';
    if (!fs.length || liveDocBusy) return;
    const parent = folders[0]?.id;
    try {
      for (let i = 0; i < fs.length; i++) {
        setLiveDocBusy(`${i + 1}/${fs.length}`);
        const doc = await uploadToDrive(fs[i], parent);
        if (!doc.id) throw new Error(doc.error?.message || ('Αποτυχία: ' + fs[i].name));
        await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId: parent || '' }]);
        addLiveItem({ kind: 'file', id: doc.id, name: doc.name });
      }
    } catch (err) { alert('Σφάλμα: ' + (err.message || 'ανεβάσματος')); }
    setLiveDocBusy('');
  };

  // ── Συνδέσεις κάρτας: αρχεία / φωτογραφίες από τη συσκευή → Drive → σύνδεση στο αρχείο ──
  const linkFromDevice = async (fileId, fileList, asPhotos) => {
    const fs = Array.from(fileList || []);
    if (!fs.length) return;
    const parent = fileOf(fileId)?.folderId || folders[0]?.id;
    try {
      const docs = [];
      if (asPhotos) {
        const pdf = await photosToPdfFile(fs);
        const d = await uploadToDrive(pdf, parent);
        if (!d.id) throw new Error(d.error?.message || 'Αποτυχία ανεβάσματος');
        docs.push(d);
      } else {
        for (const file of fs) {
          const d = await uploadToDrive(file, parent);
          if (!d.id) throw new Error(d.error?.message || ('Αποτυχία: ' + file.name));
          docs.push(d);
        }
      }
      await registerFiles(docs.map(d => ({ id: d.id, name: d.name, mimeType: d.mimeType, folderId: parent || '' })));
      const next = [...fileLinks(fileId), ...docs.map(d => ({ type:'file', targetId: d.id, name: d.name }))];
      setFiles((p) => p.map((x) => x.id === fileId ? { ...x, links: next } : x));
      patchMeta(fileId, { links: next });
    } catch (err) { alert('Σφάλμα: ' + (err.message || 'ανεβάσματος')); }
  };

  // ── Αρχική: φάκελος «Προσωρινά» για υλικό που πάει ΜΟΝΟ σε Live (διαγράφεται μετά από 1 ημέρα) ──
  const TEMP_FOLDER_NAME = 'ΛΕΒΙΑΘΑΝ · Προσωρινά (Live)';
  const tempFolderRef = useRef(null);
  const ensureTempFolder = async () => {
    if (tempFolderRef.current) return tempFolderRef.current;
    const auth = { Authorization: 'Bearer ' + session.accessToken };
    const q = encodeURIComponent(`name='${TEMP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&spaces=drive`, { headers: auth });
    const d = await r.json();
    let id = d.files?.[0]?.id;
    if (!id) {
      const c = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', { method:'POST', headers:{ ...auth, 'Content-Type':'application/json' },
        body: JSON.stringify({ name: TEMP_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }) });
      id = (await c.json()).id;
    }
    if (!id) throw new Error('Δεν δημιουργήθηκε ο φάκελος «Προσωρινά»');
    tempFolderRef.current = id;
    return id;
  };
  // Επιλογή ΕΝΟΣ αρχείου από το Google Drive (χωρίς καταχώριση) — για την Αρχική
  const pickDriveDocs = async () => {
    await loadPickerApi();
    const MIMES = 'application/pdf,application/vnd.google-apps.document,application/vnd.google-apps.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/html';
    return new Promise((resolve) => {
      const folderView = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS)
        .setParent('root').setIncludeFolders(true).setSelectFolderEnabled(false)
        .setMimeTypes('application/vnd.google-apps.folder,' + MIMES).setLabel('Το Drive μου');
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS).setIncludeFolders(false)
        .setMimeTypes(MIMES).setLabel('Όλα τα αρχεία');
      const picker = new window.google.picker.PickerBuilder().addView(folderView).addView(view)
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(process.env.NEXT_PUBLIC_GOOGLE_API_KEY)
        .setAppId(process.env.NEXT_PUBLIC_GOOGLE_APP_ID)
        .setCallback((data) => {
          if (data.action === window.google.picker.Action.PICKED) resolve((data.docs || []).map((x) => ({ id:x.id, name:x.name, mimeType:x.mimeType })));
          else if (data.action === window.google.picker.Action.CANCEL) resolve([]);
        }).build();
      picker.setVisible(true);
    });
  };
  // Ανέβασμα υλικού της Αρχικής (συσκευή / φωτογραφίες) σε φάκελο Drive
  const hubUpload = async (item, parent) => {
    const file = item.source === 'photo' ? await photosToPdfFile(item.files) : item.files[0];
    const doc = await uploadToDrive(file, parent);
    if (!doc.id) throw new Error(doc.error?.message || 'Αποτυχία ανεβάσματος');
    return doc;
  };
  // Διαμοιρασμός: νέο υλικό → ΜΟΝΙΜΑ στον φάκελο που επιλέχθηκε· υλικό βιβλιοθήκης → μένει όπου είναι
  const hubShare = async (item, folderId) => {
    if (item.source === 'gh') { togglePublishApp({ id: 'gh:' + item.app.path, name: item.app.name, _ghUrl: ghUrl(item.app) }); return; }
    if (item.source === 'library' && item.file.linkUrl) { togglePublishLink(item.file); return; }
    if (item.source === 'library') { togglePublish(item.file.id); return; }
    let doc;
    if (item.source === 'drive') doc = item.file;
    else doc = await hubUpload(item, folderId);
    await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId }]);
    if (/\.(docx?|pptx?|xlsx?)$/i.test(doc.name || '')) {
      fetch('/api/pdf-copy', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: doc.id, name: doc.name }) })
        .then((r) => r.json())
        .then((d) => { if (d.pdfId) setFiles((p) => p.map((x) => x.id === doc.id ? { ...x, pdfId: d.pdfId } : x)); })
        .catch(() => {});
    }
    togglePublish(doc.id);
  };
  // Live: νέο υλικό συσκευής/φωτογραφιών → «Προσωρινά»· βιβλιοθήκη / Drive → ως έχει
  // Δέχεται ένα στοιχείο ή λίστα (κύριο + επιπλέον αρχεία ως καρτέλες).
  const hubLive = async (input, mode) => {
    const list = Array.isArray(input) ? input : [input];
    const its = [];
    for (const it of list) {
      if (it.source === 'url') { its.push({ kind:'url', url: toPublicLink(it.url), name: it.name }); continue; }
      if (it.source === 'gh') { its.push({ kind:'url', url: ghUrl(it.app), name: it.name }); continue; }
      if (it.source === 'library' && it.file.linkUrl) { its.push({ kind:'url', url: it.file.linkUrl, name: (it.file.name || '').replace(/\.url$/i, '') }); continue; }
      if (it.source === 'library' || it.source === 'drive') {
        its.push({ kind:'file', id: it.file.id, name: it.file.name });
        if (it.source === 'library') its.push(...linksToItems(fileLinks(it.file.id)));  // μαζί με τις συνδέσεις του
        continue;
      }
      const doc = await hubUpload(it, await ensureTempFolder());
      its.push({ kind:'file', id: doc.id, name: doc.name });
    }
    await hubPushLive(its, mode);
  };

  // Αποστολή στοιχείων στο Live: αν υπάρχει ενεργό Live → προστίθενται εκεί (ίδιος κωδικός)· αλλιώς νέο Live
  const hubPushLive = async (its, mode) => {
    if (mode !== 'new' && liveCenterCode) {
      let ok = true;
      for (const it of its) {
        const r = await fetch('/api/live', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ item: it, code: liveCenterCode }) });
        if (!r.ok) { ok = false; break; }
      }
      if (ok) {
        setLiveSentItems((p) => [...p, ...its]); setLiveItems((p) => [...p, ...its]);
        setLiveToast({ code: liveCenterCode, url: `${window.location.origin}/live?code=${liveCenterCode}` });
        setTimeout(() => setLiveToast(null), 8000);
        return;
      }
    }
    const r = await fetch('/api/live', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ items: its, title: its[0].name }) });
    const d = await r.json();
    if (!d.code) throw new Error(d.error || 'Αποτυχία έναρξης Live');
    setLiveToast({ code: d.code, url: `${window.location.origin}/live?code=${d.code}` });
    setTimeout(() => setLiveToast(null), 8000);
    setLiveCenterCode(d.code); setLiveExpiresAt(Date.now() + 2 * 3600 * 1000); setLiveSentItems(its); setLiveItems(its);
  };
  // Live κουίζ από την Αρχική (ίδια λογική με το Κέντρο Live: συνεδρία κουίζ + σελίδα αποτελεσμάτων + QR)
  const hubQuiz = async (raw, mode) => {
    let quizName = 'Κουίζ';
    try { const u = new URL(raw, window.location.origin); quizName = decodeURIComponent((u.pathname.split('/').pop() || '').replace(/\.html?$/i, '')) || 'Κουίζ'; } catch (e) {}
    const r = await fetch('/api/quiz-results?start', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ quizName }) });
    const d = await r.json();
    if (!d.code) throw new Error('Δεν ήταν δυνατή η έναρξη του κουίζ');
    const hasHash = raw.includes('#');
    const sep = hasHash ? (/[#&]$/.test(raw) ? '' : '&') : '#';
    const quizUrl = raw + sep + 'session=' + d.code;
    const resultsUrl = window.location.origin + '/results?code=' + d.code;
    await hubPushLive([{ kind:'url', url: quizUrl, name: quizName }, { kind:'url', url: resultsUrl, name: '📊 Αποτελέσματα · ' + d.code }], mode);
    setQrFile({ id: 'quizlive:' + d.code, name: 'Κουίζ ' + quizName + ' — κωδικός ' + d.code, _ghUrl: quizUrl });
  };
  // Ζωντανή συμμετοχή από την Αρχική: ψηφοφορία / νέφος λέξεων / σύντομος λόγος (+ QR για τους μαθητές)
  const hubLiveExtra = async (type, body, mode) => {
    const META = { poll: ['poll-view', '🗳️ Ψηφοφορία'], cloud: ['cloud-view', '☁️ Νέφος λέξεων'], text: ['text-view', '✍️ Σύντομες απαντήσεις'] };
    const [viewPath, label] = META[type];
    const r = await fetch(`/api/live-${type}?start`, { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!d.code) throw new Error('Δεν ήταν δυνατή η έναρξη');
    const origin = window.location.origin;
    const joinUrl = `${origin}/join?type=${type}&code=${d.code}`;
    const viewUrl = `${origin}/${viewPath}?code=${d.code}` + (type === 'text' ? '&host=1' : '');
    await hubPushLive([{ kind:'url', url: viewUrl, name: `${label} · ${d.code}` }], mode);
    setQrFile({ id: `${type}live:${d.code}`, name: `${label} — κωδικός ${d.code}`, _ghUrl: joinUrl });
  };

  // ── Επεξεργασία από την Αρχική ──
  // Μόνιμη αποθήκευση νέου υλικού (συσκευή / φωτογραφίες / Drive) σε φάκελο της βιβλιοθήκης
  const hubSaveToFolder = async (item, folderId) => {
    const doc = item.source === 'drive' ? item.file : await hubUpload(item, folderId);
    await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId }]);
    return { id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId };
  };
  // Καρτέλα αρχείου: άνοιγμα του αρχείου με ετικέτες / σχόλια / ερωτήσεις / συνδέσεις
  const hubOpenCard = async (f) => { openCard(fileOf(f.id)?.id ? { ...f, ...fileOf(f.id) } : f); };
  const hubSaveOpen = async (item, folderId) => { const doc = await hubSaveToFolder(item, folderId); openCard(doc); };
  // Συγχώνευση με σελίδα ερωτήσεων: νέο δίκτυο κειμένων με τα επιλεγμένα αρχεία → σελίδα Συγχώνευσης
  const hubMergeQuestions = async (list, folderId, name) => {
    const items = [];
    for (const it of list) {
      let f;
      if (it.source === 'library') f = it.file;
      else f = await hubSaveToFolder(it, folderId);
      let qs = [];
      try {
        const parsed = JSON.parse(fileQuestions(f.id));
        if (Array.isArray(parsed)) qs = parsed.filter((q) => q.text?.trim()).map((q) => ({ id: newQid(), code: q.code || '', text: q.text, selected: false }));
      } catch {}
      items.push({ fileId: f.id, name: f.name, questions: qs });
    }
    const net = { id: Date.now().toString(), name, folderId, items, tags: [], comment: '', info: '', pdfFileId: null, driveFileId: null };
    const driveFileId = await saveNetworkData(net);
    if (!driveFileId) throw new Error('Αποτυχία δημιουργίας της συγχώνευσης');
    const newNet = { ...net, driveFileId };
    setNetworks((prev) => [newNet, ...prev]);
    setCurrentNetwork(newNet);
    setActiveView('netBuilder'); setOpenFolder(null);
  };

  // Οριστική διαγραφή αρχείου Drive (μόνο αρχεία που δημιούργησε ο ΛΕΒΙΑΘΑΝ — drive.file)
  const driveDelete = (id) => fetch(`https://www.googleapis.com/drive/v3/files/${id}`, { method:'DELETE', headers:{ Authorization:'Bearer ' + session.accessToken } }).catch(() => {});
  // Συγχώνευση από την Αρχική: όσα στοιχεία επιλέχθηκαν (με σειρά) → ένα PDF στον φάκελο που επιλέχθηκε.
  // Τα νέα αρχεία-πηγές (συσκευή/φωτογραφίες) ανεβαίνουν προσωρινά και ΔΙΑΓΡΑΦΟΝΤΑΙ αμέσως μετά — μένει μόνο το PDF.
  const hubMerge = async (list, folderId, name) => {
    const tempIds = [];
    try {
      const items = [];
      for (const it of list) {
        if (it.source === 'library' || it.source === 'drive') { items.push({ fileId: it.file.id, name: it.file.name, questions: [] }); continue; }
        const doc = await hubUpload(it, await ensureTempFolder());
        tempIds.push(doc.id);
        items.push({ fileId: doc.id, name: doc.name, questions: [] });
      }
      const r = await fetch('/api/networks/merge', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ network: { id: 'hub-' + Date.now(), name, folderId, items } }) });
      const d = await r.json();
      if (!r.ok || !d.pdfFileId) throw new Error(d.error || 'Αποτυχία συγχώνευσης');
      await loadAll();
      const fl = folders.find((f) => f.id === folderId);
      if (fl) openFolderView(fl);
    } finally {
      tempIds.forEach(driveDelete);
    }
  };
  // Καθαρισμός «Προσωρινών»: ό,τι είναι παλαιότερο από 1 ημέρα διαγράφεται ΟΡΙΣΤΙΚΑ (μία φορά ανά άνοιγμα)
  const tempCleanupDone = useRef(false);
  useEffect(() => {
    if (!session?.accessToken || tempCleanupDone.current) return;
    tempCleanupDone.current = true;
    (async () => {
      try {
        const auth = { Authorization: 'Bearer ' + session.accessToken };
        const qf = encodeURIComponent(`name='${TEMP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
        const fd = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${qf}&fields=files(id)&spaces=drive`, { headers: auth })).json();
        const tid = fd.files?.[0]?.id;
        if (!tid) return;
        tempFolderRef.current = tid;
        const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const q = encodeURIComponent(`'${tid}' in parents and createdTime < '${cutoff}'`);
        const ld = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=200&spaces=drive`, { headers: auth })).json();
        for (const f of (ld.files || [])) await driveDelete(f.id);
      } catch {}
    })();
  }, [session?.accessToken]); // eslint-disable-line react-hooks/exhaustive-deps

  // Κόκκινο σήμα στο εικονίδιο της εφαρμογής (PWA badge) — κινητό & desktop
  useEffect(() => { try { if ('setAppBadge' in navigator) { const n = unseenTotal; if (n > 0) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch {} }, [unseenTotal]);

  // ── Navigation helpers ──
  const goHome = () => { setActiveView('home'); setOpenFolder(null); setActiveTagFilter(null); setWalletActive(null); setStatActive(null); setCurrentNetwork(null); setShowNewNetForm(false); setInboxFilter(null); setSearchCategory('texts'); };
  const openFolderView = (fld) => { setOpenFolder(fld); setActiveView('folder'); setActiveTagFilter(null); setFolderSearch(''); setWalletActive(null); };
  const openApps = () => {
    loadGhApps();
    setGhOpenFolder(null); setGhSearch(''); setMyAppsSub(null);
    setAppsSubfolder(null);
    setOpenFolder({ id: appsFolderId || 'gh-apps', name: 'Εφαρμογές', isApps: true });
    setActiveView('apps'); setActiveTagFilter(null);
    setAppsFilter(null); setAppsSearchOn(false); setAppsSearchText(''); setAppsTagFilter(null);
    setAppsStatActive(null); setAppsWalletActive(null);
  };
  // Άνοιγμα υποφακέλου εφαρμογών — μένουμε στην προβολή «Εφαρμογές», αλλάζει μόνο το scope
  const openAppSubfolder = (f) => {
    setAppsSubfolder({ id: f.id, name: f.name });
    setOpenFolder({ id: f.id, name: f.name, isApps: true, isSub: true });
    setAppsFilter(null); setAppsSearchOn(false); setAppsSearchText(''); setAppsTagFilter(null);
    setAppsStatActive(null); setAppsWalletActive(null);
  };
  // Δημιουργία υποφακέλου στο Drive (μέσα στον φάκελο Εφαρμογών) + εγγραφή στο μητρώο
  const addAppSubfolder = async () => {
    if (!appsFolderId || !session?.accessToken) return;
    const name = prompt('Όνομα νέου υποφακέλου εφαρμογών:');
    if (!name || !name.trim()) return;
    setBusy('subfolder');
    try {
      const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType', {
        method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken, 'Content-Type':'application/json' },
        body: JSON.stringify({ name: name.trim(), mimeType:'application/vnd.google-apps.folder', parents:[appsFolderId] }),
      });
      const doc = await res.json();
      if (doc.id) await registerFiles([{ id: doc.id, name: doc.name, mimeType: doc.mimeType, folderId: appsFolderId }]);
      else alert('Σφάλμα δημιουργίας φακέλου' + (doc.error?.message ? ': ' + doc.error.message : ''));
    } catch (e) { alert('Σφάλμα δημιουργίας φακέλου: ' + e.message); }
    setBusy('');
  };

  // ── «Πολυμέσα»: σύνδεσμοι (βίντεο / ιστότοποι) και αρχεία πολυμέσων ──
  // Κάθε σύνδεσμος γίνεται ένα μικρό αρχείο-συντόμευση «Όνομα.url» στον φάκελο
  // «Πολυμέσα» του Drive (ώστε να υπάρχει και εκτός εφαρμογής) και καταχωρείται με linkUrl.
  // Μοίρασμα / QR / Live χρησιμοποιούν ΑΠΕΥΘΕΙΑΣ το linkUrl — χωρίς Drive, χωρίς σύνδεση Google.
  const isMediaLink = (f) => !!f?.linkUrl;
  const mediaDisplayName = (f) => (f?.name || '').replace(/\.url$/i, '');
  // target: φάκελος προορισμού — «Πολυμέσα» (προεπιλογή) ή «Ξένες εφαρμογές»
  const addMediaLink = async (target) => {
    const ext = typeof target === 'string' && target === extFolderId;
    const destId = ext ? extFolderId : mediaFolderId;
    if (!destId || !session?.accessToken) { alert('Ο φάκελος «' + (ext ? 'Ξένες εφαρμογές' : 'Πολυμέσα') + '» δεν είναι ακόμα έτοιμος — ανανέωσε τη σελίδα.'); return; }
    let url = (prompt(ext ? 'Διεύθυνση της εφαρμογής (https://…):' : 'Σύνδεσμος (YouTube, Vimeo ή ιστότοπος):') || '').trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    let host = '';
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { alert('Ο σύνδεσμος δεν είναι έγκυρος.'); return; }
    const name = (prompt('Τίτλος:', host) || '').trim();
    if (!name) return;
    const fileName = name.replace(/[\\/:*?"<>|]/g, '-') + '.url';
    setBusy('mediaLink');
    try {
      const metadata = { name: fileName, mimeType: 'application/internet-shortcut', parents: [destId] };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob(['[InternetShortcut]\r\nURL=' + url + '\r\n'], { type: 'application/internet-shortcut' }));
      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType',
        { method:'POST', headers:{ Authorization:'Bearer ' + session.accessToken }, body: form });
      const doc = await res.json();
      // Στο μητρώο ο ΤΙΤΛΟΣ (χωρίς .url) — έτσι εμφανίζεται και στη σελίδα τάξης
      if (doc.id) await registerFiles([{ id: doc.id, name, mimeType: doc.mimeType, folderId: destId, linkUrl: url, tags: [ext ? 'Εφαρμογή' : 'Σύνδεσμος'] }]);
      else alert('Σφάλμα αποθήκευσης συνδέσμου' + (doc.error?.message ? ': ' + doc.error.message : ''));
    } catch (e) { alert('Σφάλμα αποθήκευσης συνδέσμου: ' + e.message); }
    setBusy('');
  };
  // Αφαίρεση στοιχείου: αν είναι μοιρασμένο, πρώτα αποδημοσίευση (να φύγει από σελίδα τάξης / εισερχόμενα)
  const removeMediaItem = async (f) => {
    const choice = prompt('Αφαίρεση «' + mediaDisplayName(f) + '».\n\n  1 = αφαίρεση μόνο από τη λίστα (μένει στο Drive)\n  2 = διαγραφή και από το Drive (στον κάδο)\n\n(Άκυρο για ακύρωση)');
    if (choice !== '1' && choice !== '2') return;
    try {
      if (f.visibility && f.visibility !== 'none') {
        await fetch('/api/publish?key=' + encodeURIComponent(f.id), { method:'DELETE' });
      }
      const r = await fetch('/api/registry', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, deleteFromDrive: choice === '2' }) });
      const d = await r.json(); if (d.files) setFiles(d.files);
    } catch (e) { alert('Σφάλμα αφαίρεσης: ' + e.message); }
  };
  const onMediaUpload = async (e) => {
    const list = Array.from(e.target.files || []); e.target.value = '';
    if (!list.length || !mediaFolderId) return;
    await uploadFilesTo(list, mediaFolderId);
  };
  // «Ξένες εφαρμογές»: ανέβασμα αρχείων HTML
  const onExtUpload = async (e) => {
    const list = Array.from(e.target.files || []); e.target.value = '';
    if (!list.length || !extFolderId) return;
    await uploadFilesTo(list, extFolderId);
  };
  // Μοίρασμα συνδέσμου: ίδιο modal ορατότητας με τις εφαρμογές GitHub — ο server
  // αποθηκεύει το linkUrl ως ghUrl και παρακάμπτει το Drive (η σελίδα τάξης ανοίγει το ghUrl).
  const togglePublishLink = (f) => {
    const savedV = f.visibility || 'none';
    setShareMessage('');
    setVisibilityDraft(savedV);
    setVisibilityPicker({ _shareApp: true, id: f.id, name: mediaDisplayName(f), _ghUrl: f.linkUrl, visibility: savedV });
  };
  const mediaIcon = (f) => {
    if (isMediaLink(f)) return /youtu\.?be|vimeo\.com/i.test(f.linkUrl) ? '🎬' : '🌐';
    const m = f.mimeType || '';
    if (m.startsWith('video/')) return '🎞';
    if (m.startsWith('audio/')) return '🎵';
    if (m.startsWith('image/')) return '🖼';
    return '📄';
  };
  const mediaKind = (f) => {
    if (isMediaLink(f)) { try { return new URL(f.linkUrl).hostname.replace(/^www\./, ''); } catch (e) { return 'Σύνδεσμος'; } }
    const m = f.mimeType || '';
    return m.startsWith('video/') ? 'Βίντεο' : m.startsWith('audio/') ? 'Ήχος' : m.startsWith('image/') ? 'Εικόνα' : 'Αρχείο';
  };

  // ── Wallet renderer (κινητό): στοιβαγμένες κάρτες — κοινό για φακέλους & εφαρμογές ──
  // items: [{ view, type:'stat'|'folder', tone, label/value/sub/unit/icon ή name/desc/icon }]
  // activeId: ποια κάρτα είναι ανοιχτή · onTap(item, isExpanded): χειρισμός αγγίγματος
  const renderWallet = (items, activeId, onTap) => {
    const expandedIdx = items.findIndex(i => i.view === activeId);
    const hasExpanded = expandedIdx >= 0;
    return items.map((item, idx) => {
      const p = PALETTE[item.tone];
      const isExpanded = activeId === item.view;
      const isBefore = hasExpanded && idx < expandedIdx;
      const isAfter = hasExpanded && idx > expandedIdx;

      let mt = idx === 0 ? 0 : -30;
      let ty = 0;
      if (isExpanded)     { mt = idx===0 ? 0 : 16; ty = -8; }
      else if (isBefore)  { mt = idx===0 ? 0 : -38; ty = -4; }
      else if (isAfter)   { mt = -38; ty = 40; }

      return (
        <div key={item.view} className={'wallet-card' + (item.tab ? ' fld-tab' : '')} onClick={() => onTap(item, isExpanded)}
          style={{
            position:'relative',
            zIndex: isExpanded ? 50 : (isBefore ? idx : hasExpanded ? idx : idx+1),
            marginTop: mt,
            borderRadius:22, cursor:'pointer',
            padding:'20px 22px',
            minHeight:115,
            background:'var(--card)', border:'1px solid var(--line)',
            boxShadow: isExpanded
              ? '0 14px 44px rgba(0,0,0,0.20), 0 4px 12px rgba(0,0,0,0.12)'
              : hasExpanded && !isExpanded
                ? '0 1px 4px rgba(0,0,0,0.06)'
                : '0 2px 8px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)',
            transition: 'all 0.4s cubic-bezier(0.34,1.4,0.64,1)',
            transform: `translateY(${ty}px) scale(${isExpanded ? 1.03 : hasExpanded ? 0.96 : 1})`,
            opacity: hasExpanded && !isExpanded ? 0.65 : 1,
            display:'flex', flexDirection:'column',
            ...(item.tab ? { '--tabc': p.accent } : {}),
          }}>
          {item.type === 'stat' ? (
            <>
              <div style={S.statInner}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:500, color:p.text, opacity:0.75, marginBottom:12 }}>{item.label}</div>
                  <div style={{ display:'flex', alignItems:'baseline', gap:8, marginBottom:6 }}>
                    <span style={{ fontSize:36, fontWeight:700, lineHeight:1, color:p.text }}>{item.value}</span>
                    <span style={{ fontSize:14, color:p.text, opacity:0.6 }}>{item.unit || 'αρχεία'}</span>
                  </div>
                  <div style={{ fontSize:12, color:p.text, opacity:0.55 }}>{item.sub}</div>
                </div>
                <div style={{ ...S.statIcon, background:p.accent, color:p.deep }}>{item.icon}</div>
              </div>
              {isExpanded && (
                <div style={{ textAlign:'right', marginTop:6 }}>
                  <span style={{ fontSize:12, fontWeight:600, color:p.deep }}>{item.cta || 'Προβολή →'}</span>
                </div>
              )}
            </>
          ) : (
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ ...S.statIcon, background:p.accent, color:p.deep }}>{item.icon || Icon.folder}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:16, fontWeight:item.fw||700, color:p.text, marginBottom:2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.name}</div>
                <div style={{ fontSize:12, color:p.text, opacity:0.6 }}>{item.desc}</div>
              </div>
              {/* Μικρά εικονίδια ενεργειών πάνω στην κάρτα (π.χ. Διαμοιρασμός/QR εφαρμογής) — πάντα ορατά */}
              {item.actions && (
                <div style={{ display:'flex', gap:5, flexShrink:0 }} onClick={(e)=>e.stopPropagation()}>
                  {item.actions.map((a, ai) => (
                    <button key={ai} onClick={a.onClick} title={a.label}
                      style={{ background:'rgba(255,255,255,0.55)', border:`1px solid ${p.accent}`, borderRadius:9, padding:'6px 8px', color: a.active ? '#16a34a' : p.deep, cursor:'pointer', lineHeight:0 }}>
                      {a.icon}
                    </button>
                  ))}
                </div>
              )}
              {item.badge>0 && <span style={{ background:'#dc2626', color:'#fff', borderRadius:999, padding:'2px 9px', fontSize:12, fontWeight:700, flexShrink:0 }}>{item.badge}</span>}
              {isExpanded && <span style={{ fontSize:13, fontWeight:600, color:p.deep, flexShrink:0 }}>{item.cta || 'Άνοιγμα →'}</span>}
            </div>
          )}
        </div>
      );
    });
  };

  if (status === 'loading' || status === 'unauthenticated' || !minLoadDone) {
    return (
      <div style={S.loading}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <img className="lg-l" src="/logo-hub.png" alt="Leviathan" style={{ height:'110px', marginBottom:'48px', objectFit:'contain' }} /><img className="lg-d" src="/logo-hub-dark.png" alt="Leviathan" style={{ height:'110px', marginBottom:'48px', objectFit:'contain' }} />
        <div style={S.spinner} />
        <div style={{ fontSize:'14px', color:'var(--muted)' }}>Φόρτωση ΛΕΒΙΑΘΑΝ Cloud...</div>
      </div>
    );
  }

  const userName = session.user?.email?.split('@')[0] || '';
  const countFor = (fid) => files.filter((f) => f.folderId === fid).length;

  // Αρχεία εκτός του φακέλου «Εφαρμογές» (για τις κανονικές λίστες) — εξαιρούνται και όσα βρίσκονται σε υποφακέλους εφαρμογών
  // (ο «Πολυμέσα» εξαιρείται: έχει δική του κάρτα, δεν είναι υποφάκελος εφαρμογών)
  const appSubfolderIds = new Set(files.filter((f) => appsFolderId && f.folderId === appsFolderId && isDriveFolder(f) && f.id !== mediaFolderId && f.id !== extFolderId).map((f) => f.id));
  const normalFiles = files.filter((f) => (!appsFolderId || f.folderId !== appsFolderId) && !appSubfolderIds.has(f.folderId) && (!mediaFolderId || f.folderId !== mediaFolderId) && (!extFolderId || f.folderId !== extFolderId));
  // Περιεχόμενο «Πολυμέσων»: σύνδεσμοι (linkUrl) + ανεβασμένα αρχεία
  const mediaFiles = mediaFolderId ? files.filter((f) => f.folderId === mediaFolderId && !isDriveFolder(f)) : [];
  // «Ξένες εφαρμογές»: σύνδεσμοι (linkUrl) + ανεβασμένα HTML
  const extFiles = extFolderId ? files.filter((f) => f.folderId === extFolderId && !isDriveFolder(f)) : [];
  // Φάκελος «Πρότυπα» (με βάση το όνομα) + τα Google Docs μέσα του
  const templatesFolder = folders.find(f => f.name === 'Πρότυπα');
  const templateFiles = templatesFolder
    ? files.filter(f => f.folderId === templatesFolder.id && f.mimeType === 'application/vnd.google-apps.document')
    : [];

  // Παράγωγες λίστες
  const favoriteFiles = normalFiles.filter((f) => f.favorite);
  const newFiles = [...normalFiles].sort((a,b)=>(b.addedAt||0)-(a.addedAt||0)).slice(0,10);
  const recentFiles = normalFiles.filter((f)=>f.openedAt).sort((a,b)=>(b.openedAt||0)-(a.openedAt||0)).slice(0,8);
  const popularFiles = normalFiles.filter((f)=>(f.openCount||0)>0).sort((a,b)=>(b.openCount||0)-(a.openCount||0)).slice(0,8);
  const allTags = [...new Set(normalFiles.flatMap((f)=>f.tags||[]))].sort();

  // Αναζήτηση κατά κατηγορία: Κείμενα / Δίκτυα / Εφαρμογές
  // Αναγνώριση δικτύων: pdfFileId + driveFileId + pdfFilename (δίχτυ για ξεπερασμένα ids) + flag _isNetwork
  const networkFileIds = new Set([
    ...networks.map(n => n.pdfFileId),
    ...networks.map(n => n.driveFileId),
    ...networks.map(n => n.pdfFilename),
  ].filter(Boolean));
  const appFiles = appsFolderId ? files.filter(f => f.folderId === appsFolderId) : [];
  const isNetworkFile = (f) => networkFileIds.has(f.id) || networkFileIds.has(f.name) || f._isNetwork;

  // ── Παράγωγες λίστες «Εφαρμογών» (μόνο πραγματικές εφαρμογές, όχι δίκτυα-PDF, όχι υποφάκελοι) ──
  const appSubfolders = appFiles.filter(isDriveFolder);
  // Ανήκει το αρχείο στον χώρο «Εφαρμογές» (ρίζα ή υποφάκελος); — για απόκρυψη ετικετών/ερωτήσεων
  const appScopeFolderIds = new Set([appsFolderId, ...appSubfolderIds].filter(Boolean));
  const isAppFile = (f) => !!f && appScopeFolderIds.has(f.folderId);
  const appScopeFiles = appsSubfolder ? files.filter(f => f.folderId === appsSubfolder.id) : appFiles;
  const pureAppFiles = appScopeFiles.filter(f => !isNetworkFile(f) && !isDriveFolder(f));
  // ΟΛΕΣ οι εφαρμογές (ρίζα «Εφαρμογών» + υποφάκελοι) για το Live picker —
  // χωρίς τους ίδιους τους υποφακέλους, που εμφανίζονταν λανθασμένα ως «αρχεία».
  const allAppFiles = files.filter(f => appScopeFolderIds.has(f.folderId) && !isDriveFolder(f) && !isNetworkFile(f));
  // ── Εφαρμογές GitHub: επίπεδη λίστα + ψευδο-αρχεία για τα pickers (Συνδέσεις) ──
  const ghAppList = ghApps ? [
    ...(ghApps.root || []).map((a) => ({ ...a, folder: '' })),
    ...(ghApps.folders || []).flatMap((fl) => (fl.apps || []).map((a) => ({ ...a, folder: fl.name }))),
  ] : [];
  const ghAppFiles = ghAppList.map((a) => ({ id: 'gh:' + a.path, name: a.name, mimeType: 'text/html', _ghUrl: ghUrl(a) }));
  const appFavorites = pureAppFiles.filter(f => f.favorite);
  const appRecent = pureAppFiles.filter(f => f.openedAt).sort((a,b)=>(b.openedAt||0)-(a.openedAt||0)).slice(0,8);
  const appPopular = pureAppFiles.filter(f => (f.openCount||0)>0).sort((a,b)=>(b.openCount||0)-(a.openCount||0)).slice(0,8);
  const appTags = [...new Set(pureAppFiles.flatMap(f => f.tags||[]))].sort();

  const textOnlyFiles = normalFiles.filter(f => !isNetworkFile(f));
  const networkOnlyFiles = [...normalFiles.filter(f => isNetworkFile(f)), ...appFiles.filter(f => isNetworkFile(f))];

  const searchPool = searchCategory === 'apps' ? files.filter(f => (f.folderId === appsFolderId || appSubfolderIds.has(f.folderId)) && !isNetworkFile(f) && !isDriveFolder(f))
    : searchCategory === 'networks' ? networkOnlyFiles
    : textOnlyFiles;
  const searchPoolTags = [...new Set(searchPool.flatMap(f => f.tags || []))].sort();

  // Αναζήτηση
  const searchResults = searchPool.filter((f) => {
    if (searchTags.length === 0 && !searchText) return false;
    const tags = f.tags || [];
    const okTags = searchTags.length === 0 || searchTags.every((t)=>tags.includes(t));
    const okText = !searchText || f.name.toLowerCase().includes(searchText.toLowerCase()) || tags.some((t)=>t.toLowerCase().includes(searchText.toLowerCase()));
    return okTags && okText;
  });

  const statConfig = [
    { label:'Αγαπημένα', value:favoriteFiles.length, sub:'Επιλεγμένα αρχεία', view:'favorites', tone:'cream', icon:Icon.star },
    { label:'Νέα', value:newFiles.length, sub:'Πιο πρόσφατα προστέθηκαν', view:'newFiles', tone:'peach', icon:Icon.newDoc },
    { label:'Αναζήτηση', value:allTags.length, sub:'Αναζήτηση με ετικέτες', view:'tagSearch', tone:'mustard', icon:Icon.search },
  ];

  // Λίστα αρχείων προς εμφάνιση σε views
  let viewFiles = [];
  if (activeView === 'favorites') viewFiles = favoriteFiles;
  else if (activeView === 'newFiles') viewFiles = newFiles;
  else if (activeView === 'apps' && openFolder) {
    viewFiles = files.filter((f) => f.folderId === openFolder.id).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)); // νεότερο πρώτα
    if (activeTagFilter) viewFiles = viewFiles.filter((f)=>(f.tags||[]).includes(activeTagFilter));
  }
  else if (activeView === 'folder' && openFolder) {
    viewFiles = files.filter((f) => f.folderId === openFolder.id).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)); // νεότερο πρώτα
    if (activeTagFilter) viewFiles = viewFiles.filter((f)=>(f.tags||[]).includes(activeTagFilter));
    if (folderSearch.trim()) {
      const q = folderSearch.toLowerCase();
      viewFiles = viewFiles.filter((f) => f.name.toLowerCase().includes(q) || (f.tags||[]).some((t)=>t.toLowerCase().includes(q)));
    }
  }
  const tagsInFolder = openFolder ? [...new Set(files.filter((f)=>f.folderId===openFolder.id).flatMap((f)=>f.tags||[]))].sort() : [];

  const vTags = viewing ? fileTags(viewing.id) : [];
  const vLinks = viewing ? fileLinks(viewing.id) : [];
  const suggested = SUGGESTED_TAGS.filter((t) => !vTags.includes(t));

  // Disabled sidebar item
  const NavItem = ({ icon, label, active, disabled, onClick, badge, liveDot }) => (
    <button onClick={disabled ? undefined : onClick} className={disabled ? '' : 'nav-h'}
      style={{ ...S.navItem, ...(active ? S.navActive : {}), ...(disabled ? { opacity:0.32, cursor:'default' } : {}), position:'relative' }}
      title={disabled ? 'Σύντομα' : label}>
      <span style={S.navIcon}>{icon}</span>
      {!sidebarCollapsed && <span style={{ flex:1, textAlign:'left' }}>{label}</span>}
      {!sidebarCollapsed && disabled && <span style={{ fontSize:9, opacity:0.7 }}>σύντομα</span>}
      {liveDot && <span title="Ενεργό Live" style={{ position:'absolute', top:8, right:sidebarCollapsed?6:10, width:8, height:8, borderRadius:'50%', background:'#16a34a', animation:'pulse-live 1.5s infinite' }} />}
      {badge > 0 && <span style={{ position:'absolute', top:4, right:sidebarCollapsed?4:8, background:'#dc2626', color:'#fff', borderRadius:'50%', minWidth:16, height:16, fontSize:10, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', padding:'0 3px' }}>{badge}</span>}
    </button>
  );

  return (
    <div style={S.app}>
      <style>{`
        *{box-sizing:border-box;}
        /* Κινητό: κυλίεται μόνο το περιεχόμενο, όχι η σελίδα — έτσι η κάτω μπάρα δεν μετακινείται ποτέ· χωρίς position:fixed, ώστε τα παράθυρα επιλογής να βγαίνουν ΠΑΝΩ από τη μπάρα */
        @media (max-width:767px){
          html,body{height:100%;overflow:hidden;}
          .m-scroll{height:100vh;height:100lvh;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;}
          /* όσο είναι ανοιχτό παράθυρο επιλογής της Αρχικής, η κάτω μπάρα κρύβεται */
          body:has(.hub-sheet) .btm-nav{visibility:hidden;}
        }
        html,body{margin:0;padding:0;background:var(--paper);overscroll-behavior:none;}
        input,textarea,select{color:var(--ink);background-color:var(--card);}
        input::placeholder,textarea::placeholder{color:var(--faint);}
        .ch:hover{transform:translateY(-1px);border-color:var(--lineHi)!important;box-shadow:0 4px 14px rgba(60,50,30,0.06)!important;}
        @media(hover:hover) and (min-width:768px){ .folder-ch{transition:filter 0.15s, transform 0.2s, box-shadow 0.2s;} .folder-ch:hover{filter:brightness(0.94);} }
        /* Αυτάκι φακέλου (Βιβλιοθήκη) */
        .fld-tab{position:relative;overflow:visible;border-top-left-radius:4px!important;}
        .fld-tab::before{content:'';position:absolute;left:-1px;top:-15px;width:40%;max-width:150px;height:16px;background:var(--tabbg,var(--card));border:var(--tabbd,1px solid var(--line));border-bottom:none;border-top:3px solid var(--tabc,var(--line));border-radius:10px 16px 0 0;box-sizing:border-box;pointer-events:none;}
        .ch.app-c:hover{border-top-color:var(--atc)!important;}
        .ch.fld-tab:hover::before{border-left-color:var(--lineHi);border-right-color:var(--lineHi);}
        .nav-h:hover{background:var(--soft2)!important;color:var(--ink)!important;}
        .ri-h:hover{background:var(--soft)!important;}
        .del-h:hover{background:var(--badSoft)!important;color:#dc2626!important;border-color:#f5c6c6!important;}
        .tag-chip:hover .tag-x{opacity:1!important;}
        input:focus,textarea:focus{border-color:var(--accent)!important;outline:none;box-shadow:0 0 0 3px rgba(201,100,66,0.12)!important;}
        .wallet-card{transition:all 0.35s cubic-bezier(.4,0,.2,1);}
        .wallet-card:active{transform:scale(0.97)!important;}
        .btm-item{display:flex;flex-direction:column;align-items:center;gap:2px;background:none;border:none;cursor:pointer;padding:4px 0;min-width:0;flex:1;}
        .btm-item svg{width:20px;height:20px;}
        @keyframes pulse-live{0%,100%{opacity:1;transform:scale(1);}50%{opacity:0.4;transform:scale(0.7);}}
      `}</style>

      {/* ── Sidebar (desktop only) ── */}
      {!isMobile && (
      <aside style={{ ...S.sidebar, width: sidebarCollapsed ? 70 : 260 }}>
        <div style={{ ...S.sidebarHeader, ...(sidebarCollapsed ? {} : { position:'relative', justifyContent:'center' }) }}>
          {!sidebarCollapsed && <><img className="lg-l" src="/logo-hub.png" alt="Leviathan" style={{ height:'84px', maxWidth:200, objectFit:'contain' }} /><img className="lg-d" src="/logo-hub-dark.png" alt="Leviathan" style={{ height:'84px', maxWidth:200, objectFit:'contain' }} /></>}
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={{ ...S.collapseBtn, ...(sidebarCollapsed ? {} : { position:'absolute', top:10, right:10 }) }}>
            {sidebarCollapsed ? Icon.collapseR : Icon.collapseL}
          </button>
        </div>
        <nav style={S.nav}>
          <NavItem icon={Icon.home} label="Αρχική" liveDot={!!liveCenterCode} active={activeView==='start'} onClick={() => { setActiveView('start'); setOpenFolder(null); }} />
          <NavItem icon={Icon.book} label="Βιβλιοθήκη" active={activeView==='home'} onClick={goHome} />
          <div style={S.navDiv} />
          <NavItem icon={Icon.net} label="Δίκτυο" active={activeView==='network'} onClick={openNetwork}
            badge={(networkData.received?.length||0) + unseenTotal} />
          <div style={S.navDiv} />
          <NavItem icon={Icon.apps} label="Εφαρμογές" active={activeView==='apps'} onClick={openApps} />
          <NavItem icon={Icon.netAdd} label="Δημιουργός εφαρμογών" onClick={() => router.push('/creator')} />
          <div style={S.navDiv} />
          <NavItem icon={Icon.send} label="Εισερχ./Απεστ." active={activeView==='messages'} onClick={openMessages}
            badge={unseenTotal} />
          <NavItem icon={Icon.globe} label="Ανοιχτή πρόσβαση" onClick={() => window.open('/class?teacher=' + encodeURIComponent(session.user?.email || ''), '_blank')} />
          {liveFile && (
            <>
              <div style={S.navDiv} />
              <button className="nav-h" style={{ ...S.navItem, color:'#16a34a', position:'relative' }} title="Live ενεργό" onClick={() => {}}>
                <span style={S.navIcon}>{Icon.live}</span>
                {!sidebarCollapsed && <span style={{ flex:1, textAlign:'left' }}>Live</span>}
                <span style={{ width:8, height:8, borderRadius:'50%', background:'#16a34a', animation:'pulse-live 1.5s infinite', position:'absolute', top:6, right: sidebarCollapsed ? 4 : 8 }} />
              </button>
            </>
          )}
        </nav>
        <div style={S.sidebarFooter}>
          <div style={S.userCard}>
            <div style={S.userAvatar}>{session.user?.email?.charAt(0).toUpperCase()}</div>
            {!sidebarCollapsed && <div style={S.userInfo}><div style={S.userName}>{userName}</div></div>}
          </div>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'flex-start', marginTop:8, paddingLeft:10, ...(!sidebarCollapsed ? { gap:10 } : {}) }}>
            <button onClick={() => signOut({ callbackUrl:'/login' })} className="nav-h" title="Αποσύνδεση"
              style={{ width:30, height:30, borderRadius:'50%', background:'rgba(220,38,38,0.12)', border:'1.5px solid rgba(220,38,38,0.3)', color:'#dc2626', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0, padding:0 }}>
              {Icon.logout}
            </button>
            {!sidebarCollapsed && <span style={{ fontSize:11, color:'#dc2626', cursor:'pointer', fontWeight:500 }} onClick={() => signOut({ callbackUrl:'/login' })}>Αποσύνδεση</span>}
            <button onClick={cycleTheme} className="nav-h" title={'Θέμα: ' + themeLabel}
              style={{ marginLeft: sidebarCollapsed ? 0 : 'auto', marginRight: sidebarCollapsed ? 0 : 6, height:30, minWidth:30, padding: sidebarCollapsed ? 0 : '0 10px', borderRadius:999, border:'1px solid var(--line)', background:'var(--card)', color:'var(--ink2)', display:'flex', alignItems:'center', justifyContent:'center', gap:6, cursor:'pointer', fontSize:11.5 }}>
              {themeIcon}{!sidebarCollapsed && <span>{themeLabel}</span>}
            </button>
          </div>
        </div>
      </aside>
      )}

      {/* ── Bottom Bar (mobile only) ── */}
      {isMobile && (
        <nav ref={bottomNavRef} className="btm-nav" style={{ position:'fixed', bottom:0, left:0, right:0, transform:'translateZ(0)', WebkitTransform:'translateZ(0)', height:58, background:'var(--side)', display:'flex', alignItems:'center', justifyContent:'space-around', zIndex:150, borderTop:'1px solid var(--line)', paddingBottom:'env(safe-area-inset-bottom,0)' }}>
          <button className="btm-item" onClick={() => { setActiveView('start'); setOpenFolder(null); }} style={{ color: activeView==='start'?'var(--accent)':'var(--muted)', position:'relative' }}>
            {Icon.home}<span style={{ fontSize:10 }}>Αρχική</span>
            {liveCenterCode && <span style={{ position:'absolute', top:2, right:'30%', width:8, height:8, borderRadius:'50%', background:'#16a34a', animation:'pulse-live 1.5s infinite' }} />}
          </button>
          <button className="btm-item" onClick={goHome} style={{ color: activeView==='home'?'var(--accent)':'var(--muted)' }}>
            {Icon.book}<span style={{ fontSize:10 }}>Βιβλιοθήκη</span>
          </button>
          <button className="btm-item" onClick={openNetwork} style={{ color: activeView==='network'?'var(--accent)':'var(--muted)', position:'relative' }}>
            {Icon.net}<span style={{ fontSize:10 }}>Δίκτυο</span>
            {((networkData.received?.length||0)+unseenTotal) > 0 && (
              <span style={{ position:'absolute', top:0, right:4, background:'#dc2626', color:'#fff', borderRadius:'50%', minWidth:14, height:14, fontSize:9, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>
                {(networkData.received?.length||0)+unseenTotal}
              </span>
            )}
          </button>
          <button className="btm-item" onClick={openApps} style={{ color: activeView==='apps'?'var(--accent)':'var(--muted)' }}>
            {Icon.apps}<span style={{ fontSize:10 }}>Εφαρμογές</span>
          </button>
          <button className="btm-item" onClick={openMessages} style={{ color: activeView==='messages'?'var(--accent)':'var(--muted)', position:'relative' }}>
            {Icon.send}<span style={{ fontSize:10 }}>Εισερχ./Απεστ.</span>
            {unseenTotal > 0 && (
              <span style={{ position:'absolute', top:0, right:4, background:'#dc2626', color:'#fff', borderRadius:'50%', minWidth:14, height:14, fontSize:9, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>{unseenTotal}</span>
            )}
          </button>
          <button className="btm-item" onClick={()=>signOut({callbackUrl:'/login'})} style={{ color:'#dc2626' }}>
            {Icon.logout}<span style={{ fontSize:10 }}>Έξοδος</span>
          </button>
        </nav>
      )}

      {/* ── Main ── */}
      <main className={isMobile ? 'm-scroll' : undefined} style={{ ...S.main, marginLeft: isMobile ? 0 : (sidebarCollapsed ? 70 : 260), paddingBottom: isMobile ? 'calc(78px + env(safe-area-inset-bottom, 0px))' : 0 }}>
        <div style={{ ...S.container, padding: isMobile ? '16px 12px' : '24px 16px' }}>

          {isMobile && activeView === 'start' && (
            <button onClick={cycleTheme} title={'Θέμα: ' + themeLabel}
              style={{ position:'absolute', top:'calc(10px + env(safe-area-inset-top, 0px))', right:12, zIndex:5, height:32, padding:'0 11px', borderRadius:999, border:'1px solid var(--line)', background:'var(--card)', color:'var(--ink2)', display:'flex', alignItems:'center', gap:6, cursor:'pointer', fontSize:12 }}>
              {themeIcon}<span>{themeLabel}</span>
            </button>
          )}
          {/* ΑΡΧΙΚΗ — «Τι θα ετοιμάσουμε σήμερα;» */}
          {activeView === 'start' && (
            <StartHub onUpload={async (list, fid) => { await uploadFilesTo(list, fid); const fl = folders.find((f) => f.id === fid); if (fl) openFolderView(fl); }}
              onNewApp={() => router.push('/creator')}
              onQuiz={hubQuiz} onLiveExtra={hubLiveExtra}
              userName={userName} isMobile={isMobile} folders={folders}
              libraryFiles={normalFiles.filter((f) => !isDriveFolder(f))}
              myApps={allAppFiles} appFolders={files.filter((f) => appSubfolderIds.has(f.id)).map((f) => ({ id: f.id, name: f.name }))} appsRootId={appsFolderId}
              onEditApp={(f) => router.push('/creator?edit=' + encodeURIComponent(f.id))} otherApps={ghAppList} mediaItems={mediaFiles} extItems={extFiles}
              onShare={hubShare} onLive={hubLive} onMergeMany={hubMerge} onPickDrive={pickDriveDocs}
              activeLive={liveCenterCode ? { code: liveCenterCode, count: liveSentItems.length, expiresAt: liveExpiresAt } : null}
              onLiveStop={stopLive}
              onLiveQr={() => setQrFile({ id: 'live:' + liveCenterCode, name: 'Live — κωδικός ' + liveCenterCode, _ghUrl: `${window.location.origin}/live?code=${liveCenterCode}` })}
              onNewDoc={() => { setNewDocFolder(folders[0]?.id || ''); setNewDocTemplate(''); setNewDocForm(true); }}
              onOpenCard={hubOpenCard} onSaveOpen={hubSaveOpen} onMergeQuestions={hubMergeQuestions} />
          )}

          {/* HOME */}
          {activeView === 'home' && (
            <>
              <div style={{ marginBottom: isMobile ? 20 : 32 }}>
                <h1 style={{ ...S.welcomeTitle, fontSize: isMobile ? 20 : 26 }}>Γεια σου, {userName}! 👋</h1>
                <p style={{ ...S.welcomeSub, fontSize: isMobile ? 13 : 14 }}>Ας συνεχίσουμε από εκεί που σταματήσαμε</p>
              </div>

              {/* Stat cards */}
              {isMobile ? (()=>{
                const statsItems = statConfig.map(s => ({ type:'stat', ...s }));
                const folderItems = folders.map((fld, i) => ({
                  type:'folder', view: fld.id, id: fld.id, name: fld.name,
                  desc: fld.description || (countFor(fld.id) + ' αρχεία'),
                  tone: TONES[i % TONES.length], tab: true,
                  // pass folder object for openFolderView
                  ...fld,
                }));

                return (
                  <>
                    <div style={{ position:'relative', marginBottom:28, paddingBottom:8 }}>
                      {renderWallet(statsItems, statActive, (item, isExpanded) => {
                        if (isExpanded) { setStatActive(null); setActiveView(item.view); }
                        else setStatActive(item.view);
                      })}
                    </div>
                    <section style={{ marginBottom:24 }}>
                      <h2 style={{ ...S.secTitle, marginBottom:12, fontSize:15 }}>Οι φάκελοί μου</h2>
                      <div style={{ position:'relative', marginBottom:8, paddingBottom:8, paddingTop:16 }}>
                        {renderWallet(folderItems, walletActive, (item, isExpanded) => {
                          if (isExpanded) { setWalletActive(null); openFolderView(item); }
                          else setWalletActive(item.view);
                        })}
                      </div>
                      <div style={{ textAlign:'center', padding:'6px 0' }}>
                        <button onClick={addFolder} disabled={busy==='folder'}
                          style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'5px 12px', borderRadius:9, border:`1.5px solid ${PALETTE.cream.accent}`, background:'transparent', color:PALETTE.cream.deep, fontSize:11, fontWeight:600, cursor:'pointer', opacity:0.7 }}>
                          <span style={{ fontSize:13, lineHeight:1 }}>＋</span> {busy==='folder' ? '…' : 'Νέος'}
                        </button>
                      </div>
                    </section>
                  </>
                );
              })()
              : (
                /* ═══ DESKTOP: Stats + Folders grid ═══ */
                <>
                  <div style={{ ...S.statsGrid, gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', gap:14, marginBottom:40 }}>
                    {statConfig.map((s) => {
                      const p = PALETTE[s.tone];
                      return (
                        <div key={s.view} className="ch" onClick={() => setActiveView(s.view)}
                          style={{ ...S.statCard, cursor:'pointer', background:'var(--card)', border:'1px solid var(--line)' }}>
                          <div style={S.statInner}>
                            <div>
                              <div style={{ ...S.statLabel, color:p.text }}>{s.label}</div>
                              <div style={{ ...S.statVal, color:p.text }}>{s.value}</div>
                              <div style={{ ...S.statSub, color:p.text, opacity:0.7 }}>{s.sub}</div>
                            </div>
                            <div style={{ ...S.statIcon, background:p.accent, color:p.deep }}>{s.icon}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <section style={{ marginBottom:44 }}>
                    <h2 style={S.secTitle}>Οι φάκελοί μου</h2>
                    <div style={{ ...S.cardsGrid, rowGap:32, paddingTop:16 }}>
                      {folders.map((fld, i) => {
                        const p = PALETTE[TONES[i % TONES.length]];
                        return (
                          <div key={fld.id} className="ch folder-ch fld-tab" onClick={() => openFolderView(fld)}
                            style={{ ...S.folderCard, background:'var(--card)', border:'1px solid var(--line)', '--tabc':p.accent }}>
                            <div style={S.folderTop}>
                              <div style={{ ...S.folderIcon, background:p.accent, color:p.deep }}>{Icon.folder}</div>
                            </div>
                            <h3 style={{ ...S.folderTitle, color:p.text }}>{fld.name}</h3>
                            <p style={{ ...S.folderDesc, color:p.text, opacity:0.65 }}>{countFor(fld.id)} αρχεία</p>
                            <div style={{ ...S.folderFoot, borderTopColor:p.accent }}>
                              <button style={{ ...S.linkBtn, color:p.deep }}>Άνοιγμα →</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ marginTop:10, textAlign:'left' }}>
                      <button onClick={addFolder} disabled={busy==='folder'}
                        style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'6px 14px', borderRadius:10, border:`1.5px solid ${PALETTE.cream.accent}`, background:'transparent', color:PALETTE.cream.deep, fontSize:12, fontWeight:600, cursor:'pointer', opacity:0.75 }}>
                        <span style={{ fontSize:14, lineHeight:1 }}>＋</span> {busy==='folder' ? 'Δημιουργία…' : 'Νέος φάκελος'}
                      </button>
                    </div>
                  </section>
                </>
              )}

              {/* Πρόσφατα / Δημοφιλή */}
              {(recentFiles.length > 0 || popularFiles.length > 0) && (
                <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? 16 : 20, marginBottom: isMobile ? 24 : 44 }}>
                  <section>
                    <h2 style={{ ...S.secTitle, display:'flex', alignItems:'center', gap:8 }}>{Icon.clock} Πρόσφατα</h2>
                    <div style={S.recentList}>
                      {recentFiles.length === 0
                        ? <div style={S.empty}>Δεν έχεις ανοίξει αρχεία ακόμα</div>
                        : recentFiles.map((f, idx) => (
                          <div key={f.id} className="ri-h" style={{ ...S.recentItem, borderBottom: idx<recentFiles.length-1?'1px solid var(--line)':'none' }} onClick={() => openViewer(f)}>
                            <span style={{ fontSize:16, flexShrink:0 }}>📄</span>
                            <div style={S.recentInfo}><div style={S.recentTitle}>{trunc(f.name, isMobile ? 15 : 30)}</div></div>
                            <button onClick={(e)=>{e.stopPropagation();setQrFile(f);}} style={{ ...btn('mini'), padding:'3px 5px', flexShrink:0 }} title="QR">{QrIcon}</button>
                          </div>
                        ))}
                    </div>
                  </section>
                  <section>
                    <h2 style={{ ...S.secTitle, display:'flex', alignItems:'center', gap:8 }}>{Icon.bolt} Δημοφιλή</h2>
                    <div style={S.recentList}>
                      {popularFiles.length === 0
                        ? <div style={S.empty}>Άνοιξε μερικά αρχεία για να εμφανιστούν εδώ</div>
                        : popularFiles.map((f, idx) => (
                          <div key={f.id} className="ri-h" style={{ ...S.recentItem, borderBottom: idx<popularFiles.length-1?'1px solid var(--line)':'none' }} onClick={() => openViewer(f)}>
                            <div style={{ width:24, height:24, borderRadius:8, background:PALETTE.mustard.bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:11, fontWeight:700, color:PALETTE.mustard.deep }}>{f.openCount}</div>
                            <div style={S.recentInfo}><div style={S.recentTitle}>{trunc(f.name, isMobile ? 15 : 30)}</div></div>
                            <button onClick={(e)=>{e.stopPropagation();setQrFile(f);}} style={{ ...btn('mini'), padding:'3px 5px', flexShrink:0 }} title="QR">{QrIcon}</button>
                          </div>
                        ))}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}

          {/* FOLDER VIEW */}
          {activeView === 'folder' && openFolder && (
            <>
              <div style={{ ...S.pageHeader, gap: isMobile ? 8 : 14 }}>
                <button onClick={goHome} style={{ ...S.backBtn, padding: isMobile ? '6px 10px' : '8px 16px', fontSize: isMobile ? 12 : 13 }}>← Πίσω</button>
                <h1 style={{ ...S.pageTitle, fontSize: isMobile ? 17 : 22 }}>{openFolder.name}</h1>
                <div style={{ flex:1 }} />
                {/* Κανονικός φάκελος */}
                {isMobile ? (
                  <>
                    {/* Κινητό: μικρά εικονίδια — Νέο (μενού: εικόνα/αρχείο/έγγραφο) · Merge · Drive · Ανέβασμα */}
                    <button onClick={() => { setCreateMenuFolder(openFolder.id); setCreateMenu(true); }} disabled={!!busy} style={{ ...btn('mini'), padding:'7px 11px', fontSize:15 }} title="Νέο: εικόνα, αρχείο, έγγραφο">＋</button>
                    <button onClick={() => { setNewNetFolder(openFolder.id); setNewNetName(openFolder.name + ' — συγχώνευση'); setActiveView('netBuilder'); setShowNewNetForm(true); }} disabled={!!busy} style={{ ...btn('mini'), padding:'7px 11px', fontSize:15 }} title="Συγχώνευση σε PDF">🔗</button>
                    <button onClick={openPicker} disabled={!!busy} style={{ ...btn('mini'), padding:'7px 11px', fontSize:15 }} title="Από Google Drive">{busy==='picker'?'…':'📁'}</button>
                    <button onClick={() => uploadRef.current?.click()} disabled={!!busy} style={{ ...btn('mini'), padding:'7px 11px', fontSize:15 }} title="Ανέβασμα αρχείου">{busy==='upload'?'…':'⬆️'}</button>
                  </>
                ) : (
                  <>
                    {/* Desktop: +Νέο · +Drive · +Ανέβασμα */}
                    <button onClick={() => { setCreateMenuFolder(openFolder.id); setCreateMenu(true); }} disabled={!!busy} style={{ ...btn('mini'), fontSize:11, padding:'5px 10px', opacity:0.85 }} title="Νέο έγγραφο ή συγχώνευση σε αυτόν τον φάκελο">＋ Νέο</button>
                    <button onClick={openPicker} disabled={!!busy} style={{ ...btn('mini'), fontSize:11, padding:'5px 10px', opacity:0.7 }} title="Επιλογή από Google Drive">{busy==='picker'?'…':'＋ Drive'}</button>
                    <button onClick={() => uploadRef.current?.click()} disabled={!!busy} style={{ ...btn('mini'), fontSize:11, padding:'5px 10px', opacity:0.7 }} title="Ανέβασμα αρχείου">{busy==='upload'?'…':'＋ Ανέβασμα'}</button>
                  </>
                )}
                <input ref={uploadRef} type="file" multiple onChange={onUpload} style={{ display:'none' }} />
              </div>
              <input type="search" placeholder="Αναζήτηση με όνομα ή ετικέτα στον φάκελο…" value={folderSearch} onChange={(e)=>setFolderSearch(e.target.value)}
                style={{ width:'100%', padding:'10px 14px', border:'1px solid var(--line)', borderRadius:12, fontSize: isMobile ? 16 : 13, background:'var(--card)', marginBottom:12 }} />
              {/* Διαχείριση φακέλου (μόνο desktop) — μέσα στον φάκελο για αποφυγή κατά λάθος πατήματος */}
              {!isMobile && !openFolder.isApps && (
                <div style={{ display:'flex', gap:8, marginBottom:14 }}>
                  <button onClick={() => renameFolder(openFolder)} disabled={!!busy}
                    style={{ ...btn('mini'), fontSize:11, padding:'5px 10px', color:PALETTE.cream.deep, borderColor:PALETTE.cream.accent }} title="Μετονομασία φακέλου">✎ Μετονομασία</button>
                  <button onClick={() => removeFolder(openFolder)} disabled={!!busy}
                    style={{ ...btn('mini'), fontSize:11, padding:'5px 10px', color:'#dc2626', borderColor:'#fca5a5' }} title="Διαγραφή φακέλου">✕ Διαγραφή φακέλου</button>
                </div>
              )}
              <FileList files={viewFiles} loading={loading} empty="Κανένα αρχείο σε αυτόν τον φάκελο." onOpen={openFullPage} onEdit={openCard} autoEditId={cardEditId} onAutoEditDone={() => setCardEditId(null)} onRemove={removeFile} onRename={renameFile} onFav={toggleFavorite} onComment={updateComment} onInfo={updateInfo} onQuestions={updateQuestions} onAddLink={addLink} onRemoveLink={removeLink} onLinkUpload={linkFromDevice} onLive={openLive} onPublish={togglePublish} liveSending={liveSending} allFiles={normalFiles} appFiles={ghAppFiles} folders={folders} compact={isMobile} userRole={userRole} onQr={setQrFile} suggestedUrls={allSuggestedUrls} onPrint={printWithQuestions} networkFileIds={networkFileIds} onNetRefresh={netRefreshByFile} />
            </>
          )}

          {/* APPS VIEW — εφαρμογές από το GitHub (public/apps) μέσω apps-manifest.json */}
          {activeView === 'apps' && (() => {
            const ghFolders = ghApps ? (ghApps.folders || []) : [];
            const inFolder = ghOpenFolder ? ghFolders.find(fl => fl.name === ghOpenFolder) : null;
            const q = ghSearch.trim().toLowerCase();
            // «Οι εφαρμογές μου» — εφαρμογές του χρήστη στον φάκελο «Εφαρμογές» του Drive (ρίζα + υποφάκελοι)
            const MY_APPS = '__mine__';
            const MEDIA = '__media__'; // «Πολυμέσα» (Drive: Εφαρμογές / Πολυμέσα)
            const EXT = '__ext__';     // «Ξένες εφαρμογές» (Drive: Εφαρμογές / Ξένες εφαρμογές)
            const isExt = ghOpenFolder === EXT;
            const extScope = [...extFiles]
              .filter((f) => !q || mediaDisplayName(f).toLowerCase().includes(q) || (f.linkUrl || '').toLowerCase().includes(q))
              .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
            const mediaScope = [...mediaFiles]
              .filter((f) => !q || mediaDisplayName(f).toLowerCase().includes(q) || (f.linkUrl || '').toLowerCase().includes(q))
              .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
            const myApps = [...allAppFiles].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
            const mySubs = files.filter((f) => appsFolderId && f.folderId === appsFolderId && isDriveFolder(f) && f.id !== mediaFolderId && f.id !== extFolderId)
              .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'el'));
            const myScope = q ? myApps.filter((f) => (f.name || '').toLowerCase().includes(q))
              : myAppsSub ? myApps.filter((f) => f.folderId === myAppsSub.id)
              : myApps.filter((f) => f.folderId === appsFolderId);
            const scope = (ghOpenFolder === MY_APPS || ghOpenFolder === MEDIA || isExt) ? []
              : q
              ? ghAppList.filter(a => (a.name || '').toLowerCase().includes(q) || (a.folder || '').toLowerCase().includes(q) || (a.path || '').toLowerCase().includes(q))
              : inFolder ? (inFolder.apps || []).map(a => ({ ...a, folder: inFolder.name }))
              : (ghApps ? (ghApps.root || []) : []).map(a => ({ ...a, folder: '' }));
            const showFolders = !q && !ghOpenFolder;
            const copyGh = (a) => { try { navigator.clipboard.writeText(ghUrl(a)); setGhCopied(a.path); setTimeout(() => setGhCopied(null), 1600); } catch {} };
            return (
            <>
              <div style={{ ...S.pageHeader, gap: isMobile ? 8 : 14 }}>
                <button onClick={ghOpenFolder === MY_APPS && myAppsSub ? () => { setMyAppsSub(null); setGhSearch(''); } : ghOpenFolder ? () => { setGhOpenFolder(null); setGhSearch(''); } : goHome} style={{ ...S.backBtn, padding: isMobile ? '6px 10px' : '8px 16px', fontSize: isMobile ? 12 : 13 }}>← Πίσω</button>
                <h1 style={{ ...S.pageTitle, fontSize: isMobile ? 17 : 22 }}>{ghOpenFolder === MEDIA ? '🎬 Πολυμέσα' : isExt ? '🌍 Ξένες εφαρμογές' : ghOpenFolder === MY_APPS ? (myAppsSub ? <>📂 {trunc((files.find((x) => x.id === myAppsSub.id) || myAppsSub).name, isMobile ? 14 : 30)}</> : '⭐ Οι εφαρμογές μου') : ghOpenFolder ? <>📂 {trunc(ghOpenFolder, isMobile ? 14 : 30)}</> : 'Εφαρμογές'}</h1>
                <div style={{ flex:1 }} />
                {isExt ? (
                  <>
                    <button onClick={() => extUploadRef.current?.click()} disabled={!!busy} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap' }} title="Ανέβασμα αρχείου HTML">{busy === 'upload' ? '…' : (isMobile ? '⬆️' : '⬆️ Ανέβασμα HTML')}</button>
                    <button onClick={() => addMediaLink(extFolderId)} disabled={!!busy} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap' }} title="Διεύθυνση εφαρμογής στο διαδίκτυο">{busy === 'mediaLink' ? '…' : (isMobile ? '＋ 🔗' : '＋ Διεύθυνση')}</button>
                    <input ref={extUploadRef} type="file" multiple accept=".html,.htm,text/html" onChange={onExtUpload} style={{ display:'none' }} />
                  </>
                ) : ghOpenFolder === MEDIA ? (
                  <>
                    <button onClick={() => addMediaLink()} disabled={!!busy} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap' }} title="Σύνδεσμος βίντεο (YouTube, Vimeo) ή ιστοτόπου">{busy === 'mediaLink' ? '…' : (isMobile ? '＋ 🔗' : '＋ Σύνδεσμος')}</button>
                    <button onClick={() => mediaUploadRef.current?.click()} disabled={!!busy} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap', opacity:0.8 }} title="Ανέβασμα βίντεο, ήχου ή εικόνας">{busy === 'upload' ? '…' : (isMobile ? '⬆️' : '＋ Ανέβασμα')}</button>
                    <input ref={mediaUploadRef} type="file" multiple accept="video/*,audio/*,image/*" onChange={onMediaUpload} style={{ display:'none' }} />
                  </>
                ) : (
                <button onClick={() => router.push(ghOpenFolder === MY_APPS && myAppsSub ? '/creator?folder=' + encodeURIComponent(myAppsSub.id) : '/creator')} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap' }} title="Δημιουργία εφαρμογής από πρότυπο">＋ Νέα εφαρμογή</button>
                )}
                {ghOpenFolder === MY_APPS && myAppsSub && !isMobile && (
                  <button onClick={() => renameFile(files.find((x) => x.id === myAppsSub.id) || { ...myAppsSub, mimeType: 'application/vnd.google-apps.folder' })}
                    disabled={!!busy} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap', opacity:0.85 }} title="Μετονομασία του υποφακέλου (και στο Google Drive)">✎ Μετονομασία φακέλου</button>
                )}
                {ghOpenFolder === MY_APPS && (
                  <button onClick={() => openAppsPicker(myAppsSub ? myAppsSub.id : appsFolderId)} disabled={!!busy || !appsFolderId} style={{ ...btn('mini'), fontSize:12, padding:'6px 12px', whiteSpace:'nowrap', opacity:0.85 }} title="Πρόσθεσε εφαρμογές HTML που έχεις ήδη στο Google Drive">{busy === 'picker' ? '…' : (isMobile ? '📁' : '＋ Από Drive')}</button>
                )}
                {!(isMobile && (ghOpenFolder === MEDIA || isExt)) && <span style={{ fontSize:11, fontWeight:700, color:'var(--olive)', background:'var(--line)', padding:'4px 10px', borderRadius:999, whiteSpace:'nowrap' }}>{(ghOpenFolder === MY_APPS || ghOpenFolder === MEDIA || isExt) ? '⭐ Drive' : '⚡ GitHub'}</span>}
              </div>
              <p style={{ fontSize:13, color:'var(--muted)', marginTop:-8, marginBottom:14 }}>
                {isExt
                  ? 'Εφαρμογές άλλων δημιουργών: ανέβασε ένα αρχείο HTML ή πρόσθεσε τη διεύθυνσή τους. Βρίσκονται στον φάκελο «Εφαρμογές / Ξένες εφαρμογές» του Google Drive.'
                  : ghOpenFolder === MEDIA
                  ? 'Σύνδεσμοι βίντεο (YouTube, Vimeo) και ιστοτόπων, καθώς και αρχεία βίντεο, ήχου και εικόνας. Βρίσκονται στον φάκελο «Εφαρμογές / Πολυμέσα» του Google Drive.'
                  : ghOpenFolder === MY_APPS
                  ? 'Οι εφαρμογές σου στον φάκελο «Εφαρμογές» του Google Drive — όσες φτιάχνεις με το «＋ Νέα εφαρμογή» μπαίνουν εδώ.'
                  : 'Οι εφαρμογές φορτώνονται αυτόματα από το GitHub (φάκελος public/apps). Ανέβασε ένα .html σε υποφάκελο και, μετά το deploy, εμφανίζεται εδώ.'}
              </p>
              <input type="search" placeholder={ghOpenFolder === MEDIA ? 'Αναζήτηση στα πολυμέσα…' : isExt ? 'Αναζήτηση στις ξένες εφαρμογές…' : 'Αναζήτηση εφαρμογής…'} value={ghSearch} onChange={(e) => setGhSearch(e.target.value)}
                style={{ width:'100%', padding:'10px 14px', border:'1px solid var(--line)', borderRadius:12, fontSize: isMobile ? 16 : 13, background:'var(--card)', marginBottom:20 }} />
              {ghApps === null ? <div style={S.empty}>Φόρτωση…</div> : (
                <>
                  {ghAppsError && (
                    <div style={{ padding:'10px 14px', background:'var(--badSoft)', border:'1px solid #fecaca', color:'var(--badInk)', borderRadius:12, fontSize:12, marginBottom:16 }}>
                      Δεν βρέθηκε το apps-manifest.json. Βεβαιώσου ότι υπάρχει το scripts/generate-apps-manifest.js και το «prebuild» στο package.json.
                    </div>
                  )}
                  {showFolders && (
                    <div style={{ ...S.cardsGrid, marginBottom: scope.length ? 22 : 0, rowGap:32, paddingTop:16 }}>
                      {/* Πρώτη κάρτα: οι εφαρμογές του χρήστη (Drive) */}
                      <div className="ch fld-tab" onClick={() => setGhOpenFolder(MY_APPS)}
                        style={{ ...S.folderCard, background:'var(--card)', border:'1px solid var(--line)', '--tabc':PALETTE.mustard.accent }}>
                        <div style={S.folderTop}>
                          <div style={{ ...S.folderIcon, background:PALETTE.mustard.bg, color:PALETTE.mustard.deep, fontSize:18 }}>⭐</div>
                        </div>
                        <h3 style={{ ...S.folderTitle, color:'var(--ink)' }}>Οι εφαρμογές μου</h3>
                        <p style={{ ...S.folderDesc, color:'var(--ink)', opacity:0.6 }}>Google Drive · {myApps.length} {myApps.length === 1 ? 'εφαρμογή' : 'εφαρμογές'}{mySubs.length ? ' · ' + mySubs.length + (mySubs.length === 1 ? ' φάκελος' : ' φάκελοι') : ''}</p>
                        <div style={{ ...S.folderFoot, borderTopColor:PALETTE.mustard.accent }}>
                          <button style={{ ...S.linkBtn, color:PALETTE.mustard.deep }}>Άνοιγμα φακέλου →</button>
                        </div>
                      </div>
                      {/* Δεύτερη κάρτα: «Πολυμέσα» (Drive: Εφαρμογές / Πολυμέσα) */}
                      {mediaFolderId && (
                        <div className="ch fld-tab" onClick={() => { setGhOpenFolder(MEDIA); setGhSearch(''); }}
                          style={{ ...S.folderCard, background:'var(--card)', border:'1px solid var(--line)', '--tabc':PALETTE.peach.accent }}>
                          <div style={S.folderTop}>
                            <div style={{ ...S.folderIcon, background:PALETTE.peach.bg, color:PALETTE.peach.deep, fontSize:18 }}>🎬</div>
                          </div>
                          <h3 style={{ ...S.folderTitle, color:'var(--ink)' }}>Πολυμέσα</h3>
                          <p style={{ ...S.folderDesc, color:'var(--ink)', opacity:0.6 }}>Βίντεο · σύνδεσμοι · {mediaFiles.length} {mediaFiles.length === 1 ? 'στοιχείο' : 'στοιχεία'}</p>
                          <div style={{ ...S.folderFoot, borderTopColor:PALETTE.peach.accent }}>
                            <button style={{ ...S.linkBtn, color:PALETTE.peach.deep }}>Άνοιγμα φακέλου →</button>
                          </div>
                        </div>
                      )}
                      {/* Τρίτη κάρτα: «Ξένες εφαρμογές» (Drive: Εφαρμογές / Ξένες εφαρμογές) */}
                      {extFolderId && (
                        <div className="ch fld-tab" onClick={() => { setGhOpenFolder(EXT); setGhSearch(''); }}
                          style={{ ...S.folderCard, background:'var(--card)', border:'1px solid var(--line)', '--tabc':'#c3d8df' }}>
                          <div style={S.folderTop}>
                            <div style={{ ...S.folderIcon, background:'var(--tealSoft)', color:'var(--teal)', fontSize:18 }}>🌍</div>
                          </div>
                          <h3 style={{ ...S.folderTitle, color:'var(--ink)' }}>Ξένες εφαρμογές</h3>
                          <p style={{ ...S.folderDesc, color:'var(--ink)', opacity:0.6 }}>HTML · διευθύνσεις · {extFiles.length} {extFiles.length === 1 ? 'εφαρμογή' : 'εφαρμογές'}</p>
                          <div style={{ ...S.folderFoot, borderTopColor:'#c3d8df' }}>
                            <button style={{ ...S.linkBtn, color:'var(--teal)' }}>Άνοιγμα φακέλου →</button>
                          </div>
                        </div>
                      )}
                      {ghFolders.map((fl) => (
                        <div key={fl.name} className="ch fld-tab" onClick={() => setGhOpenFolder(fl.name)}
                          style={{ ...S.folderCard, background:'var(--soft)', border:'1.5px dashed #c9bd93', '--tabc':'#c9bd93', '--tabbg':'var(--soft)', '--tabbd':'1.5px dashed #c9bd93' }}>
                          <div style={S.folderTop}>
                            <div style={{ ...S.folderIcon, background:'var(--line)', color:'var(--olive)' }}>{Icon.folder}</div>
                          </div>
                          <h3 style={{ ...S.folderTitle, color:'var(--ink)' }}>📂 {trunc(fl.name, 24)}</h3>
                          <p style={{ ...S.folderDesc, color:'var(--ink)', opacity:0.6 }}>Υποφάκελος GitHub · {(fl.apps || []).length} εφαρμογές</p>
                          <div style={{ ...S.folderFoot, borderTopColor:'var(--line)' }}>
                            <button style={{ ...S.linkBtn, color:'var(--olive)' }}>Άνοιγμα φακέλου →</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(ghOpenFolder === MEDIA || isExt) ? (
                    (isExt ? extScope : mediaScope).length === 0
                      ? <div style={S.empty}>{q ? 'Κανένα στοιχείο δεν ταιριάζει στην αναζήτηση.' : isExt
                          ? <>Ο φάκελος είναι άδειος. <button onClick={() => extUploadRef.current?.click()} style={{ ...S.linkBtn, color:'var(--teal)' }}>⬆️ Ανέβασμα HTML</button> · <button onClick={() => addMediaLink(extFolderId)} style={{ ...S.linkBtn, color:'var(--teal)' }}>＋ Διεύθυνση</button></>
                          : <>Ο φάκελος είναι άδειος. <button onClick={() => addMediaLink()} style={{ ...S.linkBtn, color:PALETTE.peach.deep }}>＋ Σύνδεσμος</button></>}</div>
                      : <div style={S.cardsGrid}>
                          {(isExt ? extScope : mediaScope).map((f) => {
                            const link = isMediaLink(f);
                            const lbl = shareLabel(f.visibility);
                            // Ξένη εφαρμογή HTML: άνοιγμα σε ξεχωριστή σελίδα μέσω /api/file (όπως «Οι εφαρμογές μου»)
                            const openUrl = link ? f.linkUrl : isExt ? '/api/file/' + f.id : `https://drive.google.com/file/d/${f.id}/view`;
                            return (
                              <div key={f.id} className="ch app-c" style={{ ...S.folderCard, ...appCardStyle(f.id) }}>
                                <div style={S.folderTop}>
                                  <div style={{ ...S.folderIcon, ...appIconStyle(f.id) }}>{isExt ? (link ? '🌐' : '⚡') : mediaIcon(f)}</div>
                                  <button onClick={(e) => { e.stopPropagation(); setQrFile(link ? { id: f.id, name: mediaDisplayName(f), _ghUrl: f.linkUrl } : f); }} title="QR"
                                    style={{ background:'transparent', border:'none', cursor:'pointer', color:'var(--olive)', padding:2 }}>{QrIcon}</button>
                                </div>
                                <h3 style={S.folderTitle}>{trunc(mediaDisplayName(f), 42)}</h3>
                                <p style={{ ...S.folderDesc, opacity:0.55, fontSize:11, wordBreak:'break-all' }}>{isExt && !link ? 'Αρχείο HTML' : mediaKind(f)}</p>
                                <div style={{ ...S.folderFoot, borderTopColor:'var(--line)', display:'flex', gap:6, flexWrap:'wrap' }}>
                                  <button onClick={() => {
                                    fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, recordOpen: true }) }).catch(()=>{});
                                    window.open(openUrl, '_blank');
                                  }} style={{ ...btn('mini'), color:PALETTE.peach.deep }}>Άνοιγμα ↗</button>
                                  <button onClick={() => addLiveItem(link ? { kind:'url', url:f.linkUrl, name:mediaDisplayName(f) } : { kind:'file', id:f.id, name:f.name })} style={{ ...btn('mini'), color:'#5c7a3a' }}>➕ Live</button>
                                  <button onClick={() => link ? togglePublishLink(f) : togglePublish(f.id)}
                                    style={{ ...btn('mini'), color: lbl ? '#fff' : PALETTE.peach.deep, background: lbl ? '#16a34a' : undefined }}
                                    title="Διαμοιρασμός σε μαθητές/συνδέσεις">{lbl || '👤 Διαμοιρασμός'}</button>
                                  <button onClick={() => renameFile(f)} style={{ ...btn('mini'), color:'var(--olive)' }} title="Μετονομασία">✎</button>
                                  <button onClick={() => removeMediaItem(f)} className="del-h" style={{ ...btn('mini'), color:'var(--faint)' }} title="Αφαίρεση">✕</button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                  ) : ghOpenFolder === MY_APPS ? (
                    <>
                      {/* Υποφάκελοι του «Εφαρμογές» (μόνο στη ρίζα, χωρίς αναζήτηση) */}
                      {!q && !myAppsSub && (
                        <div style={{ ...S.cardsGrid, marginBottom: myScope.length ? 22 : 0, rowGap:32, paddingTop:16 }}>
                          {mySubs.map((sf) => (
                            <div key={sf.id} className="ch fld-tab" onClick={() => setMyAppsSub({ id: sf.id, name: sf.name })}
                              style={{ ...S.folderCard, background:'var(--card)', border:'1px solid var(--line)', '--tabc':PALETTE.mustard.accent }}>
                              <div style={S.folderTop}>
                                <div style={{ ...S.folderIcon, background:PALETTE.mustard.bg, color:PALETTE.mustard.deep }}>{Icon.folder}</div>
                              </div>
                              <h3 style={{ ...S.folderTitle, color:'var(--ink)' }}>📂 {trunc(sf.name, 24)}</h3>
                              <p style={{ ...S.folderDesc, color:'var(--ink)', opacity:0.6 }}>{(() => { const n = myApps.filter((f) => f.folderId === sf.id).length; return n + (n === 1 ? ' εφαρμογή' : ' εφαρμογές'); })()}</p>
                              <div style={{ ...S.folderFoot, borderTopColor:PALETTE.mustard.accent }}>
                                <button style={{ ...S.linkBtn, color:PALETTE.mustard.deep }}>Άνοιγμα φακέλου →</button>
                              </div>
                            </div>
                          ))}
                          <div className="ch" onClick={addAppSubfolder}
                            style={{ ...S.folderCard, background:'transparent', border:'1.5px dashed ' + PALETTE.mustard.accent, display:'flex', alignItems:'center', justifyContent:'center', minHeight:120, cursor:'pointer' }}>
                            <span style={{ color:PALETTE.mustard.deep, fontWeight:700, fontSize:14 }}>{busy === 'subfolder' ? '…' : '＋ Νέος υποφάκελος'}</span>
                          </div>
                        </div>
                      )}
                    {myScope.length === 0
                      ? <div style={S.empty}>{q ? 'Καμία εφαρμογή δεν ταιριάζει στην αναζήτηση.' : myAppsSub ? 'Ο φάκελος είναι άδειος. ' : (mySubs.length ? '' : 'Δεν υπάρχουν ακόμα εφαρμογές σου. ')}
                          {!q && (myAppsSub || !mySubs.length) && <button onClick={() => router.push(myAppsSub ? '/creator?folder=' + encodeURIComponent(myAppsSub.id) : '/creator')} style={{ ...S.linkBtn, color:PALETTE.mustard.deep }}>＋ Νέα εφαρμογή</button>}</div>
                      : <div style={S.cardsGrid}>
                          {myScope.map((f) => {
                            const sub = f.folderId !== appsFolderId ? files.find((x) => x.id === f.folderId) : null;
                            const lbl = shareLabel(f.visibility);
                            return (
                              <div key={f.id} className="ch app-c" style={{ ...S.folderCard, ...appCardStyle(f.id) }}>
                                <div style={S.folderTop}>
                                  <div style={{ ...S.folderIcon, ...appIconStyle(f.id) }}>⚡</div>
                                  <button onClick={(e) => { e.stopPropagation(); setQrFile(f); }} title="QR"
                                    style={{ background:'transparent', border:'none', cursor:'pointer', color:'var(--olive)', padding:2 }}>{QrIcon}</button>
                                </div>
                                <h3 style={S.folderTitle}>{trunc(f.name.replace(/\.html?$/i, ''), 42)}</h3>
                                <p style={{ ...S.folderDesc, opacity:0.55, fontSize:11 }}>{sub ? '📂 ' + sub.name : 'Εφαρμογές'}</p>
                                <div style={{ ...S.folderFoot, borderTopColor:'var(--line)', display:'flex', gap:6, flexWrap:'wrap' }}>
                                  <button onClick={() => {
                                    // Άνοιγμα σε ξεχωριστή σελίδα (όχι στο παράθυρο προβολής) — μέσω /api/file με το token του χρήστη
                                    fetch('/api/registry', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: f.id, recordOpen: true }) }).catch(()=>{});
                                    window.open('/api/file/' + encodeURIComponent(f.id), '_blank');
                                  }} style={{ ...btn('mini'), color:PALETTE.mustard.deep }}>Άνοιγμα ↗</button>
                                  {f.creator && <button onClick={() => router.push('/creator?edit=' + encodeURIComponent(f.id))} style={{ ...btn('mini'), background:'var(--accentSoft)', color:'var(--accent)', borderColor:'var(--accentLine)' }} title="Επεξεργασία στον Δημιουργό εφαρμογών">✎ Επεξεργασία</button>}
                                  <button onClick={() => addLiveItem({ kind:'file', id:f.id, name:f.name })} style={{ ...btn('mini'), color:'#5c7a3a' }}>➕ Live</button>
                                  <button onClick={() => togglePublish(f.id)}
                                    style={{ ...btn('mini'), color: lbl ? '#fff' : PALETTE.peach.deep, background: lbl ? '#16a34a' : undefined }}
                                    title="Διαμοιρασμός σε μαθητές/συνδέσεις">{lbl || '👤 Διαμοιρασμός'}</button>
                                  <button onClick={() => renameFile(f)} style={{ ...btn('mini'), color:'var(--olive)' }} title="Μετονομασία">✎</button>
                                </div>
                              </div>
                            );
                          })}
                        </div>}
                    </>
                  ) : scope.length === 0 && !showFolders
                    ? <div style={S.empty}>{q ? 'Καμία εφαρμογή δεν ταιριάζει στην αναζήτηση.' : 'Καμία εφαρμογή ακόμα — ανέβασε .html αρχεία στο public/apps του GitHub.'}</div>
                    : scope.length > 0 && (
                      <div style={S.cardsGrid}>
                        {scope.map((a) => (
                          <div key={a.path} className="ch app-c" style={{ ...S.folderCard, ...appCardStyle(a.path) }}>
                            <div style={S.folderTop}>
                              <div style={{ ...S.folderIcon, ...appIconStyle(a.path) }}>⚡</div>
                              <button onClick={(e) => { e.stopPropagation(); setQrFile({ id:'gh:' + a.path, name:a.name, _ghUrl:ghUrl(a) }); }} title="QR"
                                style={{ background:'transparent', border:'none', cursor:'pointer', color:'var(--olive)', padding:2 }}>{QrIcon}</button>
                            </div>
                            <h3 style={S.folderTitle}>{trunc(a.name, 42)}</h3>
                            <p style={{ ...S.folderDesc, opacity:0.55, fontSize:11, wordBreak:'break-all' }}>{(a.folder ? a.folder + ' / ' : '') + a.path.split('/').slice(-1)[0]}</p>
                            <div style={{ ...S.folderFoot, borderTopColor:'var(--line)', display:'flex', gap:6, flexWrap:'wrap' }}>
                              <button onClick={() => window.open(ghUrl(a), '_blank')} style={{ ...btn('mini'), color:PALETTE.mustard.deep }}>Άνοιγμα ↗</button>
                              <button onClick={() => copyGh(a)} style={{ ...btn('mini'), color: ghCopied === a.path ? '#16a34a' : 'var(--ink2)' }}>{ghCopied === a.path ? '✓ Αντιγράφηκε' : '🔗 Λινκ'}</button>
                              <button onClick={() => addLiveItem({ kind:'url', url:ghUrl(a), name:a.name })} style={{ ...btn('mini'), color:'#5c7a3a' }}>➕ Live</button>
                              {(() => {
                                const av = ghAppVis['gh:' + a.path];
                                const lbl = shareLabel(av);
                                return (
                                  <button onClick={() => togglePublishApp({ id:'gh:' + a.path, name:a.name, _ghUrl:ghUrl(a) })}
                                    style={{ ...btn('mini'), color: av && av !== 'none' ? '#fff' : PALETTE.peach.deep, background: av && av !== 'none' ? '#16a34a' : undefined }}
                                    title="Διαμοιρασμός σε μαθητές/συνδέσεις">{lbl || '👤 Διαμοιρασμός'}</button>
                                );
                              })()}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                </>
              )}
            </>
            );
          })()}

          {/* ΔΗΜΙΟΥΡΓΙΑ ΔΙΚΤΥΟΥ ΚΕΙΜΕΝΩΝ */}
          {activeView === 'netBuilder' && (
            <>
              <div style={S.pageHeader}>
                <button onClick={goHome} style={S.backBtn}>← Πίσω</button>
                <div style={{ flex:1 }}>
                  <h1 style={S.pageTitle}>Δίκτυα Κειμένων</h1>
                  <p style={{ fontSize:13, color:'var(--muted)', margin:0 }}>Δημιουργία δικτύου κειμένων · κριτηρίου · ενοποίηση αρχείων</p>
                </div>
                <button onClick={() => setShowNewNetForm(true)} style={{ ...btn('solid'), whiteSpace:'nowrap' }}>+ Νέο Δίκτυο</button>
              </div>

              {/* Φόρμα δημιουργίας */}
              {showNewNetForm && (
                <div style={{ display:'flex', gap:10, alignItems:'center', marginBottom:24, padding:18, background:PALETTE.mustard.bgSoft, borderRadius:16, flexWrap:'wrap' }}>
                  <input autoFocus type="text" placeholder="Όνομα δικτύου…" value={newNetName} onChange={e => setNewNetName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') createNetworkItem(); if (e.key === 'Escape') setShowNewNetForm(false); }}
                    style={{ flex:1, minWidth:180, padding:'10px 16px', border:'1px solid ' + PALETTE.mustard.accent, borderRadius:10, fontSize:isMobile ? 16 : 14, background:'var(--card)' }} />
                  <select value={newNetFolder} onChange={e => setNewNetFolder(e.target.value)}
                    style={{ padding:'10px 14px', border:'1px solid ' + PALETTE.mustard.accent, borderRadius:10, fontSize:isMobile ? 16 : 13, background:'var(--card)', color:newNetFolder ? 'var(--ink)' : 'var(--faint)', minWidth:160 }}>
                    <option value="" disabled>Φάκελος αποθήκευσης…</option>
                    {folders.map(fld => <option key={fld.id} value={fld.id}>{fld.name}</option>)}
                  </select>
                  <button onClick={createNetworkItem} disabled={!newNetName.trim() || !newNetFolder} style={{ ...btn('solid'), background:PALETTE.mustard.deep, opacity:(!newNetName.trim() || !newNetFolder) ? 0.5 : 1 }}>Δημιουργία</button>
                  <button onClick={() => setShowNewNetForm(false)} style={{ ...btn('outline'), color:'var(--muted)', borderColor:'var(--line2)' }}>Ακύρωση</button>
                </div>
              )}

              {/* Λίστα δικτύων */}
              {!currentNetwork && (
                networks.length === 0
                  ? <div style={{ textAlign:'center', paddingTop:48 }}>
                      <div style={{ fontSize:48, marginBottom:12 }}>🕸️</div>
                      <div style={{ color:'var(--faint)', fontSize:13 }}>Δεν υπάρχουν δίκτυα ακόμα</div>
                    </div>
                  : <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                      {networks.map(net => {
                        const fld = folders.find(f => f.id === net.folderId);
                        return (
                          <div key={net.id} className="ch" style={{ background:'var(--card)', borderRadius:16, padding:'16px 20px', border:'1px solid var(--line)', display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, flexWrap:'wrap' }}>
                            <div style={{ display:'flex', alignItems:'center', gap:12, flex:1, minWidth:0 }}>
                              <div style={{ width:40, height:40, borderRadius:12, background:PALETTE.mustard.bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                                {Icon.net}
                              </div>
                              <div>
                                <div style={{ fontSize:14, fontWeight:600, color:'var(--ink)', marginBottom:2 }}>{net.name}</div>
                                <div style={{ fontSize:12, color:'var(--muted)' }}>
                                  {(net.items || []).length} κείμενα
                                  {fld && <span style={{ marginLeft:6, color:'var(--faint)' }}>· {fld.name}</span>}
                                  {(net.tags || []).length > 0 && <span style={{ marginLeft:6, color:'var(--faint)' }}>· 🏷️{(net.tags || []).length}</span>}
                                  {(net.comment || '').trim() && <span style={{ marginLeft:4, color:'var(--faint)' }}>· 💬</span>}
                                  {(net.info || '').trim() && <span style={{ marginLeft:4, color:'var(--faint)' }}>· ℹ️</span>}
                                  {net.pdfFileId && <span style={{ color:PALETTE.mustard.deep, marginLeft:8 }}>· PDF ✓</span>}
                                </div>
                              </div>
                            </div>
                            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                              <button onClick={() => setCurrentNetwork(net)} style={{ ...btn('outline'), color:PALETTE.mustard.deep, borderColor:PALETTE.mustard.deep }}>Επεξεργασία →</button>
                              {net.pdfFileId && <button onClick={() => window.open('https://drive.google.com/file/d/' + net.pdfFileId + '/view', '_blank')} style={{ ...btn('mini'), color:'var(--muted)' }}>📄 PDF</button>}
                              {net.pdfFileId && (
                                <button onClick={() => refreshNetworkPdf(net)} disabled={!!netRefreshing}
                                  title="Αναδημιουργία του συγχωνευμένου PDF με το τρέχον περιεχόμενο των κειμένων (οι ερωτήσεις διατηρούνται)"
                                  style={{ ...btn('mini'), color:'var(--okInk)', borderColor:'#bbf7d0', opacity: netRefreshing && netRefreshing !== net.id ? 0.5 : 1 }}>
                                  {netRefreshing === net.id ? '⏳' : '🔄 Ανανέωση'}
                                </button>
                              )}
                              <button onClick={() => deleteNetworkItem(net)} style={{ ...btn('mini'), color:'#dc2626', borderColor:'#fca5a5' }}>✕</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
              )}

              {/* Επεξεργασία δικτύου */}
              {currentNetwork && (
                <div style={{ display:'flex', gap:16, alignItems:'flex-start', flexDirection: isMobile ? 'column' : 'row' }}>

                  {/* Αριστερά — file picker */}
                  <div style={{ width: isMobile ? '100%' : 320, flexShrink:0, background:PALETTE.cream.bgSoft, borderRadius:16, padding:14, border:'1px solid ' + PALETTE.cream.accent }}>
                    <div style={{ display:'flex', gap:0, marginBottom:10, borderRadius:10, overflow:'hidden', border:'1px solid var(--line2)' }}>
                      <button onClick={() => { setPickerMode('texts'); setPickerSearch(''); }}
                        style={{ flex:1, padding:'6px 0', fontSize:11, fontWeight:700, letterSpacing:'0.05em', textTransform:'uppercase', border:'none', cursor:'pointer',
                          background: pickerMode === 'texts' ? PALETTE.mustard.deep : 'var(--card)', color: pickerMode === 'texts' ? '#fff' : 'var(--muted)' }}>
                        Κείμενα
                      </button>
                      {appsFolderId && (
                        <button onClick={() => { setPickerMode('apps'); setPickerSearch(''); }}
                          style={{ flex:1, padding:'6px 0', fontSize:11, fontWeight:700, letterSpacing:'0.05em', textTransform:'uppercase', border:'none', borderLeft:'1px solid var(--line2)', cursor:'pointer',
                            background: pickerMode === 'apps' ? PALETTE.mustard.deep : 'var(--card)', color: pickerMode === 'apps' ? '#fff' : 'var(--muted)' }}>
                          Εφαρμογές
                        </button>
                      )}
                    </div>
                    <input type="search" placeholder={pickerMode === 'texts' ? 'Αναζήτηση τίτλου ή ετικέτας…' : 'Αναζήτηση εφαρμογής…'} value={pickerSearch} onChange={e => setPickerSearch(e.target.value)}
                      style={{ width:'100%', padding:'8px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile ? 16 : 12, background:'var(--card)', marginBottom:10, boxSizing:'border-box' }} />
                    <div style={{ maxHeight: isMobile ? 240 : 'calc(100vh - 380px)', overflowY:'auto', display:'flex', flexDirection:'column', gap:4 }}>
                      {(pickerMode === 'texts' ? normalFiles : files.filter(f => appsFolderId && f.folderId === appsFolderId)).filter(f => {
                        if (!pickerSearch) return true;
                        const q = pickerSearch.toLowerCase();
                        return (f.name || '').toLowerCase().includes(q) || (f.tags || []).some(t => t.toLowerCase().includes(q));
                      }).map(file => {
                        const already = currentNetwork.items.some(i => i.fileId === file.id);
                        return (
                          <div key={file.id} style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 10px', borderRadius:10, background: already ? PALETTE.mustard.bgSoft : 'var(--card)', border:'1px solid ' + (already ? PALETTE.mustard.accent : 'var(--line)') }}>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontSize:12, fontWeight:600, color:'var(--ink)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{(file.name || '').length > 20 ? file.name.slice(0, 20) + '…' : file.name}</div>
                            </div>
                            {already
                              ? <span style={{ fontSize:11, color:PALETTE.mustard.deep, flexShrink:0, minWidth:16, textAlign:'center' }}>✓</span>
                              : <button onClick={() => addFileToNetwork(file)} style={{ background:PALETTE.mustard.deep, border:'none', color:'#fff', width:24, height:24, borderRadius:6, fontSize:14, cursor:'pointer', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' }}>+</button>
                            }
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Δεξιά — δίκτυο + ερωτήσεις */}
                  <div style={{ flex:1, minWidth:0, width: isMobile ? '100%' : 'auto' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:16, flexWrap:'wrap' }}>
                      <button onClick={() => setCurrentNetwork(null)} style={S.backBtn}>← Λίστα</button>
                      <div style={{ flex:1 }}>
                        <h2 style={{ fontSize:17, fontWeight:600, color:'var(--ink)', marginBottom:2 }}>{currentNetwork.name}</h2>
                        <p style={{ fontSize:13, color:'var(--muted)', margin:0 }}>
                          {currentNetwork.items.length} κείμενα
                          {(() => { const sel = currentNetwork.items.flatMap(i => (i.questions || []).filter(q => q.selected)); return sel.length > 0 ? <span style={{ marginLeft:6, color:PALETTE.mustard.deep, fontWeight:600 }}>· {sel.length} ερωτ. ✓</span> : null; })()}
                          {netSaving && <span style={{ marginLeft:8, color:PALETTE.mustard.deep, fontSize:12 }}>· Αποθήκευση…</span>}
                          {netMsg && <span style={{ marginLeft:8, color: netMsg.startsWith('✓') ? PALETTE.mustard.deep : '#dc2626', fontSize:12 }}>{netMsg}</span>}
                        </p>
                      </div>
                      <div style={{ display:'flex', gap:8 }}>
                        {currentNetwork.pdfFileId && <button onClick={() => window.open('https://drive.google.com/file/d/' + currentNetwork.pdfFileId + '/view', '_blank')} style={{ ...btn('mini'), color:'var(--muted)' }}>📄 PDF</button>}
                        <button onClick={mergeAndSave} disabled={merging || !currentNetwork.items.length}
                          style={{ ...btn('solid'), background:'var(--ink)', opacity: (merging || !currentNetwork.items.length) ? 0.6 : 1 }}>
                          {merging ? '⏳ Δημιουργία…' : `💾 ${currentNetwork.pdfFileId ? 'Ενημέρωση PDF' : 'Αποθήκευση PDF'}`}
                        </button>
                      </div>
                    </div>

                    {currentNetwork.items.length === 0
                      ? <div style={{ textAlign:'center', padding:48, color:'var(--faint)', fontSize:13, background:PALETTE.cream.bgSoft, borderRadius:16, border:'2px dashed ' + PALETTE.cream.accent }}>
                          Πάτησε «+» δίπλα σε ένα κείμενο {isMobile ? 'πάνω' : 'αριστερά'} για να ξεκινήσεις
                        </div>
                      : <>
                          {/* Κείμενα — compact λίστα */}
                          <div style={{ background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', padding:'10px 14px', marginBottom:16 }}>
                            <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:8 }}>Κείμενα ({currentNetwork.items.length})</div>
                            {currentNetwork.items.map((item, idx) => (
                              <div key={item.fileId} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 0', borderTop: idx > 0 ? '1px solid var(--line)' : 'none' }}>
                                <span style={{ width:22, height:22, borderRadius:'50%', background:'var(--ink)', color:'#fff', fontSize:10, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{idx + 1}</span>
                                <span style={{ flex:1, fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0 }}>{item.name}</span>
                                {fileTags(item.fileId).length > 0 && <span style={{ fontSize:9, color:'var(--faint)' }}>🏷️</span>}
                                {fileComment(item.fileId).trim() && <span style={{ fontSize:9, color:'var(--faint)' }}>💬</span>}
                                {fileInfo(item.fileId).trim() && <span style={{ fontSize:9, color:'var(--faint)' }}>ℹ️</span>}
                                <button onClick={() => moveNetItem(idx, -1)} disabled={idx === 0} style={{ ...S.iconBtn, width:24, height:24, fontSize:11, opacity: idx === 0 ? 0.3 : 1 }}>↑</button>
                                <button onClick={() => moveNetItem(idx, 1)} disabled={idx === currentNetwork.items.length - 1} style={{ ...S.iconBtn, width:24, height:24, fontSize:11, opacity: idx === currentNetwork.items.length - 1 ? 0.3 : 1 }}>↓</button>
                                <button onClick={() => removeFromNetwork(item.fileId)} style={{ ...S.iconBtn, width:24, height:24, fontSize:11, color:'#dc2626', borderColor:'#fca5a5' }}>✕</button>
                              </div>
                            ))}
                          </div>

                          {/* Ετικέτες δικτύου */}
                          <div style={{ background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', padding:'10px 14px', marginBottom:16 }}>
                            <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:8 }}>Ετικέτες</div>
                            {(currentNetwork.tags || []).length > 0 && (
                              <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:10 }}>
                                {(currentNetwork.tags || []).map(t => {
                                  const c = tagColor(t);
                                  return <span key={t} style={{ fontSize:11, padding:'3px 10px', borderRadius:999, background:c.bg, color:c.text, display:'inline-flex', alignItems:'center', gap:4, cursor:'pointer' }}
                                    onClick={() => removeNetTag(t)}>#{t} <span style={{ fontSize:9, opacity:0.6 }}>✕</span></span>;
                                })}
                              </div>
                            )}
                            <div style={{ display:'flex', gap:6, alignItems:'center' }}>
                              <input type="text" placeholder="Νέα ετικέτα…" value={netTagInput} onChange={e => setNetTagInput(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter' && netTagInput.trim()) { addNetTag(netTagInput); setNetTagInput(''); } }}
                                style={{ flex:1, padding:'6px 10px', border:'1px solid var(--line2)', borderRadius:8, fontSize: isMobile ? 16 : 12, background:'var(--soft)' }} />
                              <button onClick={() => { if (netTagInput.trim()) { addNetTag(netTagInput); setNetTagInput(''); } }}
                                style={{ background:PALETTE.mustard.deep, color:'#fff', border:'none', borderRadius:8, padding:'6px 12px', fontSize:12, fontWeight:600, cursor:'pointer', opacity: netTagInput.trim() ? 1 : 0.4 }}>+</button>
                            </div>
                            {SUGGESTED_TAGS.filter(t => !(currentNetwork.tags || []).includes(t)).length > 0 && (
                              <div style={{ display:'flex', flexWrap:'wrap', gap:4, marginTop:8 }}>
                                {SUGGESTED_TAGS.filter(t => !(currentNetwork.tags || []).includes(t)).slice(0, 8).map(t => (
                                  <button key={t} onClick={() => addNetTag(t)}
                                    style={{ fontSize:10, padding:'2px 8px', borderRadius:999, background:'var(--soft)', color:'var(--muted)', border:'1px solid var(--line)', cursor:'pointer' }}>+{t}</button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Πληροφορίες δικτύου */}
                          <div style={{ background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', padding:'10px 14px', marginBottom:16 }}>
                            <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:8 }}>Πληροφορίες</div>
                            <textarea placeholder="Πηγή, τίτλος, συγγραφέας… (αυτόματη συγκέντρωση από τα κείμενα)" value={currentNetwork.info || ''}
                              onChange={e => updateNetInfo(e.target.value)}
                              style={{ width:'100%', padding:'8px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize: isMobile ? 16 : 13, lineHeight:1.6, color:'var(--ink)',
                                background:PALETTE.cream.bgSoft, resize:'vertical', fontFamily:'inherit', boxSizing:'border-box', minHeight:60 }} />
                          </div>

                          {/* Σχόλια δικτύου */}
                          <div style={{ background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', padding:'10px 14px', marginBottom:16 }}>
                            <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:8 }}>Σχόλια</div>
                            <textarea placeholder="Σημειώσεις, σχόλια… (αυτόματη συγκέντρωση από τα κείμενα)" value={currentNetwork.comment || ''}
                              onChange={e => updateNetComment(e.target.value)}
                              style={{ width:'100%', padding:'8px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize: isMobile ? 16 : 13, lineHeight:1.6, color:'var(--ink2)',
                                background:PALETTE.peach.bgSoft, resize:'vertical', fontFamily:'inherit', boxSizing:'border-box', minHeight:60 }} />
                          </div>

                          {/* Ερωτήσεις — ομαδοποίηση κατά κωδικό, με checkbox επιλογής */}
                          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                            {Q_CODES.map(code => {
                              const grouped = currentNetwork.items.flatMap(item =>
                                (item.questions || []).filter(q => q.code === code).map(q => ({ ...q, fileId: item.fileId, fileName: item.name }))
                              );
                              const selectedCount = grouped.filter(q => q.selected).length;
                              const isOpen = !!openAccordions['code_' + code];
                              return (
                                <div key={code} style={{ background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', overflow:'hidden' }}>
                                  <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', cursor:'pointer', background: isOpen ? PALETTE.mustard.bgSoft : 'var(--soft)' }}
                                    onClick={() => setOpenAccordions(prev => ({ ...prev, ['code_' + code]: !prev['code_' + code] }))}>
                                    <span style={{ fontSize:15, fontWeight:700, color:PALETTE.mustard.deep, minWidth:28 }}>{code}</span>
                                    <span style={{ flex:1, fontSize:12, color:'var(--muted)' }}>
                                      {grouped.length} {grouped.length === 1 ? 'ερώτηση' : 'ερωτήσεις'}
                                      {selectedCount > 0 && <span style={{ color:PALETTE.mustard.deep, fontWeight:600 }}> · {selectedCount} επιλεγμ.</span>}
                                    </span>
                                    <span style={{ fontSize:11, color:'var(--muted)' }}>{isOpen ? '▲' : '▼'}</span>
                                  </div>
                                  {isOpen && (
                                    <div style={{ padding:'10px 14px 14px', borderTop:'1px solid var(--line)' }}>
                                      {grouped.length === 0 && <div style={{ fontSize:12, color:'var(--faint)', marginBottom:8 }}>Καμία ερώτηση {code}.</div>}
                                      {grouped.map(q => (
                                        <div key={q.id} style={{ display:'flex', gap:8, alignItems:'flex-start', marginBottom:8,
                                          padding:8, borderRadius:10, border: q.selected ? '2px solid ' + PALETTE.mustard.deep : '1px solid var(--line)',
                                          background: q.selected ? PALETTE.mustard.bgSoft : 'var(--card)', transition:'all 0.15s ease' }}>
                                          <input type="checkbox" checked={!!q.selected}
                                            onChange={() => toggleNetQuestionSelected(q.fileId, q.id)}
                                            style={{ width:18, height:18, marginTop:3, flexShrink:0, accentColor:PALETTE.mustard.deep, cursor:'pointer' }} />
                                          <div style={{ flex:1, minWidth:0 }}>
                                            <div style={{ fontSize:10, color:'var(--faint)', marginBottom:3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                                              📄 {q.fileName?.length > 25 ? q.fileName.slice(0, 25) + '…' : q.fileName}
                                            </div>
                                            <textarea rows={2} placeholder={`Ερώτηση ${code}…`} value={q.text}
                                              onChange={e => updateNetQuestion(q.fileId, q.id, 'text', e.target.value)} onBlur={saveNetQuestionsNow}
                                              style={{ width:'100%', padding:'7px 10px', border:'1px solid var(--line2)', borderRadius:8, fontSize:isMobile ? 16 : 13, lineHeight:1.5,
                                                color:'var(--ink)', background: q.selected ? 'var(--card)' : PALETTE.cream.bgSoft, resize:'vertical', fontFamily:'inherit', boxSizing:'border-box' }} />
                                          </div>
                                          <button onClick={() => removeNetQuestion(q.fileId, q.id)} style={{ ...S.delBtn, width:26, height:26, marginTop:2 }}>✕</button>
                                        </div>
                                      ))}
                                      <button onClick={() => addNetQuestion(null, code)}
                                        style={{ background:'transparent', color:PALETTE.mustard.deep, border:'1px dashed ' + PALETTE.mustard.accent, padding:'5px 12px', borderRadius:10, fontSize:11, fontWeight:600, cursor:'pointer', marginTop:4 }}>
                                        + Ερώτηση {code}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </>
                    }
                  </div>

                </div>
              )}
            </>
          )}

          {/* ΔΙΚΤΥΑ */}
          {activeView === 'network' && (
            <div style={{ maxWidth:640 }}>
              <div style={S.pageHeader}>
                <button onClick={goHome} style={S.backBtn}>← Πίσω</button>
                <h1 style={S.pageTitle}>Τάξη</h1>
              </div>

              {/* Εκκρεμείς προσκλήσεις */}
              {networkData.received?.length > 0 && (
                <div style={{ marginBottom:20 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:'#dc2626', marginBottom:10 }}>🔔 Εκκρεμείς προσκλήσεις ({networkData.received.length})</div>
                  {networkData.received.map(inv => (
                    <div key={inv.email} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:'var(--card)', borderRadius:14, border:'1px solid #fecaca', marginBottom:8 }}>
                      <div style={{ width:36, height:36, borderRadius:'50%', background:'var(--badSoft)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>👤</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:600 }}>{inv.name||inv.email}</div>
                        <div style={{ fontSize:11, color:'var(--muted)' }}>{inv.email}</div>
                      </div>
                      <button onClick={()=>respondInvite(inv.email,'accept')} style={{ padding:'6px 14px', borderRadius:10, border:'none', background:'#16a34a', color:'#fff', fontSize:12, fontWeight:600, cursor:'pointer' }}>✓</button>
                      <button onClick={()=>respondInvite(inv.email,'reject')} style={{ padding:'6px 12px', borderRadius:10, border:'1px solid var(--line2)', background:'var(--card)', color:'var(--muted)', fontSize:12, cursor:'pointer' }}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Νέα πρόσκληση */}
              <div style={{ marginBottom:20 }}>
                <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)', marginBottom:10 }}>Πρόσκληση συναδέλφου</div>
                <div style={{ display:'flex', gap:8 }}>
                  <input value={networkInviteEmail} onChange={e=>setNetworkInviteEmail(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')sendInvite();}} placeholder="email@gmail.com" type="email"
                    style={{ flex:1, padding:'10px 14px', border:'1px solid var(--line)', borderRadius:12, fontSize:isMobile?16:13, background:'var(--card)' }} />
                  <button onClick={sendInvite} disabled={networkLoading||!networkInviteEmail.trim()} style={{ ...btn('solid'), padding:'10px 18px', opacity:networkInviteEmail.trim()?1:0.4 }}>{networkLoading?'…':'Αποστολή'}</button>
                </div>
                {(networkData.sent||[]).length > 0 && <div style={{ marginTop:8, fontSize:11, color:'var(--faint)' }}>Αναμένει: {networkData.sent.join(', ')}</div>}
              </div>

              {/* Ομάδες */}
              <div style={{ marginBottom:20 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:10, flexWrap:'wrap' }}>
                  <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)' }}>👥 Ομάδες</div>
                  {groupMsg && <span style={{ fontSize:11, color: groupMsg.startsWith('✓')?'var(--okInk)':groupMsg.startsWith('✗')?'#dc2626':'var(--muted)' }}>{groupMsg}</span>}
                  <button onClick={()=>{ setShowNewGroup(v=>!v); setNewGroupName(''); setNewGroupMembers([]); setNewGroupPseudo(''); }}
                    style={{ marginLeft:'auto', ...btn('mini'), fontSize:12 }}>+ Νέα ομάδα</button>
                </div>
                {showNewGroup && (
                  <div style={{ background:'var(--card)', borderRadius:14, border:'1px solid '+PALETTE.peach.accent, padding:'14px 16px', marginBottom:12 }}>
                    <input autoFocus value={newGroupName} onChange={e=>setNewGroupName(e.target.value)} placeholder="Όνομα ομάδας…"
                      style={{ width:'100%', padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, background:'var(--card)', boxSizing:'border-box', marginBottom:10 }} />
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--faint)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>Μέλη {newGroupMembers.length>0&&`(${newGroupMembers.length})`}</div>
                    <div style={{ display:'flex', flexDirection:'column', gap:6, maxHeight:220, overflowY:'auto' }}>
                      {(networkData.connections||[]).map(c=>{ const sel=newGroupMembers.includes(c.email); const ci=contactInfo[c.email]; const nm=ci&&(ci.firstName||ci.lastName)?`${ci.firstName||''} ${ci.lastName||''}`.trim():(c.name||c.email);
                        return <button key={c.email} onClick={()=>toggleGroupMember(c.email)} style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'9px 12px', borderRadius:10, border:sel?'2px solid #16a34a':'1px solid var(--line)', background:sel?'var(--okSoft)':'var(--soft)', cursor:'pointer', textAlign:'left' }}>
                          <span style={{ flex:1, fontSize:13, color:'var(--ink)' }}>{nm}</span>{sel&&<span style={{ color:'#16a34a', fontSize:15 }}>✓</span>}</button>;
                      })}
                      {/* Ψευδομέιλ: όσα έχουν ήδη χρησιμοποιηθεί + όσα προστέθηκαν τώρα */}
                      {[...new Set([...pseudoRecipients(), ...newGroupMembers.filter(e=>!(networkData.connections||[]).some(c=>c.email===e))])].map(e=>{ const sel=newGroupMembers.includes(e); const nm=e.endsWith('@gmail.com')?e.slice(0,-10):e;
                        return <button key={'p_'+e} onClick={()=>toggleGroupMember(e)} style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'9px 12px', borderRadius:10, border:sel?'2px solid #16a34a':'1px solid var(--line)', background:sel?'var(--okSoft)':'var(--soft)', cursor:'pointer', textAlign:'left' }}>
                          <span style={{ fontSize:14 }}>✉️</span><span style={{ flex:1, fontSize:13, color:'var(--ink)' }}>{nm}</span>{sel&&<span style={{ color:'#16a34a', fontSize:15 }}>✓</span>}</button>;
                      })}
                    </div>
                    <div style={{ display:'flex', gap:6, marginTop:8 }}>
                      <input value={newGroupPseudo} onChange={e=>setNewGroupPseudo(e.target.value)} placeholder="+ ψευδομέιλ, π.χ. g1lykeio"
                        onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); let v=newGroupPseudo.trim().toLowerCase().replace(/\s+/g,''); if(v){ if(!v.includes('@')) v+='@gmail.com'; if(!newGroupMembers.includes(v)) toggleGroupMember(v); } setNewGroupPseudo(''); } }}
                        style={{ flex:1, padding:'9px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, boxSizing:'border-box' }} />
                      <button onClick={()=>{ let v=newGroupPseudo.trim().toLowerCase().replace(/\s+/g,''); if(v){ if(!v.includes('@')) v+='@gmail.com'; if(!newGroupMembers.includes(v)) toggleGroupMember(v); } setNewGroupPseudo(''); }} disabled={!newGroupPseudo.trim()}
                        style={{ padding:'9px 14px', borderRadius:10, border:'none', background:newGroupPseudo.trim()?'#16a34a':'var(--line2)', color:'#fff', fontSize:13, fontWeight:600, cursor:newGroupPseudo.trim()?'pointer':'default' }}>+</button>
                    </div>
                    <div style={{ display:'flex', gap:8, marginTop:12 }}>
                      <button onClick={()=>setShowNewGroup(false)} style={{ flex:1, padding:'10px', borderRadius:10, border:'1px solid var(--line2)', background:'var(--card)', fontSize:13, cursor:'pointer', color:'var(--muted)' }}>Ακύρωση</button>
                      <button onClick={createGroup} disabled={!newGroupName.trim()||newGroupMembers.length===0} style={{ flex:1, padding:'10px', borderRadius:10, border:'none', background:(newGroupName.trim()&&newGroupMembers.length>0)?PALETTE.peach.deep:'var(--line2)', color:'#fff', fontSize:13, fontWeight:600, cursor:'pointer' }}>Δημιουργία</button>
                    </div>
                  </div>
                )}
                {groups.length>0 && (
                  <div style={{ display:'grid', gridTemplateColumns:isMobile?'1fr':'repeat(auto-fill,minmax(240px,1fr))', gap:12 }}>
                    {groups.map(g=>(
                      <div key={g.id} style={{ background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', padding:'14px 16px', display:'flex', flexDirection:'column', gap:6 }}>
                        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                          <div style={{ width:36, height:36, borderRadius:10, background:PALETTE.peach.bg, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>👥</div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{g.name}</div>
                            <div style={{ fontSize:11, color:'var(--muted)' }}>{(g.members||[]).length} μέλη</div>
                          </div>
                          <button onClick={()=>deleteGroup(g.id)} title="Διαγραφή" style={{ background:'none', border:'none', color:'#dc2626', cursor:'pointer', fontSize:14, padding:'2px 6px' }}>✕</button>
                        </div>
                        <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>
                          {(g.members||[]).map(m=>{ const tc=tagColor(m); const c=(networkData.connections||[]).find(x=>x.email===m); const nm=(c?.name||m).split('@')[0]; return <span key={m} style={{ fontSize:10, padding:'2px 8px', borderRadius:999, background:tc.bg, color:tc.text }}>{nm}</span>; })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)', marginBottom:10 }}>Συνδέσεις {(networkData.connections||[]).length > 0 && `(${networkData.connections.length})`}</div>
                {networkLoading && <div style={{ color:'var(--faint)', fontSize:13 }}>Φόρτωση…</div>}
                {!networkLoading && (networkData.connections||[]).length === 0 && <div style={{ color:'var(--faint)', fontSize:13, fontStyle:'italic' }}>Καμία σύνδεση ακόμα.</div>}
                {(networkData.connections||[]).map(conn => {
                  const cInfo = contactInfo[conn.email];
                  const displayName = cInfo && (cInfo.firstName || cInfo.lastName)
                    ? `${cInfo.firstName||''} ${cInfo.lastName||''}`.trim()
                    : (conn.name||conn.email);
                  return (
                  <div key={conn.email} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', marginBottom:8 }}>
                    <div style={{ width:36, height:36, borderRadius:'50%', background:'#dbeafe', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>👤</div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:600 }}>{displayName}</div>
                      <div style={{ fontSize:11, color:'var(--muted)' }}>{cInfo?.school ? cInfo.school : conn.email}</div>
                    </div>
                    <button onClick={()=>openContactPicker(conn.email)} title="Στοιχεία επικοινωνίας" style={{ padding:'6px 14px', borderRadius:10, border: cInfo && (cInfo.firstName||cInfo.lastName||cInfo.school) ? '1.5px solid var(--olive)' : '1px solid var(--line2)', background: cInfo && (cInfo.firstName||cInfo.lastName||cInfo.school) ? PALETTE.cream.bgSoft : 'var(--card)', color:'var(--ink2)', fontSize:12, fontWeight:600, cursor:'pointer' }}>ℹ️ Πληροφορίες</button>
                    <button onClick={()=>disconnect(conn.email)} style={{ background:'none', border:'none', color:'var(--faint)', cursor:'pointer', fontSize:12, padding:'4px' }}>✕</button>
                  </div>
                  );
                })}
              </div>
              {/* Ψευδομέιλ (κωδικοί τάξης) — από τα απεσταλμένα· οι μαθητές τα βλέπουν στη σελίδα τάξης */}
              {pseudoRecipients().length > 0 && (
                <div style={{ marginTop:20 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)', marginBottom:4 }}>✉️ Ψευδομέιλ ({pseudoRecipients().length})</div>
                  <div style={{ fontSize:11, color:'var(--muted)', marginBottom:10 }}>Κωδικοί τάξης στους οποίους έχεις στείλει υλικό. Οι μαθητές το βλέπουν στη σελίδα τάξης.</div>
                  {pseudoRecipients().map(e => { const nm = e.endsWith('@gmail.com') ? e.slice(0,-10) : e; const n = sentToUser(e).length; return (
                    <div key={e} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:'var(--card)', borderRadius:14, border:'1px solid var(--line)', marginBottom:8 }}>
                      <div style={{ width:36, height:36, borderRadius:'50%', background:PALETTE.mustard?.bg || '#fef3c7', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>✉️</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{nm}</div>
                        <div style={{ fontSize:11, color:'var(--muted)' }}>{n} {n===1?'αρχείο':'αρχεία'}</div>
                      </div>
                      <button onClick={()=>{ setActiveView('messages'); setOpenFolder(null); setMsgSearch(''); setExpandedInbox(null); setMsgFolder({ type:'user', email:e, name:nm }); }}
                        style={{ padding:'6px 14px', borderRadius:10, border:'1px solid var(--line2)', background:'var(--soft)', color:'var(--ink)', fontSize:12, cursor:'pointer', flexShrink:0 }}>📤 Απεσταλμένα</button>
                    </div>
                  ); })}
                </div>
              )}
            </div>
          )}

          {/* ΕΙΣΕΡΧ./ΑΠΕΣΤ. — πίνακας με κάρτες-φακέλους (όπως ο μαθητής) */}
          {activeView === 'messages' && (() => {
            const conns = networkData.connections || [];
            const inboxAll = networkData.inbox || [];
            const sentAll = allSentFiles();
            const cName = (c) => { const ci = contactInfo[c.email]; return ci && (ci.firstName || ci.lastName) ? `${ci.firstName||''} ${ci.lastName||''}`.trim() : (c.name || c.email.split('@')[0]); };
            const nameOfEmail = (email) => { const ci = contactInfo[email]; if (ci && (ci.firstName || ci.lastName)) return `${ci.firstName||''} ${ci.lastName||''}`.trim(); const c = (networkData.connections||[]).find(x=>x.email===email); return (c?.name && !c.name.includes('@')) ? c.name : email.split('@')[0]; };
            // Ετικέτα παραλήπτη/ων για κάρτα απεσταλμένου — δείχνει σε ποιον/ποια ομάδα στάλθηκε
            const sentLabel = (f) => {
              const v = f.visibility;
              if (v === 'public') return '🌍 Δημόσιο';
              if (v === 'connections') return '👥 Όλες οι συνδέσεις';
              if (v && v.startsWith('user:')) return '👤 ' + nameOfEmail(v.slice(5));
              if (v && v.startsWith('users:')) { try { const arr = JSON.parse(v.slice(6)); const names = arr.map(nameOfEmail);
                // αν ταιριάζει ακριβώς με κάποια ομάδα, δείξε το όνομα της ομάδας
                const grp = groups.find(g => (g.members||[]).length===arr.length && arr.every(e=>g.members.includes(e)));
                return '👥 ' + (grp ? grp.name : names.join(', '));
              } catch { return '👥 Πολλοί'; } }
              return '';
            };

            const renderInbox = (item, key) => {
              const isExp = expandedInbox === key;
              return (
                <div key={key} style={{ background: !item.seen ? 'var(--soft)' : 'var(--card)', border:`1px solid ${!item.seen?'#fecaca':'var(--line)'}`, borderRadius:14, marginBottom:8, overflow:'hidden' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:10, padding:'11px 14px', cursor:'pointer' }} onClick={()=>setExpandedInbox(isExp?null:key)}>
                    <div style={{ fontSize:18, flexShrink:0 }}>📄</div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{trunc(item.fileName||'',22)}</div>
                      <div style={{ fontSize:10, color:'var(--faint)', marginTop:2 }}>{(()=>{const tc=tagColor(item.fromEmail||''); const raw=(item.fromName||item.fromEmail||'').split('@')[0]; return <span style={{ fontSize:10, fontWeight:600, padding:'1px 7px', borderRadius:999, background:tc.bg, color:tc.text }}>{trunc(raw,18)}</span>;})()} <span style={{ marginLeft:4 }}>{new Date(item.sentAt).toLocaleDateString('el-GR')}</span></div>
                    </div>
                    {!item.seen && <span style={{ width:8, height:8, borderRadius:'50%', background:'#dc2626', flexShrink:0 }} />}
                    <span style={{ fontSize:11, color:'var(--faint)', transition:'transform 0.15s', transform:isExp?'rotate(180deg)':'none' }}>▼</span>
                  </div>
                  {isExp && (
                    <div style={{ padding:'0 14px 12px', borderTop:'1px solid rgba(0,0,0,0.04)' }}>
                      {item.message && <div style={{ fontSize:12, color:'#1a7f37', background:'var(--okSoft)', padding:'8px 10px', borderRadius:8, marginTop:8, lineHeight:1.5 }}>💬 {item.message}</div>}
                      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:8 }}>
                        <button onClick={()=>{ markInboxSeen(item.fileId); if(item.ghUrl){ openExternal(item.ghUrl); return; } /* σύνδεσμος Πολυμέσων / εφαρμογή GitHub → απευθείας */ const isHtml=/\.html?$/i.test(item.fileName||''); const isBin=/\.(pdf|jpe?g|png|gif|webp|svg|mp4|mp3|zip)$/i.test(item.fileName||''); const pUrl=isHtml?`/api/student-file?id=${item.fileId}`:!isBin?`/api/inbox-pdf?id=${item.fileId}&name=${encodeURIComponent(item.fileName||'')}`:`https://drive.google.com/file/d/${item.fileId}/preview`; if(isMobile){openExternal(pUrl);return;} setViewing({ id:item.fileId, name:item.fileName||'Αρχείο', previewUrl:pUrl, isInbox:true }); setShowMetaPanel(false); }}
                          style={{ ...btn('mini'), fontSize:12 }}>Άνοιγμα →</button>
                        <button onClick={()=>{ markInboxSeen(item.fileId); window.open(`https://drive.google.com/uc?id=${item.fileId}&export=download`,'_blank'); }} style={{ ...btn('mini'), fontSize:12 }}>⬇ Λήψη</button>
                        <button onClick={()=> setInboxSaveTarget(inboxSaveTarget===key?null:key)} disabled={busy==='inbox-save'} style={{ ...btn('mini'), fontSize:12, color:'var(--okInk)' }}>{busy==='inbox-save'?'…':'📁 Αποθήκευση'}</button>
                        <button onClick={()=> removeInboxItem(item)} style={{ ...btn('mini'), fontSize:12, color:'var(--badInk)' }} title="Αφαίρεση μόνο από τα δικά σου εισερχόμενα">✕ Αφαίρεση</button>
                      </div>
                      {inboxSaveTarget===key && (
                        <div style={{ marginTop:10, padding:10, background:'var(--soft)', borderRadius:12, border:'1px solid var(--line)' }}>
                          <div style={{ fontSize:11, fontWeight:700, color:'var(--ink2)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:8 }}>Επιλογή φακέλου</div>
                          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                            {(folders||[]).map(fld => (
                              <button key={fld.id} onClick={()=>saveInboxToDrive(item.fileId, item.fileName, fld.id)} disabled={busy==='inbox-save'}
                                style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 12px', borderRadius:10, cursor:'pointer', background:'var(--card)', border:'1px solid var(--line2)', textAlign:'left', fontSize:12, fontWeight:500, color:'var(--ink)' }}>
                                <span>📁</span><span style={{ flex:1 }}>{fld.name}</span><span style={{ fontSize:11, color:'#16a34a' }}>→</span></button>
                            ))}
                            {(!folders||!folders.length) && <div style={{ fontSize:12, color:'var(--faint)' }}>Δεν υπάρχουν φάκελοι.</div>}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            };
            const renderSent = (f, key) => (
              <div key={key} className="ch" onClick={()=>openViewer(f)} style={{ background:'var(--card)', border:'1px solid var(--line)', borderRadius:14, marginBottom:8, padding:'11px 14px', display:'flex', alignItems:'center', gap:10, cursor:'pointer' }}>
                <div style={{ fontSize:18, flexShrink:0 }}>📄</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{trunc(f.name,22)}</div>
                  <div style={{ fontSize:10, color:'var(--olive)', marginTop:2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>→ {sentLabel(f)}</div>
                </div>
                <button onClick={(e)=>{e.stopPropagation();setQrFile(f);}} style={{ ...btn('mini'), padding:'3px 5px', flexShrink:0 }} title="QR">{QrIcon}</button>
              </div>
            );

            // ── Λεπτομέρεια φακέλου (διπλή στήλη) ──
            if (msgFolder) {
              const f = msgFolder;
              const isUG = f.type==='user'||f.type==='group';
              let leftList=[], rightList=[];
              if (f.type==='inbox') leftList=inboxAll;
              else if (f.type==='sent') rightList=sentAll;
              else if (f.type==='user'){ leftList=inboxFromUser(f.email); rightList=sentToUser(f.email); }
              else if (f.type==='group'){ leftList=inboxFromGroup(f.group); rightList=sentToGroup(f.group); }
              else if (f.type==='search'){ const q=msgSearch.trim().toLowerCase(); leftList=q?inboxAll.filter(i=>(i.fileName||'').toLowerCase().includes(q)):[]; rightList=q?sentAll.filter(x=>(x.name||'').toLowerCase().includes(q)):[]; }
              const showLeft=f.type==='inbox'||f.type==='search'||isUG;
              const showRight=f.type==='sent'||f.type==='search'||isUG;
              return (
                <>
                  <div style={S.pageHeader}>
                    <button onClick={()=>{setMsgFolder(null);setMsgSearch('');setExpandedInbox(null);}} style={S.backBtn}>← Πίσω</button>
                    <h1 style={{ ...S.pageTitle, flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.type==='group'?'👥 ':f.type==='user'?'👤 ':f.type==='sent'?'📤 ':f.type==='search'?'🔍 ':'📥 '}{trunc(f.name, isMobile?16:40)}</h1>
                  </div>
                  {f.type==='search' && (
                    <input autoFocus type="search" placeholder="Αναζήτηση σε εισερχόμενα & απεσταλμένα…" value={msgSearch} onChange={e=>setMsgSearch(e.target.value)}
                      style={{ width:'100%', padding:'11px 16px', border:'1px solid var(--line)', borderRadius:14, fontSize:isMobile?16:14, background:'var(--card)', marginBottom:16, boxSizing:'border-box' }} />
                  )}

                  {/* Πλαίσιο αποστολής: αρχείο ή Φωτογραφίες → PDF */}
                  {isUG && (
                    <div style={{ background:'var(--card)', borderRadius:14, border:'1px solid '+PALETTE.peach.accent, padding:'14px 16px', marginBottom:18, textAlign:'center' }}>
                      <div style={{ fontSize:13, fontWeight:600, marginBottom:4, color:'var(--ink)' }}>📤 Αποστολή σε «{f.name}»</div>
                      <div style={{ fontSize:11, color:'var(--faint)', marginBottom:10 }}>
                        {f.type==='group' ? `Στέλνεται αυτόματα σε ${(f.group?.members||[]).length} μέλη` : 'Στέλνεται αυτόματα στον χρήστη του φακέλου'}
                      </div>
                      <div style={{ display:'flex', gap:8, justifyContent:'center', flexWrap:'wrap' }}>
                        <label style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'10px 24px', borderRadius:12, background:PALETTE.peach.bg, color:PALETTE.peach.deep, fontSize:13, fontWeight:600, cursor:msgSending?'wait':'pointer', opacity:msgSending?0.5:1, border:'1.5px solid '+PALETTE.peach.accent }}>
                          {msgSending ? 'Αποστολή…' : 'Επιλογή αρχείου'}
                          <input type="file" multiple style={{ display:'none' }} onChange={handleMsgFileSelect} disabled={msgSending} />
                        </label>
                        <label style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'10px 24px', borderRadius:12, background:PALETTE.cream.bgSoft, color:PALETTE.cream.deep, fontSize:13, fontWeight:600, cursor:msgSending?'wait':'pointer', opacity:msgSending?0.5:1, border:'1.5px solid '+PALETTE.cream.accent }}>
                          📷 Φωτογραφία → PDF
                          <input type="file" accept="image/*" capture="environment" style={{ display:'none' }} onChange={e=>{ setMsgPhotoMode(true); addMsgPhoto(e); }} disabled={msgSending} />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Φωτογραφίες → PDF modal */}
                  {msgPhotoMode && (
                    <div onClick={msgPhotoBusy?undefined:closeMsgPhotos} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:500, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
                      <div onClick={e=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:20, padding:'24px 20px', maxWidth:420, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,0.25)', maxHeight:'85vh', overflowY:'auto' }}>
                        <div style={{ fontSize:16, fontWeight:700, color:'var(--ink)', marginBottom:4 }}>📷 Φωτογραφίες → PDF</div>
                        <div style={{ fontSize:12, color:'var(--muted)', marginBottom:14 }}>Τράβηξε όσες φωτογραφίες θέλεις — ενώνονται σε ένα PDF (μία σελίδα η καθεμία) και στέλνονται σε «{f.name}».</div>
                        <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:14, justifyContent:'center' }}>
                          {msgPhotos.map((p,i)=>(
                            <div key={p.url} style={{ position:'relative', width:110, height:140, borderRadius:12, overflow:'hidden', border:'1px solid var(--line)' }}>
                              <img src={p.url} alt={'Φωτογραφία '+(i+1)} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                              <button onClick={()=>removeMsgPhoto(i)} disabled={msgPhotoBusy} style={{ position:'absolute', top:4, right:4, width:22, height:22, borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.6)', color:'#fff', fontSize:12, cursor:'pointer', lineHeight:'22px', padding:0 }}>✕</button>
                              <span style={{ position:'absolute', bottom:4, left:4, background:'rgba(0,0,0,0.55)', color:'#fff', fontSize:10, padding:'1px 7px', borderRadius:999 }}>Σελίδα {i+1}</span>
                            </div>
                          ))}
                          {!msgPhotoBusy && (
                            <label style={{ width:110, height:140, borderRadius:12, border:'2px dashed '+PALETTE.peach.accent, background:PALETTE.peach.bgSoft, color:PALETTE.peach.deep, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:6, cursor:'pointer', fontSize:12, fontWeight:600, boxSizing:'border-box', textAlign:'center' }}>
                              <span style={{ fontSize:22 }}>📷</span>{msgPhotos.length===0?'Λήψη φωτογραφίας':'+ φωτογραφία'}
                              <input type="file" accept="image/*" capture="environment" multiple style={{ display:'none' }} onChange={addMsgPhoto} />
                            </label>
                          )}
                        </div>
                        <div style={{ display:'flex', gap:8 }}>
                          <button onClick={closeMsgPhotos} disabled={msgPhotoBusy} style={{ flex:1, padding:'10px', borderRadius:12, border:'1px solid var(--line2)', background:'var(--card)', fontSize:13, cursor:'pointer', color:'var(--muted)', opacity:msgPhotoBusy?0.5:1 }}>Ακύρωση</button>
                          <button onClick={sendMsgPhotosPdf} disabled={msgPhotos.length===0||msgPhotoBusy}
                            style={{ flex:1, padding:'10px', borderRadius:12, border:'none', background:msgPhotos.length>0?PALETTE.peach.deep:'var(--line2)', color:'#fff', fontSize:13, fontWeight:600, cursor:msgPhotos.length>0&&!msgPhotoBusy?'pointer':'not-allowed', opacity:msgPhotoBusy?0.6:1 }}>
                            {msgPhotoBusy?'Δημιουργία PDF…':`Αποστολή ως PDF${msgPhotos.length>0?` (${msgPhotos.length} σελ.)`:''}`}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ display:'flex', gap:20, flexWrap:'wrap', alignItems:'flex-start' }}>
                    {showLeft && (
                      <div style={{ flex:'1 1 320px', minWidth:0 }}>
                        <div style={{ fontSize:14, fontWeight:700, color:'var(--ink)', marginBottom:10, display:'flex', alignItems:'center', gap:8 }}>📥 Εισερχόμενα {unseenInbox(leftList)>0 && <span style={{ background:'#dc2626', color:'#fff', borderRadius:999, padding:'1px 8px', fontSize:11 }}>{unseenInbox(leftList)}</span>}</div>
                        {leftList.length===0 ? <div style={{ color:'var(--faint)', fontSize:13, fontStyle:'italic', padding:16 }}>{f.type==='search'?'Πληκτρολόγησε για αναζήτηση.':'Κανένα εισερχόμενο.'}</div>
                          : leftList.map((x,i)=>renderInbox(x,'min_'+(x.fileId||'')+'_'+(x.fromEmail||'')+'_'+i))}
                      </div>
                    )}
                    {showRight && (
                      <div style={{ flex:'1 1 320px', minWidth:0 }}>
                        <div style={{ fontSize:14, fontWeight:700, color:'var(--ink)', marginBottom:10 }}>📤 Απεσταλμένα</div>
                        {rightList.length===0 ? <div style={{ color:'var(--faint)', fontSize:13, fontStyle:'italic', padding:16 }}>{f.type==='search'?'Πληκτρολόγησε για αναζήτηση.':'Κανένα απεσταλμένο.'}</div>
                          : rightList.map((x,i)=>renderSent(x,'mout_'+x.id+'_'+i))}
                      </div>
                    )}
                  </div>
                </>
              );
            }

            // ── Κάρτες ──
            const fixed=[
              {key:'inbox', type:'inbox', name:'Εισερχόμενα', icon:'📥', tone:'cream', sub:`${inboxAll.length} αρχεία`, badge:unseenTotal},
              {key:'sent', type:'sent', name:'Απεσταλμένα', icon:'📤', tone:'peach', sub:`${sentAll.length} αρχεία`, badge:0},
              {key:'search', type:'search', name:'Αναζήτηση', icon:'🔍', tone:'mustard', sub:'εισερχόμενα & απεσταλμένα', badge:0},
            ];
            const openFixed=(o)=>{ setMsgSearch(''); setExpandedInbox(null); setMsgFolder({type:o.type,name:o.name}); };
            const folderItems=[
              ...groups.map(g=>{ const ic=inboxFromGroup(g), st=sentToGroup(g); return { type:'folder', view:'g_'+g.id, name:g.name, icon:'👥', tone:'peach', desc:`📥 ${ic.length} · 📤 ${st.length}`, badge:unseenInbox(ic), open:()=>{setExpandedInbox(null);setMsgFolder({type:'group',group:g,name:g.name});} }; }),
              ...conns.map(c=>{ const nm=cName(c); const ic=inboxFromUser(c.email), st=sentToUser(c.email); return { type:'folder', view:'u_'+c.email, name:nm, icon:(nm.charAt(0)||'?').toUpperCase(), tone:'cream', desc:`📥 ${ic.length} · 📤 ${st.length}`, badge:unseenInbox(ic), open:()=>{setExpandedInbox(null);setMsgFolder({type:'user',email:c.email,name:nm});} }; }),
              ...pseudoRecipients().map(e=>{ const nm=e.endsWith('@gmail.com')?e.slice(0,-10):e; const st=sentToUser(e); return { type:'folder', view:'p_'+e, name:nm, icon:'✉️', tone:'mustard', desc:`✉️ ψευδομέιλ · 📤 ${st.length}`, badge:0, open:()=>{setExpandedInbox(null);setMsgFolder({type:'user',email:e,name:nm});} }; }),
            ];

            return (
              <>
                <div style={S.pageHeader}><h1 style={S.pageTitle}>Εισερχ./Απεστ.</h1></div>
                {isMobile ? (
                  <>
                    <div style={{ position:'relative', marginBottom:24, paddingBottom:8 }}>
                      {renderWallet(fixed.map(o=>({type:'folder',view:o.key,name:o.name,icon:o.icon,tone:o.tone,desc:o.sub,fw:500,badge:o.badge,open:()=>openFixed(o)})), msgStatActive, (item,isExp)=>{ if(isExp){setMsgStatActive(null);item.open();} else setMsgStatActive(item.view); })}
                    </div>
                    <div style={{ fontSize:15, fontWeight:700, color:'var(--ink)', marginBottom:12 }}>Χρήστες & ομάδες</div>
                    {folderItems.length===0 ? <div style={{ color:'var(--faint)', fontSize:13, fontStyle:'italic' }}>Καμία σύνδεση/ομάδα. Πρόσθεσε από το «Δίκτυο».</div>
                      : <div style={{ position:'relative', paddingBottom:8 }}>{renderWallet(folderItems.map(it=>({ ...it, name:trunc(it.name,18), fw:500 })), msgWalletActive, (item,isExp)=>{ if(isExp){setMsgWalletActive(null);item.open();} else setMsgWalletActive(item.view); })}</div>}
                  </>
                ) : (
                  <>
                    <div style={{ ...S.statsGrid, gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))', gap:14, marginBottom:32 }}>
                      {fixed.map(o=>{ const p=PALETTE[o.tone]; return (
                        <div key={o.key} className="ch" onClick={()=>openFixed(o)} style={{ ...S.statCard, minHeight:120, cursor:'pointer', background:'var(--card)', border:'1px solid var(--line)' }}>
                          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                            <div style={{ fontSize:30, marginBottom:8 }}>{o.icon}</div>
                            {o.badge>0 && <span style={{ background:'#dc2626', color:'#fff', borderRadius:999, padding:'2px 9px', fontSize:12, fontWeight:700 }}>{o.badge}</span>}
                          </div>
                          <div style={{ fontSize:18, fontWeight:500, color:p.text, marginBottom:4 }}>{o.name}</div>
                          <div style={{ fontSize:13, color:p.text, opacity:0.65 }}>{o.sub}</div>
                        </div>
                      ); })}
                    </div>
                    <div style={{ fontSize:17, fontWeight:600, color:'var(--ink)', marginBottom:18 }}>Χρήστες & ομάδες</div>
                    {folderItems.length===0 ? <div style={{ color:'var(--faint)', fontSize:13, fontStyle:'italic' }}>Καμία σύνδεση/ομάδα. Πρόσθεσε από το «Δίκτυο».</div>
                      : <div style={S.cardsGrid}>
                          {folderItems.map((it,i)=>{ const p=PALETTE[TONES[i%TONES.length]]; return (
                            <div key={it.view} className="ch" onClick={it.open} style={{ ...S.folderCard, background:'var(--card)', border:'1px solid var(--line)' }}>
                              <div style={S.folderTop}>
                                <div style={{ ...S.folderIcon, background:p.accent, color:p.deep, fontSize:20 }}>{it.icon}</div>
                                {it.badge>0 && <span style={{ background:'#dc2626', color:'#fff', borderRadius:999, padding:'2px 9px', fontSize:12, fontWeight:700 }}>{it.badge}</span>}
                              </div>
                              <h3 style={{ ...S.folderTitle, color:p.text }}>{trunc(it.name,24)}</h3>
                              <p style={{ ...S.folderDesc, color:p.text, opacity:0.65 }}>{it.desc}</p>
                              <div style={{ ...S.folderFoot, borderTopColor:p.accent }}>
                                <button style={{ ...S.linkBtn, color:p.deep }}>Άνοιγμα →</button>
                              </div>
                            </div>
                          ); })}
                        </div>}
                  </>
                )}
              </>
            );
          })()}

          {/* FAVORITES / NEW */}
          {(activeView === 'favorites' || activeView === 'newFiles') && (
            <>
              <div style={S.pageHeader}>
                <button onClick={goHome} style={S.backBtn}>← Πίσω</button>
                <h1 style={S.pageTitle}>{activeView==='favorites'?'Αγαπημένα':'Νέα'}</h1>
              </div>
              <FileList files={viewFiles} loading={loading}
                empty={activeView==='favorites'?'Δεν έχεις αγαπημένα ακόμη. Πάτησε το ☆ σε ένα αρχείο.':'Δεν υπάρχουν αρχεία ακόμη.'}
                onOpen={openFullPage} onEdit={openCard} autoEditId={cardEditId} onAutoEditDone={() => setCardEditId(null)} onRemove={removeFile} onRename={renameFile} onFav={toggleFavorite} onComment={updateComment} onInfo={updateInfo} onQuestions={updateQuestions} onAddLink={addLink} onRemoveLink={removeLink} onLinkUpload={linkFromDevice} onLive={openLive} onPublish={togglePublish} liveSending={liveSending} allFiles={normalFiles} appFiles={ghAppFiles} showFolder folders={folders} compact={isMobile} userRole={userRole} onQr={setQrFile} suggestedUrls={allSuggestedUrls} onPrint={printWithQuestions} networkFileIds={networkFileIds} onNetRefresh={netRefreshByFile} />
            </>
          )}

          {/* TAG SEARCH */}
          {activeView === 'tagSearch' && (
            <>
              <div style={S.pageHeader}>
                <button onClick={goHome} style={S.backBtn}>← Πίσω</button>
                <h1 style={S.pageTitle}>Αναζήτηση με ετικέτες</h1>
              </div>
              {/* Κατηγορία: Κείμενα / Δίκτυα / Εφαρμογές */}
              <div style={{ display:'flex', gap:0, marginBottom:14, borderRadius:12, overflow:'hidden', border:'1.5px solid var(--line2)' }}>
                {[
                  { key:'texts',    label:'📄 Κείμενα',   count:textOnlyFiles.length },
                  { key:'networks', label:'🔗 Δίκτυα',    count:networkOnlyFiles.length },
                  { key:'apps',     label:'⚡ Εφαρμογές', count:appFiles.length },
                ].map((cat, ci) => {
                  const on = searchCategory === cat.key;
                  return (
                    <button key={cat.key}
                      onClick={() => { setSearchCategory(cat.key); setSearchTags([]); setSearchText(''); }}
                      style={{
                        flex:1, padding:'9px 6px', border:'none', cursor:'pointer',
                        fontSize:12, fontWeight: on ? 700 : 500,
                        background: on ? PALETTE.cream.deep : 'transparent',
                        color: on ? '#fff' : PALETTE.cream.text,
                        borderRight: ci < 2 ? '1.5px solid var(--line2)' : 'none',
                      }}>
                      {cat.label} <span style={{ opacity:0.6, fontSize:11 }}>({cat.count})</span>
                    </button>
                  );
                })}
              </div>
              <input type="search" placeholder="Αναζήτηση σε τίτλο ή ετικέτα…" value={searchText} onChange={(e)=>setSearchText(e.target.value)}
                style={{ width:'100%', padding:'11px 16px', border:'1px solid var(--line)', borderRadius:14, fontSize: isMobile ? 16 : 14, background:'var(--card)', marginBottom:14 }} />
              {searchPoolTags.length > 0 && (
                <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:18 }}>
                  {searchPoolTags.map((t) => { const c=tagColor(t); const on=searchTags.includes(t);
                    return <button key={t} onClick={()=>setSearchTags((p)=>p.includes(t)?p.filter(x=>x!==t):[...p,t])}
                      style={{ border:'none', cursor:'pointer', borderRadius:999, padding:'4px 12px', fontSize:12, fontWeight:on?700:500, background:on?c.text:c.bg, color:on?'#fff':c.text }}>#{t}</button>;
                  })}
                </div>
              )}
              {(searchTags.length===0 && !searchText)
                ? <div style={S.empty}>Διάλεξε ετικέτες ή πληκτρολόγησε για αναζήτηση.</div>
                : <FileList files={searchResults} loading={false} empty="Κανένα αρχείο δεν ταιριάζει." onOpen={openFullPage} onEdit={openCard} autoEditId={cardEditId} onAutoEditDone={() => setCardEditId(null)} onRemove={removeFile} onRename={renameFile} onFav={toggleFavorite} onComment={updateComment} onInfo={updateInfo} onQuestions={updateQuestions} onAddLink={addLink} onRemoveLink={removeLink} onLinkUpload={linkFromDevice} onLive={openLive} onPublish={togglePublish} liveSending={liveSending} allFiles={normalFiles} appFiles={ghAppFiles} showFolder folders={folders} compact={isMobile} userRole={userRole} onQr={setQrFile} suggestedUrls={allSuggestedUrls} onPrint={printWithQuestions} networkFileIds={networkFileIds} onNetRefresh={netRefreshByFile} />}
            </>
          )}

          {activeView === 'liveCenter' && (
            <div style={{ maxWidth: 720 }}>
              <div style={{ marginBottom: 20 }}>
                <h1 style={{ fontSize: isMobile?20:24, fontWeight:600, color:'var(--ink)', margin:'0 0 6px' }}>📡 Δημιουργία Live</h1>
                <p style={{ fontSize:13, color:'var(--muted)', margin:0 }}>Διάλεξε ένα ή περισσότερα στοιχεία (αρχεία, εφαρμογές, συνδέσμους) — θα παρουσιαστούν μαζί με έναν κωδικό PIN.</p>
              </div>

              {/* Επιλεγμένα στοιχεία */}
              {liveItems.length > 0 && (
                <div style={{ marginBottom:18 }}>
                  <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:8 }}>Στην παρουσίαση ({liveItems.length})</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                    {liveItems.map((it, i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:12, minWidth:0, maxWidth:'100%' }}>
                        <span style={{ fontSize:16, flexShrink:0 }}>{it.kind==='url'?'🌐':it.kind==='app'?'🧩':'📄'}</span>
                        <span style={{ flex:1, fontSize:13, fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0 }}>{it.name}</span>
                        {i===0 && <span style={{ fontSize:10, color:PALETTE.cream.deep, fontWeight:700, flexShrink:0 }}>ΚΥΡΙΟ</span>}
                        {liveCenterCode && (isInLive(it)
                          ? <span style={{ fontSize:10, color:'var(--okInk)', background:'#dcfce7', fontWeight:700, flexShrink:0, padding:'2px 8px', borderRadius:999 }}>● ΣΕ LIVE</span>
                          : <span style={{ fontSize:10, color:'#b45309', background:'#fef3c7', fontWeight:700, flexShrink:0, padding:'2px 8px', borderRadius:999 }}>ΝΕΟ</span>)}
                        <button onClick={()=>removeLiveItem(i)} style={{ background:'none', border:'none', color:'var(--faint)', cursor:'pointer', fontSize:13, flexShrink:0 }}>✕</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 📄 Αρχεία από τη συσκευή (PDF / Word) */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>📄 Αρχεία από τη συσκευή</div>
                <div style={{ fontSize:12, color:'var(--muted)', marginBottom:10 }}>PDF ή Word από iCloud, «Αρχεία», Λήψεις ή φακέλους του υπολογιστή — ανεβαίνουν στο Drive και μπαίνουν στην παρουσίαση.</div>
                <label style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'10px', borderRadius:10, border:'2px dashed var(--line)', background:PALETTE.cream.bgSoft, color:PALETTE.cream.deep, fontSize:13, fontWeight:600, cursor: liveDocBusy ? 'default' : 'pointer', opacity: liveDocBusy ? 0.6 : 1 }}>
                  {liveDocBusy ? `⏳ Ανέβασμα ${liveDocBusy}…` : '📂 Επιλογή αρχείων (PDF / Word)'}
                  <input type="file" multiple disabled={!!liveDocBusy}
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={addLiveDocs} style={{ display:'none' }} />
                </label>
              </div>

              {/* 📁 Φάκελοι βιβλιοθήκης */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>📁 Φάκελοι βιβλιοθήκης</div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:8 }}>
                  {folders.map((fld) => {
                    const cnt = normalFiles.filter(x => x.folderId===fld.id && !liveItems.some(it=>it.id===x.id)).length;
                    if (!cnt) return null;
                    const isOpen = liveCenterSection === fld.id;
                    return (
                      <button key={fld.id} onClick={() => setLiveCenterSection(isOpen ? null : fld.id)}
                        style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10,
                          border:'2px solid '+(isOpen ? PALETTE.cream.deep : 'var(--line2)'),
                          background: isOpen ? PALETTE.cream.bgSoft : 'var(--soft)',
                          cursor:'pointer', fontSize:13, fontWeight:600,
                          color: isOpen ? PALETTE.cream.deep : 'var(--ink2)' }}>
                        📁 {fld.name} <span style={{ fontSize:10 }}>{isOpen?'▾':'▸'}</span>
                      </button>
                    );
                  })}
                </div>
                {liveCenterSection && liveCenterSection !== 'apps' && (()=> {
                  const list = liveCenterSection === 'apps'
                    ? ghAppList.filter(x => !liveItems.some(it => it.url === ghUrl(x)))
                    : normalFiles.filter(x => x.folderId===liveCenterSection && !liveItems.some(it=>it.id===x.id));
                  if (!list.length) return <div style={{ padding:10, color:'var(--faint)', fontSize:12, textAlign:'center' }}>Κανένα αρχείο</div>;
                  const kind = liveCenterSection === 'apps' ? 'app' : 'file';
                  return (
                    <div style={{ display:'flex', flexDirection:'column', gap:3 }}>
                      {list.map((af) => (
                        <div key={af.id || af.path} onClick={() => addLiveItem(kind === 'app' ? { kind:'url', url:ghUrl(af), name:af.name } : { kind, id:af.id, name:af.name })}
                          style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:10, cursor:'pointer', background:'var(--card)', border:'1px solid var(--line)' }}>
                          <span style={{ fontSize:14 }}>{kind==='app'?'⚡':'📄'}</span>
                          <span style={{ flex:1, fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{af.name}</span>
                          <span style={{ fontSize:11, color:PALETTE.cream.deep, flexShrink:0 }}>+ Προσθήκη</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* 📷 Φωτογραφίες → ενιαίο PDF για την παρουσίαση */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>📷 Φωτογραφίες</div>
                <div style={{ fontSize:12, color:'var(--muted)', marginBottom:10 }}>Τράβηξε ή διάλεξε φωτογραφίες (π.χ. σελίδες βιβλίου, πίνακας) — συγχωνεύονται σε ένα PDF και μπαίνουν στην παρουσίαση.</div>
                {livePhotos.length > 0 && (
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(80px,1fr))', gap:8, marginBottom:10 }}>
                    {livePhotos.map((p, i) => (
                      <div key={p.url} style={{ position:'relative', border:'1px solid var(--line)', borderRadius:10, overflow:'hidden', background:'var(--card)' }}>
                        <img src={p.url} alt={'Σελίδα ' + (i + 1)} style={{ width:'100%', height:90, objectFit:'cover', display:'block' }} />
                        <span style={{ position:'absolute', top:4, left:4, background:'rgba(26,26,26,0.75)', color:'#fff', fontSize:10, fontWeight:700, borderRadius:6, padding:'1px 5px' }}>{i + 1}</span>
                        <button onClick={() => removeLivePhoto(i)} title="Αφαίρεση"
                          style={{ position:'absolute', top:4, right:4, background:'rgba(26,26,26,0.75)', color:'#fff', border:'none', borderRadius:6, width:18, height:18, fontSize:10, cursor:'pointer', lineHeight:'18px', padding:0 }}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display:'flex', gap:8 }}>
                  <label style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'10px', borderRadius:10, border:'2px dashed var(--line)', background:PALETTE.cream.bgSoft, color:PALETTE.cream.deep, fontSize:13, fontWeight:600, cursor:'pointer' }}>
                    📷 {livePhotos.length ? '+ φωτογραφία' : 'Λήψη / επιλογή φωτογραφιών'}
                    <input type="file" accept="image/*" multiple onChange={addLivePhoto} style={{ display:'none' }} />
                  </label>
                  {livePhotos.length > 0 && (
                    <button onClick={finishLivePhotos} disabled={livePhotoBusy}
                      style={{ padding:'10px 16px', borderRadius:10, border:'none', background: livePhotoBusy ? 'var(--line2)' : 'var(--ink)', color:'#fff', fontSize:13, fontWeight:600, cursor: livePhotoBusy ? 'default' : 'pointer', whiteSpace:'nowrap' }}>
                      {livePhotoBusy ? '⏳ PDF…' : `Συγχώνευση → PDF (${livePhotos.length} σελ.)`}
                    </button>
                  )}
                </div>
                {livePhotos.length > 0 && (
                  <button onClick={clearLivePhotos} style={{ background:'none', border:'none', color:'var(--faint)', fontSize:12, cursor:'pointer', marginTop:8, padding:0 }}>Καθαρισμός όλων</button>
                )}
              </div>

              {/* ⚡ Εφαρμογές */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>⚡ Εφαρμογές</div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:8 }}>
                  {ghAppList.length > 0 && (() => {
                    const af = ghAppList.filter(x => !liveItems.some(it => it.url === ghUrl(x)));
                    if (!af.length) return null;
                    const isOpen = liveCenterSection === 'apps';
                    return (
                      <button key="apps" onClick={() => setLiveCenterSection(isOpen ? null : 'apps')}
                        style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10,
                          border:'2px solid '+(isOpen ? '#5c7a3a' : 'var(--line2)'),
                          background: isOpen ? 'var(--okSoft)' : 'var(--soft)',
                          cursor:'pointer', fontSize:13, fontWeight:600,
                          color: isOpen ? '#5c7a3a' : 'var(--ink2)' }}>
                        ⚡ Εφαρμογές <span style={{ fontSize:10 }}>{isOpen?'▾':'▸'}</span>
                      </button>
                    );
                  })()}
                </div>
                {liveCenterSection === 'apps' && (()=> {
                  const list = liveCenterSection === 'apps'
                    ? ghAppList.filter(x => !liveItems.some(it => it.url === ghUrl(x)))
                    : normalFiles.filter(x => x.folderId===liveCenterSection && !liveItems.some(it=>it.id===x.id));
                  if (!list.length) return <div style={{ padding:10, color:'var(--faint)', fontSize:12, textAlign:'center' }}>Κανένα αρχείο</div>;
                  const kind = liveCenterSection === 'apps' ? 'app' : 'file';
                  return (
                    <div style={{ display:'flex', flexDirection:'column', gap:3 }}>
                      {list.map((af) => (
                        <div key={af.id || af.path} onClick={() => addLiveItem(kind === 'app' ? { kind:'url', url:ghUrl(af), name:af.name } : { kind, id:af.id, name:af.name })}
                          style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:10, cursor:'pointer', background:'var(--card)', border:'1px solid var(--line)' }}>
                          <span style={{ fontSize:14 }}>{kind==='app'?'⚡':'📄'}</span>
                          <span style={{ flex:1, fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{af.name}</span>
                          <span style={{ fontSize:11, color:PALETTE.cream.deep, flexShrink:0 }}>+ Προσθήκη</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* 🌐 Διεύθυνση στο διαδίκτυο */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>🌐 Διεύθυνση στο διαδίκτυο</div>
                {/* Χειροκίνητο URL */}
                <input value={liveUrlInput} onChange={e=>setLiveUrlInput(e.target.value)} placeholder="Επικόλλησε διεύθυνση ιστοσελίδας (https://…)"
                  style={{ width:'100%', padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, marginBottom:8, boxSizing:'border-box' }} />
                <div style={{ display:'flex', gap:8 }}>
                  <input value={liveUrlName} onChange={e=>setLiveUrlName(e.target.value)} placeholder="Όνομα (προαιρετικό)"
                    style={{ flex:1, padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, boxSizing:'border-box' }} />
                  <button onClick={addLiveUrl} disabled={!liveUrlInput.trim()} style={{ padding:'10px 18px', borderRadius:10, border:'none', background: liveUrlInput.trim()?PALETTE.cream.deep:'var(--line2)', color:'#fff', fontSize:13, fontWeight:600, cursor: liveUrlInput.trim()?'pointer':'default' }}>+ Προσθήκη</button>
                </div>
              </div>

              {/* ▶️ Σύνδεσμος YouTube */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>▶️ Σύνδεσμος YouTube</div>
                <input value={liveYtInput} onChange={e=>setLiveYtInput(e.target.value)} placeholder="Επικόλλησε σύνδεσμο YouTube (youtube.com/… ή youtu.be/…)"
                  style={{ width:'100%', padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, marginBottom:8, boxSizing:'border-box' }} />
                <div style={{ display:'flex', gap:8 }}>
                  <input value={liveYtName} onChange={e=>setLiveYtName(e.target.value)} placeholder="Όνομα (προαιρετικό)"
                    style={{ flex:1, padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, boxSizing:'border-box' }} />
                  <button onClick={addLiveYt} disabled={!liveYtInput.trim()} style={{ padding:'10px 18px', borderRadius:10, border:'none', background: liveYtInput.trim()?PALETTE.cream.deep:'var(--line2)', color:'#fff', fontSize:13, fontWeight:600, cursor: liveYtInput.trim()?'pointer':'default' }}>+ Προσθήκη</button>
                </div>
              </div>

              {/* 💬 Ζωντανά στοιχεία: Ψηφοφορία · Νέφος λέξεων · Σύντομος λόγος */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'#f2f7f6', border:'2px solid #4f7a6f', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:'#35564e', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>💬 Ζωντανά στοιχεία</div>
                <div style={{ fontSize:12, color:'#3f5a53', marginBottom:10, lineHeight:1.5 }}>Ξεκίνα μια δραστηριότητα· στην παρουσίαση προστίθεται <b>η οθόνη προβολής</b> και εμφανίζεται <b>QR</b> που σκανάρουν οι μαθητές για να συμμετάσχουν.</div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
                  <button onClick={activatePoll} disabled={liveExtraBusy}
                    style={{ padding:'10px 6px', borderRadius:10, border:'none', background: liveExtraBusy ? '#a8c2bb' : '#4f7a6f', color:'#fff', fontSize:13, fontWeight:700, cursor: liveExtraBusy ? 'default' : 'pointer' }}>
                    🗳️ Ψηφοφορία
                  </button>
                  <button onClick={activateCloud} disabled={liveExtraBusy}
                    style={{ padding:'10px 6px', borderRadius:10, border:'none', background: liveExtraBusy ? '#a8c2bb' : '#4f7a6f', color:'#fff', fontSize:13, fontWeight:700, cursor: liveExtraBusy ? 'default' : 'pointer' }}>
                    ☁️ Νέφος λέξεων
                  </button>
                  <button onClick={activateText} disabled={liveExtraBusy}
                    style={{ padding:'10px 6px', borderRadius:10, border:'none', background: liveExtraBusy ? '#a8c2bb' : '#4f7a6f', color:'#fff', fontSize:13, fontWeight:700, cursor: liveExtraBusy ? 'default' : 'pointer' }}>
                    ✍️ Σύντομος λόγος
                  </button>
                </div>
                {/* 📜 Ιστορικό αποτελεσμάτων (μόνιμο αρχείο) */}
                <div style={{ display:'flex', gap:14, marginTop:10 }}>
                  <button onClick={() => loadLiveHistory('poll')}
                    style={{ background:'none', border:'none', color:'#35564e', fontSize:12, fontWeight: liveHistory?.type==='poll' ? 800 : 600, cursor:'pointer', padding:0 }}>
                    📜 Ιστορικό ψηφοφοριών
                  </button>
                  <button onClick={() => loadLiveHistory('quiz')}
                    style={{ background:'none', border:'none', color:'#35564e', fontSize:12, fontWeight: liveHistory?.type==='quiz' ? 800 : 600, cursor:'pointer', padding:0 }}>
                    📜 Ιστορικό κουίζ
                  </button>
                </div>
                {liveHistory && (liveHistory.items.length === 0
                  ? <div style={{ fontSize:12, color:'var(--muted)', marginTop:6 }}>Δεν υπάρχουν αποθηκευμένα αποτελέσματα.</div>
                  : <div style={{ display:'flex', flexDirection:'column', gap:4, marginTop:6 }}>
                      {liveHistory.items.map(p => {
                        const isPoll = liveHistory.type === 'poll';
                        const href = (isPoll ? '/poll-view' : '/results') + `?code=${p.code}&t=${p.createdAt}`;
                        const title = isPoll ? p.question : p.quizName;
                        const meta = isPoll ? `${p.totalVotes || 0} ψ.` : `${Object.keys(p.students || {}).length} μαθ.`;
                        return (
                          <div key={p.code + ':' + p.createdAt} onClick={() => window.open(href, '_blank')}
                            style={{ display:'flex', gap:8, padding:'8px 10px', background:'var(--card)', border:'1px solid #d5e3df', borderRadius:10, cursor:'pointer', fontSize:12 }}>
                            <span style={{ flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{title || '—'}</span>
                            <span style={{ color:'var(--muted)', flexShrink:0 }}>{p.code} · {meta} · {new Date(p.createdAt).toLocaleDateString('el-GR')}</span>
                          </div>
                        );
                      })}
                    </div>)}
              </div>

              {/* 🎯 Κουίζ + Live αποτελέσματα (ξεχωριστό — κόκκινο) */}
              <div style={{ marginBottom:16, padding:'14px 16px', background:'var(--badSoft)', border:'2px solid #dc2626', borderRadius:14 }}>
                <div style={{ fontSize:12, fontWeight:700, color:'var(--badInk)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>🎯 Κουίζ + Ζωντανά αποτελέσματα</div>
                <div style={{ fontSize:12, color:'#7a1d1d', marginBottom:10, lineHeight:1.5 }}>Επικόλλησε τον σύνδεσμο του κουίζ (κατά προτίμηση με σταθερό σετ <b>#set=…</b> ώστε όλοι να απαντούν τις ίδιες ερωτήσεις). Με το πάτημα ενεργοποιείται η συνεδρία και προστίθενται στην παρουσίαση <b>το κουίζ</b> (με QR για τα παιδιά) και <b>η σελίδα αποτελεσμάτων</b>.</div>
                <input value={quizLinkInput} onChange={e=>setQuizLinkInput(e.target.value)} placeholder="…σύνδεσμος κουίζ (π.χ. …/tropikotita_egkliseis.html#set=T027,T052,…)"
                  style={{ width:'100%', padding:'10px 12px', border:'1px solid #f0b4b4', borderRadius:10, fontSize:isMobile?16:13, marginBottom:8, boxSizing:'border-box' }} />
                <button onClick={activateQuizLive} disabled={!quizLinkInput.trim() || quizLiveBusy}
                  style={{ width:'100%', padding:'12px', borderRadius:10, border:'none', background: (quizLinkInput.trim() && !quizLiveBusy) ? '#dc2626' : '#e0a0a0', color:'#fff', fontSize:14, fontWeight:700, cursor: (quizLinkInput.trim() && !quizLiveBusy) ? 'pointer' : 'default' }}>
                  {quizLiveBusy ? '⏳ Ενεργοποίηση…' : '🎯 Έναρξη Κουίζ Live'}
                </button>
              </div>

              {/* Προσθήκη ΝΕΩΝ στοιχείων στο ενεργό Live */}
              {liveCenterCode && (() => {
                const fresh = liveItems.filter(it => !isInLive(it));
                if (!fresh.length) return null;
                return (
                  <button onClick={addNewItemsToLive} disabled={liveAddBusy}
                    style={{ width:'100%', padding:'14px', borderRadius:14, border:'none', background: liveAddBusy?'var(--line2)':'var(--okInk)', color:'#fff', fontSize:15, fontWeight:600, cursor: liveAddBusy?'default':'pointer', marginBottom:10 }}>
                    {liveAddBusy ? '⏳ Προσθήκη…' : `➕ Προσθήκη ${fresh.length} ${fresh.length===1?'στοιχείου':'στοιχείων'} στο ενεργό Live ${liveCenterCode}`}
                  </button>
                );
              })()}

              {/* Δημιουργία */}
              <button onClick={createLiveFromItems} disabled={!liveItems.length || liveCenterBusy}
                style={{ width:'100%', padding:'14px', borderRadius:14, border:'none', background: liveItems.length&&!liveCenterBusy?'var(--ink)':'var(--line2)', color:'#fff', fontSize:15, fontWeight:600, cursor: liveItems.length&&!liveCenterBusy?'pointer':'default', marginBottom:16 }}>
                {liveCenterBusy ? '⏳ Δημιουργία…' : (liveCenterCode ? '📡 Νέο Live (νέος κωδικός)' : '📡 Έναρξη Live')}
              </button>

              {/* Αποτέλεσμα: PIN — πίνακας ελέγχου ενεργού Live */}
              {liveCenterCode && (
                <div style={{ padding:'24px', background:'linear-gradient(135deg,var(--ink),var(--ink))', borderRadius:18, textAlign:'center' }}>
                  <div style={{ fontSize:11, textTransform:'uppercase', letterSpacing:2, color:'#e8c96a', marginBottom:10 }}>
                    <span style={{ display:'inline-block', width:8, height:8, borderRadius:'50%', background:'#4ade80', marginRight:6, verticalAlign:'middle' }} />Ενεργό Live
                  </div>
                  <div style={{ fontSize:52, fontWeight:700, color:'#fff', letterSpacing:'0.15em', fontFamily:'monospace', marginBottom:10 }}>{liveCenterCode}</div>
                  <div style={{ fontSize:12, color:'var(--muted)', marginBottom:16 }}>
                    {liveSentItems.length} {liveSentItems.length===1?'στοιχείο':'στοιχεία'} στην παρουσίαση · οι θεατές βλέπουν κάθε προσθήκη αυτόματα (~5″)
                  </div>
                  <div style={{ display:'flex', gap:8, justifyContent:'center', flexWrap:'wrap' }}>
                    <button onClick={()=>{ navigator.clipboard?.writeText(`${window.location.origin}/live?code=${liveCenterCode}`).catch(()=>{}); }}
                      style={{ padding:'10px 18px', borderRadius:10, border:'1px solid rgba(255,255,255,0.2)', background:'transparent', color:'#e8c96a', fontSize:13, cursor:'pointer' }}>📋 Αντιγραφή συνδέσμου</button>
                    <button onClick={()=>window.open(`/live?code=${liveCenterCode}`,'_blank')}
                      style={{ padding:'10px 18px', borderRadius:10, border:'none', background:'#e8c96a', color:'var(--ink)', fontSize:13, fontWeight:600, cursor:'pointer' }}>Άνοιγμα →</button>
                    <button onClick={stopLive}
                      style={{ padding:'10px 18px', borderRadius:10, border:'1px solid rgba(239,68,68,0.5)', background:'transparent', color:'#f87171', fontSize:13, cursor:'pointer' }}>⏹ Τερματισμός</button>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </main>
      {/* Μενού Δημιουργίας: Νέο / Συγχώνευση */}
      {createMenu && (
        <div onClick={()=>setCreateMenu(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, padding:20 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:18, padding:'24px 22px', maxWidth:420, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,0.22)' }}>
            <h2 style={{ fontSize:18, fontWeight:600, margin:'0 0 4px', color:'var(--ink)' }}>Δημιουργία αρχείου</h2>
            <p style={{ fontSize:13, color:'var(--muted)', margin:'0 0 20px' }}>Διάλεξε τι θέλεις να δημιουργήσεις.</p>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {/* Εικόνα / Αρχείο από συσκευή → ανέβασμα στον επιλεγμένο φάκελο */}
              <select value={createUpFolder} onChange={e=>setCreateUpFolder(e.target.value)} title="Φάκελος για εικόνα / αρχείο"
                style={{ width:'100%', padding:'9px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, background:'var(--card)', color:'var(--ink)', cursor:'pointer' }}>
                {folders.length===0 && <option value="">(Δεν υπάρχουν φάκελοι)</option>}
                {folders.map(f => <option key={f.id} value={f.id}>📂 {f.name}</option>)}
              </select>
              <input ref={camInputRef} type="file" accept="image/*" capture="environment" style={{ display:'none' }} onChange={e=>onCreateUpload(e, true)} />
              <input ref={galInputRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e=>onCreateUpload(e, false)} />
              <input ref={devInputRef} type="file" multiple style={{ display:'none' }} onChange={e=>onCreateUpload(e, false)} />
              <button onClick={()=>setCreateImgChoice(v=>!v)} disabled={!createUpFolder || !!busy}
                style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 18px', borderRadius:14, border:'2px solid '+(createImgChoice?'var(--olive)':'var(--line2)'), background:'var(--soft)', cursor:createUpFolder&&!busy?'pointer':'default', textAlign:'left', opacity:createUpFolder?1:0.5 }}>
                <span style={{ fontSize:24 }}>🖼️</span>
                <span style={{ flex:1 }}>
                  <span style={{ display:'block', fontSize:15, fontWeight:600, color:'var(--ink)' }}>Εικόνα</span>
                  <span style={{ display:'block', fontSize:12, color:'var(--muted)', marginTop:2 }}>Λήψη με την κάμερα ή επιλογή από τις φωτογραφίες</span>
                </span>
              </button>
              {createImgChoice && (
                <div style={{ display:'flex', gap:8 }}>
                  <button onClick={()=>camInputRef.current?.click()}
                    style={{ flex:1, padding:'12px', borderRadius:12, border:'1px solid var(--line)', background:'var(--soft)', color:'var(--ink)', fontSize:14, fontWeight:600, cursor:'pointer' }}>📷 Λήψη</button>
                  <button onClick={()=>galInputRef.current?.click()}
                    style={{ flex:1, padding:'12px', borderRadius:12, border:'1px solid var(--line)', background:'var(--soft)', color:'var(--ink)', fontSize:14, fontWeight:600, cursor:'pointer' }}>🖼️ Από φωτογραφίες</button>
                </div>
              )}
              <button onClick={()=>devInputRef.current?.click()} disabled={!createUpFolder || !!busy}
                style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 18px', borderRadius:14, border:'2px solid var(--line2)', background:'var(--soft)', cursor:createUpFolder&&!busy?'pointer':'default', textAlign:'left', opacity:createUpFolder?1:0.5 }}>
                <span style={{ fontSize:24 }}>📎</span>
                <span style={{ flex:1 }}>
                  <span style={{ display:'block', fontSize:15, fontWeight:600, color:'var(--ink)' }}>Αρχείο από συσκευή</span>
                  <span style={{ display:'block', fontSize:12, color:'var(--muted)', marginTop:2 }}>Ανέβασε PDF, Word, εικόνα ή άλλο αρχείο</span>
                </span>
              </button>
              <button onClick={()=>{ const fid=createUpFolder; setCreateMenu(false); openPicker(fid); }} disabled={!createUpFolder || !!busy}
                style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 18px', borderRadius:14, border:'2px solid var(--line2)', background:'var(--soft)', cursor:createUpFolder&&!busy?'pointer':'default', textAlign:'left', opacity:createUpFolder?1:0.5 }}>
                <span style={{ fontSize:24 }}>📁</span>
                <span style={{ flex:1 }}>
                  <span style={{ display:'block', fontSize:15, fontWeight:600, color:'var(--ink)' }}>Από Google Drive</span>
                  <span style={{ display:'block', fontSize:12, color:'var(--muted)', marginTop:2 }}>Επίλεξε αρχεία που έχεις ήδη στο Drive σου</span>
                  <span style={{ display:'block', fontSize:11, color:'#b45309', marginTop:4 }}>⚠️ Στο Safari λειτουργεί μόνο αν επιτρέψεις τα cookies τρίτων (απενεργοποίηση «Αποτροπή παρακολούθησης μεταξύ ιστότοπων»)</span>
                </span>
              </button>
              <div style={{ height:1, background:'var(--line)', margin:'4px 0' }} />
              <button onClick={()=>{ setCreateMenu(false); setNewDocFolder(createMenuFolder || folders[0]?.id||''); setNewDocTemplate(''); setNewDocForm(true); }}
                style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 18px', borderRadius:14, border:'2px solid var(--line2)', background:'var(--soft)', cursor:'pointer', textAlign:'left' }}>
                <span style={{ fontSize:24 }}>📝</span>
                <span style={{ flex:1 }}>
                  <span style={{ display:'block', fontSize:15, fontWeight:600, color:'var(--ink)' }}>Νέο έγγραφο</span>
                  <span style={{ display:'block', fontSize:12, color:'var(--muted)', marginTop:2 }}>Γράψε ένα νέο κείμενο στο Google Docs</span>
                </span>
              </button>
              <button onClick={()=>{ const fid=createMenuFolder; setCreateMenu(false); if(fid){ const fl=folders.find(f=>f.id===fid); setNewNetFolder(fid); setNewNetName((fl?.name||'')+' — συγχώνευση'); setShowNewNetForm(true); } else { setCurrentNetwork(null); } setActiveView('netBuilder'); setOpenFolder(null); }}
                style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 18px', borderRadius:14, border:'2px solid var(--line2)', background:'var(--soft)', cursor:'pointer', textAlign:'left' }}>
                <span style={{ fontSize:24 }}>🔗</span>
                <span style={{ flex:1 }}>
                  <span style={{ display:'block', fontSize:15, fontWeight:600, color:'var(--ink)' }}>Συγχώνευση</span>
                  <span style={{ display:'block', fontSize:12, color:'var(--muted)', marginTop:2 }}>Ένωσε αρχεία/κείμενα σε ένα PDF, με ερωτήσεις</span>
                </span>
              </button>
            </div>
            <button onClick={()=>setCreateMenu(false)} style={{ marginTop:16, width:'100%', padding:'10px', borderRadius:10, border:'1px solid var(--line)', background:'var(--card)', color:'var(--muted)', fontSize:13, cursor:'pointer' }}>Άκυρο</button>
          </div>
        </div>
      )}

      {/* Φόρμα Νέου εγγράφου */}
      {newDocForm && (
        <div onClick={()=>setNewDocForm(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, padding:20 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:18, padding:'24px 22px', maxWidth:420, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,0.22)' }}>
            <h2 style={{ fontSize:18, fontWeight:600, margin:'0 0 16px', color:'var(--ink)' }}>📝 Νέο έγγραφο</h2>
            <label style={{ display:'block', fontSize:12, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Τίτλος</label>
            <input value={newDocName} onChange={e=>setNewDocName(e.target.value)} placeholder="π.χ. Κριτήριο αξιολόγησης" autoFocus
              onKeyDown={e=>{ if(e.key==='Enter' && newDocName.trim() && newDocFolder) createNewDoc(); }}
              style={{ width:'100%', padding:'11px 13px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:14, marginBottom:16, boxSizing:'border-box' }} />
            <label style={{ display:'block', fontSize:12, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Φάκελος αποθήκευσης</label>
            <select value={newDocFolder} onChange={e=>setNewDocFolder(e.target.value)}
              style={{ width:'100%', padding:'11px 13px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:14, marginBottom:16, background:'var(--card)', boxSizing:'border-box', cursor:'pointer' }}>
              {folders.length===0 && <option value="">(Δεν υπάρχουν φάκελοι)</option>}
              {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            {templateFiles.length > 0 && (
              <>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Πρότυπο</label>
                <select value={newDocTemplate} onChange={e=>setNewDocTemplate(e.target.value)}
                  style={{ width:'100%', padding:'11px 13px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:14, marginBottom:20, background:'var(--card)', boxSizing:'border-box', cursor:'pointer' }}>
                  <option value="">Κενό έγγραφο</option>
                  {templateFiles.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </>
            )}
            {templateFiles.length === 0 && <div style={{ height:4 }} />}
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={()=>setNewDocForm(false)} style={{ flex:1, padding:'12px', borderRadius:10, border:'1px solid var(--line)', background:'var(--card)', color:'var(--muted)', fontSize:14, cursor:'pointer' }}>Άκυρο</button>
              <button onClick={createNewDoc} disabled={!newDocName.trim() || !newDocFolder || newDocBusy}
                style={{ flex:2, padding:'12px', borderRadius:10, border:'none', background:(newDocName.trim()&&newDocFolder&&!newDocBusy)?'var(--ink)':'var(--line2)', color:'#fff', fontSize:14, fontWeight:600, cursor:(newDocName.trim()&&newDocFolder&&!newDocBusy)?'pointer':'default' }}>
                {newDocBusy ? '⏳ Δημιουργία…' : 'Δημιουργία & άνοιγμα →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {contactPicker && (
        <div onClick={()=>setContactPicker(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, padding:20 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:18, padding:'24px 22px', maxWidth:440, width:'100%', maxHeight:'88vh', overflowY:'auto', boxShadow:'0 20px 60px rgba(0,0,0,0.22)' }}>
            <div style={{ fontSize:16, fontWeight:700, color:'var(--ink)', marginBottom:4 }}>Στοιχεία επικοινωνίας</div>
            <div style={{ fontSize:12, color:'var(--muted)', marginBottom:18 }}>{contactPicker}</div>
            {[
              { key:'firstName', label:'Όνομα', ph:'Όνομα' },
              { key:'lastName',  label:'Επώνυμο', ph:'Επώνυμο' },
              { key:'school',    label:'Σχολείο', ph:'π.χ. 2ο ΓΕΛ Ηγουμενίτσας' },
              { key:'roleTitle', label:'Ιδιότητα', ph:'π.χ. Φιλόλογος' },
              { key:'phone',     label:'Τηλέφωνο', ph:'π.χ. 26650…' },
            ].map(f => (
              <div key={f.key} style={{ marginBottom:12 }}>
                <label style={{ display:'block', fontSize:11, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.4, marginBottom:5 }}>{f.label}</label>
                <input value={contactDraft[f.key]||''} onChange={e=>setContactDraft(d=>({ ...d, [f.key]: e.target.value }))} placeholder={f.ph}
                  style={{ width:'100%', padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, background:'var(--card)', boxSizing:'border-box' }} />
              </div>
            ))}
            <div style={{ marginBottom:16 }}>
              <label style={{ display:'block', fontSize:11, fontWeight:700, color:PALETTE.cream.deep, textTransform:'uppercase', letterSpacing:0.4, marginBottom:5 }}>Άλλη πληροφορία</label>
              <textarea value={contactDraft.note||''} onChange={e=>setContactDraft(d=>({ ...d, note: e.target.value }))} placeholder="Σημειώσεις…" rows={3}
                style={{ width:'100%', padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, background:'var(--card)', boxSizing:'border-box', resize:'vertical', fontFamily:'inherit' }} />
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <button onClick={()=>setContactPicker(null)} style={{ flex:1, padding:'11px', borderRadius:12, border:'1px solid var(--line2)', background:'var(--card)', fontSize:13, cursor:'pointer', color:'var(--muted)' }}>Ακύρωση</button>
              <button onClick={saveContact} style={{ flex:1, padding:'11px', borderRadius:12, border:'none', background:PALETTE.cream.deep, color:'#fff', fontSize:13, fontWeight:600, cursor:'pointer' }}>Αποθήκευση</button>
            </div>
          </div>
        </div>
      )}

      {/* Viewer modal */}
      {viewing && (
        isMobile ? (
          /* ── Mobile: fullscreen viewer with action bar ── */
          <div style={{ position:'fixed', inset:0, background:'var(--card)', zIndex:200, display:'flex', flexDirection:'column' }}>
            {/* Top bar: filename + zoom */}
            <div style={{ display:'flex', alignItems:'center', padding:'8px 12px', borderBottom:'1px solid var(--line)', gap:8, flexShrink:0 }}>
              <button onClick={()=>setViewing(null)} style={{ background:'none', border:'none', fontSize:18, cursor:'pointer', color:'var(--ink2)', padding:'4px' }}>←</button>
              <strong style={{ fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1, color:'var(--ink)' }}>{viewing.name}</strong>
              <div style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}>
                <button onClick={()=>setMobileZoom(z=>Math.max(0.3,z-0.1))} style={S.zoomBtn}>−</button>
                <span style={{ fontSize:11, color:'var(--muted)', minWidth:32, textAlign:'center', cursor:'pointer' }} onClick={()=>setMobileZoom(1)}>{Math.round(mobileZoom*100)}%</span>
                <button onClick={()=>setMobileZoom(z=>Math.min(2,z+0.1))} style={S.zoomBtn}>+</button>
              </div>
              {netOfFile(viewing.id, viewing.name, viewing.networkId) && (
                <button onClick={refreshViewingNetwork} disabled={!!netRefreshing} style={{ ...S.iconBtn, color:'var(--okInk)' }}
                  title="Ανανέωση του συγχωνευμένου PDF με το τρέχον περιεχόμενο των κειμένων">
                  {netRefreshing ? '⏳' : '🔄'}
                </button>
              )}
              <button onClick={()=>window.open(viewing.previewUrl||'/api/file/'+viewing.id,'_blank')} style={S.iconBtn} title="Νέα καρτέλα">↗</button>
            </div>
            {/* Action toolbar */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-around', padding:'6px 8px', borderBottom:'1px solid var(--line)', background:PALETTE.cream.bgSoft, flexShrink:0 }}>
              <button style={{ ...S.mobileAction, opacity:0.35 }} disabled title="Πληροφορίες">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                <span>Πληροφ.</span>
              </button>
              <button style={{ ...S.mobileAction, opacity:0.35 }} disabled title="Διαμοιρασμός">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
                <span>Διαμοιρασμός</span>
              </button>
              <button style={{ ...S.mobileAction, opacity:0.35 }} disabled title="Live">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 010 8.49m-8.48-.01a6 6 0 010-8.49m11.31-2.82a10 10 0 010 14.14m-14.14 0a10 10 0 010-14.14"/></svg>
                <span>Live</span>
              </button>
              <button style={{ ...S.mobileAction, opacity:0.35 }} disabled title="Σχόλια">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                <span>Σχόλια</span>
              </button>
              <button style={{ ...S.mobileAction, opacity:0.35 }} disabled title="Σύνδεση">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>
                <span>Σύνδεση</span>
              </button>
            </div>
            {/* File content — fit-to-width via transform scale */}
            <div style={{ flex:1, overflow:'auto', WebkitOverflowScrolling:'touch', position:'relative' }}>
              <iframe src={viewing.previewUrl||'/api/file/'+viewing.id}
                style={{
                  border:'none', display:'block',
                  width: (100/mobileZoom)+'%',
                  height: (100/mobileZoom)+'%',
                  transform: 'scale('+mobileZoom+')',
                  transformOrigin:'0 0',
                }}
                title={viewing.name} />
            </div>
          </div>
        ) : viewing.isInbox ? (
          /* ── Desktop: full-page inline viewer for inbox items ── */
          <div style={{ position:'fixed', inset:0, background:'var(--card)', zIndex:200, display:'flex', flexDirection:'column' }}>
            <div style={{ display:'flex', alignItems:'center', padding:'10px 16px', borderBottom:'1px solid var(--line)', gap:12, flexShrink:0 }}>
              <button onClick={()=>setViewing(null)} style={{ background:'none', border:'none', fontSize:18, cursor:'pointer', color:'var(--ink2)', padding:'4px 8px' }}>← Πίσω</button>
              <strong style={{ fontSize:14, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1, color:'var(--ink)' }}>{viewing.name}</strong>
              <button onClick={()=>window.open(viewing.previewUrl,'_blank')} style={S.iconBtn} title="Νέα καρτέλα">↗</button>
              <button onClick={()=>window.open(`https://drive.google.com/uc?id=${viewing.id}&export=download`,'_blank')} style={S.iconBtn} title="Λήψη">⬇</button>
            </div>
            <iframe src={viewing.previewUrl} style={{ flex:1, border:'none', width:'100%' }} title={viewing.name} />
          </div>
        ) : (
          /* ── Desktop: modal viewer ── */
          <div onClick={() => setViewing(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:'3vh 0' }}>
            <div onClick={(e)=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:16, width: showMetaPanel?'90vw':'80vw', height:'94vh', display:'flex', flexDirection:'column', overflow:'hidden', transition:'width 0.18s ease' }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', borderBottom:'1px solid var(--line)', gap:10 }}>
                <strong style={{ fontSize:14, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1 }}>{viewing.name}</strong>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  {netOfFile(viewing.id, viewing.name, viewing.networkId) && (
                    <button onClick={refreshViewingNetwork} disabled={!!netRefreshing}
                      style={{ ...S.iconBtn, color:'var(--okInk)', width:'auto', padding:'0 10px', fontSize:12, fontWeight:600 }}
                      title="Ανανέωση του συγχωνευμένου PDF με το τρέχον περιεχόμενο των κειμένων">
                      {netRefreshing ? '⏳' : '🔄 Ανανέωση'}
                    </button>
                  )}
                  <button onClick={()=>window.open(viewing.previewUrl||'/api/file/'+viewing.id,'_blank')} style={S.iconBtn} title="Άνοιγμα σε νέα καρτέλα">↗</button>
                  {!viewing.isInbox && getEditUrl(viewing) && <button onClick={()=>window.open(getEditUrl(viewing),'_blank')} style={{ ...S.iconBtn, color:'#1a73e8' }} title="Επεξεργασία στο Google">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </button>}
                  {!viewing.isInbox && <button onClick={()=>setShowMetaPanel((p)=>!p)} style={{ ...S.iconBtn, background:showMetaPanel?PALETTE.peach.bgSoft:'var(--soft)', borderColor:showMetaPanel?PALETTE.peach.deep:'var(--line2)', color:showMetaPanel?PALETTE.peach.deep:'var(--ink2)' }} title="Επεξεργασία">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>}
                  <button onClick={()=>setViewing(null)} style={S.closeBtn} title="Κλείσιμο">✕</button>
                </div>
              </div>
              <div style={{ flex:1, display:'flex', overflow:'hidden' }}>
                <iframe src={viewing.previewUrl||'/api/file/'+viewing.id} style={{ flex:1, border:'none', minWidth:0 }} title={viewing.name} />
                {showMetaPanel && (
                  <div style={{ flex:'0 0 50%', borderLeft:'1px solid var(--line)', display:'flex', flexDirection:'column', background:PALETTE.cream.bgSoft }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', borderBottom:'1px solid var(--line)' }}>
                      <span style={{ fontSize:13, fontWeight:700 }}>{isAppFile(viewing) ? 'Πληροφορίες · Σχόλια · Συνδέσεις' : (isTeacher ? 'Ετικέτες · Πληροφορίες · Σχόλια · Ερωτήσεις · Συνδέσεις' : 'Ετικέτες · Πληροφορίες · Σχόλια · Σύνδεση')}</span>
                      {metaSaving && <span style={{ fontSize:11, color:PALETTE.peach.deep }}>Αποθήκευση…</span>}
                    </div>
                    <div style={{ flex:1, overflowY:'auto', padding:14 }}>
                      {!isAppFile(viewing) && <>
                      <div style={S.cpLabel}>Ετικέτες</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:10 }}>
                        {vTags.map((t) => { const c=tagColor(t); return (
                          <span key={t} className="tag-chip" style={{ display:'inline-flex', alignItems:'center', gap:4, background:c.bg, color:c.text, borderRadius:999, padding:'3px 9px', fontSize:12 }}>#{t}<span className="tag-x" style={{ cursor:'pointer', opacity:0.45, fontSize:10 }} onClick={()=>removeTag(viewing.id,t)}>✕</span></span>
                        ); })}
                      </div>
                      <div style={{ display:'flex', gap:6, marginBottom:10 }}>
                        <input type="text" placeholder="Νέα ετικέτα…" value={tagInput} onChange={(e)=>setTagInput(e.target.value)} onKeyDown={(e)=>{ if(e.key==='Enter') addTag(viewing.id,tagInput); }}
                          style={{ flex:1, padding:'7px 10px', border:'1px solid var(--line2)', borderRadius:8, fontSize:13, background:'var(--card)' }} />
                        {tagInput.trim() && <button onClick={()=>addTag(viewing.id,tagInput)} style={{ ...btn('solid'), padding:'7px 12px' }}>+</button>}
                      </div>
                      <div style={{ fontSize:11, color:'var(--faint)', marginBottom:6 }}>Προτεινόμενες:</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:18 }}>
                        {suggested.map((t) => { const c=tagColor(t); return <span key={t} onClick={()=>addTag(viewing.id,t)} style={{ cursor:'pointer', background:c.bg, color:c.text, borderRadius:999, padding:'3px 9px', fontSize:12 }}>+{t}</span>; })}
                      </div>
                      </>}
                      <div style={S.cpLabel}>Πληροφορίες</div>
                      <textarea placeholder="Πηγή, τίτλος, συγγραφέας…" value={fileInfo(viewing.id)} onChange={(e)=>updateInfo(viewing.id,e.target.value)}
                        style={{ width:'100%', minHeight:60, padding:'8px 12px', border:'1px solid '+PALETTE.cream.accent, borderRadius:8, fontSize:13, lineHeight:1.5, background:'var(--card)', resize:'vertical', fontFamily:'inherit', boxSizing:'border-box' }} />
                      <div style={{ ...S.cpLabel, marginTop:18 }}>Σχόλια</div>
                      <textarea placeholder="Σημειώσεις για το αρχείο…" value={fileComment(viewing.id)} onChange={(e)=>updateComment(viewing.id,e.target.value)}
                        style={{ width:'100%', minHeight:200, padding:'10px 12px', border:'1px solid var(--line2)', borderRadius:8, fontSize:14, lineHeight:1.6, background:'var(--card)', resize:'vertical', fontFamily:'inherit', boxSizing:'border-box' }} />
                      {isTeacher && !isAppFile(viewing) && <><div style={{ ...S.cpLabel, marginTop:18 }}>Ερωτήσεις/Απαντήσεις</div>
                      <QuestionsFields fileId={viewing.id} raw={fileQuestions(viewing.id)} onChange={updateQuestions} compact={false} readOnly={false} /></>}

                      <div style={{ ...S.cpLabel, marginTop:18 }}>Συνδέσεις</div>
                      {vLinks.map((lnk, li) => (
                        <div key={li} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6, padding:'6px 10px', background:'var(--card)', borderRadius:8, border:'1px solid var(--line)', minWidth:0 }}>
                          <span style={{ fontSize:14, flexShrink:0 }}>{lnk.type==='url'?'🌐':'📄'}</span>
                          <span style={{ flex:1, fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0 }}>{lnk.name}</span>
                          <button onClick={() => removeLink(viewing.id, li)} style={S.delBtnSm}>✕</button>
                        </div>
                      ))}

                      <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, margin:'10px 0 6px' }}>Διεύθυνση URL</div>
                      <div style={{ display:'flex', gap:6, marginBottom:10 }}>
                        <input placeholder="https://…" value={linkUrlInput} onChange={(e)=>setLinkUrlInput(e.target.value)}
                          style={{ flex:2, padding:'7px 10px', border:'1px solid var(--line2)', borderRadius:8, fontSize:13, background:'var(--card)' }} />
                        <input placeholder="Τίτλος…" value={linkNameInput} onChange={(e)=>setLinkNameInput(e.target.value)}
                          style={{ flex:1, padding:'7px 10px', border:'1px solid var(--line2)', borderRadius:8, fontSize:13, background:'var(--card)' }} />
                        <button onClick={() => { const u=linkUrlInput.trim(); if (u) { addLink(viewing.id, { type:'url', url:toPublicLink(u), name:linkNameInput.trim()||u }); setLinkUrlInput(''); setLinkNameInput(''); } }}
                          style={{ ...btn('solid'), padding:'7px 12px' }}>+</button>
                      </div>

                      <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:6 }}>
                        <span style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5 }}>Ιστότοποι</span>
                        <button onClick={() => { const n=prompt('Τίτλος ιστοτόπου:'); if(!n) return; const u=prompt('Διεύθυνση (URL):'); if(!u) return; addCustomUrl(n, u.startsWith('http')?u:'https://'+u); }}
                          title="Προσθήκη σταθερού ιστοτόπου"
                          style={{ width:20, height:20, borderRadius:6, border:'1px solid var(--line2)', background:'var(--soft)', cursor:'pointer', fontSize:13, lineHeight:1, color:'var(--muted)', display:'flex', alignItems:'center', justifyContent:'center' }}>＋</button>
                        <button onClick={() => { if(confirm('Επαναφορά στους αρχικούς ιστοτόπους;')) resetCustomUrls(); }}
                          title="Επαναφορά προεπιλογών"
                          style={{ width:20, height:20, borderRadius:6, border:'1px solid var(--line2)', background:'var(--soft)', cursor:'pointer', fontSize:11, lineHeight:1, color:'var(--muted)', display:'flex', alignItems:'center', justifyContent:'center' }}>↺</button>
                      </div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:12 }}>
                        {allSuggestedUrls.filter(s => !vLinks.some(l=>l.url===s.url)).map((s) => (
                          <span key={s.url} style={{ display:'inline-flex', alignItems:'center', gap:0 }}>
                            <button onClick={() => addLink(viewing.id, { type:'url', url:s.url, name:s.name })}
                              style={{ display:'flex', alignItems:'center', gap:4, padding:'5px 10px', borderRadius:'10px 0 0 10px', border:'1px solid var(--line2)', background:'var(--soft)', cursor:'pointer', fontSize:11, fontWeight:500, color:'var(--ink)' }}>
                              + {s.name}
                            </button>
                            <button onClick={() => removeCustomUrl(s.url)} title="Αφαίρεση από τη λίστα"
                              style={{ padding:'5px 6px', borderRadius:'0 10px 10px 0', border:'1px solid #e0d0d0', borderLeft:'none', background:'var(--badSoft)', cursor:'pointer', fontSize:10, color:'var(--badInk)', lineHeight:1 }}>✕</button>
                          </span>
                        ))}
                      </div>

                      <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>Αρχεία & Εφαρμογές</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:8 }}>
                        {folders.map((fld) => {
                          const cnt = normalFiles.filter(x => x.folderId===fld.id && x.id!==viewing.id && !vLinks.some(l=>l.targetId===x.id)).length;
                          if (!cnt) return null;
                          const isOpen = modalPickerSection === fld.id;
                          return (
                            <button key={fld.id} onClick={() => setModalPickerSection(isOpen ? null : fld.id)}
                              style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10,
                                border:'2px solid '+(isOpen ? PALETTE.cream.deep : 'var(--line2)'),
                                background: isOpen ? PALETTE.cream.bgSoft : 'var(--soft)',
                                cursor:'pointer', fontSize:13, fontWeight:600,
                                color: isOpen ? PALETTE.cream.deep : 'var(--ink2)' }}>
                              📁 {fld.name} <span style={{ fontSize:10 }}>{isOpen?'▾':'▸'}</span>
                            </button>
                          );
                        })}
                        {ghAppFiles.length > 0 && (() => {
                          const appFiles = ghAppFiles.filter(x => !vLinks.some(l => l.targetId===x.id || l.url===x._ghUrl));
                          if (!appFiles.length) return null;
                          const isOpen = modalPickerSection === 'apps';
                          return (
                            <button key="apps" onClick={() => setModalPickerSection(isOpen ? null : 'apps')}
                              style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10,
                                border:'2px solid '+(isOpen ? '#5c7a3a' : 'var(--line2)'),
                                background: isOpen ? 'var(--okSoft)' : 'var(--soft)',
                                cursor:'pointer', fontSize:13, fontWeight:600,
                                color: isOpen ? '#5c7a3a' : 'var(--ink2)' }}>
                              ⚡ Εφαρμογές <span style={{ fontSize:10 }}>{isOpen?'▾':'▸'}</span>
                            </button>
                          );
                        })()}
                      </div>
                      {modalPickerSection && (()=> {
                        const fldFiles = modalPickerSection === 'apps'
                          ? ghAppFiles.filter(x => !vLinks.some(l => l.targetId===x.id || l.url===x._ghUrl))
                          : normalFiles.filter(x => x.folderId===modalPickerSection && x.id!==viewing.id && !vLinks.some(l=>l.targetId===x.id));
                        if (!fldFiles.length) return <div style={{ padding:10, color:'var(--faint)', fontSize:12, textAlign:'center' }}>Κανένα αρχείο</div>;
                        return (
                          <div style={{ display:'flex', flexDirection:'column', gap:3 }}>
                            {fldFiles.map((af) => (
                              <div key={af.id} onClick={() => addLink(viewing.id, af._ghUrl ? { type:'url', url:af._ghUrl, name:af.name } : { type:'file', targetId:af.id, name:af.name })}
                                style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:10, cursor:'pointer', background:'var(--card)', border:'1px solid var(--line)' }}>
                                <span style={{ fontSize:14 }}>📄</span>
                                <span style={{ flex:1, fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{af.name}</span>
                                <span style={{ fontSize:11, color:PALETTE.cream.deep, flexShrink:0 }}>+ Σύνδεση</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* ── Live modal ── */}
      {liveFile && (() => {
        const lLinks = fileLinks(liveFile.id);
        const curLink = lLinks[activeLiveTab] || null;
        const curSrc = curLink ? (curLink.type === 'url' ? toEmbedUrl(curLink.url) : '/api/file/'+curLink.targetId) : null;

        if (isMobile) return (
          <div style={{ position:'fixed', inset:0, background:'var(--card)', zIndex:210, display:'flex', flexDirection:'column' }}>
            <div style={{ display:'flex', alignItems:'center', padding:'8px 12px', borderBottom:'1px solid var(--line)', gap:8, flexShrink:0 }}>
              <button onClick={()=>setLiveFile(null)} style={{ background:'none', border:'none', fontSize:18, cursor:'pointer', color:'var(--ink2)', padding:'4px' }}>←</button>
              <strong style={{ fontSize:12, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1, color:'var(--ink)' }}>{liveFile.name}</strong>
            </div>
            <div style={{ display:'flex', gap:4, padding:'6px 10px', overflowX:'auto', borderBottom:'1px solid var(--line)', flexShrink:0, background:PALETTE.cream.bgSoft }}>
              <button onClick={()=>setActiveLiveTab(-1)} style={{ ...btn('mini'), padding:'4px 10px', fontSize:11, background: activeLiveTab===-1?PALETTE.cream.deep:'transparent', color: activeLiveTab===-1?'#fff':PALETTE.cream.deep, whiteSpace:'nowrap', flexShrink:0 }}>📄 Αρχείο</button>
              {lLinks.map((lnk, i) => (
                <button key={i} onClick={()=>setActiveLiveTab(i)} style={{ ...btn('mini'), padding:'4px 10px', fontSize:11, background: activeLiveTab===i?PALETTE.cream.deep:'transparent', color: activeLiveTab===i?'#fff':PALETTE.cream.deep, whiteSpace:'nowrap', flexShrink:0 }}>
                  {lnk.type==='url'?'🌐':'📄'} {lnk.name.length>20?lnk.name.slice(0,20)+'…':lnk.name}
                </button>
              ))}
            </div>
            <div style={{ flex:1, overflow:'auto', WebkitOverflowScrolling:'touch', display:'flex' }}>
              {(()=>{
                const liveSrc = activeLiveTab===-1 ? '/api/file/'+liveFile.id : curSrc;
                const liveTitle = activeLiveTab===-1 ? liveFile.name : (curLink?.name||'');
                const isUrl = curLink?.type === 'url' && activeLiveTab !== -1;
                return isUrl
                  ? <EmbedFrame src={liveSrc} style={{ border:'none', display:'block' }} title={liveTitle} />
                  : <iframe src={liveSrc} style={{ flex:1, border:'none', minWidth:0 }} title={liveTitle} />;
              })()}
            </div>
          </div>
        );

        return (
          <div onClick={()=>setLiveFile(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:210, padding:'2vh 0' }}>
            <div onClick={(e)=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:16, width:'96vw', height:'94vh', display:'flex', overflow:'hidden' }}>
              {/* Αριστερά: κύριο αρχείο */}
              <div style={{ flex:1, display:'flex', flexDirection:'column', borderRight:'1px solid var(--line)', minWidth:0 }}>
                <div style={{ padding:'10px 14px', borderBottom:'1px solid var(--line)', display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
                  <strong style={{ fontSize:14, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>📄 {liveFile.name}</strong>
                </div>
                <iframe src={'/api/file/'+liveFile.id} style={{ flex:1, border:'none', minWidth:0 }} title={liveFile.name} />
              </div>
              {/* Δεξιά: συνδεδεμένα */}
              <div style={{ width:'42%', flexShrink:0, display:'flex', flexDirection:'column', background:PALETTE.cream.bgSoft }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', borderBottom:'1px solid var(--line)', flexShrink:0 }}>
                  <span style={{ fontSize:13, fontWeight:700 }}>Συνδεδεμένα</span>
                  <button onClick={()=>setLiveFile(null)} style={S.closeBtn}>✕</button>
                </div>
                <div style={{ display:'flex', gap:4, padding:'8px 10px', flexWrap:'wrap', borderBottom:'1px solid var(--line)', flexShrink:0 }}>
                  {lLinks.map((lnk, i) => (
                    <button key={i} onClick={()=>setActiveLiveTab(i)}
                      style={{ ...btn('mini'), padding:'4px 10px', fontSize:11, background: activeLiveTab===i?PALETTE.cream.deep:'transparent', color: activeLiveTab===i?'#fff':PALETTE.cream.deep }}>
                      {lnk.type==='url'?'🌐':'📄'} {lnk.name.length>25?lnk.name.slice(0,25)+'…':lnk.name}
                    </button>
                  ))}
                </div>
                <div style={{ flex:1, overflow:'hidden', display:'flex' }}>
                  {curSrc ? (
                    curLink?.type === 'url'
                      ? <EmbedFrame src={curSrc} style={{ border:'none' }} title={curLink?.name||''} />
                      : <iframe src={curSrc} style={{ flex:1, border:'none', minWidth:0 }} title={curLink?.name||''} />
                  ) : (
                    <div style={{ padding:20, textAlign:'center', color:'var(--faint)', fontSize:13 }}>Επίλεξε μια σύνδεση</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Live toast */}
      {liveToast && (
        <div style={{ position:'fixed', bottom:isMobile?70:20, left:'50%', transform:'translateX(-50%)', background:'var(--ink)', color:'#fff', borderRadius:16, padding:'14px 24px', zIndex:500, boxShadow:'0 8px 30px rgba(0,0,0,0.25)', display:'flex', flexDirection:'column', alignItems:'center', gap:8, minWidth:280, maxWidth:'90vw' }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ color:'#e8c96a', fontWeight:700, fontSize:12 }}>● LIVE</span>
            <span style={{ fontSize:14 }}>Κωδικός:</span>
            <span style={{ fontSize:22, fontWeight:700, letterSpacing:4, fontFamily:'monospace', color:'#e8c96a' }}>{liveToast.code}</span>
          </div>
          <div style={{ fontSize:11, color:'var(--faint)', textAlign:'center' }}>Ο σύνδεσμος αντιγράφηκε · Λήγει σε 2 ώρες</div>
          <button onClick={()=>setLiveToast(null)} style={{ position:'absolute', top:6, right:10, background:'none', border:'none', color:'var(--muted)', fontSize:14, cursor:'pointer' }}>✕</button>
        </div>
      )}

      {/* Visibility Picker */}
      {visibilityPicker && (() => {
        // Το visibilityPicker κρατά είτε ID αρχείου (string) είτε ολόκληρο ghApp
        // object ({ _shareApp:true, id:'gh:…', name, _ghUrl }) για εφαρμογές GitHub.
        const isAppShare = typeof visibilityPicker === 'object' && visibilityPicker?._shareApp;
        const shareId = isAppShare ? visibilityPicker.id : visibilityPicker;
        const curFile = isAppShare ? visibilityPicker : fileOf(visibilityPicker);
        const savedV = curFile?.visibility || 'none';
        const curV = visibilityDraft; // οι επιλογές γίνονται τοπικά (draft) — αποστολή μόνο με «Αποθήκευση»
        const isDirty = curV !== savedV;
        // Parse τρέχουσα λίστα χρηστών (από το draft)
        const curUsers = curV.startsWith('users:') ? (() => { try { return JSON.parse(curV.slice(6)); } catch(e) { return []; } })()
          : curV.startsWith('user:') ? [curV.slice(5)] : [];

        const toggleUser = (email) => {
          const next = curUsers.includes(email)
            ? curUsers.filter(e => e !== email)
            : [...curUsers, email];
          if (next.length === 0) setVisibilityDraft('none');
          else if (next.length === 1) setVisibilityDraft(`user:${next[0]}`);
          else setVisibilityDraft(`users:${JSON.stringify(next)}`);
        };
        // Ομάδα: αν είναι ήδη επιλεγμένα ΟΛΑ τα μέλη → αποεπιλογή τους· αλλιώς προσθήκη όλων
        const toggleGroupShare = (g) => {
          const mem = g.members || [];
          const allSel = mem.length > 0 && mem.every(e => curUsers.includes(e));
          const next = allSel ? curUsers.filter(e => !mem.includes(e)) : [...new Set([...curUsers, ...mem])];
          if (next.length === 0) setVisibilityDraft('none');
          else if (next.length === 1) setVisibilityDraft(`user:${next[0]}`);
          else setVisibilityDraft(`users:${JSON.stringify(next)}`);
        };
        const closePicker = () => { setVisibilityPicker(null); setShareMessage(''); setCustomRecipient(''); };
        // Ψευδομέιλ: ομαλοποίηση όπως στη Light — πεζά, χωρίς κενά, @gmail.com αν λείπει το @
        const addCustomRecipient = () => {
          let v = (customRecipient || '').trim().toLowerCase().replace(/\s+/g, '');
          if (!v) return;
          if (!v.includes('@')) v += '@gmail.com';
          if (!curUsers.includes(v)) toggleUser(v);
          setCustomRecipient('');
        };
        const connEmails = new Set((networkData.connections || []).map((c) => c.email));
        const customSelected = curUsers.filter((e) => !connEmails.has(e));

        return (
          <div onClick={closePicker} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:300, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
            <style>{`.vp-opt{transition:transform 0.08s ease, background 0.12s ease, border-color 0.12s ease;} .vp-opt:active{transform:scale(0.97);background:var(--okSoft) !important;}`}</style>
            <div onClick={e=>e.stopPropagation()} style={{ background:'var(--card)', borderRadius:20, padding:'24px 20px', maxWidth:360, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,0.25)', maxHeight:'90vh', overflowY:'auto' }}>
              <div style={{ fontSize:16, fontWeight:700, color:'var(--ink)', marginBottom:4 }}>Ορατό σε…</div>
              <div style={{ fontSize:12, color:'var(--muted)', marginBottom:16 }}>Επίλεξε ποιος θα βλέπει αυτό το αρχείο — μπορείς πολλούς χρήστες μαζί — και πάτησε «Αποθήκευση».</div>

              {/* Όλοι / Συνδέσεις */}
              {[
                { value:'public',      icon:'🌍', label:'Δημόσιο', desc:'Μόνο στη δημόσια σελίδα (χωρίς login)' },
                { value:'connections', icon:'👥', label:'Συνδέσεις μου', desc:'Μόνο όσοι είναι στο δίκτυό μου' },
              ].map(opt => {
                const isActive = curV === opt.value;
                return (
                  <button key={opt.value} className="vp-opt" onClick={()=>setVisibilityDraft(isActive ? 'none' : opt.value)}
                    style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'12px 14px', borderRadius:12,
                      border: isActive ? '2px solid #16a34a' : '1px solid var(--line)',
                      background: isActive ? 'var(--okSoft)' : 'var(--soft)', cursor:'pointer', marginBottom:8, textAlign:'left' }}>
                    <span style={{ fontSize:22, flexShrink:0 }}>{opt.icon}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:'var(--ink)' }}>{opt.label}</div>
                      <div style={{ fontSize:11, color:'var(--muted)' }}>{opt.desc}</div>
                    </div>
                    {isActive && <span style={{ fontSize:16, color:'#16a34a', flexShrink:0 }}>✓</span>}
                  </button>
                );
              })}

              {/* Ομάδες — ένα πάτημα επιλέγει/αποεπιλέγει όλα τα μέλη (συνδέσεις και ψευδομέιλ) */}
              {groups.length > 0 && <>
                <div style={{ fontSize:11, color:'var(--faint)', margin:'10px 0 6px', fontWeight:600, textTransform:'uppercase', letterSpacing:0.5 }}>👥 Ομάδες</div>
                {groups.map(g => { const mem = g.members || []; const allSel = mem.length > 0 && mem.every(e => curUsers.includes(e)); return (
                  <button key={g.id} className="vp-opt" onClick={()=>toggleGroupShare(g)}
                    style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'10px 14px', borderRadius:12,
                      border: allSel ? '2px solid #16a34a' : '1px solid var(--line)', background: allSel ? 'var(--okSoft)' : 'var(--soft)', cursor:'pointer', marginBottom:6, textAlign:'left' }}>
                    <span style={{ fontSize:18 }}>👥</span>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:500, color:'var(--ink)' }}>{g.name}</div>
                      <div style={{ fontSize:11, color:'var(--muted)' }}>{mem.length} μέλη</div>
                    </div>
                    {allSel && <span style={{ fontSize:16, color:'#16a34a', flexShrink:0 }}>✓</span>}
                  </button>
                ); })}
              </>}

              {/* Συγκεκριμένοι χρήστες — additive, πολλαπλή επιλογή χωρίς κλείσιμο */}
              {(networkData.connections||[]).length > 0 && <>
                <div style={{ fontSize:11, color:'var(--faint)', margin:'10px 0 6px', fontWeight:600, textTransform:'uppercase', letterSpacing:0.5 }}>
                  Συγκεκριμένοι χρήστες {curUsers.length > 0 && <span style={{ background:'var(--ink)', color:'#fff', borderRadius:999, padding:'1px 7px', fontSize:10 }}>{curUsers.length}</span>}
                </div>
                {networkData.connections.map(conn => {
                  const isSelected = curUsers.includes(conn.email);
                  return (
                    <button key={conn.email} className="vp-opt" onClick={()=>toggleUser(conn.email)}
                      style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'10px 14px', borderRadius:12,
                        border: isSelected ? '2px solid #16a34a' : '1px solid var(--line)',
                        background: isSelected ? 'var(--okSoft)' : 'var(--soft)', cursor:'pointer', marginBottom:6, textAlign:'left' }}>
                      <span style={{ fontSize:18 }}>👤</span>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:13, fontWeight:500, color:'var(--ink)' }}>{conn.name||conn.email}</div>
                        <div style={{ fontSize:11, color:'var(--muted)' }}>{conn.email}</div>
                      </div>
                      {isSelected && <span style={{ fontSize:16, color:'#16a34a', flexShrink:0 }}>✓</span>}
                    </button>
                  );
                })}
              </>}
              {(networkData.connections||[]).length === 0 && <div style={{ fontSize:12, color:'var(--faint)', fontStyle:'italic', padding:'4px 0 8px' }}>Δεν έχεις συνδέσεις — πήγαινε στα Δίκτυα.</div>}

              {/* Ψευδομέιλ — αποστολή σε παραλήπτη ΕΚΤΟΣ συνδέσεων (θα το δει στη σελίδα μαθητή/class) */}
              <div style={{ fontSize:11, color:'var(--faint)', margin:'10px 0 6px', fontWeight:600, textTransform:'uppercase', letterSpacing:0.5 }}>✉️ Άλλος παραλήπτης (ψευδομέιλ)</div>
              {customSelected.map((e) => (
                <button key={e} className="vp-opt" onClick={()=>toggleUser(e)} title="Πάτησε για αφαίρεση"
                  style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'10px 14px', borderRadius:12,
                    border:'2px solid #16a34a', background:'var(--okSoft)', cursor:'pointer', marginBottom:6, textAlign:'left' }}>
                  <span style={{ fontSize:18 }}>✉️</span>
                  <div style={{ flex:1, fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e}</div>
                  <span style={{ fontSize:16, color:'#16a34a', flexShrink:0 }}>✓</span>
                </button>
              ))}
              <div style={{ display:'flex', gap:6, marginBottom:4 }}>
                <input value={customRecipient} onChange={(e)=>setCustomRecipient(e.target.value)}
                  onKeyDown={(e)=>{ if (e.key === 'Enter') { e.preventDefault(); addCustomRecipient(); } }}
                  placeholder="π.χ. mathitis1 ή email@gmail.com"
                  style={{ flex:1, padding:'9px 12px', border:'1px solid var(--line2)', borderRadius:10, fontSize:isMobile?16:13, boxSizing:'border-box' }} />
                <button onClick={addCustomRecipient} disabled={!customRecipient.trim()}
                  style={{ padding:'9px 14px', borderRadius:10, border:'none', background: customRecipient.trim() ? '#16a34a' : 'var(--line2)', color:'#fff', fontSize:13, fontWeight:600, cursor: customRecipient.trim() ? 'pointer' : 'default', flexShrink:0 }}>+</button>
              </div>
              <div style={{ fontSize:10.5, color:'var(--faint)', marginBottom:4 }}>Χωρίς @ συμπληρώνεται @gmail.com. Ο μαθητής το βλέπει βάζοντας το ψευδομέιλ του στη σελίδα της τάξης.</div>

              {/* Μήνυμα προς παραλήπτες */}
              <div style={{ marginTop:10 }}>
                <div style={{ fontSize:11, color:'var(--muted)', fontWeight:600, marginBottom:4 }}>💬 Μήνυμα (προαιρετικό)</div>
                <textarea value={shareMessage} onChange={e => setShareMessage(e.target.value)}
                  placeholder="π.χ. Δείτε το κείμενο και ετοιμάστε σχόλια…"
                  rows={2} style={{ width:'100%', padding:'8px 10px', border:'1px solid var(--line2)', borderRadius:10, fontSize:13, resize:'vertical', fontFamily:'inherit', boxSizing:'border-box' }} />
              </div>

              <div style={{ height:1, background:'var(--line)', margin:'12px 0 8px' }} />
              {(curV !== 'none' || savedV !== 'none') && (
                <button className="vp-opt" onClick={()=>setVisibilityDraft('none')}
                  style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'10px 14px', borderRadius:12, border: curV === 'none' ? '2px solid #dc2626' : '1px solid var(--badSoft)', background:'var(--card)', cursor:'pointer', marginBottom:8, textAlign:'left' }}>
                  <span style={{ fontSize:20, flexShrink:0 }}>🔒</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'#dc2626' }}>Απόσυρση</div>
                    <div style={{ fontSize:11, color:'var(--muted)' }}>Αφαίρεση από τη σελίδα Student</div>
                  </div>
                  {curV === 'none' && savedV !== 'none' && <span style={{ fontSize:16, color:'#dc2626', flexShrink:0 }}>✓</span>}
                </button>
              )}
              <div style={{ display:'flex', gap:8 }}>
                <button onClick={closePicker} disabled={publishing}
                  style={{ flex:1, padding:'11px', borderRadius:12, border:'1px solid var(--line2)', background:'var(--card)', fontSize:13, cursor:'pointer', color:'var(--muted)', opacity:publishing?0.5:1 }}>Άκυρο</button>
                <button onClick={()=>setVisibility(shareId, curV, isAppShare ? { app:true, ghUrl:curFile._ghUrl, name:curFile.name } : null)} disabled={publishing || !isDirty}
                  style={{ flex:2, padding:'11px', borderRadius:12, border:'none', background: (!isDirty||publishing) ? '#a7d7b9' : '#16a34a', color:'#fff', fontSize:13, fontWeight:700, cursor:(publishing||!isDirty)?'default':'pointer' }}>
                  {publishing ? 'Αποθήκευση…' : 'Αποθήκευση'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* QR popup — για HTML εφαρμογές το QR/link ανοίγει τη ΖΩΝΤΑΝΗ εφαρμογή (μέσω /api/student-file) */}
      {qrFile && (
        <div onClick={() => setQrFile(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:400, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div onClick={e => e.stopPropagation()} style={{ background:'var(--card)', borderRadius:20, padding:'28px 24px', maxWidth:320, width:'100%', textAlign:'center', boxShadow:'0 12px 40px rgba(0,0,0,0.15)' }}>
            <div style={{ fontSize:15, fontWeight:700, color:'var(--ink)', marginBottom:4 }}>QR Code</div>
            <div style={{ fontSize:12, color:'var(--muted)', marginBottom:16, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{qrFile.name}</div>
            <img src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(getShareUrl(qrFile))}`}
              alt="QR" width={200} height={200} style={{ borderRadius:8, border:'1px solid var(--line)', margin:'0 auto', display:'block' }} />
            <p style={{ fontSize:11, color:'var(--faint)', marginTop:12 }}>{isHtmlApp(qrFile) ? 'Σκανάρετε με κινητό — ανοίγει τη ζωντανή εφαρμογή' : 'Σκανάρετε με κινητό'}</p>
            <div style={{ display:'flex', gap:8, marginTop:12 }}>
              <button onClick={() => { try { navigator.clipboard.writeText(getShareUrl(qrFile)); setQrCopied(true); setTimeout(() => setQrCopied(false), 2000); } catch(e) {} }}
                style={{ flex:1, padding:'10px 12px', borderRadius:10, border:'1px solid var(--line2)', background: qrCopied ? 'var(--okSoft)' : 'var(--card)', color: qrCopied ? '#16a34a' : 'var(--ink)', fontSize:13, fontWeight:600, cursor:'pointer' }}>
                {qrCopied ? '✓ Αντιγράφηκε' : 'Αντιγραφή συνδέσμου'}
              </button>
              <button onClick={() => setQrFile(null)} style={{ flex:1, padding:'10px 12px', borderRadius:10, border:'none', background:'var(--ink)', color:'#fff', fontSize:13, fontWeight:600, cursor:'pointer' }}>Κλείσιμο</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Ερωτήσεις (8 πεδία: Α1, Β1, Β2α, Β2β, Β3α, Β3β, Γ1, Δ1) ──
function QuestionsFields({ fileId, raw, onChange, compact, readOnly }) {
  const items = parseQuestions(raw);
  const update = (code, text) => {
    const updated = items.map(q => q.code === code ? { ...q, text } : q);
    if (onChange) onChange(fileId, serializeQuestions(updated));
  };
  if (readOnly) {
    const hasAny = items.some(q => q.text?.trim());
    if (!hasAny) return <div style={{ fontSize:12, color:'var(--faint)', fontStyle:'italic', padding:'4px 0' }}>Χωρίς ερωτήσεις — {compact ? 'πάτα ✏️ για επεξεργασία' : 'επεξεργασία από το modal (✏️)'}</div>;
    return (
      <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
        {items.filter(q => q.text?.trim()).map(q => (
          <div key={q.code} style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
            <span style={{ fontSize:12, fontWeight:700, color:PALETTE.mustard.deep, minWidth:34, textAlign:'right', flexShrink:0 }}>{q.code}</span>
            <div style={{ flex:1, fontSize: compact?12:13, color:'var(--ink)', lineHeight:1.5, whiteSpace:'pre-wrap', wordBreak:'break-word' }}>{q.text}</div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
      {items.map(q => (
        <div key={q.code} style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
          <span style={{ fontSize:12, fontWeight:700, color:PALETTE.mustard.deep, minWidth:34, paddingTop:7, textAlign:'right', flexShrink:0 }}>{q.code}</span>
          <textarea value={q.text} onChange={e => { e.stopPropagation(); update(q.code, e.target.value); }}
            onClick={e => e.stopPropagation()} placeholder={`Ερώτηση ${q.code}…`}
            ref={(el) => { if (el) { el.style.height='auto'; el.style.height=el.scrollHeight+'px'; } }}
            style={{ flex:1, padding:'6px 10px', border:'1px solid '+(q.text ? PALETTE.mustard.accent : 'var(--line2)'), borderRadius:8,
              fontSize: compact ? 16 : 13, lineHeight:1.5, background: q.text ? 'rgba(255,255,255,0.9)' : 'var(--soft)',
              resize:'none', fontFamily:'inherit', boxSizing:'border-box', minHeight:30, overflow:'hidden' }} />
        </div>
      ))}
    </div>
  );
}

// ── Λίστα αρχείων (κοινό component) ──
function FileList({ onEdit, autoEditId, onAutoEditDone, files, loading, empty, onOpen, onRemove, onRename, onFav, onComment, onInfo, onQuestions, onAddLink, onRemoveLink, onLinkUpload, onLive, onPublish, liveSending, allFiles, appFiles, showFolder, folders, compact, userRole, onQr, suggestedUrls, onPrint, networkFileIds, onNetRefresh }) {
  const isTeacherRole = userRole === 'teacher';
  const [expanded, setExpanded] = useState(null);
  const [commentOpen, setCommentOpen] = useState(null);
  const [infoOpen, setInfoOpen] = useState(null);
  const [questionsOpen, setQuestionsOpen] = useState(null);
  const [linksOpen, setLinksOpen] = useState(null);
  const [editMode, setEditMode] = useState(null);
  const [printOpen, setPrintOpen] = useState(null); // fileId αν ενεργή η επεξεργασία (μόνο mobile)
  const [mLinkUrl, setMLinkUrl] = useState('');
  const [mLinkName, setMLinkName] = useState('');
  const [mYtUrl, setMYtUrl] = useState('');
  const [mYtName, setMYtName] = useState('');
  const [linkUpBusy, setLinkUpBusy] = useState('');
  const [pickerSection, setPickerSection] = useState(null);
  // Άνοιγμα κάρτας σε λειτουργία επεξεργασίας (π.χ. από την «Επεξεργασία» στο κινητό)
  useEffect(() => {
    if (!autoEditId || !(files || []).some((x) => x.id === autoEditId)) return;
    setExpanded(autoEditId); setEditMode(autoEditId);
    setTimeout(() => { try { document.getElementById('fc-' + autoEditId)?.scrollIntoView({ behavior:'smooth', block:'center' }); } catch {} }, 150);
    onAutoEditDone && onAutoEditDone();
  }, [autoEditId, files]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loading) return <div style={S.empty}>Φόρτωση…</div>;
  if (!files || files.length === 0) return <div style={{ ...S.empty, background:PALETTE.cream.bgSoft, borderRadius:14, border:`1px dashed ${PALETTE.cream.accent}` }}>{empty}</div>;
  const folderName = (id) => folders?.find((f)=>f.id===id)?.name;
  const actionBtn = { display:'flex', flexDirection:'column', alignItems:'center', gap:3, background:'none', border:'none', padding:'10px 8px', color:PALETTE.peach.deep, fontSize:10, fontWeight:500, minWidth:52, borderRadius:10, cursor:'pointer' };
  const actionBtnOff = { ...actionBtn, opacity:0.30 };
  return (
    <div style={{ display:'flex', flexDirection:'column', gap: compact ? 6 : 8, maxWidth:'100%', overflow:'hidden' }}>
      {files.map((f) => {
        const tags = f.tags || []; const hasComment = !!(f.comment||'').trim(); const hasQuestions = hasAnyQuestions(f.questions); const hasInfo = !!(f.info||'').trim();
        const isApp = (appFiles||[]).some(a => a.id === f.id); // εφαρμογή; → χωρίς εκτύπωση/ερωτήσεις
        const isNet = !!(f._isNetwork || networkFileIds?.has(f.id) || networkFileIds?.has(f.name) || (f.tags||[]).includes('Δίκτυο')); // συγχωνευμένο (δίκτυο) → μία μόνο εκτύπωση
        const fLinks = f.links || []; const hasLinks = fLinks.length > 0;
        const isPublished = !!(f.published || (f.visibility && f.visibility !== 'none'));
        const visIcon = f.visibility === 'public' ? '🌍' : f.visibility === 'connections' ? '👥' : (f.visibility?.startsWith('user:') || f.visibility?.startsWith('users:')) ? '👤' : null;
        const isExp = expanded === f.id;
        const isEditing = compact && editMode === f.id; // Mobile: edit only after toggle
        const canEdit = isEditing; // Desktop: never editable in card
        const isCommentOpen = isExp && commentOpen === f.id;
        const isInfoOpen = isExp && infoOpen === f.id;
        const isQuestionsOpen = isExp && questionsOpen === f.id;
        const isLinksOpen = isExp && linksOpen === f.id;
        return (
          <div key={f.id} id={'fc-' + f.id} style={{
            background: isExp ? PALETTE.peach.bgSoft : 'var(--card)',
            border: isExp ? `1.5px solid ${PALETTE.peach.accent}` : '1px solid var(--line)',
            borderRadius: isExp ? 18 : (compact ? 10 : 12),
            overflow: printOpen === f.id ? 'visible' : 'hidden', transition:'all 0.3s ease',
            position: printOpen === f.id ? 'relative' : undefined,
            zIndex: printOpen === f.id ? 60 : undefined,
            boxShadow: isExp ? '0 8px 28px rgba(0,0,0,0.10)' : 'none',
            maxWidth:'100%', minWidth:0,
          }}>
            <div onClick={() => { setExpanded(isExp ? null : f.id); setCommentOpen(null); setInfoOpen(null); setQuestionsOpen(null); setLinksOpen(null); setEditMode(null); setPrintOpen(null); }}
              style={{ display:'flex', alignItems:'center', gap: compact ? 8 : 12, padding: compact ? '10px 10px' : '12px 14px', cursor:'pointer', minWidth:0 }}>
              <button onClick={(e)=>{e.stopPropagation();onFav(f.id,e);}} title={f.favorite?'Αφαίρεση':'Αγαπημένο'}
                style={{ background:'none', border:'none', cursor:'pointer', fontSize: compact ? 15 : 17, color:f.favorite?'#eab308':'var(--line2)', flexShrink:0, padding:0 }}>{f.favorite?'★':'☆'}</button>
              {!compact && <span style={{ fontSize:18 }}>📄</span>}
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize: compact ? 13 : 14, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{trunc(f.name, compact ? 15 : 25)}</div>
                {!compact && (
                  <div style={{ display:'flex', alignItems:'center', gap:5, marginTop:4, flexWrap:'wrap' }}>
                    {showFolder && folderName(f.folderId) && <span style={{ fontSize:10, color:'var(--faint)' }}>📁 {folderName(f.folderId)}</span>}
                    {!isApp && tags.slice(0,3).map((t)=>{ const c=tagColor(t); return <span key={t} style={{ fontSize:10, padding:'1px 6px', borderRadius:999, background:c.bg, color:c.text }}>#{t}</span>; })}
                    {!isApp && tags.length > 3 && <span style={{ fontSize:10, color:'var(--faint)' }}>+{tags.length-3}</span>}
                    {hasInfo && <span style={{ fontSize:10, color:'var(--faint)' }}>ℹ️</span>}
                    {!isApp && isTeacherRole && hasQuestions && <span style={{ fontSize:10, color:'var(--faint)' }}>📝</span>}
                    {hasLinks && <span style={{ fontSize:10, color:'var(--faint)' }}>🔗{fLinks.length}</span>}
                    {visIcon && <span style={{ fontSize:10 }}>{visIcon}</span>}
                  </div>
                )}
                {compact && showFolder && folderName(f.folderId) && (
                  <div style={{ fontSize:10, color:'var(--faint)', marginTop:2 }}>📁 {folderName(f.folderId)}</div>
                )}
                {compact && (isPublished || hasLinks) && (
                  <div style={{ display:'flex', gap:4, marginTop:2 }}>
                    {visIcon && <span style={{ fontSize:10 }}>{visIcon}</span>}
                    {hasLinks && <span style={{ fontSize:10, color:'var(--faint)' }}>🔗{fLinks.length}</span>}
                  </div>
                )}
              </div>
              {/* Κινητό: «Άνοιγμα» και ✎ μόνο όταν η κάρτα είναι ανοιχτή· η «Επεξεργασία» υπάρχει ήδη μέσα στην κάρτα */}
              {(!compact || isExp) && <button onClick={(e)=>{e.stopPropagation();onOpen(f);}} style={{ ...btn('mini'), padding: compact ? '4px 8px' : '5px 10px', fontSize: compact ? 11 : 12 }} title="Άνοιγμα σε πλήρη σελίδα">Άνοιγμα{compact ? '' : ' ↗'}</button>}
              {!compact && <button onClick={(e)=>{ e.stopPropagation(); if (onEdit) onEdit(f); }}
                style={{ ...btn('mini'), padding:'5px 10px', fontSize:12, background:'var(--accentSoft)', color:'var(--accent)', borderColor:'var(--accentLine)' }}
                title="Καρτέλα αρχείου: ετικέτες, σχόλια, ερωτήσεις, συνδέσεις">Επεξεργασία</button>}
              {/* ✎ μόνο στο κινητό (με ανοιχτή κάρτα) και μόνο σε ό,τι αλλάζει μέσα στο Drive (Google Docs, Word, παρουσιάσεις)·
                  στον υπολογιστή υπάρχει το αντίστοιχο κουμπί μέσα στην Καρτέλα αρχείου */}
              {compact && isExp && getEditUrl(f) && (
                <button onClick={(e)=>{ e.stopPropagation(); openExternal(getEditUrl(f)); }}
                  style={{ ...btn('mini'), padding:'4px 7px', fontSize:12, color:'#1a73e8', background:'#eef4ff', borderColor:'#c6dafc' }}
                  title="Αλλαγές στο κείμενο (Google Drive)">✎</button>
              )}
              {isNet && onNetRefresh && (
                <button onClick={(e)=>{e.stopPropagation(); onNetRefresh(f);}}
                  style={{ ...btn('mini'), padding: compact ? '4px 7px' : '5px 9px', fontSize: compact ? 11 : 12, color:'var(--okInk)' }}
                  title="Ανανέωση του συγχωνευμένου PDF με το τρέχον περιεχόμενο των κειμένων">🔄</button>
              )}
              {!isApp && (hasQuestions && onPrint && !isNet ? (
                <span style={{ position:'relative', display:'inline-block' }}>
                  <button onClick={(e)=>{e.stopPropagation(); setPrintOpen(printOpen===f.id ? null : f.id);}}
                    style={{ ...btn('mini'), padding: compact ? '4px 7px' : '5px 9px', fontSize: compact ? 11 : 12, background: printOpen===f.id ? PALETTE.cream.bgSoft : undefined }} title="Εκτύπωση">🖨️</button>
                  {printOpen === f.id && (
                    <div onClick={e => e.stopPropagation()}
                      style={{ position:'absolute', top:'100%', right:0, marginTop:4, zIndex:50, background:'var(--card)', borderRadius:12, boxShadow:'0 6px 20px rgba(0,0,0,0.15)', border:'1px solid var(--line2)', padding:6, display:'flex', flexDirection:'column', gap:4, minWidth:180 }}>
                      <button onClick={() => { setPrintOpen(null); printFileById(f); }}
                        style={{ padding:'8px 12px', borderRadius:8, border:'none', background:'var(--soft)', cursor:'pointer', fontSize:12, fontWeight:500, color:'var(--ink)', textAlign:'left', display:'flex', alignItems:'center', gap:6 }}>
                        📄 Μόνο κείμενο
                      </button>
                      <button onClick={() => { setPrintOpen(null); onPrint(f); }}
                        style={{ padding:'8px 12px', borderRadius:8, border:'none', background:PALETTE.cream.bgSoft, cursor:'pointer', fontSize:12, fontWeight:600, color:PALETTE.mustard?.deep||'var(--olive)', textAlign:'left', display:'flex', alignItems:'center', gap:6 }}>
                        📝 Με ερωτ./απαντ.
                      </button>
                    </div>
                  )}
                </span>
              ) : (
                <button onClick={(e)=>{e.stopPropagation(); printFileById(f);}}
                  style={{ ...btn('mini'), padding: compact ? '4px 7px' : '5px 9px', fontSize: compact ? 11 : 12 }} title="Εκτύπωση">🖨️</button>
              ))}
              {onQr && <button onClick={(e)=>{e.stopPropagation();onQr(f);}} style={{ ...btn('mini'), padding: compact ? '4px 6px' : '5px 8px' }} title="QR Code">{QrIcon}</button>}
              {!compact && onRename && <button onClick={(e)=>{e.stopPropagation();onRename(f);}} style={{ ...S.delBtn, color:'var(--olive)' }} title="Μετονομασία">✎</button>}
              {!compact && <button onClick={(e)=>{e.stopPropagation();onRemove(f.id);}} className="del-h" style={S.delBtn} title="Διαγραφή">✕</button>}
            </div>

            {isExp && (
              <div style={{ padding: compact ? '0 10px 14px' : '0 14px 14px', borderTop: compact ? 'none' : '1px solid var(--line)', background: compact ? 'transparent' : PALETTE.cream.bgSoft, maxWidth:'100%', overflow:'hidden', boxSizing:'border-box' }}>
                {compact && (
                  <div style={{ display:'flex', justifyContent:'flex-end', gap:6, marginBottom:6, paddingTop:4 }}>
                    {isEditing && onRename && (
                      <button onClick={(e) => { e.stopPropagation(); onRename(f); }}
                        style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'4px 12px', borderRadius:8, border:'1px solid var(--line2)', background:'var(--card)', color:'var(--olive)', fontSize:11, fontWeight:600, cursor:'pointer' }}>
                        ✎ Μετονομασία
                      </button>
                    )}
                    <button onClick={(e) => { e.stopPropagation(); setEditMode(isEditing ? null : f.id); }}
                      style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'4px 12px', borderRadius:8,
                        border: isEditing ? '1.5px solid '+PALETTE.peach.deep : '1px solid var(--line2)',
                        background: isEditing ? PALETTE.peach.bgSoft : 'var(--soft)',
                        color: isEditing ? PALETTE.peach.deep : 'var(--muted)',
                        fontSize:11, fontWeight:600, cursor:'pointer' }}>
                      ✏️ {isEditing ? 'Κλείδωμα' : 'Επεξεργασία'}
                    </button>
                  </div>
                )}
                {!isApp && tags.length > 0 && (
                  <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:10, paddingLeft:2, paddingTop: compact ? 0 : 8 }}>
                    {tags.map((t)=>{ const c=tagColor(t); return <span key={t} style={{ fontSize:11, padding:'2px 8px', borderRadius:999, background:c.bg, color:c.text }}>#{t}</span>; })}
                  </div>
                )}
                {/* Πληροφορίες — σταθερό read-only πλαίσιο */}
                {hasInfo && (
                  <div style={{ padding:'8px 12px', background:'rgba(255,255,255,0.6)', borderRadius:10, marginBottom:8, fontSize: compact?11:12, color:'var(--ink)', lineHeight:1.5, maxWidth:'100%', overflow:'hidden', wordBreak:'break-word', border: compact ? 'none' : '1px solid '+PALETTE.cream.accent }}>
                    ℹ️ {compact
                      ? (f.info.length > 80 ? f.info.slice(0,80)+'…' : f.info)
                      : f.info.split(/\s+/).slice(0,40).join(' ') + (f.info.split(/\s+/).length > 40 ? ' …' : '')
                    }
                  </div>
                )}

                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-around', background:'rgba(255,255,255,0.5)', borderRadius:14, padding:'4px 0', flexWrap:'wrap', gap: compact ? 2 : 0 }}>
                  <button style={{ ...actionBtn, color: isPublished ? '#fff' : PALETTE.peach.deep, background: isPublished ? '#16a34a' : 'none' }}
                    onClick={(e) => { e.stopPropagation(); if (onPublish) onPublish(f.id); }}>
                    <svg width={compact?17:18} height={compact?17:18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
                    <span style={{ fontSize: compact?11:undefined }}>{visIcon || 'Διαμοιρασμός'}</span>
                  </button>
                  <button style={{ ...actionBtn, color: PALETTE.peach.deep }}
                    onClick={(e) => { e.stopPropagation(); if (onLive) onLive(f); }}
                    title={hasLinks ? 'Live με συνδέσεις' : 'Live'}>
                    <svg width={compact?17:18} height={compact?17:18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 010 8.49m-8.48-.01a6 6 0 010-8.49m11.31-2.82a10 10 0 010 14.14m-14.14 0a10 10 0 010-14.14"/></svg>
                    <span style={{ fontSize: compact?11:undefined }}>Live</span>
                  </button>
                  <button style={{ ...actionBtn, color: isCommentOpen ? '#fff' : PALETTE.peach.deep, background: isCommentOpen ? PALETTE.peach.deep : 'none' }}
                    onClick={(e) => { e.stopPropagation(); setCommentOpen(isCommentOpen ? null : f.id); setInfoOpen(null); setQuestionsOpen(null); setLinksOpen(null); setPickerSection(null); }}>
                    <svg width={compact?17:18} height={compact?17:18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                    <span style={{ fontSize: compact?11:undefined }}>Σχόλια</span>
                  </button>
                  <button style={{ ...actionBtn, color: isLinksOpen ? '#fff' : PALETTE.peach.deep, background: isLinksOpen ? PALETTE.peach.deep : 'none' }}
                    onClick={(e) => { e.stopPropagation(); setLinksOpen(isLinksOpen ? null : f.id); setInfoOpen(null); setCommentOpen(null); setQuestionsOpen(null); setPickerSection(null); }}>
                    <svg width={compact?17:18} height={compact?17:18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>
                    <span style={{ fontSize: compact?11:undefined }}>Σύνδεση</span>
                  </button>
                  {isTeacherRole && !isApp && <button style={{ ...actionBtn, color: isQuestionsOpen ? '#fff' : PALETTE.peach.deep, background: isQuestionsOpen ? PALETTE.peach.deep : 'none' }}
                    onClick={(e) => { e.stopPropagation(); setQuestionsOpen(isQuestionsOpen ? null : f.id); setInfoOpen(null); setCommentOpen(null); setLinksOpen(null); setPickerSection(null); }}>
                    <svg width={compact?17:18} height={compact?17:18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    <span style={{ fontSize: compact?11:undefined }}>Ερωτ./Απαντ.</span>
                  </button>}
                </div>

                {/* Σχόλια */}
                {isCommentOpen && (
                  <div style={{ marginTop:10 }}>
                    {canEdit ? (
                      <textarea value={f.comment || ''} onChange={(e) => { e.stopPropagation(); if (onComment) onComment(f.id, e.target.value); }}
                        onClick={(e) => e.stopPropagation()} placeholder="Σημειώσεις για το αρχείο…"
                        style={{ width:'100%', padding:'10px 12px', border:'1px solid '+PALETTE.peach.accent, borderRadius:12, fontSize:16, lineHeight:1.6, color:'var(--ink)', background:'rgba(255,255,255,0.7)', resize:'none', fontFamily:'inherit', boxSizing:'border-box', minHeight:60, overflow:'hidden' }}
                        ref={(el) => { if (el) { el.style.height='auto'; el.style.height=el.scrollHeight+'px'; } }} />
                    ) : (
                      <div style={{ padding:'10px 14px', background:'rgba(255,255,255,0.7)', borderRadius:12, fontSize:13, color:'var(--ink2)', lineHeight:1.6, whiteSpace:'pre-wrap', border:'1px solid '+PALETTE.peach.accent }}>
                        {(f.comment||'').trim() || <span style={{ color:'var(--faint)', fontStyle:'italic' }}>{compact ? 'Χωρίς σχόλια — πάτα ✏️ για επεξεργασία' : 'Χωρίς σχόλια — επεξεργασία από το modal (✏️)'}</span>}
                      </div>
                    )}
                  </div>
                )}

                {/* Ερωτήσεις */}
                {isQuestionsOpen && (
                  <div style={{ marginTop:10, ...(compact ? {} : { padding:'10px 14px', background:'rgba(255,255,255,0.7)', borderRadius:12, border:'1px solid '+PALETTE.cream.accent }) }} onClick={e => e.stopPropagation()}>
                    <QuestionsFields fileId={f.id} raw={f.questions} onChange={onQuestions} compact={compact} readOnly={!canEdit} />
                  </div>
                )}

                {/* Συνδέσεις */}
                {isLinksOpen && (
                  <div style={{ marginTop:10, maxWidth:'100%', overflow:'hidden' }} onClick={(e)=>e.stopPropagation()}>
                    {/* Υπάρχουσες συνδέσεις */}
                    {fLinks.length > 0 && (
                      <div style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:10 }}>
                        {fLinks.map((lnk, li) => (
                          <div key={li} style={{ display:'flex', alignItems:'center', gap:8, padding:'5px 10px', background:'rgba(255,255,255,0.7)', borderRadius:10, border:'1px solid var(--line)', minWidth:0 }}>
                            <span style={{ fontSize:13, flexShrink:0 }}>{lnk.type==='url'?'🌐':'📄'}</span>
                            <span onClick={() => { if (lnk.type==='url') window.open(lnk.url,'_blank'); else if (onOpen) onOpen({ id:lnk.targetId, name:lnk.name }); }}
                              style={{ flex:1, fontSize:12, color:PALETTE.cream.deep, cursor:'pointer', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', textDecoration:'underline dotted', minWidth:0 }}>
                              {lnk.name}
                            </span>
                            <button onClick={() => { if (onRemoveLink) onRemoveLink(f.id, li); }}
                              style={{ background:'none', border:'none', color:'#c0a0a0', cursor:'pointer', fontSize:11, fontWeight:700, padding:'2px 4px', flexShrink:0 }}>✕</button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 📄 Αρχεία από τη συσκευή */}
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>📄 Αρχεία από τη συσκευή</div>
                    <label onClick={e=>e.stopPropagation()} style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', borderRadius:10, border:'2px dashed var(--line)', background:PALETTE.cream.bgSoft, color:PALETTE.cream.deep, fontSize:13, fontWeight:600, marginBottom:12, cursor: linkUpBusy ? 'default' : 'pointer', opacity: linkUpBusy ? 0.6 : 1 }}>
                      {linkUpBusy === 'docs' ? '⏳ Ανέβασμα…' : '📂 Επιλογή αρχείων (PDF / Word)'}
                      <input type="file" multiple disabled={!!linkUpBusy} accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={async (e) => { const fl = Array.from(e.target.files || []); e.target.value = ''; if (!fl.length || !onLinkUpload) return; setLinkUpBusy('docs'); await onLinkUpload(f.id, fl, false); setLinkUpBusy(''); }} style={{ display:'none' }} />
                    </label>

                    {/* 📁 Φάκελοι βιβλιοθήκης */}
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>📁 Φάκελοι βιβλιοθήκης</div>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:8 }}>
                      {(folders||[]).map((fld) => {
                        const cnt = (allFiles||[]).filter(x => x.folderId===fld.id && x.id!==f.id && !fLinks.some(l=>l.targetId===x.id)).length;
                        if (!cnt) return null;
                        const isOpen = pickerSection === fld.id;
                        return (
                          <button key={fld.id} onClick={() => setPickerSection(isOpen ? null : fld.id)}
                            style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10,
                              border:'2px solid '+(isOpen ? PALETTE.cream.deep : 'var(--line2)'),
                              background: isOpen ? PALETTE.cream.bgSoft : 'var(--soft)',
                              cursor:'pointer', fontSize:compact?12:13, fontWeight:600,
                              color: isOpen ? PALETTE.cream.deep : 'var(--ink2)' }}>
                            📁 {fld.name} <span style={{ fontSize:10 }}>{isOpen?'▾':'▸'}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Αρχεία ανοιχτού φακέλου */}
                    {pickerSection && pickerSection !== 'apps' && (()=> {
                      const fldFiles = pickerSection === 'apps'
                        ? (appFiles||[]).filter(x => x.id!==f.id && !fLinks.some(l=>l.targetId===x.id))
                        : (allFiles||[]).filter(x => x.folderId===pickerSection && x.id!==f.id && !fLinks.some(l=>l.targetId===x.id));
                      if (!fldFiles.length) return <div style={{ padding:10, color:'var(--faint)', fontSize:12, textAlign:'center' }}>Κανένα αρχείο</div>;
                      return (
                        <div style={{ display:'flex', flexDirection:'column', gap:3, marginBottom:6 }}>
                          {fldFiles.map((af) => (
                            <div key={af.id} onClick={() => { if (onAddLink) onAddLink(f.id, af._ghUrl ? { type:'url', url:af._ghUrl, name:af.name } : { type:'file', targetId:af.id, name:af.name }); }}
                              style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:10, cursor:'pointer', background:'rgba(255,255,255,0.6)', border:'1px solid var(--line)' }}>
                              <span style={{ fontSize:14 }}>{pickerSection === 'apps' ? '⚡' : '📄'}</span>
                              <span style={{ flex:1, fontSize:12, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0 }}>{af.name}</span>
                              <span style={{ fontSize:11, color:PALETTE.cream.deep, flexShrink:0 }}>+ Σύνδεση</span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    {/* 📷 Φωτογραφίες → ένα PDF */}
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>📷 Φωτογραφίες</div>
                    <label onClick={e=>e.stopPropagation()} style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', borderRadius:10, border:'2px dashed var(--line)', background:PALETTE.cream.bgSoft, color:PALETTE.cream.deep, fontSize:13, fontWeight:600, marginBottom:12, cursor: linkUpBusy ? 'default' : 'pointer', opacity: linkUpBusy ? 0.6 : 1 }}>
                      {linkUpBusy === 'photos' ? '⏳ Δημιουργία PDF…' : '📷 Λήψη / επιλογή φωτογραφιών (→ ένα PDF)'}
                      <input type="file" multiple accept="image/*" disabled={!!linkUpBusy}
                        onChange={async (e) => { const fl = Array.from(e.target.files || []); e.target.value = ''; if (!fl.length || !onLinkUpload) return; setLinkUpBusy('photos'); await onLinkUpload(f.id, fl, true); setLinkUpBusy(''); }} style={{ display:'none' }} />
                    </label>

                    {/* ⚡ Εφαρμογές */}
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>⚡ Εφαρμογές</div>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:8 }}>
                      {(appFiles||[]).length > 0 && (() => {
                        const availApps = (appFiles||[]).filter(x => x.id!==f.id && !fLinks.some(l=>l.targetId===x.id));
                        if (!availApps.length) return null;
                        const isOpen = pickerSection === 'apps';
                        return (
                          <button key="apps" onClick={() => setPickerSection(isOpen ? null : 'apps')}
                            style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10,
                              border:'2px solid '+(isOpen ? '#5c7a3a' : 'var(--line2)'),
                              background: isOpen ? 'var(--okSoft)' : 'var(--soft)',
                              cursor:'pointer', fontSize:compact?12:13, fontWeight:600,
                              color: isOpen ? '#5c7a3a' : 'var(--ink2)' }}>
                            ⚡ Εφαρμογές <span style={{ fontSize:10 }}>{isOpen?'▾':'▸'}</span>
                          </button>
                        );
                      })()}
                    </div>
                    {/* Λίστα εφαρμογών */}
                    {pickerSection === 'apps' && (()=> {
                      const fldFiles = pickerSection === 'apps'
                        ? (appFiles||[]).filter(x => x.id!==f.id && !fLinks.some(l=>l.targetId===x.id))
                        : (allFiles||[]).filter(x => x.folderId===pickerSection && x.id!==f.id && !fLinks.some(l=>l.targetId===x.id));
                      if (!fldFiles.length) return <div style={{ padding:10, color:'var(--faint)', fontSize:12, textAlign:'center' }}>Κανένα αρχείο</div>;
                      return (
                        <div style={{ display:'flex', flexDirection:'column', gap:3, marginBottom:6 }}>
                          {fldFiles.map((af) => (
                            <div key={af.id} onClick={() => { if (onAddLink) onAddLink(f.id, af._ghUrl ? { type:'url', url:af._ghUrl, name:af.name } : { type:'file', targetId:af.id, name:af.name }); }}
                              style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:10, cursor:'pointer', background:'rgba(255,255,255,0.6)', border:'1px solid var(--line)' }}>
                              <span style={{ fontSize:14 }}>{pickerSection === 'apps' ? '⚡' : '📄'}</span>
                              <span style={{ flex:1, fontSize:12, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0 }}>{af.name}</span>
                              <span style={{ fontSize:11, color:PALETTE.cream.deep, flexShrink:0 }}>+ Σύνδεση</span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    {/* 🌐 Διεύθυνση στο διαδίκτυο */}
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>🌐 Διεύθυνση στο διαδίκτυο</div>
                    <div style={{ display:'flex', flexDirection: compact?'column':'row', gap:6, marginBottom:12 }}>
                      <input value={mLinkUrl} onChange={(e)=>setMLinkUrl(e.target.value)}
                        onKeyDown={(e)=>{ if(e.key==='Enter'){ e.preventDefault(); const u=mLinkUrl.trim(); if(u && onAddLink){ onAddLink(f.id, {type:'url', url: toPublicLink(u), name:mLinkName.trim()||u}); setMLinkUrl(''); setMLinkName(''); }}}}
                        placeholder="https://…" onClick={e=>e.stopPropagation()}
                        style={{ flex:compact?undefined:2, width:compact?'100%':undefined, padding:'8px 10px', border:'1px solid var(--line2)', borderRadius:10, fontSize: compact?16:13, background:'var(--card)', boxSizing:'border-box' }} />
                      <div style={{ display:'flex', gap:6 }}>
                        <input value={mLinkName} onChange={(e)=>setMLinkName(e.target.value)}
                          onKeyDown={(e)=>{ if(e.key==='Enter'){ e.preventDefault(); const u=mLinkUrl.trim(); if(u && onAddLink){ onAddLink(f.id, {type:'url', url: toPublicLink(u), name:mLinkName.trim()||u}); setMLinkUrl(''); setMLinkName(''); }}}}
                          placeholder="Τίτλος…" onClick={e=>e.stopPropagation()}
                          style={{ flex:1, padding:'8px 10px', border:'1px solid var(--line2)', borderRadius:10, fontSize: compact?16:13, background:'var(--card)', boxSizing:'border-box', minWidth:0 }} />
                        <button onClick={(e) => { e.stopPropagation(); const u=mLinkUrl.trim(); if (u && onAddLink) { onAddLink(f.id, { type:'url', url: toPublicLink(u), name:mLinkName.trim()||u }); setMLinkUrl(''); setMLinkName(''); } }}
                          style={{ ...btn('solid'), padding:'8px 14px', flexShrink:0, fontSize:13 }}>+</button>
                      </div>
                    </div>

                    {/* ▶️ Σύνδεσμος YouTube */}
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:6 }}>▶️ Σύνδεσμος YouTube</div>
                    <div style={{ display:'flex', flexDirection: compact?'column':'row', gap:6, marginBottom:12 }}>
                      <input value={mYtUrl} onChange={(e)=>setMYtUrl(e.target.value)}
                        onKeyDown={(e)=>{ if(e.key==='Enter'){ e.preventDefault(); const u=mYtUrl.trim(); if(u && onAddLink){ const yu = ytLink(u); if(!yu){ alert('Ο σύνδεσμος δεν είναι του YouTube.'); return; } onAddLink(f.id, {type:'url', url: yu, name:mYtName.trim()||'▶️ YouTube'}); setMYtUrl(''); setMYtName(''); } }}}
                        placeholder="youtube.com/… ή youtu.be/…" onClick={e=>e.stopPropagation()}
                        style={{ flex:compact?undefined:2, width:compact?'100%':undefined, padding:'8px 10px', border:'1px solid var(--line2)', borderRadius:10, fontSize: compact?16:13, background:'var(--card)', boxSizing:'border-box' }} />
                      <div style={{ display:'flex', gap:6 }}>
                        <input value={mYtName} onChange={(e)=>setMYtName(e.target.value)}
                          onKeyDown={(e)=>{ if(e.key==='Enter'){ e.preventDefault(); const u=mYtUrl.trim(); if(u && onAddLink){ const yu = ytLink(u); if(!yu){ alert('Ο σύνδεσμος δεν είναι του YouTube.'); return; } onAddLink(f.id, {type:'url', url: yu, name:mYtName.trim()||'▶️ YouTube'}); setMYtUrl(''); setMYtName(''); } }}}
                          placeholder="Τίτλος…" onClick={e=>e.stopPropagation()}
                          style={{ flex:1, padding:'8px 10px', border:'1px solid var(--line2)', borderRadius:10, fontSize: compact?16:13, background:'var(--card)', boxSizing:'border-box', minWidth:0 }} />
                        <button onClick={(e) => { e.stopPropagation(); const u=mYtUrl.trim(); if(u && onAddLink){ const yu = ytLink(u); if(!yu){ alert('Ο σύνδεσμος δεν είναι του YouTube.'); return; } onAddLink(f.id, {type:'url', url: yu, name:mYtName.trim()||'▶️ YouTube'}); setMYtUrl(''); setMYtName(''); } }}
                          style={{ ...btn('solid'), padding:'8px 14px', flexShrink:0, fontSize:13 }}>+</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function btn(kind) {
  const base = { borderRadius:10, fontSize:13, fontWeight:600, cursor:'pointer', padding:'8px 14px', border:'1.5px solid transparent' };
  if (kind === 'solid') return { ...base, background:PALETTE.peach.deep, color:'#fff' };
  if (kind === 'outline') return { ...base, background:'transparent', color:PALETTE.cream.deep, borderColor:PALETTE.cream.deep };
  if (kind === 'mini') return { ...base, padding:'5px 10px', fontSize:12, background:'var(--card)', color:PALETTE.cream.deep, border:'1px solid var(--line)' };
  return base;
}

const S = {
  loading:{ minHeight:'100vh', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'var(--paper)', color:'var(--ink)', fontFamily:'-apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, \'Helvetica Neue\', sans-serif' },
  spinner:{ width:'36px', height:'36px', border:'2px solid var(--line)', borderTop:'2px solid var(--accent)', borderRadius:'50%', animation:'spin 0.9s linear infinite', marginBottom:'16px' },
  app:{ display:'flex', minHeight:'100vh', maxWidth:'100vw', overflowX:'hidden', background:'var(--paper)', fontFamily:'-apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, \'Helvetica Neue\', sans-serif', color:'var(--ink)' },
  sidebar:{ position:'fixed', left:0, top:0, bottom:0, background:'var(--side)', display:'flex', flexDirection:'column', transition:'width 0.2s ease', zIndex:100, borderRight:'1px solid var(--line)' },
  sidebarHeader:{ padding:'16px 12px', display:'flex', alignItems:'center', justifyContent:'space-between', borderBottom:'1px solid var(--line)' },
  collapseBtn:{ background:'transparent', border:'1px solid var(--line2)', color:'var(--muted)', width:28, height:28, borderRadius:8, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' },
  nav:{ flex:1, padding:8, overflowY:'auto' },
  navItem:{ width:'100%', display:'flex', alignItems:'center', gap:10, padding:'8px 10px', background:'transparent', border:'none', borderRadius:10, color:'var(--ink2)', fontSize:13.5, cursor:'pointer', marginBottom:1, textAlign:'left' },
  navActive:{ background:'var(--line)', color:'var(--ink)', fontWeight:600 },
  navIcon:{ flexShrink:0, width:18, display:'flex', alignItems:'center', justifyContent:'center' },
  navDiv:{ height:1, background:'var(--line)', margin:'8px 4px' },
  sidebarFooter:{ padding:10, borderTop:'1px solid var(--line)' },
  userCard:{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', background:'var(--card)', border:'1px solid var(--line)', borderRadius:10 },
  userAvatar:{ width:30, height:30, borderRadius:'50%', background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:600, color:'#ffffff', flexShrink:0 },
  userInfo:{ flex:1, minWidth:0 },
  userName:{ fontSize:12.5, color:'var(--ink)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' },
  main:{ flex:1, minWidth:0, transition:'margin-left 0.2s ease' }, // minWidth:0 → δεν ξεχειλίζει στο κινητό από μεγάλα κείμενα μίας γραμμής
  container:{ position:'relative', maxWidth:1280, margin:'0 auto', padding:'24px 16px' },
  welcomeTitle:{ fontFamily:'ui-serif, Georgia, \'Times New Roman\', serif', fontSize:30, fontWeight:400, color:'var(--ink)', margin:'0 0 6px 0', letterSpacing:'-0.01em' },
  welcomeSub:{ fontSize:14, color:'var(--muted)', lineHeight:1.5 },
  statsGrid:{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', gap:14, marginBottom:40 },
  statCard:{ borderRadius:16, padding:'20px 22px', border:'1px solid var(--line)', minHeight:140, transition:'transform 0.2s,box-shadow 0.2s' },
  statInner:{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:12, height:'100%' },
  statLabel:{ fontSize:13, fontWeight:500, marginBottom:12 },
  statVal:{ fontSize:42, fontWeight:700, lineHeight:1, marginBottom:8, letterSpacing:'-0.02em' },
  statSub:{ fontSize:12, fontWeight:400, lineHeight:1.4 },
  statIcon:{ width:42, height:42, borderRadius:12, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 },
  section:{ marginBottom:44 },
  secTitle:{ fontFamily:'ui-serif, Georgia, \'Times New Roman\', serif', fontSize:20, fontWeight:400, color:'var(--ink)', marginBottom:16, letterSpacing:'-0.01em' },
  cardsGrid:{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))', gap:18 },
  folderCard:{ borderRadius:16, padding:'20px 22px', border:'1px solid var(--line)', cursor:'pointer', minHeight:170, display:'flex', flexDirection:'column', transition:'transform 0.2s,box-shadow 0.2s' },
  folderTop:{ marginBottom:14, display:'flex', alignItems:'flex-start', justifyContent:'space-between' },
  folderIcon:{ width:42, height:42, borderRadius:12, display:'flex', alignItems:'center', justifyContent:'center' },
  folderTitle:{ fontSize:17, fontWeight:600, marginBottom:4, letterSpacing:'-0.01em' },
  folderDesc:{ fontSize:13, lineHeight:1.55, marginBottom:16, flex:1 },
  folderFoot:{ display:'flex', justifyContent:'flex-end', paddingTop:14, borderTop:'1px solid' },
  linkBtn:{ background:'transparent', border:'none', fontSize:13, fontWeight:600, cursor:'pointer' },
  recentList:{ background:'var(--card)', borderRadius:16, border:'1px solid var(--line)', overflow:'hidden' },
  recentItem:{ display:'flex', alignItems:'center', gap:10, padding:'14px 16px', cursor:'pointer', transition:'background 0.1s' },
  recentInfo:{ flex:1, minWidth:0 },
  recentTitle:{ fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' },
  empty:{ textAlign:'center', padding:'40px 20px', color:'var(--faint)', fontSize:13 },
  pageHeader:{ display:'flex', alignItems:'center', gap:14, marginBottom:20, flexWrap:'wrap' },
  backBtn:{ background:'var(--card)', border:'1px solid var(--line)', color:'var(--muted)', padding:'8px 16px', borderRadius:12, fontSize:13, cursor:'pointer' },
  pageTitle:{ fontFamily:'ui-serif, Georgia, \'Times New Roman\', serif', fontSize:28, fontWeight:400, color:'var(--ink)', letterSpacing:'-0.01em' },
  iconBtn:{ width:34, height:34, borderRadius:10, border:'1px solid var(--line)', background:'var(--card)', cursor:'pointer', fontSize:15, display:'flex', alignItems:'center', justifyContent:'center' },
  closeBtn:{ width:34, height:34, borderRadius:9, border:'none', background:'#dc2626', color:'#fff', cursor:'pointer', fontSize:16, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' },
  delBtn:{ width:30, height:30, borderRadius:8, border:'1.5px solid #e0d0d0', background:'transparent', color:'#c0a0a0', cursor:'pointer', fontSize:13, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 },
  delBtnSm:{ width:26, height:26, borderRadius:7, border:'none', background:'#dc2626', color:'#fff', cursor:'pointer', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 },
  cpLabel:{ fontSize:11, fontWeight:700, color:PALETTE.cream.deep, marginBottom:8, textTransform:'uppercase', letterSpacing:0.5 },
  mobileAction:{ display:'flex', flexDirection:'column', alignItems:'center', gap:3, background:'none', border:'none', cursor:'pointer', padding:'6px 10px', color:PALETTE.peach.deep, fontSize:10, fontWeight:500, minWidth:50 },
  zoomBtn:{ background:'var(--ink)', color:'#fff', border:'none', width:26, height:26, borderRadius:8, fontSize:14, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' },
};
