// components/storyDeck.js — ΛΕΒΙΑΘΑΝ · Δημιουργός εφαρμογών
// Πρότυπο «Σενάριο σε στάδια» (public/protypa/story-deck.html, πηγές στο protypa-src/story-deck).
// Μοντέλο δεδομένων, έλεγχοι, φόρμες επεξεργασίας και εισαγωγή/εξαγωγή xlsx (ένα φύλλο ανά είδος).
//
// Δεδομένα:
//   { template:'story-deck', title, eyebrow, subtitle, heading, tag, credits, year,
//     story:{ kicker, title, lead, roles:[{name,desc}], sign, start, plan:[{n,title,text}], how:[], noteKicker, noteTitle, noteText },
//     final:{ endTitle, endText, mast, sub, byL, byR, lead, a:{kicker,title,body,sum,reveal,hide}, b:{kicker,title,body,sum}, pull,
//             checks:[{h,t}], nav, last, noteKicker, noteTitle, noteText, noteKw },
//     decks:[ στάδιο: { label, sh, group, type:'sort'|'slots'|'mcq', title, task, def, kw, ok, cols:[], extras, ps:[…] } ] }
//   Στοιχεία: διαλογή { src, t, c, e } · μετατροπή { fl, ft, tl, tt } · πολλαπλή { q, o:[], a, e:[] }
//            επιλογή πολλών { t, ok, e } (στάδιο: thlbl, thesis, need) · σειρά { t, tag } (στάδιο: thlbl, thesis, m0, m1, m2)
//   «Τελευταία πινελιά» (κάθε στάδιο): par με {{λέξη|εναλλακτική}}, parx (επιπλέον λέξεις «λέξη = γιατί όχι»), parTask.
//   Μετατροπή: πολλές σωστές σε ένα κενό με « / », π.χ. [είδος 1:έντυπα / ραδιοτηλεοπτικά].
//   εντοπισμός { t (μία περίοδος ανά γραμμή), k (σωστές: «2» ή «2, 5»), hl, lab, e, w } (στάδιο: look, noneLbl, m0, m1, m2)
//   χωρισμός { t (μία παράγραφος, μία περίοδος ανά γραμμή) } · θέση { t, ok (η παράγραφος που λείπει), e } (στάδιο: thlbl, m1)
//   ref:{title, body} κείμενο αναφοράς · στάδιο.ref = εμφανίζεται «Ξαναδιάβασε» στο στάδιο.
//   Προαιρετικά: hero:{name,icon,intro} (φούσκα ήρωα), στάδιο.bot (πριν), στάδιο.now (μετά τη λύση),
//   στάδιο.learn («Τι μάθαμε;» → κάρτα, τετράδιο, «Τι έμαθα» στο τέλος), final.fix:[{tag,q,bef,aft}] («Πριν / Τώρα»).
//   Μορφοποίηση κειμένων: **έντονα**, *πλάγια*, __υπογράμμιση__, ==επισήμανση==, {{κρυφή προσθήκη}} (στο άρθρο Α).
//   Μετατροπή: τα κενά γράφονται [ρόλος:σωστή απάντηση] ή [ρόλος:σωστή απάντηση|υπόδειξη].
import { useState } from 'react';

export const STORY_TYPES = [
  { t: 'sort', icon: '▤', label: 'Διαλογή σε στήλες', xl: 'Διαλογή' },
  { t: 'slots', icon: '⇄', label: 'Μετατροπή με τράπεζα λέξεων', xl: 'Μετατροπή' },
  { t: 'mcq', icon: '●', label: 'Πολλαπλή επιλογή', xl: 'Πολλαπλή' },
  { t: 'pick', icon: '☑', label: 'Επιλογή πολλών', xl: 'Επιλογή πολλών' },
  { t: 'order', icon: '⇣', label: 'Αλυσίδα σε σειρά', xl: 'Σειρά' },
  { t: 'click', icon: '☝', label: 'Εντοπισμός στο κείμενο', xl: 'Εντοπισμός' },
  { t: 'split', icon: '¶', label: 'Χωρισμός σε παραγράφους', xl: 'Χωρισμός' },
  { t: 'place', icon: '⤵', label: 'Θέση παραγράφου', xl: 'Θέση' },
];
export const storyTypeOf = (t) => STORY_TYPES.find((x) => x.t === t) || STORY_TYPES[0];
const LETTERS = ['Α', 'Β', 'Γ', 'Δ'];
const s = (v) => String(v == null ? '' : v);
const tr = (v) => s(v).trim();

// ── Μοντέλο ──
export function newStoryItem(type) {
  if (type === 'slots') return { fl: '', ft: '', tl: '', tt: '' };
  if (type === 'mcq') return { q: '', o: ['', '', ''], a: 0, e: ['', '', ''] };
  if (type === 'pick') return { t: '', ok: false, e: '' };
  if (type === 'order') return { t: '', tag: '' };
  if (type === 'click') return { t: '', k: '', hl: '', lab: '', e: '', w: '' };
  if (type === 'split') return { t: '' };
  if (type === 'place') return { t: '', ok: false, e: '' };
  return { src: '', t: '', c: 0, e: '' };
}
export function newStoryDeck(n, type = 'sort') {
  return { label: 'Στάδιο ' + n, sh: '', group: '', type, title: '', bot: '', now: '', learn: '', thlbl: '', thesis: '', need: '', m0: '', m1: '', m2: '', par: '', parx: '', parTask: '', look: '', noneLbl: '', ref: false, task: '', def: '', kw: '', ok: '', cols: type === 'sort' ? ['', ''] : [], extras: '', ps: [newStoryItem(type)] };
}
const STORY0 = () => ({ kicker: 'Η υπόθεση', title: '', lead: '', roles: [{ name: '', desc: '' }, { name: '', desc: '' }, { name: '', desc: '' }], sign: '', start: 'Ξεκινάμε →', plan: [], how: [], noteKicker: 'Νέα αποστολή', noteTitle: '', noteText: '' });
const FINAL0 = () => ({ endTitle: '', endText: '', mast: '', sub: '', byL: '', byR: '', lead: '', a: { kicker: '', title: '', body: '', sum: '', reveal: '', hide: '' }, b: { kicker: '', title: '', body: '', sum: '' }, pull: '', checks: [], fix: [], nav: 'Ολοκληρώθηκε', last: 'Τέλος →', noteKicker: 'Ολοκληρώθηκε', noteTitle: 'Μπράβο!', noteText: '', noteKw: '' });
export function newStory(credits) {
  return { v: 1, template: 'story-deck', title: '', eyebrow: '', subtitle: '', heading: '', tag: '', credits: credits || '', year: new Date().getFullYear(), hero: { name: '', icon: '🤖', intro: '' }, ref: { title: '', body: '' }, story: STORY0(), final: FINAL0(), decks: [newStoryDeck(1)] };
}
export const isStoryData = (d) => d && d.template === 'story-deck';
function normItem(x, type) {
  const b = newStoryItem(type); const o = { ...b, ...(x || {}) };
  if (type === 'mcq') { o.o = Array.isArray(o.o) && o.o.length ? o.o.map(s) : b.o; o.e = o.o.map((_, i) => s((x && x.e || [])[i])); o.a = Math.max(0, Math.min(o.o.length - 1, +o.a || 0)); }
  if (type === 'sort') o.c = Math.max(0, +o.c || 0);
  if (type === 'place') o.ok = o.ok === true || /^(1|ναι|ν|x|✓|true)/i.test(s(o.ok).trim());
  if (type === 'pick') o.ok = o.ok === true || o.ok === 1 || /^(1|ναι|ν|σωστ|x|✓|true)/i.test(s(o.ok).trim());
  return o;
}
export function normalizeStory(d) {
  const out = { ...newStory(''), ...d, story: { ...STORY0(), ...(d.story || {}) }, final: { ...FINAL0(), ...(d.final || {}) } };
  out.final.a = { ...FINAL0().a, ...(d.final && d.final.a || {}) }; out.final.b = { ...FINAL0().b, ...(d.final && d.final.b || {}) };
  ['roles', 'plan', 'how'].forEach((k) => { if (!Array.isArray(out.story[k])) out.story[k] = STORY0()[k]; });
  if (!Array.isArray(out.final.checks)) out.final.checks = [];
  if (!Array.isArray(out.final.fix)) out.final.fix = [];
  out.hero = { name: '', icon: '🤖', intro: '', ...(d.hero || {}) };
  out.ref = { title: '', body: '', ...(d.ref || {}) };
  out.decks = (d.decks || []).map((dk, i) => {
    const type = STORY_TYPES.some((t) => t.t === dk.type) ? dk.type : 'sort';
    const o = { ...newStoryDeck(i + 1, type), ...dk, type }; o.ref = dk.ref === true || /^(1|ναι|ν|x|✓|true)/i.test(s(dk.ref).trim());
    o.cols = Array.isArray(o.cols) ? o.cols.map(s) : []; if (type === 'sort') while (o.cols.length < 2) o.cols.push('');
    o.ps = (Array.isArray(dk.ps) && dk.ps.length ? dk.ps : [newStoryItem(type)]).map((x) => normItem(x, type));
    return o;
  });
  if (!out.decks.length) out.decks = [newStoryDeck(1)];
  return out;
}
export const storyGroups = (data) => { const g = []; (data.decks || []).forEach((dk) => { const n = tr(dk.group); if (n && !g.includes(n)) g.push(n); }); return g; };

// ── Κενά της μετατροπής ──
const SLOT_RE = /\[([^\]:|]+):([^\]|]+)(?:\|([^\]]*))?\]/g;
export const slotsOf = (tt) => { const out = []; s(tt).replace(SLOT_RE, (_, ph, ans, hint) => { out.push({ ph: ph.trim(), ans: ans.trim(), hint: tr(hint) }); return ''; }); return out; };
export const extrasOf = (txt) => s(txt).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(.+?)\s*(?:=|→)\s*(.+)$/); return m ? { w: m[1].trim(), why: m[2].trim() } : { w: l, why: '' }; });

// ── Ετικέτες και έλεγχοι ──
const plain = (t) => s(t).replace(/\*\*|__|==|\{\{|\}\}|\*/g, '');
export function storyItemLabel(x, type) {
  if (type === 'slots') return plain(x.ft) || plain(x.tt).replace(SLOT_RE, '[$2]');
  if (type === 'mcq') return plain(x.q);
  if (type === 'pick') return (x.ok ? '✓ ' : '') + plain(x.t);
  if (type === 'order') return (tr(x.tag) ? tr(x.tag) + ' · ' : '') + plain(x.t);
  if (type === 'click' || type === 'split') return plain(x.t).split(/\r?\n/).find((l) => l.trim()) || '';
  if (type === 'place') return (x.ok ? '★ ' : '') + plain(x.t);
  return (tr(x.src) ? tr(x.src) + ' · ' : '') + plain(x.t);
}
export function problemsOfStoryItem(x, dk) {
  const p = []; const type = dk ? dk.type : 'sort';
  if (type === 'sort') {
    if (!tr(x.t)) p.push('Λείπει το κείμενο της κάρτας.');
    const n = (dk.cols || []).filter((c) => tr(c)).length;
    if ((+x.c || 0) >= Math.max(n, 2)) p.push('Η σωστή στήλη δεν υπάρχει πια — διάλεξε στήλη.');
  } else if (type === 'slots') {
    if (!slotsOf(x.tt).length) p.push('Η μετατροπή δεν έχει κενό: γράψε τα κομμάτια ως [ρόλος:σωστή απάντηση].');
    if (tr(x.ft) && !tr(x.fl)) p.push('Λείπει η ετικέτα της αρχικής πρότασης (π.χ. «Ενεργητική»).');
  } else if (type === 'pick' || type === 'order' || type === 'split' || type === 'place') {
    if (!tr(x.t)) p.push('Λείπει το κείμενο.');
  } else if (type === 'click') {
    const L = s(x.t).split(/\r?\n/).filter((l) => l.trim()).length; const k = s(x.k).split(/[^0-9]+/).filter(Boolean).map(Number);
    if (!L) p.push('Λείπει το κείμενο (μία περίοδος ανά γραμμή).');
    if (k.some((n) => n < 1 || n > L)) p.push(`Οι σωστές περίοδοι πρέπει να είναι από 1 ως ${L}.`);
    if (!k.length && !tr(dk.noneLbl)) p.push('Δεν ορίστηκε σωστή περίοδος (ή κουμπί «καμία» στη φόρμα του σταδίου).');
  } else {
    if (!tr(x.q)) p.push('Λείπει η ερώτηση / το απόσπασμα.');
    const o = (x.o || []).map(tr);
    if (o.filter(Boolean).length < 2) p.push('Χρειάζονται τουλάχιστον 2 επιλογές.');
    if (!o[+x.a || 0]) p.push('Η σωστή επιλογή είναι κενή.');
  }
  return p;
}
export function problemsOfStoryDeck(dk) {
  const p = [];
  if (!tr(dk.label)) p.push('Λείπει το όνομα του σταδίου.');
  if (!tr(dk.task)) p.push('Λείπει η εντολή του σταδίου.');
  if (dk.type === 'sort' && (dk.cols || []).filter((c) => tr(c)).length < 2) p.push('Η διαλογή χρειάζεται τουλάχιστον 2 στήλες με όνομα.');
  if (dk.type === 'pick') { const ok = (dk.ps || []).filter((x) => tr(x.t) && x.ok).length; if (!ok) p.push('Σημείωσε τουλάχιστον μία επιλογή ως σωστή.'); else if (+dk.need > ok) p.push(`Ζητάς ${dk.need} σωστές, αλλά σωστές είναι ${ok}.`); }
  if (dk.type === 'order' && (dk.ps || []).filter((x) => tr(x.t)).length < 2) p.push('Η αλυσίδα χρειάζεται τουλάχιστον 2 κρίκους.');
  if (dk.type === 'split' && (dk.ps || []).filter((x) => tr(x.t)).length < 2) p.push('Ο χωρισμός χρειάζεται τουλάχιστον 2 παραγράφους.');
  if (dk.type === 'place') { const ps = (dk.ps || []).filter((x) => tr(x.t)); const n = ps.filter((x) => x.ok).length; if (ps.length < 2) p.push('Χρειάζονται τουλάχιστον 2 παράγραφοι.'); if (n !== 1) p.push('Σημείωσε ακριβώς μία παράγραφο ως «αυτή που λείπει».'); }
  if (tr(dk.par) && !/\{\{[^}]+\}\}/.test(dk.par)) p.push('Η «Τελευταία πινελιά» δεν έχει κενό: γράψε τις λέξεις ως {{λέξη}} ή {{λέξη|εναλλακτική}}.');
  return p;
}

// ═══════════════════════════ xlsx ═══════════════════════════
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
let xlP = null;
const loadX = () => xlP || (xlP = new Promise((res, rej) => {
  if (window.XLSX) return res(window.XLSX);
  const sc = document.createElement('script'); sc.src = XLSX_URL; sc.async = true;
  sc.onload = () => (window.XLSX ? res(window.XLSX) : rej(new Error('no XLSX')));
  sc.onerror = () => { xlP = null; rej(new Error('Δεν φορτώθηκε η βιβλιοθήκη Excel (ελέγξτε τη σύνδεση).')); };
  document.head.appendChild(sc);
}));
// Πεδία των φύλλων «Ρυθμίσεις» και «Εφημερίδα» (Πεδίο | Τιμή)
const roleF = [1, 2, 3, 4].flatMap((i) => [[`Πρόσωπο ${i}: όνομα`, `story.roles.${i - 1}.name`], [`Πρόσωπο ${i}: περιγραφή`, `story.roles.${i - 1}.desc`]]);
const SET_F = [
  ['Τίτλος εφαρμογής', 'title'], ['Επικεφαλίδα (μικρά γράμματα)', 'eyebrow'], ['Θέμα', 'subtitle'],
  ['Δημιουργός', 'credits'], ['Έτος', 'year'],
  ['Εισαγωγή: ετικέτα', 'story.kicker'], ['Εισαγωγή: τίτλος', 'story.title'], ['Εισαγωγή: κείμενο', 'story.lead'],
  ...roleF,
  ['Υπογραφή εντολών', 'story.sign'], ['Κουμπί έναρξης', 'story.start'],
  ['Πώς δουλεύεις 1', 'story.how.0'], ['Πώς δουλεύεις 2', 'story.how.1'], ['Πώς δουλεύεις 3', 'story.how.2'], ['Πώς δουλεύεις 4', 'story.how.3'], ['Πώς δουλεύεις 5', 'story.how.4'], ['Πώς δουλεύεις 6', 'story.how.5'],
  ['Κείμενο αναφοράς: τίτλος', 'ref.title'], ['Κείμενο αναφοράς: κείμενο', 'ref.body'],
  ['Ήρωας: όνομα', 'hero.name'], ['Ήρωας: εικονίδιο', 'hero.icon'], ['Εισαγωγή: φούσκα ήρωα', 'hero.intro'],
  ['Βοηθός εισαγωγής: ετικέτα', 'story.noteKicker'], ['Βοηθός εισαγωγής: τίτλος', 'story.noteTitle'], ['Βοηθός εισαγωγής: κείμενο', 'story.noteText'],
];
const checkF = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => [[`Συμπέρασμα ${i}: τίτλος`, `final.checks.${i - 1}.h`], [`Συμπέρασμα ${i}: κείμενο`, `final.checks.${i - 1}.t`]]);
const FIN_F = [
  ['Τελικό βήμα στον χάρτη: τίτλος', 'final.endTitle'], ['Τελικό βήμα στον χάρτη: κείμενο', 'final.endText'],
  ['Όνομα εφημερίδας / τελικής σελίδας', 'final.mast'], ['Υπότιτλος', 'final.sub'], ['Γραμμή: αριστερά', 'final.byL'], ['Γραμμή: δεξιά', 'final.byR'],
  ['Εισαγωγικό κείμενο', 'final.lead'],
  ['Άρθρο Α: ετικέτα', 'final.a.kicker'], ['Άρθρο Α: τίτλος', 'final.a.title'], ['Άρθρο Α: κείμενο', 'final.a.body'], ['Άρθρο Α: σχόλιο', 'final.a.sum'],
  ['Άρθρο Α: κουμπί «δείξε»', 'final.a.reveal'], ['Άρθρο Α: κουμπί «κρύψε»', 'final.a.hide'],
  ['Άρθρο Β: ετικέτα', 'final.b.kicker'], ['Άρθρο Β: τίτλος', 'final.b.title'], ['Άρθρο Β: κείμενο', 'final.b.body'], ['Άρθρο Β: σχόλιο', 'final.b.sum'],
  ['Απόφθεγμα', 'final.pull'], ...checkF,
  ['Κουμπί τελευταίου σταδίου', 'final.last'], ['Μήνυμα κάτω μπάρας στο τέλος', 'final.nav'],
  ['Βοηθός τέλους: ετικέτα', 'final.noteKicker'], ['Βοηθός τέλους: τίτλος', 'final.noteTitle'], ['Βοηθός τέλους: κείμενο', 'final.noteText'], ['Βοηθός τέλους: θυμήσου', 'final.noteKw'],
];
const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
function setP(o, p, v) { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach((k, i) => { const nk = ks[i + 1]; if (a[k] == null) a[k] = /^\d+$/.test(nk) ? [] : {}; a = a[k]; }); a[ks[ks.length - 1]] = v; }
const H_ST = ['Α/Α', 'Είδος', 'Όνομα σταδίου', 'Σύντομη ετικέτα', 'Ομάδα θεωρίας', 'Τίτλος', 'Εντολή', 'Θεωρία', 'Θυμήσου', 'Μήνυμα επιτυχίας', 'Στήλες (διαλογή, χωρισμένες με |)', 'Επιπλέον κομμάτια (μετατροπή)', 'Φούσκα ήρωα', 'Τι μάθαμε', 'Φούσκα ήρωα μετά τη λύση',
  'Πλαίσιο: ετικέτα', 'Πλαίσιο: κείμενο', 'Πόσες σωστές (επιλογή πολλών)', 'Μήνυμα λάθους', 'Μήνυμα λάθους 2', 'Μήνυμα μετά από σωστό',
  'Πινελιά: οδηγία', 'Πινελιά: παράγραφος με {{λέξη}}', 'Πινελιά: επιπλέον λέξεις', 'Εντοπισμός: εμφάνιση', 'Εντοπισμός: κουμπί «καμία»', 'Κείμενο αναφοράς (Ναι)'];
const H_SO = ['Στάδιο', 'Πηγή', 'Κείμενο κάρτας', 'Σωστή στήλη', 'Εξήγηση'];
const H_SL = ['Στάδιο', 'Ετικέτα αρχικής', 'Αρχική πρόταση', 'Ετικέτα μετατροπής', 'Μετατροπή με [ρόλος:απάντηση]'];
const H_PK = ['Στάδιο', 'Επιλογή', 'Σωστή (Ναι/Όχι)', 'Σχόλιο αν επιλεγεί λάθος'];
const H_OR = ['Στάδιο', 'Κρίκος (με τη σωστή σειρά)', 'Ετικέτα'];
const H_CL = ['Στάδιο', 'Κείμενο (μία περίοδος ανά γραμμή)', 'Σωστές περίοδοι (αριθμοί)', 'Τονισμένη περίοδος', 'Ετικέτα μετά τη λύση', 'Μήνυμα σωστού', 'Μήνυμα λάθους'];
const H_SP = ['Στάδιο', 'Παράγραφος (μία περίοδος ανά γραμμή)'];
const H_PL = ['Στάδιο', 'Παράγραφος (με τη σωστή σειρά)', 'Λείπει (Ναι/Όχι)', 'Γιατί όχι πριν από αυτήν'];
const H_MC = ['Στάδιο', 'Ερώτηση', 'Επιλογή Α', 'Επιλογή Β', 'Επιλογή Γ', 'Επιλογή Δ', 'Σωστή', 'Σχόλιο Α', 'Σχόλιο Β', 'Σχόλιο Γ', 'Σχόλιο Δ'];
const GUIDE = [
  ['Πρότυπο «Σενάριο σε στάδια» · ΛΕΒΙΑΘΑΝ'],
  [''],
  ['Φύλλο', 'Τι περιέχει'],
  ['Ρυθμίσεις', 'Τίτλοι, δημιουργός, εισαγωγή (υπόθεση, πρόσωπα, υπογραφή). Στήλη «Πεδίο» μένει ως έχει, γράφετε στη στήλη «Τιμή».'],
  ['Στάδια', 'Μία γραμμή ανά στάδιο, με τη σειρά. Είδος: Διαλογή, Μετατροπή ή Πολλαπλή. Η «Ομάδα θεωρίας» ομαδοποιεί στάδια (ίδιο όνομα = ίδια ομάδα).'],
  ['Χάρτης', 'Προαιρετικό: ο χάρτης σταδίων της εισαγωγής. Αν μείνει κενό, φτιάχνεται αυτόματα από τις ομάδες θεωρίας.'],
  ['Διαλογή', 'Μία γραμμή ανά κάρτα. «Στάδιο» = ο Α/Α του σταδίου. «Σωστή στήλη» = το όνομα της στήλης (ή ο αριθμός της).'],
  ['Μετατροπή', 'Μία γραμμή ανά πρόταση. Τα κενά: [ρόλος:σωστή απάντηση] ή [ρόλος:σωστή απάντηση|υπόδειξη όταν γίνει λάθος].'],
  ['', 'Παράδειγμα: [υποκείμενο:Ο πλάτανος] [ρήμα:κόπηκε|Ίδιος χρόνος με το «έκοψε».] [ποιητικό αίτιο:από το συνεργείο].'],
  ['', 'Τα κομμάτια που περισσεύουν γράφονται στο φύλλο «Στάδια», στήλη «Επιπλέον κομμάτια», ένα ανά γραμμή: κομμάτι = εξήγηση.'],
  ['Πριν-Τώρα', 'Προαιρετικό: ζεύγη «Πριν / Τώρα» στην τελική σελίδα (π.χ. τι έλεγε ο ήρωας πριν και τι λέει τώρα).'],
  ['Πολλαπλή', 'Μία γραμμή ανά ερώτηση. 2–4 επιλογές· «Σωστή» = Α, Β, Γ ή Δ· προαιρετικό σχόλιο για κάθε επιλογή.'],
  ['', 'Μετατροπή: ένα κενό με πολλές σωστές απαντήσεις γράφεται με « / », π.χ. [είδος 1:έντυπα / ραδιοτηλεοπτικά / διαδικτυακά].'],
  ['Επιλογή πολλών', 'Μία γραμμή ανά επιλογή. «Σωστή» = Ναι ή Όχι· σχόλιο για τις λάθος. Στο «Στάδια»: «Πλαίσιο» (π.χ. η θέση που υποστηρίζεται) και «Πόσες σωστές» (κενό = όσες είναι σωστές).'],
  ['Σειρά', 'Μία γραμμή ανά κρίκο, με τη σωστή σειρά· προαιρετική ετικέτα (π.χ. αίτιο, αποτέλεσμα). Ο μαθητής τους βλέπει ανακατεμένους. Στο «Στάδια»: «Πλαίσιο» και μηνύματα.'],
  ['Εντοπισμός', 'Μία γραμμή ανά παράγραφο· μέσα στο κελί μία περίοδος ανά γραμμή (Alt+Enter). «Σωστές περίοδοι» = οι αριθμοί τους (π.χ. 1 ή 2, 5). «Τονισμένη»: περίοδος που φαίνεται ήδη σημειωμένη. «Μήνυμα σωστού»: γενικό ή ανά περίοδο «5: εξήγηση».'],
  ['', 'Στο «Στάδια»: «Εντοπισμός: εμφάνιση» = Υπογράμμιση ή Σβήσιμο· «κουμπί «καμία»» π.χ. Χωρίς κατακλείδα (σωστό όταν η παράγραφος δεν έχει σωστή περίοδο).'],
  ['Χωρισμός', 'Μία γραμμή ανά παράγραφο, με τη σωστή σειρά· μέσα στο κελί μία περίοδος ανά γραμμή. Ο μαθητής βλέπει όλο το κείμενο ενιαίο και πατά τα σημεία όπου αλλάζει παράγραφος.'],
  ['Θέση', 'Οι παράγραφοι με τη σωστή σειρά· σε μία «Λείπει» = Ναι. «Γιατί όχι πριν από αυτήν»: το μήνυμα αν ο μαθητής τη βάλει ακριβώς πριν από αυτή την παράγραφο. Για το τέλος: «Μήνυμα λάθους 2» στο «Στάδια».'],
  ['Κείμενο αναφοράς', 'Στις «Ρυθμίσεις» (τίτλος και κείμενο)· στο «Στάδια», «Κείμενο αναφοράς (Ναι)» = εμφανίζεται «📰 Ξαναδιάβασε» σε αυτό το στάδιο.'],
  ['Τελευταία πινελιά', 'Προαιρετικό σε κάθε στάδιο (φύλλο «Στάδια»): μετά τη λύση ο μαθητής συμπληρώνει λέξεις σε έτοιμη παράγραφο. Τα κενά: {{λέξη}} ή {{λέξη|εναλλακτική}}. «Επιπλέον λέξεις»: μία ανά γραμμή, λέξη = γιατί όχι.'],
  ['Εφημερίδα', 'Η τελική σελίδα: δύο κείμενα δίπλα δίπλα, απόφθεγμα, συμπεράσματα. Όσα μείνουν κενά δεν εμφανίζονται.'],
  [''],
  ['Ήρωας', 'Προαιρετικό: όνομα και εικονίδιο στις «Ρυθμίσεις»· η «Φούσκα ήρωα» (φύλλο «Στάδια») εμφανίζεται ως συννεφάκι πάνω από την εντολή.'],
  ['', 'Η «Φούσκα ήρωα μετά τη λύση» αντικαθιστά τη φούσκα όταν λυθεί το στάδιο και εμφανίζεται στην κάρτα «Τι μάθαμε;» (ο ήρωας λέει τι κατάλαβε).'],
  ['Τι μάθαμε', 'Προαιρετικό (φύλλο «Στάδια»): ένα σύντομο συμπέρασμα ανά στάδιο. Μόλις λυθεί το στάδιο ανοίγει κάρτα που το γράφει «με το χέρι», μπαίνει στο τετράδιο 📓 και στη λίστα «Τι έμαθα» της τελικής σελίδας.'],
  ['Μορφοποίηση', '**έντονα** · *πλάγια* · __υπογράμμιση__ · ==επισήμανση== · {{κρυφή προσθήκη}} (στο Άρθρο Α, εμφανίζεται με κουμπί) · κενή γραμμή = νέα παράγραφος.'],
];
const cell = (v) => (v == null ? '' : v);
export async function exportStoryXlsx(d0, fileName) {
  const X = await loadX();
  const d = normalizeStory(d0);
  const wb = X.utils.book_new();
  const add = (name, rows, widths) => { const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, ws, name); };
  add('Οδηγίες', GUIDE, [16, 120]);
  add('Ρυθμίσεις', [['Πεδίο', 'Τιμή'], ...SET_F.map(([l, p]) => [l, cell(getP(d, p))])], [36, 100]);
  add('Στάδια', [H_ST, ...d.decks.map((dk, i) => [i + 1, storyTypeOf(dk.type).xl, dk.label, dk.sh, dk.group, dk.title, dk.task, dk.def, dk.kw, dk.ok,
    dk.type === 'sort' ? (dk.cols || []).filter((c) => tr(c)).join(' | ') : '', dk.type === 'slots' ? dk.extras : '', dk.bot || '', dk.learn || '', dk.now || '',
    dk.thlbl || '', dk.thesis || '', dk.type === 'pick' ? cell(dk.need) : '', dk.m0 || '', dk.m1 || '', dk.m2 || '', dk.parTask || '', dk.par || '', dk.parx || '', dk.type === 'click' ? (dk.look === 'cut' ? 'Σβήσιμο' : 'Υπογράμμιση') : '', dk.noneLbl || '', dk.ref ? 'Ναι' : ''])], [6, 11, 26, 14, 26, 30, 60, 60, 50, 50, 40, 50, 60, 70, 60, 20, 50, 12, 40, 40, 30, 50, 80, 50, 14, 20, 12]);
  add('Χάρτης', [['Στάδια (π.χ. 1–3)', 'Τίτλος', 'Κείμενο'], ...(d.story.plan || []).map((p) => [p.n, p.title, p.text])], [16, 30, 70]);
  const so = [H_SO], sl = [H_SL], mc = [H_MC], pk = [H_PK], or = [H_OR], cl = [H_CL], sp = [H_SP], pl = [H_PL];
  d.decks.forEach((dk, i) => dk.ps.forEach((x) => {
    if (dk.type === 'sort') so.push([i + 1, x.src, x.t, tr((dk.cols || [])[+x.c || 0]) || (+x.c || 0) + 1, x.e]);
    else if (dk.type === 'slots') sl.push([i + 1, x.fl, x.ft, x.tl, x.tt]);
    else if (dk.type === 'pick') pk.push([i + 1, x.t, x.ok ? 'Ναι' : 'Όχι', x.e]);
    else if (dk.type === 'order') or.push([i + 1, x.t, x.tag]);
    else if (dk.type === 'click') cl.push([i + 1, x.t, x.k, x.hl, x.lab, x.e, x.w]);
    else if (dk.type === 'split') sp.push([i + 1, x.t]);
    else if (dk.type === 'place') pl.push([i + 1, x.t, x.ok ? 'Ναι' : 'Όχι', x.e]);
    else mc.push([i + 1, x.q, ...[0, 1, 2, 3].map((k) => cell((x.o || [])[k])), LETTERS[+x.a || 0], ...[0, 1, 2, 3].map((k) => cell((x.e || [])[k]))]);
  }));
  add('Διαλογή', so, [8, 30, 70, 26, 70]);
  add('Μετατροπή', sl, [8, 22, 50, 22, 90]);
  add('Πολλαπλή', mc, [8, 60, 40, 40, 40, 40, 8, 50, 50, 50, 50]);
  add('Επιλογή πολλών', pk, [8, 70, 14, 70]);
  add('Σειρά', or, [8, 70, 20]);
  add('Εντοπισμός', cl, [8, 90, 14, 12, 20, 60, 60]);
  add('Χωρισμός', sp, [8, 100]);
  add('Θέση', pl, [8, 90, 12, 70]);
  add('Εφημερίδα', [['Πεδίο', 'Τιμή'], ...FIN_F.map(([l, p]) => [l, cell(getP(d, p))])], [36, 110]);
  add('Πριν-Τώρα', [['Ετικέτα', 'Φράση / περίσταση', 'Πριν', 'Τώρα'], ...(d.final.fix || []).map((f) => [f.tag, f.q, f.bef, f.aft])], [16, 40, 40, 40]);
  const name = (s(fileName || d.title || 'senario').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'senario') + '.xlsx';
  const blob = new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
const nk = (v) => s(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-zα-ω0-9]+/g, '');
export async function importStoryXlsx(file, credits) {
  const X = await loadX();
  const wb = X.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = (name) => { const k = wb.SheetNames.find((n) => nk(n) === nk(name)); return k ? X.utils.sheet_to_json(wb.Sheets[k], { header: 1, defval: '', raw: false }) : null; };
  const warnings = [];
  const d = newStory(credits); d.decks = [];
  const kv = (rows, F) => { if (!rows) return; const map = new Map(F.map(([l, p]) => [nk(l), p])); rows.slice(1).forEach((r) => { const p = map.get(nk(r[0])); if (p) setP(d, p, s(r[1])); }); };
  const st = sheet('Ρυθμίσεις'); if (!st) warnings.push('Δεν βρέθηκε το φύλλο «Ρυθμίσεις».'); kv(st, SET_F);
  kv(sheet('Εφημερίδα'), FIN_F);
  d.year = +d.year || new Date().getFullYear();
  d.story.roles = (d.story.roles || []).filter(Boolean).map((r) => ({ name: s(r.name), desc: s(r.desc) })).filter((r) => tr(r.name) || tr(r.desc));
  d.story.how = (d.story.how || []).map(s).filter((x) => tr(x));
  d.final.checks = (d.final.checks || []).filter(Boolean).map((c) => ({ h: s(c.h), t: s(c.t) })).filter((c) => tr(c.h) || tr(c.t));
  const pt = sheet('Πριν-Τώρα'); if (pt) d.final.fix = pt.slice(1).filter((r) => r.some((v) => tr(v))).map((r) => ({ tag: s(r[0]), q: s(r[1]), bef: s(r[2]), aft: s(r[3]) }));
  const plan = sheet('Χάρτης'); if (plan) d.story.plan = plan.slice(1).filter((r) => tr(r[1]) || tr(r[2])).map((r) => ({ n: s(r[0]), title: s(r[1]), text: s(r[2]) }));
  const hdr = (rows, H) => { const h = (rows && rows[0] || []).map(nk); return (name) => { const i = h.indexOf(nk(name)); return i; }; };
  const stg = sheet('Στάδια');
  if (!stg) throw new Error('Δεν βρέθηκε το φύλλο «Στάδια».');
  const ci = hdr(stg); const g = (r, name, fb) => { const i = ci(name); return s(i >= 0 ? r[i] : r[fb]); };
  const byNo = new Map();
  stg.slice(1).forEach((r, ri) => {
    if (!r.some((v) => tr(v))) return;
    const t = nk(g(r, 'Είδος', 1)); const type = t.startsWith('μετατ') ? 'slots' : t.startsWith('πολλ') ? 'mcq' : t.startsWith('διαλ') ? 'sort' : t.startsWith('επιλογ') ? 'pick' : (t.startsWith('σειρ') || t.startsWith('αλυσ')) ? 'order' : t.startsWith('εντοπ') ? 'click' : t.startsWith('χωρισ') ? 'split' : t.startsWith('θεσ') ? 'place' : '';
    if (!type) { warnings.push(`Στάδια, γραμμή ${ri + 2}: άγνωστο είδος «${g(r, 'Είδος', 1)}» — ορίστηκε «Διαλογή».`); }
    const dk = newStoryDeck(d.decks.length + 1, type || 'sort'); dk.ps = [];
    Object.assign(dk, { label: g(r, 'Όνομα σταδίου', 2), sh: g(r, 'Σύντομη ετικέτα', 3), group: g(r, 'Ομάδα θεωρίας', 4), title: g(r, 'Τίτλος', 5), task: g(r, 'Εντολή', 6), def: g(r, 'Θεωρία', 7), kw: g(r, 'Θυμήσου', 8), ok: g(r, 'Μήνυμα επιτυχίας', 9) });
    if (dk.type === 'sort') { dk.cols = g(r, 'Στήλες (διαλογή, χωρισμένες με |)', 10).split('|').map((x) => x.trim()).filter(Boolean); while (dk.cols.length < 2) dk.cols.push(''); }
    if (dk.type === 'slots') dk.extras = g(r, 'Επιπλέον κομμάτια (μετατροπή)', 11);
    { const H = (stg[0] || []).map(nk), bi = H.indexOf(nk('Φούσκα ήρωα')), ni = H.indexOf(nk('Φούσκα ήρωα μετά τη λύση')), li = H.indexOf(nk('Τι μάθαμε'));
      if (bi >= 0) dk.bot = s(r[bi]); if (ni >= 0) dk.now = s(r[ni]); if (li >= 0) dk.learn = s(r[li]);
      const opt = (name, key) => { const i = H.indexOf(nk(name)); if (i >= 0) dk[key] = s(r[i]); };
      opt('Πλαίσιο: ετικέτα', 'thlbl'); opt('Πλαίσιο: κείμενο', 'thesis'); opt('Πόσες σωστές (επιλογή πολλών)', 'need'); opt('Σειρά: όχι το πρώτο', 'm0'); opt('Σειρά: όχι το επόμενο', 'm1'); opt('Σειρά: σωστό', 'm2'); opt('Μήνυμα λάθους', 'm0'); opt('Μήνυμα λάθους 2', 'm1'); opt('Μήνυμα μετά από σωστό', 'm2');
      opt('Εντοπισμός: κουμπί «καμία»', 'noneLbl'); { const i = H.indexOf(nk('Εντοπισμός: εμφάνιση')); if (i >= 0) dk.look = /^σβ/i.test(nk(r[i])) ? 'cut' : ''; } { const i = H.indexOf(nk('Κείμενο αναφοράς (Ναι)')); if (i >= 0) dk.ref = /^(ναι|ν|1|x|✓|true|yes)/i.test(tr(r[i])); }
      opt('Πινελιά: οδηγία', 'parTask'); opt('Πινελιά: παράγραφος με {{λέξη}}', 'par'); opt('Πινελιά: επιπλέον λέξεις', 'parx'); }
    byNo.set(tr(g(r, 'Α/Α', 0)) || String(d.decks.length + 1), dk); d.decks.push(dk);
  });
  const target = (no, kind, line) => { const dk = byNo.get(tr(no)) || (/^\d+$/.test(tr(no)) ? d.decks[+tr(no) - 1] : null); if (!dk) { warnings.push(`${kind}, γραμμή ${line}: δεν υπάρχει στάδιο «${no}».`); return null; }
    const want = kind === 'Διαλογή' ? 'sort' : kind === 'Μετατροπή' ? 'slots' : kind === 'Επιλογή πολλών' ? 'pick' : kind === 'Σειρά' ? 'order' : kind === 'Εντοπισμός' ? 'click' : kind === 'Χωρισμός' ? 'split' : kind === 'Θέση' ? 'place' : 'mcq';
    if (dk.type !== want) { warnings.push(`${kind}, γραμμή ${line}: το στάδιο ${no} είναι «${storyTypeOf(dk.type).xl}» — η γραμμή παραλείφθηκε.`); return null; } return dk; };
  const so = sheet('Διαλογή'); if (so) { const c = hdr(so); so.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Διαλογή', ri + 2); if (!dk) return;
    const col = tr(gv('Σωστή στήλη', 3)); let ci2 = dk.cols.findIndex((x) => nk(x) === nk(col)); if (ci2 < 0 && /^\d+$/.test(col)) ci2 = +col - 1;
    if (ci2 < 0 || ci2 >= dk.cols.length) { warnings.push(`Διαλογή, γραμμή ${ri + 2}: η στήλη «${col}» δεν υπάρχει στο στάδιο — ορίστηκε η πρώτη.`); ci2 = 0; }
    dk.ps.push({ src: gv('Πηγή', 1), t: gv('Κείμενο κάρτας', 2), c: ci2, e: gv('Εξήγηση', 4) }); }); }
  const sl = sheet('Μετατροπή'); if (sl) { const c = hdr(sl); sl.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Μετατροπή', ri + 2); if (!dk) return;
    const x = { fl: gv('Ετικέτα αρχικής', 1), ft: gv('Αρχική πρόταση', 2), tl: gv('Ετικέτα μετατροπής', 3), tt: gv('Μετατροπή με [ρόλος:απάντηση]', 4) };
    if (!slotsOf(x.tt).length) warnings.push(`Μετατροπή, γραμμή ${ri + 2}: δεν βρέθηκε κενό [ρόλος:απάντηση].`); dk.ps.push(x); }); }
  const mc = sheet('Πολλαπλή'); if (mc) { const c = hdr(mc); mc.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Πολλαπλή', ri + 2); if (!dk) return;
    let o = LETTERS.map((L, k) => gv('Επιλογή ' + L, 2 + k)); let e = LETTERS.map((L, k) => gv('Σχόλιο ' + L, 7 + k));
    while (o.length > 2 && !tr(o[o.length - 1])) { o.pop(); e.pop(); }
    const sv = tr(gv('Σωστή', 6)); let a = LETTERS.findIndex((L) => nk(L) === nk(sv)); if (a < 0 && /^\d+$/.test(sv)) a = +sv - 1; if (a < 0 || a >= o.length) { warnings.push(`Πολλαπλή, γραμμή ${ri + 2}: δεν βρέθηκε η σωστή επιλογή — ορίστηκε η Α.`); a = 0; }
    dk.ps.push({ q: gv('Ερώτηση', 1), o, a, e }); }); }
  const pk = sheet('Επιλογή πολλών'); if (pk) { const c = hdr(pk); pk.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Επιλογή πολλών', ri + 2); if (!dk) return;
    dk.ps.push({ t: gv('Επιλογή', 1), ok: /^(ναι|ν|σωστ|1|x|✓|true|yes)/i.test(tr(gv('Σωστή (Ναι/Όχι)', 2))), e: gv('Σχόλιο αν επιλεγεί λάθος', 3) }); }); }
  const or = sheet('Σειρά'); if (or) { const c = hdr(or); or.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Σειρά', ri + 2); if (!dk) return;
    dk.ps.push({ t: gv('Κρίκος (με τη σωστή σειρά)', 1), tag: gv('Ετικέτα', 2) }); }); }
  const cl = sheet('Εντοπισμός'); if (cl) { const c = hdr(cl); cl.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Εντοπισμός', ri + 2); if (!dk) return;
    dk.ps.push({ t: gv('Κείμενο (μία περίοδος ανά γραμμή)', 1), k: gv('Σωστές περίοδοι (αριθμοί)', 2), hl: gv('Τονισμένη περίοδος', 3), lab: gv('Ετικέτα μετά τη λύση', 4), e: gv('Μήνυμα σωστού', 5), w: gv('Μήνυμα λάθους', 6) }); }); }
  const spx = sheet('Χωρισμός'); if (spx) { const c = hdr(spx); spx.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Χωρισμός', ri + 2); if (!dk) return;
    dk.ps.push({ t: gv('Παράγραφος (μία περίοδος ανά γραμμή)', 1) }); }); }
  const pl = sheet('Θέση'); if (pl) { const c = hdr(pl); pl.slice(1).forEach((r, ri) => { if (!r.some((v) => tr(v))) return; const gv = (n, fb) => s(c(n) >= 0 ? r[c(n)] : r[fb]); const dk = target(gv('Στάδιο', 0), 'Θέση', ri + 2); if (!dk) return;
    dk.ps.push({ t: gv('Παράγραφος (με τη σωστή σειρά)', 1), ok: /^(ναι|ν|1|x|✓|true|yes)/i.test(tr(gv('Λείπει (Ναι/Όχι)', 2))), e: gv('Γιατί όχι πριν από αυτήν', 3) }); }); }
  d.decks.forEach((dk, i) => { if (dk.type === 'pick' && tr(dk.need) && !/^\d+$/.test(tr(dk.need))) { warnings.push(`Στάδιο ${i + 1}: «Πόσες σωστές» πρέπει να είναι αριθμός — αγνοήθηκε.`); dk.need = ''; } });
  d.decks.forEach((dk, i) => { if (!dk.ps.length) { warnings.push(`Το στάδιο ${i + 1} («${dk.label}») δεν έχει στοιχεία.`); dk.ps = [newStoryItem(dk.type)]; } });
  if (!d.decks.length) { warnings.push('Δεν βρέθηκαν στάδια.'); d.decks = [newStoryDeck(1)]; }
  if (!tr(d.title)) d.title = s(file.name || '').replace(/\.(xlsx|xls|ods)$/i, '');
  const n = d.decks.reduce((a, dk) => a + dk.ps.length, 0);
  return { data: normalizeStory(d), n, warnings };
}

// ═══════════════════════════ Φόρμες ═══════════════════════════
const FMT_HINT = 'Μορφοποίηση: **έντονα**, *πλάγια*, __υπογράμμιση__. Νέα γραμμή με Enter.';
function TA({ ui, value, onChange, rows = 3, placeholder, serif }) {
  return <textarea style={{ ...ui.S.input, minHeight: rows * 24 + 16, ...(serif ? { fontFamily: 'Literata,serif', fontSize: 15, lineHeight: 1.55 } : {}) }} value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}
function IN({ ui, value, onChange, placeholder, style }) {
  return <input style={{ ...ui.S.input, ...(style || {}) }} value={value == null ? '' : value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}
function Probs({ ui, list }) {
  if (!list.length) return null;
  return <div style={{ background: 'rgba(196,74,61,.06)', borderLeft: `3px solid ${ui.C.bad}`, padding: '10px 14px', borderRadius: 6, fontSize: 13.5, color: ui.C.bad }}>{list.map((m, i) => <div key={i}>• {m}</div>)}</div>;
}

export function StoryGeneralForm({ data, upd, ui }) {
  const { Field, FormTitle } = ui; const set = (k) => (v) => upd((n) => { n[k] = v; });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow="Γενικά" title="Τίτλοι της εφαρμογής" />
      <Field label="Τίτλος εφαρμογής" hint="Στην κεφαλίδα· γίνεται και όνομα αρχείου στον ΛΕΒΙΑΘΑΝ."><IN ui={ui} value={data.title} onChange={set('title')} placeholder="π.χ. Ποιος έκοψε τον πλάτανο;" /></Field>
      <Field label="Επικεφαλίδα (μικρά κόκκινα γράμματα πάνω από τον τίτλο)"><IN ui={ui} value={data.eyebrow} onChange={set('eyebrow')} placeholder="π.χ. Η Φωνή του Σχολείου" /></Field>
      <Field label="Θέμα" hint="Δίπλα στην επικεφαλίδα, σε υπολογιστή και πίνακα."><IN ui={ui} value={data.subtitle} onChange={set('subtitle')} placeholder="π.χ. Ενεργητική και παθητική σύνταξη" /></Field>
      <Field label="Όνομα δημιουργού (προαιρετικό)" hint={`Κάτω μέρος: © ΛΕΒΙΑΘΑΝ ${data.year || new Date().getFullYear()} · όνομα`}><IN ui={ui} value={data.credits} onChange={set('credits')} placeholder="π.χ. Σπύρος Μητσέλος" /></Field>
      <div style={{ fontSize: 13, color: ui.C.muted, lineHeight: 1.55 }}>Η εισαγωγή (υπόθεση, πρόσωπα) και η τελική σελίδα συμπληρώνονται από τα κουμπιά «Εισαγωγή» και «Τελική σελίδα» αριστερά.</div>
    </div>
  );
}

export function StoryIntroForm({ data, upd, ui }) {
  const { Field, FormTitle, IconBtn, S, C } = ui; const st = data.story;
  const set = (k) => (v) => upd((n) => { n.story[k] = v; });
  const setRole = (i, k, v) => upd((n) => { n.story.roles[i] = { ...n.story.roles[i], [k]: v }; });
  const setPlan = (i, k, v) => upd((n) => { n.story.plan[i] = { ...n.story.plan[i], [k]: v }; });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow="Εισαγωγή" title="Η υπόθεση και τα πρόσωπα" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
        <Field label="Ετικέτα"><IN ui={ui} value={st.kicker} onChange={set('kicker')} placeholder="Η υπόθεση" /></Field>
        <Field label="Τίτλος"><IN ui={ui} value={st.title} onChange={set('title')} placeholder="π.χ. Ένα πρωί χωρίς σκιά" /></Field>
      </div>
      <Field label="Κείμενο της υπόθεσης" hint={FMT_HINT}><TA ui={ui} rows={5} serif value={st.lead} onChange={set('lead')} placeholder="Τι συνέβη; Ποιο είναι το «μυστήριο» που θα λύσει ο μαθητής;" /></Field>
      <div style={S.miniTitle}>Τα πρόσωπα (το πρώτο είναι ο μαθητής)</div>
      {st.roles.map((r, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <IN ui={ui} style={{ width: '32%' }} value={r.name} onChange={(v) => setRole(i, 'name', v)} placeholder={i === 0 ? 'π.χ. Εσύ · ρεπόρτερ' : 'όνομα / ρόλος'} />
          <IN ui={ui} style={{ flex: 1 }} value={r.desc} onChange={(v) => setRole(i, 'desc', v)} placeholder="τι κάνει" />
          <IconBtn title="Αφαίρεση" onClick={() => upd((n) => { n.story.roles.splice(i, 1); })}>✕</IconBtn>
        </div>
      ))}
      {st.roles.length < 4 && <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => upd((n) => { n.story.roles.push({ name: '', desc: '' }); })}>＋ Πρόσωπο</button>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Field label="Υπογραφή των εντολών" hint="Μπαίνει κάτω από κάθε εντολή: «— …»"><IN ui={ui} value={st.sign} onChange={set('sign')} placeholder="π.χ. Η αρχισυντάκτρια" /></Field>
        <Field label="Κουμπί έναρξης"><IN ui={ui} value={st.start} onChange={set('start')} placeholder="Ξεκινάμε →" /></Field>
      </div>
      <div style={S.miniTitle}>Χάρτης σταδίων (προαιρετικός)</div>
      <div style={{ fontSize: 12.5, color: C.muted, marginTop: -8 }}>Αν μείνει κενός, φτιάχνεται αυτόματα από τις «ομάδες θεωρίας» των σταδίων.</div>
      {st.plan.map((p, i) => (
        <div key={i} style={{ display: 'flex', gap: 8 }}>
          <IN ui={ui} style={{ width: 70 }} value={p.n} onChange={(v) => setPlan(i, 'n', v)} placeholder="1–3" />
          <IN ui={ui} style={{ width: '30%' }} value={p.title} onChange={(v) => setPlan(i, 'title', v)} placeholder="τίτλος" />
          <IN ui={ui} style={{ flex: 1 }} value={p.text} onChange={(v) => setPlan(i, 'text', v)} placeholder="τι γίνεται εδώ" />
          <IconBtn title="Αφαίρεση" onClick={() => upd((n) => { n.story.plan.splice(i, 1); })}>✕</IconBtn>
        </div>
      ))}
      <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => upd((n) => { n.story.plan.push({ n: '', title: '', text: '' }); })}>＋ Γραμμή χάρτη</button>
      <Field label="«Πώς δουλεύεις» — μία οδηγία ανά γραμμή (προαιρετικό)" hint="Αν μείνει κενό, μπαίνουν τρεις γενικές οδηγίες.">
        <TA ui={ui} rows={3} value={(st.how || []).join('\n')} onChange={(v) => upd((n) => { n.story.how = v.split('\n'); })} />
      </Field>
      <div style={S.miniTitle}>Κείμενο αναφοράς (προαιρετικό)</div>
      <div style={{ fontSize: 12.5, color: C.muted, marginTop: -8 }}>Ένα κείμενο (π.χ. το άρθρο) που ο μαθητής μπορεί να ξαναδιαβάσει: σε όποιο στάδιο το επιλέξετε, εμφανίζεται «📰 Ξαναδιάβασε».</div>
      <IN ui={ui} value={data.ref.title} onChange={(v) => upd((n) => { n.ref = { ...n.ref, title: v }; })} placeholder="τίτλος (π.χ. Ο φίλος μου, ο influencer)" />
      <TA ui={ui} rows={4} serif value={data.ref.body} onChange={(v) => upd((n) => { n.ref = { ...n.ref, body: v }; })} placeholder="κείμενο· κενή γραμμή = νέα παράγραφος" />
      <div style={S.miniTitle}>Ήρωας με φούσκα (προαιρετικό)</div>
      <div style={{ fontSize: 12.5, color: C.muted, marginTop: -8 }}>Ένα πρόσωπο που «μιλάει» σε συννεφάκι στην εισαγωγή και, αν γράψετε, σε κάθε στάδιο (φόρμα σταδίου: «Φούσκα ήρωα»).</div>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
        <IN ui={ui} value={data.hero.name} onChange={(v) => upd((n) => { n.hero = { ...n.hero, name: v }; })} placeholder="όνομα (π.χ. ΡΟΜΠΙ)" />
        <IN ui={ui} value={data.hero.icon} onChange={(v) => upd((n) => { n.hero = { ...n.hero, icon: v }; })} placeholder="εικονίδιο (π.χ. 🤖)" />
      </div>
      <TA ui={ui} rows={2} serif value={data.hero.intro} onChange={(v) => upd((n) => { n.hero = { ...n.hero, intro: v }; })} placeholder="τι λέει ο ήρωας στην εισαγωγή" />
      <div style={S.miniTitle}>Ο βοηθός στην εισαγωγή</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
        <IN ui={ui} value={st.noteKicker} onChange={set('noteKicker')} placeholder="Νέα αποστολή" />
        <IN ui={ui} value={st.noteTitle} onChange={set('noteTitle')} placeholder="π.χ. Ρεπόρτερ σε δράση" />
      </div>
      <TA ui={ui} rows={2} value={st.noteText} onChange={set('noteText')} placeholder="Σύντομο μήνυμα όταν ο μαθητής ανοίξει τον βοηθό στην εισαγωγή" />
    </div>
  );
}

export function StoryFinalForm({ data, upd, ui }) {
  const { Field, FormTitle, IconBtn, S, C } = ui; const f = data.final;
  const set = (k) => (v) => upd((n) => { n.final[k] = v; });
  const setA = (w, k) => (v) => upd((n) => { n.final[w] = { ...n.final[w], [k]: v }; });
  const art = (w, lbl) => (
    <div style={{ ...S.card, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={S.miniTitle}>{lbl}</div>
      <IN ui={ui} value={f[w].kicker} onChange={setA(w, 'kicker')} placeholder="ετικέτα (π.χ. Άρθρο Α · Από την ιστοσελίδα του Δήμου)" />
      <IN ui={ui} value={f[w].title} onChange={setA(w, 'title')} placeholder="τίτλος" />
      <TA ui={ui} rows={5} serif value={f[w].body} onChange={setA(w, 'body')} placeholder="κείμενο — κενή γραμμή = νέα παράγραφος" />
      <TA ui={ui} rows={2} value={f[w].sum} onChange={setA(w, 'sum')} placeholder="σχόλιο κάτω από το κείμενο" />
      {w === 'a' && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <IN ui={ui} value={f.a.reveal} onChange={setA('a', 'reveal')} placeholder="κουμπί «δείξε» (αν υπάρχουν {{…}})" />
        <IN ui={ui} value={f.a.hide} onChange={setA('a', 'hide')} placeholder="κουμπί «κρύψε»" />
      </div>}
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow="Τέλος" title="Η τελική σελίδα" />
      <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.55, marginTop: -6 }}>Όσα πεδία μείνουν κενά δεν εμφανίζονται. Στα κείμενα: __υπογράμμιση__, ==επισήμανση== (κίτρινο), {'{{κρυφή προσθήκη}}'} (στο Άρθρο Α· εμφανίζεται με κουμπί), **έντονα**, *πλάγια*.</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Field label="Όνομα σελίδας / εφημερίδας"><IN ui={ui} value={f.mast} onChange={set('mast')} placeholder="π.χ. Η Φωνή της Αυλής" /></Field>
        <Field label="Υπότιτλος"><IN ui={ui} value={f.sub} onChange={set('sub')} placeholder="π.χ. Δύο άρθρα, ένα γεγονός" /></Field>
        <Field label="Γραμμή: αριστερά"><IN ui={ui} value={f.byL} onChange={set('byL')} placeholder="π.χ. Ρεπορτάζ" /></Field>
        <Field label="Γραμμή: δεξιά"><IN ui={ui} value={f.byR} onChange={set('byR')} placeholder="π.χ. Φύλλο αριθ. 12" /></Field>
      </div>
      <Field label="Εισαγωγικό κείμενο"><TA ui={ui} rows={2} value={f.lead} onChange={set('lead')} /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10 }}>{art('a', 'Κείμενο Α (αριστερά)')}{art('b', 'Κείμενο Β (δεξιά)')}</div>
      <Field label="Απόφθεγμα"><TA ui={ui} rows={2} value={f.pull} onChange={set('pull')} /></Field>
      <div style={S.miniTitle}>Συμπεράσματα (✓)</div>
      {f.checks.map((c, i) => (
        <div key={i} style={{ display: 'flex', gap: 8 }}>
          <IN ui={ui} style={{ width: '30%' }} value={c.h} onChange={(v) => upd((n) => { n.final.checks[i] = { ...n.final.checks[i], h: v }; })} placeholder="τίτλος" />
          <IN ui={ui} style={{ flex: 1 }} value={c.t} onChange={(v) => upd((n) => { n.final.checks[i] = { ...n.final.checks[i], t: v }; })} placeholder="κείμενο" />
          <IconBtn title="Αφαίρεση" onClick={() => upd((n) => { n.final.checks.splice(i, 1); })}>✕</IconBtn>
        </div>
      ))}
      <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => upd((n) => { n.final.checks.push({ h: '', t: '' }); })}>＋ Συμπέρασμα</button>
      <div style={S.miniTitle}>Πριν / Τώρα (προαιρετικό)</div>
      {f.fix.map((x, i) => (
        <div key={i} style={{ ...S.card, padding: 10, display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 6 }}>
          <IN ui={ui} value={x.tag} onChange={(v) => upd((n) => { n.final.fix[i] = { ...n.final.fix[i], tag: v }; })} placeholder="ετικέτα (π.χ. Πολυσημία)" />
          <IN ui={ui} value={x.q} onChange={(v) => upd((n) => { n.final.fix[i] = { ...n.final.fix[i], q: v }; })} placeholder="φράση / περίσταση" />
          <IconBtn title="Αφαίρεση" onClick={() => upd((n) => { n.final.fix.splice(i, 1); })}>✕</IconBtn>
          <IN ui={ui} style={{ gridColumn: '1 / 3' }} value={x.bef} onChange={(v) => upd((n) => { n.final.fix[i] = { ...n.final.fix[i], bef: v }; })} placeholder="Πριν: …" />
          <span />
          <IN ui={ui} style={{ gridColumn: '1 / 3' }} value={x.aft} onChange={(v) => upd((n) => { n.final.fix[i] = { ...n.final.fix[i], aft: v }; })} placeholder="Τώρα: …" />
        </div>
      ))}
      <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => upd((n) => { n.final.fix.push({ tag: '', q: '', bef: '', aft: '' }); })}>＋ Πριν / Τώρα</button>
      <div style={S.miniTitle}>Κουμπιά και βοηθός</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Field label="Κουμπί τελευταίου σταδίου"><IN ui={ui} value={f.last} onChange={set('last')} placeholder="Τέλος →" /></Field>
        <Field label="Τελικό βήμα στον χάρτη της εισαγωγής"><IN ui={ui} value={f.endTitle} onChange={set('endTitle')} placeholder="π.χ. Τύπωμα" /></Field>
      </div>
      <IN ui={ui} value={f.endText} onChange={set('endText')} placeholder="περιγραφή τελικού βήματος (π.χ. Δύο άρθρα για το ίδιο γεγονός, δίπλα δίπλα.)" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
        <IN ui={ui} value={f.noteKicker} onChange={set('noteKicker')} placeholder="βοηθός: ετικέτα" />
        <IN ui={ui} value={f.noteTitle} onChange={set('noteTitle')} placeholder="βοηθός: τίτλος (π.χ. Μπράβο!)" />
      </div>
      <TA ui={ui} rows={2} value={f.noteText} onChange={set('noteText')} placeholder="βοηθός: μήνυμα στο τέλος" />
      <TA ui={ui} rows={2} value={f.noteKw} onChange={set('noteKw')} placeholder="βοηθός: «Θυμήσου» στο τέλος (προαιρετικό)" />
    </div>
  );
}

export function StageForm({ data, deck, index, upd, onDelete, onOpenQs, count, ui }) {
  const { Field, FormTitle, IconBtn, S, C } = ui; const set = (k) => (v) => upd((d) => { d[k] = v; });
  const groups = storyGroups(data);
  const changeType = (t) => {
    if (t === deck.type) return;
    const filled = deck.ps.some((x) => storyItemLabel(x, deck.type).trim());
    if (filled && !confirm('Η αλλαγή είδους θα σβήσει τα στοιχεία αυτού του σταδίου (κάρτες / προτάσεις / ερωτήσεις). Συνέχεια;')) return;
    upd((d) => { d.type = t; d.ps = [newStoryItem(t)]; if (t === 'sort' && (d.cols || []).length < 2) d.cols = ['', '']; });
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow={'Στάδιο ' + (index + 1)} title="Το στάδιο και η θεωρία του" />
      <Field label="Είδος άσκησης">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {STORY_TYPES.map((t) => <button key={t.t} onClick={() => changeType(t.t)} style={{ ...S.btnGhost, fontSize: 13, ...(deck.type === t.t ? { background: C.purple, color: '#fff', borderColor: C.purple } : {}) }}>{t.icon} {t.label}</button>)}
        </div>
      </Field>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
        <Field label="Όνομα σταδίου" hint="Και τίτλος της θεωρίας στον βοηθό."><IN ui={ui} value={deck.label} onChange={set('label')} placeholder="π.χ. Ενεργητική ή παθητική;" /></Field>
        <Field label="Σύντομη ετικέτα" hint="Κάτω από τον αριθμό στην πρόοδο."><IN ui={ui} value={deck.sh} onChange={set('sh')} placeholder="π.χ. Διαλογή" /></Field>
      </div>
      <Field label="Ομάδα θεωρίας" hint="Στάδια με την ίδια ομάδα εμφανίζονται μαζί («Βήμα 1 · …»).">
        <input style={S.input} list="story-groups" value={deck.group || ''} onChange={(e) => set('group')(e.target.value)} placeholder="π.χ. Τα είδη της σύνταξης" />
        <datalist id="story-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      </Field>
      <Field label="Τίτλος της άσκησης"><IN ui={ui} value={deck.title} onChange={set('title')} placeholder="π.χ. Τα πρώτα μηνύματα" /></Field>
      <Field label="Φούσκα ήρωα (προαιρετική)" hint="Συννεφάκι πάνω από την εντολή· όνομα και εικονίδιο ορίζονται στην «Εισαγωγή»."><TA ui={ui} rows={2} serif value={deck.bot} onChange={set('bot')} /></Field>
      <Field label="Εντολή (κίτρινο σημείωμα)" hint={FMT_HINT}><TA ui={ui} rows={3} serif value={deck.task} onChange={set('task')} placeholder="Τι ζητείται και πώς (π.χ. Πάτησε ένα απόσπασμα και μετά τη στήλη.)" /></Field>
      {deck.type === 'sort' && (
        <Field label="Στήλες (2–4)">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {deck.cols.map((c, i) => (
              <div key={i} style={{ display: 'flex', gap: 6 }}>
                <span style={{ width: 22, paddingTop: 10, fontWeight: 700, color: C.purpleLight, fontSize: 13 }}>{i + 1}</span>
                <IN ui={ui} style={{ flex: 1 }} value={c} onChange={(v) => upd((d) => { d.cols[i] = v; })} placeholder="όνομα στήλης" />
                <IconBtn title="Αφαίρεση στήλης" disabled={deck.cols.length <= 2} onClick={() => upd((d) => { d.cols.splice(i, 1); d.ps.forEach((x) => { if (x.c === i) x.c = 0; else if (x.c > i) x.c -= 1; }); })}>✕</IconBtn>
              </div>
            ))}
            {deck.cols.length < 4 && <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => upd((d) => { d.cols.push(''); })}>＋ Στήλη</button>}
          </div>
        </Field>
      )}
      {deck.type === 'slots' && (
        <Field label="Κομμάτια που περισσεύουν (παραπλανητικά) — ένα ανά γραμμή" hint="Προαιρετική εξήγηση μετά το «=», δείχνεται όταν ο μαθητής βάλει το κομμάτι σε κενό. Π.χ. κόβεται = Ίδιος χρόνος: «κόπηκε», όχι «κόβεται».">
          <TA ui={ui} rows={3} value={deck.extras} onChange={set('extras')} placeholder={'κόβεται = Χρειάζεται ίδιος χρόνος (αόριστος).\nΤον πλάτανο = Το υποκείμενο σε ονομαστική.'} />
        </Field>
      )}
      {(deck.type === 'pick' || deck.type === 'order') && <>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 3fr', gap: 10 }}>
          <Field label="Πλαίσιο: ετικέτα"><IN ui={ui} value={deck.thlbl} onChange={set('thlbl')} placeholder={deck.type === 'pick' ? 'Θεματική περίοδος' : 'Το φαινόμενο'} /></Field>
          <Field label="Πλαίσιο: κείμενο (προαιρετικό)" hint="Εμφανίζεται με περίγραμμα πάνω από την άσκηση, π.χ. η θέση που αναπτύσσεται."><TA ui={ui} rows={2} serif value={deck.thesis} onChange={set('thesis')} /></Field>
        </div>
      </>}
      {deck.type === 'pick' && (
        <Field label="Πόσες να διαλέξει ο μαθητής" hint={`Κενό = όσες είναι σωστές (τώρα ${(deck.ps || []).filter((x) => x.ok && tr(x.t)).length}).`}><IN ui={ui} style={{ width: 90 }} value={deck.need} onChange={set('need')} placeholder="π.χ. 3" /></Field>
      )}
      {deck.type === 'click' && <>
        <Field label="Πώς σημειώνεται η σωστή περίοδος">
          <div style={{ display: 'flex', gap: 6 }}>{[['', '▁ Υπογράμμιση'], ['cut', '~~ Σβήσιμο (π.χ. άσχετες περίοδοι)']].map(([v, l]) => <button key={l} onClick={() => set('look')(v)} style={{ ...S.btnGhost, fontSize: 13, ...((deck.look || '') === v ? { background: C.purple, color: '#fff', borderColor: C.purple } : {}) }}>{l}</button>)}</div>
        </Field>
        <Field label="Κουμπί «καμία» σε κάθε παράγραφο (προαιρετικό)" hint="Π.χ. «Χωρίς κατακλείδα». Είναι η σωστή απάντηση στις παραγράφους χωρίς σωστή περίοδο."><IN ui={ui} value={deck.noneLbl} onChange={set('noneLbl')} placeholder="Χωρίς κατακλείδα" /></Field>
        <Field label="Μήνυμα όταν πατήσει λάθος περίοδο (προαιρετικό)"><TA ui={ui} rows={2} value={deck.m0} onChange={set('m0')} placeholder="Όχι αυτή. Ξαναδιάβασε την εντολή και δοκίμασε άλλη περίοδο." /></Field>
        {tr(deck.noneLbl) && <Field label="Μήνυμα όταν πατήσει λάθος το κουμπί «καμία»"><IN ui={ui} value={deck.m1} onChange={set('m1')} placeholder="Εδώ υπάρχει περίοδος που ψάχνεις." /></Field>}
        <Field label="Μήνυμα μετά από κάθε σωστό (προαιρετικό)"><IN ui={ui} value={deck.m2} onChange={set('m2')} placeholder="Συνέχισε." /></Field>
      </>}
      {deck.type === 'place' && <>
        <Field label="Ετικέτα της παραγράφου που λείπει"><IN ui={ui} value={deck.thlbl} onChange={set('thlbl')} placeholder="Να προστεθεί η παράγραφος" /></Field>
        <Field label="Μήνυμα αν τη βάλει στο τέλος (προαιρετικό)"><IN ui={ui} value={deck.m1} onChange={set('m1')} placeholder="Μετά το «Συμπερασματικά» το κείμενο έχει ήδη κλείσει." /></Field>
      </>}
      {deck.type === 'order' && <>
        <Field label="Μήνυμα αν πατήσει λάθος πρώτο (προαιρετικό)"><IN ui={ui} value={deck.m0} onChange={set('m0')} placeholder="Αυτό δεν είναι το πρώτο. Ποιο ξεκινά την αλυσίδα;" /></Field>
        <Field label="Μήνυμα αν πατήσει λάθος επόμενο (προαιρετικό)"><IN ui={ui} value={deck.m1} onChange={set('m1')} placeholder="Δεν έρχεται αμέσως μετά. Ποιο ακολουθεί άμεσα;" /></Field>
        <Field label="Μήνυμα μετά από κάθε σωστό (προαιρετικό)"><IN ui={ui} value={deck.m2} onChange={set('m2')} placeholder="Σωστά! Ποιο ακολουθεί;" /></Field>
      </>}
      {tr((data.ref || {}).body) && <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={!!deck.ref} onChange={(e) => set('ref')(e.target.checked)} /> Δείξε το «📰 Ξαναδιάβασε» με το κείμενο αναφοράς σε αυτό το στάδιο</label>}
      <div style={S.miniTitle}>Θεωρία (ο βοηθός)</div>
      <Field label="Βασική έννοια" hint={FMT_HINT}><TA ui={ui} rows={3} value={deck.def} onChange={set('def')} /></Field>
      <Field label="Θυμήσου (προαιρετικό)"><TA ui={ui} rows={2} value={deck.kw} onChange={set('kw')} /></Field>
      <Field label="Μήνυμα όταν λυθεί σωστά"><TA ui={ui} rows={2} value={deck.ok} onChange={set('ok')} placeholder="π.χ. Σωστά! …" /></Field>
      <div style={S.miniTitle}>Μετά τη λύση</div>
      <Field label="Τι μάθαμε; (προαιρετικό)" hint="Ένα σύντομο συμπέρασμα. Ανοίγει σε κάρτα 1″ μετά τη λύση, γράφεται «με το χέρι», μπαίνει στο τετράδιο 📓 και στο «Τι έμαθα» της τελικής σελίδας."><TA ui={ui} rows={3} value={deck.learn} onChange={set('learn')} placeholder="π.χ. Ενεργητική ή παθητική σύνταξη το κρίνουμε από τη **σημασία**, όχι από την κατάληξη." /></Field>
      <Field label="Φούσκα ήρωα μετά τη λύση (προαιρετική)" hint="Ο ήρωας λέει τι κατάλαβε: αντικαθιστά τη φούσκα στη σελίδα και η κάρτα «Τι μάθαμε;» γίνεται κάρτα του ήρωα. Κενό = απλή κάρτα."><TA ui={ui} rows={2} serif value={deck.now} onChange={set('now')} placeholder="π.χ. Α, τώρα κατάλαβα! …" /></Field>
      <div style={S.miniTitle}>Τελευταία πινελιά (προαιρετική)</div>
      <div style={{ fontSize: 12.5, color: C.muted, marginTop: -8 }}>Μετά τη λύση ο μαθητής συμπληρώνει λέξεις (π.χ. δείκτες, λέξεις-γέφυρες) σε έτοιμη παράγραφο. Η παράγραφος μένει στη σελίδα του σταδίου και τυπώνεται στο τέλος.</div>
      <Field label="Παράγραφος με τα κενά" hint="Κάθε κενό: {{λέξη}} ή {{λέξη|εναλλακτική}}. Π.χ. Η φιλία {{μοιάζει με}} ένα φυτό. {{Όπως|Καθώς}} το φυτό …"><TA ui={ui} rows={4} serif value={deck.par} onChange={set('par')} /></Field>
      {tr(deck.par) && <>
        <Field label="Επιπλέον λέξεις (παραπλανητικές) — μία ανά γραμμή" hint="Προαιρετική εξήγηση μετά το «=». Εναλλακτικές σωστές λέξεις γράψτε τες χωρίς εξήγηση για να εμφανιστούν στην τράπεζα."><TA ui={ui} rows={2} value={deck.parx} onChange={set('parx')} placeholder="επειδή = Το «επειδή» δείχνει αιτία, όχι ομοιότητα." /></Field>
        <Field label="Οδηγία (προαιρετική)"><TA ui={ui} rows={2} value={deck.parTask} onChange={set('parTask')} placeholder="Συμπλήρωσε στην παράγραφο τις λέξεις που λείπουν. Πάτησε μια λέξη και μετά το κενό." /></Field>
      </>}
      <Probs ui={ui} list={problemsOfStoryDeck(deck)} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
        <button style={S.btnPrimary} onClick={onOpenQs}>{deck.type === 'sort' ? `Στις κάρτες (${count}) →` : deck.type === 'slots' ? `Στις προτάσεις (${count}) →` : deck.type === 'pick' ? `Στις επιλογές (${count}) →` : deck.type === 'order' ? `Στους κρίκους (${count}) →` : deck.type === 'click' || deck.type === 'split' || deck.type === 'place' ? `Στις παραγράφους (${count}) →` : `Στις ερωτήσεις (${count}) →`}</button>
        <div style={{ flex: 1 }} />
        <button style={{ ...S.btnGhost, color: C.bad, borderColor: 'rgba(196,74,61,.35)' }} onClick={onDelete}>Διαγραφή σταδίου</button>
      </div>
    </div>
  );
}

export function StoryItemForm({ deck, x, index, total, setP, onUp, onDown, onDup, onDel, onPrev, onNext, ui }) {
  const { Field, FormTitle, IconBtn, S, C } = ui;
  const type = deck.type; const word = type === 'sort' ? ['Κάρτα', 'Νέα κάρτα'] : type === 'slots' ? ['Πρόταση', 'Νέα πρόταση'] : type === 'pick' ? ['Επιλογή', 'Νέα επιλογή'] : type === 'order' ? ['Κρίκος', 'Νέος κρίκος'] : (type === 'click' || type === 'split' || type === 'place') ? ['Παράγραφος', 'Νέα παράγραφος'] : ['Ερώτηση', 'Νέα ερώτηση'];
  const cols = (deck.cols || []);
  const probs = problemsOfStoryItem(x, deck);
  const slots = type === 'slots' ? slotsOf(x.tt) : [];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <FormTitle eyebrow={`${word[0]} ${index + 1} / ${total} · ${deck.label || 'στάδιο'}`} title={storyTypeOf(type).label} />
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 4 }}>
          <IconBtn title="Πάνω" onClick={onUp} disabled={index === 0}>↑</IconBtn>
          <IconBtn title="Κάτω" onClick={onDown} disabled={index === total - 1}>↓</IconBtn>
          <IconBtn title="Αντίγραφο" onClick={onDup}>⧉</IconBtn>
          <IconBtn title="Διαγραφή" onClick={onDel} danger>🗑</IconBtn>
        </div>
      </div>
      {type === 'sort' && <>
        <Field label="Πηγή (προαιρετική)" hint="Μικρή κόκκινη ετικέτα πάνω από το κείμενο, π.χ. «Πινακίδα στην είσοδο»."><IN ui={ui} value={x.src} onChange={(v) => setP({ src: v })} /></Field>
        <Field label="Κείμενο κάρτας" hint={FMT_HINT}><TA ui={ui} rows={2} serif value={x.t} onChange={(v) => setP({ t: v })} /></Field>
        <Field label="Σωστή στήλη">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {cols.map((c, i) => <button key={i} onClick={() => setP({ c: i })} style={{ ...S.btnGhost, fontSize: 13, ...((+x.c || 0) === i ? { background: C.ok, color: '#fff', borderColor: C.ok } : {}) }}>{(+x.c || 0) === i ? '✓ ' : ''}{c || 'Στήλη ' + (i + 1)}</button>)}
          </div>
        </Field>
        <Field label="Εξήγηση όταν μπει σε λάθος στήλη (προαιρετική)"><TA ui={ui} rows={2} value={x.e} onChange={(v) => setP({ e: v })} /></Field>
      </>}
      {type === 'slots' && <>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 3fr', gap: 10 }}>
          <Field label="Ετικέτα"><IN ui={ui} value={x.fl} onChange={(v) => setP({ fl: v })} placeholder="Ενεργητική" /></Field>
          <Field label="Αρχική πρόταση (προαιρετική)"><IN ui={ui} value={x.ft} onChange={(v) => setP({ ft: v })} placeholder="π.χ. Το συνεργείο του Δήμου έκοψε τον πλάτανο." /></Field>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 3fr', gap: 10 }}>
          <Field label="Ετικέτα"><IN ui={ui} value={x.tl} onChange={(v) => setP({ tl: v })} placeholder="Παθητική" /></Field>
          <Field label="Μετατροπή με τα κενά" hint="[ρόλος:σωστή απάντηση] ή [ρόλος:σωστή απάντηση|υπόδειξη σε λάθος]. Το κείμενο εκτός αγκυλών μένει σταθερό.">
            <TA ui={ui} rows={3} serif value={x.tt} onChange={(v) => setP({ tt: v })} placeholder="[υποκείμενο:Ο πλάτανος] [ρήμα:κόπηκε] [ποιητικό αίτιο:από το συνεργείο του Δήμου]." />
            <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Πολλές σωστές σε ένα κενό: [είδος 1:έντυπα / ραδιοτηλεοπτικά]</div>
          </Field>
        </div>
        {slots.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{slots.map((k, i) => <span key={i} style={{ ...S.pill, background: 'rgba(45,142,78,.08)' }} title={k.hint || ''}><b>{k.ph}:</b>&nbsp;{k.ans}{k.hint ? ' 💬' : ''}</span>)}</div>}
        <div style={{ fontSize: 12.5, color: C.muted }}>Η τράπεζα λέξεων του σταδίου = οι σωστές απαντήσεις όλων των προτάσεων + τα «κομμάτια που περισσεύουν» (στη φόρμα του σταδίου).</div>
      </>}
      {type === 'mcq' && <>
        <Field label="Ερώτηση / απόσπασμα" hint={FMT_HINT}><TA ui={ui} rows={2} serif value={x.q} onChange={(v) => setP({ q: v })} /></Field>
        <div style={S.miniTitle}>Επιλογές — πατήστε τον κύκλο της σωστής</div>
        {(x.o || []).map((o, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <button onClick={() => setP({ a: i })} title="Σωστή" style={{ width: 34, height: 34, borderRadius: '50%', border: `2px solid ${(+x.a || 0) === i ? C.ok : C.line}`, background: (+x.a || 0) === i ? C.ok : '#fff', color: (+x.a || 0) === i ? '#fff' : C.muted, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}>{LETTERS[i]}</button>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <IN ui={ui} value={o} onChange={(v) => setP({ o: x.o.map((y, k) => (k === i ? v : y)) })} placeholder={'επιλογή ' + LETTERS[i]} />
              <IN ui={ui} style={{ fontSize: 13 }} value={(x.e || [])[i]} onChange={(v) => setP({ e: x.o.map((_, k) => (k === i ? v : (x.e || [])[k] || '')) })} placeholder={(+x.a || 0) === i ? 'σχόλιο όταν επιλεγεί (σωστή)' : 'γιατί δεν είναι σωστή (σχόλιο)'} />
            </div>
            <IconBtn title="Αφαίρεση επιλογής" disabled={x.o.length <= 2} onClick={() => { const o2 = x.o.filter((_, k) => k !== i), e2 = (x.e || []).filter((_, k) => k !== i); const a = +x.a || 0; setP({ o: o2, e: e2, a: a === i ? 0 : a > i ? a - 1 : a }); }}>✕</IconBtn>
          </div>
        ))}
        {(x.o || []).length < 4 && <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => setP({ o: [...x.o, ''], e: [...(x.e || []), ''] })}>＋ Επιλογή</button>}
      </>}
      {type === 'pick' && <>
        <Field label="Κείμενο επιλογής" hint={FMT_HINT}><TA ui={ui} rows={2} serif value={x.t} onChange={(v) => setP({ t: v })} /></Field>
        <Field label="Είναι σωστή;">
          <div style={{ display: 'flex', gap: 6 }}>
            {[[true, '✓ Σωστή'], [false, 'Λάθος']].map(([v, l]) => <button key={l} onClick={() => setP({ ok: v })} style={{ ...S.btnGhost, fontSize: 13, ...(!!x.ok === v ? { background: v ? C.ok : C.bad, color: '#fff', borderColor: v ? C.ok : C.bad } : {}) }}>{l}</button>)}
          </div>
        </Field>
        {!x.ok && <Field label="Γιατί δεν ταιριάζει (σχόλιο όταν επιλεγεί)"><TA ui={ui} rows={2} value={x.e} onChange={(v) => setP({ e: v })} /></Field>}
      </>}
      {type === 'click' && (() => { const L = s(x.t).split(/\r?\n/).map((l) => l.trim()).filter(Boolean); const K = s(x.k).split(/[^0-9]+/).filter(Boolean).map(Number); const H = +s(x.hl).trim() || 0; return <>
        <Field label="Κείμενο της παραγράφου — μία περίοδος ανά γραμμή" hint={FMT_HINT}><TA ui={ui} rows={5} serif value={x.t} onChange={(v) => setP({ t: v })} /></Field>
        {L.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13.5 }}>{L.map((l, i) => <div key={i} style={{ display: 'flex', gap: 8, padding: '4px 8px', borderRadius: 6, background: K.includes(i + 1) ? 'rgba(45,142,78,.10)' : H === i + 1 ? 'rgba(123,94,167,.10)' : 'transparent' }}><b style={{ width: 22, color: C.purpleLight }}>{i + 1}</b><span style={{ flex: 1 }}>{plain(l)}</span>{K.includes(i + 1) && <b style={{ color: C.ok }}>✓</b>}</div>)}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
          <Field label="Σωστές περίοδοι" hint="Αριθμοί, π.χ. 1 ή 2, 5. Κενό = καμία."><IN ui={ui} value={x.k} onChange={(v) => setP({ k: v })} placeholder="π.χ. 1" /></Field>
          <Field label="Τονισμένη (προαιρετική)" hint="Φαίνεται ήδη σημειωμένη, π.χ. η θεματική περίοδος."><IN ui={ui} value={x.hl} onChange={(v) => setP({ hl: v })} placeholder="" /></Field>
          <Field label="Ετικέτα μετά τη λύση" hint="π.χ. τριμερής δομή"><IN ui={ui} value={x.lab} onChange={(v) => setP({ lab: v })} /></Field>
        </div>
        <Field label="Μήνυμα όταν βρεθεί (προαιρετικό)" hint="Γενικό, ή ανά περίοδο: «5: εξήγηση» σε χωριστή γραμμή."><TA ui={ui} rows={2} value={x.e} onChange={(v) => setP({ e: v })} /></Field>
        <Field label="Μήνυμα λάθους σε αυτή την παράγραφο (προαιρετικό)"><TA ui={ui} rows={2} value={x.w} onChange={(v) => setP({ w: v })} /></Field>
      </>; })()}
      {type === 'split' && <>
        <div style={{ fontSize: 12.5, color: C.muted }}>Κάθε «παράγραφος» εδώ είναι μία από τις σωστές παραγράφους, με τη σειρά τους. Ο μαθητής βλέπει όλο το κείμενο ενιαίο και πατά τα σημεία │ όπου αλλάζει παράγραφος.</div>
        <Field label="Περίοδοι της παραγράφου — μία ανά γραμμή" hint={FMT_HINT}><TA ui={ui} rows={5} serif value={x.t} onChange={(v) => setP({ t: v })} /></Field>
      </>}
      {type === 'place' && <>
        <div style={{ fontSize: 12.5, color: C.muted }}>Οι παράγραφοι γράφονται με τη <b>σωστή σειρά</b>. Μία σημειώνεται ως «αυτή που λείπει»· ο μαθητής τη βλέπει χωριστά και τη βάζει στη θέση της.</div>
        <Field label="Κείμενο παραγράφου" hint={FMT_HINT}><TA ui={ui} rows={4} serif value={x.t} onChange={(v) => setP({ t: v })} /></Field>
        <Field label="Είναι η παράγραφος που λείπει;">
          <div style={{ display: 'flex', gap: 6 }}>{[[true, '★ Αυτή λείπει'], [false, 'Όχι']].map(([v, l]) => <button key={l} onClick={() => setP({ ok: v })} style={{ ...S.btnGhost, fontSize: 13, ...(!!x.ok === v ? { background: v ? C.ok : C.purple, color: '#fff', borderColor: v ? C.ok : C.purple } : {}) }}>{l}</button>)}</div>
        </Field>
        {!x.ok && <Field label="Μήνυμα αν ο μαθητής τη βάλει ακριβώς πριν από αυτή την παράγραφο"><TA ui={ui} rows={2} value={x.e} onChange={(v) => setP({ e: v })} /></Field>}
      </>}
      {type === 'order' && <>
        <div style={{ fontSize: 12.5, color: C.muted }}>Οι κρίκοι γράφονται με τη <b>σωστή σειρά</b> (αλλάζει με τα ↑ ↓). Ο μαθητής τους βλέπει ανακατεμένους.</div>
        <Field label="Κείμενο κρίκου" hint={FMT_HINT}><TA ui={ui} rows={2} serif value={x.t} onChange={(v) => setP({ t: v })} /></Field>
        <Field label="Ετικέτα (προαιρετική)" hint="Μικρή κόκκινη λέξη μπροστά, π.χ. αίτιο, αποτέλεσμα."><IN ui={ui} value={x.tag} onChange={(v) => setP({ tag: v })} placeholder="αίτιο" /></Field>
      </>}
      <Probs ui={ui} list={probs} />
      <div style={{ display: 'flex', gap: 8, borderTop: `1px solid ${C.line}`, paddingTop: 12 }}>
        <button style={S.btnGhost} onClick={onPrev} disabled={index === 0}>← Προηγούμενη</button>
        <div style={{ flex: 1 }} />
        <button style={S.btnPrimary} onClick={onNext}>{index < total - 1 ? 'Επόμενη →' : '＋ ' + word[1]}</button>
      </div>
    </div>
  );
}

// Μικρό πλαίσιο Excel για τον Δημιουργό
export function StoryXlsxBox({ ui, busy, onExport, onImport, onSample, compact }) {
  const { S, C } = ui;
  const [inp, setInp] = useState(null);
  return (
    <div style={{ ...S.card, padding: compact ? '10px 12px' : 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...S.miniTitle, margin: 0 }}>📊 Excel · Σενάριο σε στάδια</div>
      {!compact && <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.55 }}>Ένα φύλλο ανά είδος: «Ρυθμίσεις», «Στάδια», «Διαλογή», «Μετατροπή», «Πολλαπλή», «Επιλογή πολλών», «Σειρά», «Εφημερίδα» (οδηγίες στο φύλλο «Οδηγίες»). Κατεβάστε το δείγμα (Πλάτανος), αλλάξτε ή προσθέστε στάδια και ανεβάστε το ξανά.</div>}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {onExport && <button style={S.btnPrimarySm} disabled={busy} onClick={onExport}>⬇ Εξαγωγή xlsx</button>}
        {onSample && <button style={S.btnGhost} disabled={busy} onClick={onSample}>⬇ Δείγμα xlsx (Πλάτανος)</button>}
        <button style={compact ? S.btnGhostSm : S.btnGhost} disabled={busy} onClick={() => inp && inp.click()}>⬆ Άνοιγμα xlsx</button>
        {busy && <span style={{ alignSelf: 'center', color: C.muted, fontSize: 13 }}>…</span>}
      </div>
      <input ref={setInp} type="file" accept=".xlsx,.xls,.ods" style={{ display: 'none' }} onChange={onImport} />
    </div>
  );
}
