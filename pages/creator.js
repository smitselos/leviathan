// pages/creator.js — ΛΕΒΙΑΘΑΝ · Δημιουργός εφαρμογών
// ─────────────────────────────────────────────────────────────────────────────
// Ο εκπαιδευτικός διαλέγει πρότυπο (public/protypa/*.html), γράφει ερωτήσεις,
// βλέπει ζωντανή προεπισκόπηση και αποθηκεύει την ΕΤΟΙΜΗ εφαρμογή (αυτόνομο .html)
// σε φάκελο του ΛΕΒΙΑΘΑΝ στο Google Drive (ίδιο upload + /api/registry με το index.js).
//
// Τα δεδομένα μπαίνουν στο πρότυπο ανάμεσα στους δείκτες
//   /*QUIZ_DATA_START*/ … /*QUIZ_DATA_END*/
// και ξαναδιαβάζονται από εκεί → κάθε εφαρμογή ανοίγει ξανά για επεξεργασία
// (π.χ. προσθήκη νέας ενότητας = νέα κάρτα στην αρχική οθόνη της εφαρμογής).
//
// Νέο πρότυπο: αρχείο στο public/protypa + εγγραφή στο TEMPLATES παρακάτω.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useSession, signIn } from 'next-auth/react';
import { newStory, newStoryDeck, newStoryItem, normalizeStory, isStoryData, storyItemLabel, storyTypeOf, problemsOfStoryItem, problemsOfStoryDeck,
  exportStoryXlsx, importStoryXlsx, StoryGeneralForm, StoryIntroForm, StoryFinalForm, StageForm, StoryItemForm, StoryXlsxBox } from '../components/storyDeck';
import { newHub, newHubDoor, normalizeHub, isHubData, hubDoorLabel, problemsOfHubDoor, HubGeneralForm, DoorForm } from '../components/hubDeck';

const TEMPLATES = [
  {
    id: 'quiz-deck',
    name: 'Κουίζ ενοτήτων',
    file: '/protypa/quiz-deck.html',
    desc: 'Κάρτες-ενότητες στην αρχική οθόνη· ερωτήσεις μία-μία με άμεση ανατροφοδότηση, βαθμολογία και επανάληψη λαθών. Δουλεύει και με τα ζωντανά αποτελέσματα του Live.',
    types: ['Πολλαπλής επιλογής', 'Σωστό / Λάθος', 'Αντιστοίχιση', 'Συμπλήρωση κενών', 'Επιλογή λέξεων', 'Αναδιάταξη', 'Ταξινόμηση', 'Μικρό σταυρόλεξο'],
  },
  {
    id: 'quiz-paper-deck',
    look: 'paper',
    name: 'Κουίζ ενοτήτων · Χάρτινο',
    file: '/protypa/quiz-paper-deck.html',
    desc: 'Το απλό κουίζ ενοτήτων με λιτή, «χάρτινη» αισθητική: κρεμ φόντο, κλασική serif γραμματοσειρά, τερακότα τόνοι. Ίδιοι τύποι ερωτήσεων, εκτύπωση και Live.',
    types: ['Λιτό · κρεμ · serif', 'Όλοι οι τύποι του κουίζ', 'Εκτύπωση / PDF', 'Live'],
  },
  {
    id: 'quiz-archaia-deck',
    look: 'archaia',
    name: 'Κουίζ ενοτήτων · Κλασικό',
    file: '/protypa/quiz-archaia-deck.html',
    desc: 'Το απλό κουίζ ενοτήτων με αρχαιοελληνική αισθητική: πάπυρος, λιτές κλασικές γραμμές, επιγραφικοί τίτλοι (GFS Didot) και χρώματα αγγειογραφίας. Ίδιοι τύποι ερωτήσεων, εκτύπωση και Live.',
    types: ['Πάπυρος · κλασικές γραμμές', 'Όλοι οι τύποι του κουίζ', 'Εκτύπωση / PDF', 'Live'],
  },
  {
    id: 'quiz-leviathan-deck',
    look: 'leviathan',
    name: 'Κουίζ ενοτήτων · LEVIΛΤΗΛΝ',
    file: '/protypa/quiz-leviathan-deck.html',
    desc: 'Το απλό κουίζ ενοτήτων με την αισθητική της πλατφόρμας ΛΕΒΙΑΘΑΝ: λογότυπο, κρεμ φόντο, κάρτες ενοτήτων σε κρεμ / ροδακινί / μουσταρδί, στρογγυλεμένα σχήματα, γραμμή στα χρώματα του σήματος. Ίδιοι τύποι ερωτήσεων, εκτύπωση και Live.',
    types: ['Λογότυπο ΛΕΒΙΑΘΑΝ', 'Χρώματα πλατφόρμας', 'Όλοι οι τύποι του κουίζ', 'Εκτύπωση / PDF'],
  },
  {
    id: 'quiz-xlsx-deck',
    badge: 'xlsx',
    name: 'Δημιουργός & Επεξεργαστής xlsx τύπου Α',
    file: '/protypa/quiz-xlsx-deck.html',
    desc: 'Επεξεργαστής xlsx στη μορφή των Αναφορικών (ID, Κατηγορία, Τύπος… και φύλλα «Κατηγορίες», «Θεωρία»): ανεβάζετε, διορθώνετε, προσθέτετε ή αφαιρείτε ερωτήσεις και εξάγετε στην ίδια μορφή — ή φτιάχνετε νέο αρχείο από την αρχή. Επιπλέον: βαθμός δυσκολίας, σχόλιο για κάθε επιλογή.',
    types: ['Άνοιγμα / εξαγωγή xlsx', 'Μορφή Αναφορικών', 'Νέο xlsx από την αρχή', 'Βαθμός δυσκολίας', 'Σχόλιο ανά επιλογή'],
  },
  {
    id: 'quiz-xlsx-leviathan-deck',
    badge: 'xlsx',
    look: 'leviathan',
    name: 'Δημιουργός & Επεξεργαστής xlsx τύπου Α · ΛΕΒΙΑΘΑΝ',
    file: '/protypa/quiz-xlsx-leviathan-deck.html',
    desc: 'Ο ίδιος επεξεργαστής xlsx τύπου Α (όλοι οι τύποι, σύνθετες ερωτήσεις, κάρτες θεωρίας, βαθμός δυσκολίας, ροή ανά κάρτα θεωρίας) με την αισθητική της πλατφόρμας ΛΕΒΙΑΘΑΝ: λογότυπο, κρεμ φόντο, πλευρική μπάρα, χρώματα πλατφόρμας.',
    types: ['Άνοιγμα / εξαγωγή xlsx', 'Λογότυπο ΛΕΒΙΑΘΑΝ', 'Χρώματα πλατφόρμας', 'Ροή ανά κάρτα θεωρίας'],
  },
  {
    id: 'crossword-deck',
    kind: 'cw',
    name: 'Σταυρόλεξα ενοτήτων',
    file: '/protypa/crossword-deck.html',
    desc: 'Κάρτες-ενότητες στην αρχική οθόνη· κάθε ενότητα ανοίγει ένα σταυρόλεξο που στήνεται αυτόματα από τις λέξεις και τους ορισμούς σου. Έλεγχος, βοήθεια, λύση και εκτύπωση / PDF.',
    types: ['Λέξεις & ορισμοί', 'Αυτόματο πλέγμα', 'Έλεγχος · Βοήθεια · Λύση', 'Εκτύπωση / PDF'],
  },
  {
    id: 'paragraph-deck',
    kind: 'para',
    name: 'Αναδιάταξη παραγράφων',
    file: '/protypa/paragraph-deck.html',
    desc: 'Κάρτες-ενότητες στην αρχική οθόνη· σε κάθε παράγραφο οι περίοδοι εμφανίζονται ανακατεμένες και ο μαθητής τις βάζει στη σωστή σειρά (σύρσιμο ή βελάκια). Έλεγχος, λύση, σχόλιο, βαθμολογία και φύλλο εργασίας / PDF.',
    types: ['Περίοδοι με τη σωστή σειρά', 'Σύρσιμο ή βελάκια', 'Σχόλιο λύσης', 'Εκτύπωση / PDF'],
  },
  {
    id: 'sort-deck',
    kind: 'sort',
    name: 'Ταξινόμηση σε κατηγορίες',
    file: '/protypa/sort-deck.html',
    desc: 'Κάρτες-ενότητες στην αρχική οθόνη· σε κάθε άσκηση τα στοιχεία εμφανίζονται ανακατεμένα και ο μαθητής τα βάζει στη σωστή κατηγορία (σύρσιμο ή πάτημα). Έλεγχος, λύση, σχόλιο, βαθμολογία και φύλλο εργασίας / PDF.',
    types: ['2–5 κατηγορίες', 'Σύρσιμο ή πάτημα', 'Σχόλιο λύσης', 'Εκτύπωση / PDF'],
  },
  {
    id: 'story-deck',
    kind: 'story',
    badge: 'xlsx',
    name: 'Σενάριο σε στάδια (τύπου «Πλάτανος»)',
    file: '/protypa/story-deck.html',
    desc: 'Μια ιστορία-αποστολή σε στάδια: εισαγωγή με υπόθεση και πρόσωπα, σε κάθε στάδιο εντολή, θεωρία στον βοηθό και άσκηση (διαλογή σε στήλες, μετατροπή με τράπεζα λέξεων ή πολλαπλή επιλογή με σχόλιο ανά επιλογή), στο τέλος σελίδα «εφημερίδας» με δύο κείμενα σε αντιπαραβολή. Για κινητό, υπολογιστή και διαδραστικό πίνακα. Άνοιγμα και εξαγωγή σε xlsx.',
    types: ['Διαλογή σε στήλες', 'Μετατροπή με κενά', 'Πολλαπλή με σχόλια', 'Επιλογή πολλών', 'Αλυσίδα', 'Εντοπισμός στο κείμενο', 'Χωρισμός σε παραγράφους', 'Θέση παραγράφου', 'xlsx'],
  },
  {
    id: 'doors-hub',
    kind: 'hub',
    name: 'Κέλυφος με πόρτες',
    file: '/protypa/doors-hub.html',
    desc: 'Μια αρχική σελίδα με «πόρτες» που ενώνει έτοιμες εφαρμογές σας (π.χ. τρεις ρόλους ενός σεναρίου). Κάθε πόρτα ανοίγει όταν ολοκληρωθεί η προηγούμενη· στο τέλος κοινό δίπλωμα με τη βαθμολογία κάθε εφαρμογής.',
    types: ['Πόρτες με σειρά', 'Ελεύθερη πρόσβαση για τον εκπαιδευτικό', 'Πρόοδος', 'Δίπλωμα'],
  },
];
const tplOf = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
const isCwData = (d) => d && d.template === 'crossword-deck';
const isParaData = (d) => d && d.template === 'paragraph-deck';
const isSortData = (d) => d && d.template === 'sort-deck';
const XL_T = ['quiz-xlsx-deck', 'quiz-xlsx-leviathan-deck'];
const isXl = (id) => XL_T.includes(id);
const QUIZ_LIKE = ['quiz-xlsx-deck', 'quiz-xlsx-leviathan-deck', 'quiz-paper-deck', 'quiz-archaia-deck', 'quiz-leviathan-deck'];
const tplIdOfData = (d) => (isHubData(d) ? 'doors-hub' : isStoryData(d) ? 'story-deck' : isCwData(d) ? 'crossword-deck' : isParaData(d) ? 'paragraph-deck' : isSortData(d) ? 'sort-deck' : d && QUIZ_LIKE.includes(d.template) ? d.template : 'quiz-deck');

const C = {
  purple: '#6B3FA0', purpleDark: '#4A2D6F', purpleLight: '#8B6BB5', navy: '#1B2A4A', cyan: '#4AAFC7',
  coral: '#E8735A', gold: '#E8B84B', cream: '#FAFAF7', ink: '#1a1610', muted: '#7a7060',
  ok: '#2d8e4e', bad: '#c44a3d', line: 'rgba(107,63,160,.16)',
};
const TYPES = [
  { t: 'mcq', icon: '●', label: 'Πολλαπλής επιλογής' },
  { t: 'tf', icon: '◐', label: 'Σωστό / Λάθος' },
  { t: 'drag', icon: '⇄', label: 'Αντιστοίχιση' },
  { t: 'gap', icon: '▭', label: 'Συμπλήρωση κενών' },
  { t: 'click', icon: '☝', label: 'Επιλογή λέξεων' },
  { t: 'order', icon: '⇅', label: 'Αναδιάταξη παραγράφου' },
  { t: 'sort', icon: '▤', label: 'Ταξινόμηση σε κατηγορίες' },
  { t: 'cw', icon: '✎', label: 'Μικρό σταυρόλεξο' },
  // Σύνθετοι (μόνο στον Δημιουργό & Επεξεργαστή xlsx τύπου Α)
  { t: 'clkmc', icon: '☝●', label: 'Εντοπισμός + Πολλαπλή' },
  { t: 'clkyn', icon: '☝◐', label: 'Εντοπισμός + Ναι/Όχι' },
  { t: 'clkgap', icon: '☝▭', label: 'Εντοπισμός + Κενό' },
  { t: 'yngap', icon: '◐▭', label: 'Ναι/Όχι + Κενό' },
  { t: 'mcgap', icon: '●▭', label: 'Πολλαπλή + Κενό' },
];
const COMBO_T = ['clkmc', 'clkyn', 'clkgap', 'yngap', 'mcgap'];
const typesFor = (xl) => TYPES.filter((t) => (xl ? t.t !== 'cw' : !COMBO_T.includes(t.t)));
const typeOf = (t) => TYPES.find((x) => x.t === t) || TYPES[0];
const LABS = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ'];
const DRAFT_KEY = 'lev-creator-draft';
const MARK_RE = /\/\*QUIZ_DATA_START\*\/([\s\S]*?)\/\*QUIZ_DATA_END\*\//;

// ── Μοντέλο ─────────────────────────────────────────────────────
function newQuestion(t, keep = {}) {
  const base = { t, q: keep.q || '', ref: keep.ref || '', fbC: keep.fbC || '', fbW: keep.fbW || '' };
  if (t === 'mcq') return { ...base, opts: ['', '', '', ''], ans: 0 };
  if (t === 'tf') return { ...base, labels: ['Σωστό', 'Λάθος'], ans: 0 };
  if (t === 'drag') return { ...base, q: base.q || 'Αντιστοίχισε.', tgts: ['', '', ''], items: ['', '', ''], ans: [0, 1, 2] };
  if (t === 'gap') return { ...base, q: base.q || 'Συμπλήρωσε τα κενά.', text: '', mode: 'type', distractors: [], strict: false };
  if (t === 'order') return { ...base, q: base.q || 'Βάλε τις περιόδους στη σωστή σειρά, ώστε να σχηματιστεί συνεκτική παράγραφος.', lines: ['', '', ''], fixFirst: false };
  if (t === 'sort') return { ...base, q: base.q || 'Ταξινόμησε τα στοιχεία στις σωστές κατηγορίες.', cats: [{ name: '', items: [''] }, { name: '', items: [''] }] };
  if (t === 'cw') return { ...base, q: base.q || 'Λύσε το σταυρόλεξο.', words: [{ w: '', c: '' }, { w: '', c: '' }, { w: '', c: '' }], seed: 1 };
  if (t === 'clkmc') return { ...base, text: keep.text || '', q2: keep.q2 || '', opts: ['', '', '', ''], ans: 0 };
  if (t === 'clkyn') return { ...base, text: keep.text || '', q2: keep.q2 || '', labels: ['Ναι', 'Όχι'], ans: 0 };
  if (t === 'clkgap') return { ...base, text: keep.text || '', q2: keep.q2 || '', gapAns: '' };
  if (t === 'yngap') return { ...base, text: String(keep.text || '').replace(/\[([^\]|]+)(\|[^\]]*)?\]/g, '$1'), q2: keep.q2 || '', labels: ['Ναι', 'Όχι'], ans: 0, gapAns: '', gate: true };
  if (t === 'mcgap') return { ...base, text: String(keep.text || '').replace(/\[([^\]|]+)(\|[^\]]*)?\]/g, '$1'), q2: keep.q2 || '', opts: ['', '', '', ''], ans: 0, gapAns: '', gate: false };
  return { ...base, q: base.q || 'Επίλεξε…', text: '' };
}
function newDeck(n) { return { label: 'Ενότητα ' + n, ktitle: '', author: '', sub: '', qs: [newQuestion('mcq')] }; }
function newQuiz(credits, tid) {
  return { v: 1, template: tid || 'quiz-deck', title: '', eyebrow: 'Κουίζ αυτοαξιολόγησης', heading: '', subtitle: 'Διάλεξε ενότητα και ξεκίνα. Κάθε ερώτηση εμφανίζεται ξεχωριστά.', credits: credits || '', year: new Date().getFullYear(), shuffleOpts: false, shuffleQs: false, decks: [newDeck(1)] };
}
// ── Σταυρόλεξο: ενότητα = { label, ktitle, author, sub, seed, words:[{w,c}] } ──
const newWord = () => ({ w: '', c: '' });
function newCwDeck(n) { return { label: 'Ενότητα ' + n, ktitle: '', author: '', sub: '', seed: 1, words: [newWord(), newWord(), newWord()] }; }
function newCw(credits) {
  return { v: 1, template: 'crossword-deck', title: '', eyebrow: 'Σταυρόλεξο', heading: '', subtitle: 'Διάλεξε ενότητα και λύσε το σταυρόλεξο. Πάτησε ένα τετράγωνο και γράψε.', credits: credits || '', year: new Date().getFullYear(), decks: [newCwDeck(1)] };
}
function normalizeCw(d) {
  const out = { ...newCw(''), ...d };
  out.decks = (d.decks || []).map((dk) => ({ label: '', ktitle: '', author: '', sub: '', seed: 1, ...dk, words: (dk.words || []).map((x) => ({ w: x.w || '', c: x.c || '' })) }));
  if (!out.decks.length) out.decks = [newCwDeck(1)];
  return out;
}
const cwNorm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z\u0391-\u03A90-9]/g, '');
function problemsOfCw(dk) {
  const p = [];
  const rows = (dk.words || []).filter((x) => String(x.w).trim() || String(x.c).trim());
  rows.forEach((x) => {
    if (String(x.w).trim() && !String(x.c).trim()) p.push(`Η λέξη «${x.w}» δεν έχει ορισμό.`);
    if (!String(x.w).trim() && String(x.c).trim()) p.push(`Ορισμός χωρίς λέξη: «${String(x.c).slice(0, 40)}».`);
    if (String(x.w).trim() && cwNorm(x.w).length < 2) p.push(`Η λέξη «${x.w}» είναι πολύ μικρή (τουλάχιστον 2 γράμματα).`);
  });
  const seen = new Set();
  rows.forEach((x) => { const a = cwNorm(x.w); if (a && seen.has(a)) p.push(`Η λέξη «${x.w}» υπάρχει δύο φορές.`); seen.add(a); });
  if (rows.filter((x) => cwNorm(x.w).length >= 2).length < 3) p.push('Χρειάζονται τουλάχιστον 3 λέξεις.');
  return p;
}
// ── Αναδιάταξη: ενότητα = { label, ktitle, author, sub, ps:[{ title, src, lines:[σωστή σειρά], fixFirst, fb }] } ──
const newParaItem = () => ({ title: '', src: '', lines: ['', '', ''], fixFirst: false, fb: '' });
function newParaDeck(n) { return { label: 'Ενότητα ' + n, ktitle: '', author: '', sub: '', ps: [newParaItem()] }; }
function newPara(credits) {
  return { v: 1, template: 'paragraph-deck', title: '', eyebrow: 'Αναδιάταξη παραγράφου', heading: '', subtitle: 'Διάλεξε ενότητα. Βάλε τις περιόδους κάθε παραγράφου στη σωστή σειρά και πάτησε «Έλεγχος».', credits: credits || '', year: new Date().getFullYear(), decks: [newParaDeck(1)] };
}
function normalizePara(d) {
  const out = { ...newPara(''), ...d };
  out.decks = (d.decks || []).map((dk) => ({ label: '', ktitle: '', author: '', sub: '', ...dk, ps: (dk.ps || []).map((x) => ({ ...newParaItem(), ...x, lines: Array.isArray(x.lines) && x.lines.length ? x.lines : ['', '', ''] })) }));
  out.decks.forEach((dk) => { if (!dk.ps.length) dk.ps = [newParaItem()]; });
  if (!out.decks.length) out.decks = [newParaDeck(1)];
  return out;
}
const paraLines = (x) => (x.lines || []).map((l) => String(l).trim()).filter(Boolean);
function problemsOfPara(x) {
  const p = [];
  const n = paraLines(x).length;
  if (n < 3) p.push(`Χρειάζονται τουλάχιστον 3 περίοδοι (τώρα ${n}).`);
  if (n > 15) p.push('Πάνω από 15 περίοδοι — χώρισέ τη σε δύο παραγράφους.');
  return p;
}
// Χωρισμός κειμένου σε περιόδους (τελεία, ερωτηματικό «;», θαυμαστικό, αποσιωπητικά)
function splitSentences(text) {
  return String(text || '').replace(/\s+/g, ' ').trim()
    .replace(/([.;!…])\s+(?=[«"(\[]?[Α-ΩΆ-ΏA-Z0-9])/g, '$1\u0001') // χωρίς lookbehind (συμβατό με παλαιότερο Safari)
    .split('\u0001').map((x) => x.trim()).filter(Boolean);
}
// ── Ταξινόμηση: ενότητα = { label, ktitle, author, sub, ps:[{ title, src, cats:[{ name, items:[] }], fb }] } ──
const newSortItem = () => ({ title: '', src: '', cats: [{ name: '', items: [''] }, { name: '', items: [''] }], fb: '' });
function newSortDeck(n) { return { label: 'Ενότητα ' + n, ktitle: '', author: '', sub: '', ps: [newSortItem()] }; }
function newSort(credits) {
  return { v: 1, template: 'sort-deck', title: '', eyebrow: 'Ταξινόμηση σε κατηγορίες', heading: '', subtitle: 'Διάλεξε ενότητα. Βάλε κάθε στοιχείο στη σωστή κατηγορία και πάτησε «Έλεγχος».', credits: credits || '', year: new Date().getFullYear(), decks: [newSortDeck(1)] };
}
function normalizeSort(d) {
  const out = { ...newSort(''), ...d };
  out.decks = (d.decks || []).map((dk) => ({ label: '', ktitle: '', author: '', sub: '', ...dk, ps: (dk.ps || []).map((x) => ({ ...newSortItem(), ...x, cats: Array.isArray(x.cats) && x.cats.length ? x.cats.map((c) => ({ name: c.name || '', items: Array.isArray(c.items) && c.items.length ? c.items : [''] })) : newSortItem().cats })) }));
  out.decks.forEach((dk) => { if (!dk.ps.length) dk.ps = [newSortItem()]; });
  if (!out.decks.length) out.decks = [newSortDeck(1)];
  return out;
}
const sortCats = (x) => (x.cats || []).map((c) => ({ name: String(c.name || '').trim(), items: (c.items || []).map((v) => String(v).trim()).filter(Boolean) })).filter((c) => c.name || c.items.length);
const sortCount = (x) => sortCats(x).reduce((s, c) => s + c.items.length, 0);
function problemsOfSort(x) {
  const p = [];
  const cs = sortCats(x);
  if (cs.length < 2) p.push('Χρειάζονται τουλάχιστον 2 κατηγορίες.');
  if (cs.some((c) => !c.name)) p.push('Υπάρχει κατηγορία χωρίς όνομα.');
  if (cs.some((c) => !c.items.length)) p.push('Υπάρχει κατηγορία χωρίς στοιχεία.');
  if (sortCount(x) > 30) p.push('Πάνω από 30 στοιχεία — χώρισέ τα σε δύο ασκήσεις.');
  return p;
}
// Χρονολογία δημιουργίας (για το «© ΛΕΒΙΑΘΑΝ 2026 · όνομα»): αποθηκευμένη ή από την παλιά υπογραφή
const yearOf = (d) => Number(d.year) || Number((String(d.credits || '').match(/\b(19|20)\d{2}\b/) || [])[0]) || new Date().getFullYear();
const normalizeData = (d) => ({ ...normalizeAny(d), year: yearOf(d) });
const normalizeAny = (d) => (isHubData(d) ? normalizeHub(d) : isStoryData(d) ? normalizeStory(d) : isCwData(d) ? normalizeCw(d) : isParaData(d) ? normalizePara(d) : isSortData(d) ? normalizeSort(d) : normalizeQuiz(d));

// Αντιστοίχιση: στον Δημιουργό κρατάμε ζεύγη (tgts[i] ↔ items[i]) → ans = ταυτοτική
function normalizeQuiz(d) {
  const out = { ...newQuiz(''), ...d };
  out.decks = (d.decks || []).map((dk) => ({
    label: '', ktitle: '', author: '', sub: '', ...dk,
    qs: (dk.qs || []).map((q) => {
      if (q.t === 'drag' && Array.isArray(q.tgts)) {
        const ans = Array.isArray(q.ans) ? q.ans : q.tgts.map((_, i) => i);
        const items = q.tgts.map((_, i) => (q.items || [])[ans[i]] ?? '');
        return { ...newQuestion('drag'), ...q, items, ans: q.tgts.map((_, i) => i) };
      }
      return { ...newQuestion(q.t || 'mcq'), ...q };
    }),
  }));
  if (!out.decks.length) out.decks = [newDeck(1)];
  return out;
}
// Καθαρή μορφή για το αρχείο (χωρίς κενές επιλογές/παραπλανητικές)
function cleanForExport(d) {
  if (isStoryData(d) || isHubData(d)) return d;
  if (isCwData(d)) return { ...d, decks: d.decks.map((dk) => ({ ...dk, words: dk.words.map((x) => ({ w: String(x.w).trim(), c: String(x.c).trim() })).filter((x) => x.w || x.c) })) };
  if (isParaData(d)) return { ...d, decks: d.decks.map((dk) => ({ ...dk, ps: dk.ps.map((x) => ({ ...x, lines: paraLines(x) })) })) };
  if (isSortData(d)) return { ...d, decks: d.decks.map((dk) => ({ ...dk, ps: dk.ps.map((x) => ({ ...x, cats: sortCats(x) })) })) };
  return {
    ...d,
    decks: d.decks.map((dk) => ({
      ...dk,
      qs: dk.qs.map((q) => {
        if (q.t === 'drag') return { ...q, ans: q.tgts.map((_, i) => i) };
        if (q.t === 'mcq' && Array.isArray(q.fbs)) { const fbs = q.opts.map((_, k) => String(q.fbs[k] || '').trim()); const { fbs: _f, ...rest } = q; return fbs.some(Boolean) ? { ...rest, fbs } : rest; }
        if (q.t === 'gap') return { ...q, distractors: (q.distractors || []).map((s) => s.trim()).filter(Boolean) };
        if (q.t === 'order') return { ...q, lines: (q.lines || []).map((l) => String(l).trim()).filter(Boolean) };
        if (q.t === 'sort') return { ...q, cats: (q.cats || []).map((c) => ({ name: String(c.name || '').trim(), items: (c.items || []).map((x) => String(x).trim()).filter(Boolean) })).filter((c) => c.name || c.items.length) };
        if (q.t === 'cw') return { ...q, words: (q.words || []).map((x) => ({ w: String(x.w || '').trim(), c: String(x.c || '').trim() })).filter((x) => x.w || x.c) };
        return q;
      }),
    })),
  };
}
const marked = (text) => { const p = String(text || '').split(/\[([^\]]+)\]/); const r = []; for (let i = 1; i < p.length; i += 2) r.push(p[i]); return r; };

function problemsOf(q) {
  const p = [];
  if (!String(q.q || '').trim()) p.push('Λείπει η εκφώνηση.');
  if (q.t === 'mcq') {
    if ((q.opts || []).length < 2) p.push('Χρειάζονται τουλάχιστον 2 επιλογές.');
    if ((q.opts || []).some((o) => !String(o).trim())) p.push('Υπάρχει κενή επιλογή.');
  }
  if (q.t === 'drag') {
    if ((q.tgts || []).length < 2) p.push('Χρειάζονται τουλάχιστον 2 ζεύγη.');
    if ((q.tgts || []).some((x, i) => !String(x).trim() || !String(q.items[i] || '').trim())) p.push('Υπάρχει ζεύγος με κενό πεδίο.');
  }
  if (q.t === 'gap' && !marked(q.text).length) p.push('Δεν υπάρχει κενό: βάλτε τη σωστή λέξη σε [αγκύλες].');
  if (q.t === 'click') {
    if (!marked(q.text).length) p.push('Δεν υπάρχει σωστή λέξη: βάλτε τη σε [αγκύλες].');
  }
  if (['clkmc', 'clkyn', 'clkgap'].includes(q.t) && !marked(q.text).length) p.push('Δεν υπάρχει λέξη-στόχος: βάλτε τη σε [αγκύλες] στο απόσπασμα.');
  if (q.t === 'clkmc' || q.t === 'mcgap') {
    if ((q.opts || []).filter((o) => String(o).trim()).length < 2) p.push('Χρειάζονται τουλάχιστον 2 επιλογές.');
    if ((q.opts || []).some((o) => !String(o).trim())) p.push('Υπάρχει κενή επιλογή.');
  }
  if ((q.t === 'clkgap' || ((q.t === 'yngap' || q.t === 'mcgap') && !q.gate)) && !String(q.gapAns || '').trim()) p.push('Λείπει η σωστή απάντηση του κενού.');
  if (q.t === 'order') {
    const n = (q.lines || []).filter((l) => String(l).trim()).length;
    if (n < 3) p.push(`Χρειάζονται τουλάχιστον 3 περίοδοι (τώρα ${n}).`);
    if (n > 10) p.push('Πάνω από 10 περίοδοι — μέσα στο κουίζ προτείνονται έως 8.');
  }
  if (q.t === 'sort') {
    const cs = (q.cats || []).filter((c) => String(c.name || '').trim() || (c.items || []).some((x) => String(x).trim()));
    if (cs.length < 2) p.push('Χρειάζονται τουλάχιστον 2 κατηγορίες.');
    if (cs.some((c) => !String(c.name || '').trim())) p.push('Υπάρχει κατηγορία χωρίς όνομα.');
    if (cs.some((c) => !(c.items || []).some((x) => String(x).trim()))) p.push('Υπάρχει κατηγορία χωρίς στοιχεία.');
  }
  if (q.t === 'cw') {
    const ws = (q.words || []).filter((x) => String(x.w || '').trim() || String(x.c || '').trim());
    if (ws.filter((x) => cwNorm(x.w).length >= 2).length < 3) p.push('Χρειάζονται τουλάχιστον 3 λέξεις.');
    if (ws.some((x) => String(x.w || '').trim() && !String(x.c || '').trim())) p.push('Υπάρχει λέξη χωρίς ορισμό.');
    if (ws.some((x) => !String(x.w || '').trim() && String(x.c || '').trim())) p.push('Υπάρχει ορισμός χωρίς λέξη.');
  }
  return p;
}

// ═════════════════════════════════════════════════════════════════
// Excel (xlsx) — εξαγωγή / εισαγωγή ερωτήσεων του προτύπου κουίζ
// Μία γραμμή ανά ερώτηση· οι τύποι με λίστα (αντιστοίχιση, αναδιάταξη,
// ταξινόμηση, σταυρόλεξο) πιάνουν διαδοχικές γραμμές με τον ίδιο Α/Α.
// ═════════════════════════════════════════════════════════════════
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
let xlsxP = null;
const loadXlsx = () => xlsxP || (xlsxP = new Promise((res, rej) => {
  if (window.XLSX) return res(window.XLSX);
  const s = document.createElement('script'); s.src = XLSX_URL; s.async = true;
  s.onload = () => (window.XLSX ? res(window.XLSX) : rej(new Error('no XLSX')));
  s.onerror = () => { xlsxP = null; rej(new Error('Δεν φορτώθηκε η βιβλιοθήκη Excel (ελέγξτε τη σύνδεση).')); };
  document.head.appendChild(s);
}));
const XL_COLS = ['Ενότητα', 'Α/Α', 'Τύπος', 'Εκφώνηση', 'Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ', 'Σωστή', 'Κείμενο', 'Ρύθμιση', 'Σχόλιο σωστού', 'Σχόλιο λάθους', 'Παραπομπή', 'Δυσκολία', 'Σχόλιο Α', 'Σχόλιο Β', 'Σχόλιο Γ', 'Σχόλιο Δ', 'Σχόλιο Ε', 'Σχόλιο ΣΤ'];
const XL_OPT = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ'];
const XL_TYPE = { mcq: 'Πολλαπλής επιλογής', tf: 'Σωστό/Λάθος', drag: 'Αντιστοίχιση', gap: 'Συμπλήρωση κενών', click: 'Επιλογή λέξεων', order: 'Αναδιάταξη', sort: 'Ταξινόμηση', cw: 'Σταυρόλεξο' };
const XL_MULTI = ['drag', 'order', 'sort', 'cw'];
const xlN = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/\s+/g, ' ').trim();
function xlType(s) {
  const x = xlN(s); if (!x) return '';
  if (XL_TYPE[x]) return x;
  const rules = [['mcq', /^πολλαπλ|^πολ\.|^mcq/], ['tf', /^σωστο|^σ\/λ|^tf/], ['drag', /^αντιστοιχ|^drag/], ['gap', /^συμπληρ|^κεν|^gap/], ['click', /^επιλογη λεξ|^υπογραμ|^click/], ['order', /^αναδιατ|^σειρα|^order/], ['sort', /^ταξινομ|^κατηγορ|^sort/], ['cw', /^σταυρολ|^cw/]];
  const r = rules.find(([, re]) => re.test(x)); return r ? r[0] : '?';
}
const xlSettings = (s) => xlN(s).split(/[,;·]/).map((x) => x.trim()).filter(Boolean);

function quizToSheets(data) {
  const rows = [XL_COLS];
  const base = (dk, n, q) => ({ 'Ενότητα': dk.label || '', 'Α/Α': n, 'Τύπος': XL_TYPE[q.t] || q.t, 'Εκφώνηση': q.q || '', 'Σχόλιο σωστού': q.fbC || '', 'Σχόλιο λάθους': q.fbW || '', 'Παραπομπή': q.ref || '', 'Δυσκολία': +q.diff || '' });
  const push = (o) => rows.push(XL_COLS.map((c) => (o[c] == null ? '' : o[c])));
  data.decks.forEach((dk) => (dk.qs || []).forEach((q, i) => {
    const n = i + 1, b = base(dk, n, q), cont = { 'Ενότητα': dk.label || '', 'Α/Α': n };
    if (q.t === 'mcq') { const o = { ...b, 'Σωστή': LABS[q.ans] || '' }; (q.opts || []).slice(0, 6).forEach((t, k) => { o[XL_OPT[k]] = t; o['Σχόλιο ' + XL_OPT[k]] = (q.fbs || [])[k] || ''; }); push(o); }
    else if (q.t === 'tf') { const L = q.labels || ['Σωστό', 'Λάθος']; push({ ...b, 'Α': L[0], 'Β': L[1], 'Σωστή': L[q.ans | 0] }); }
    else if (q.t === 'gap') { const o = { ...b, 'Κείμενο': q.text || '', 'Ρύθμιση': [q.mode === 'select' ? 'λίστα' : '', q.strict ? 'αυστηρά' : ''].filter(Boolean).join(', ') }; (q.distractors || []).filter((x) => String(x).trim()).slice(0, 6).forEach((t, k) => { o[XL_OPT[k]] = t; }); push(o); }
    else if (q.t === 'click') push({ ...b, 'Κείμενο': q.text || '' });
    else if (q.t === 'drag') (q.tgts || []).forEach((t, k) => push({ ...(k ? cont : b), 'Α': t, 'Β': (q.items || [])[Array.isArray(q.ans) ? q.ans[k] : k] ?? '' }));
    else if (q.t === 'order') (q.lines || []).filter((l) => String(l).trim()).forEach((l, k) => push({ ...(k ? cont : { ...b, 'Ρύθμιση': q.fixFirst ? 'σταθερή 1η' : '' }), 'Α': l }));
    else if (q.t === 'sort') { let k = 0; (q.cats || []).forEach((c) => (c.items || []).filter((x) => String(x).trim()).forEach((it) => { push({ ...(k ? cont : b), 'Α': c.name, 'Β': it }); k++; })); if (!k) push(b); }
    else if (q.t === 'cw') (q.words || []).filter((x) => String(x.w || '').trim()).forEach((x, k) => push({ ...(k ? cont : { ...b, 'Ρύθμιση': (q.seed | 0) > 1 ? 'διάταξη ' + q.seed : '' }), 'Α': x.w, 'Β': x.c }));
    else push(b);
  }));
  const decks = [['Ενότητα', 'Τίτλος', 'Συγγραφέας', 'Θεματικοί άξονες']].concat(data.decks.map((d) => [d.label || '', d.ktitle || '', d.author || '', d.sub || '']));
  const gen = [['Ρύθμιση', 'Τιμή'], ['Τίτλος εφαρμογής', data.title || ''], ['Μικρή επικεφαλίδα', data.eyebrow || ''], ['Μεγάλος τίτλος', data.heading || ''], ['Υπότιτλος', data.subtitle || ''], ['Όνομα δημιουργού', data.credits || ''], ['Χρονολογία', data.year || ''], ['Ανακάτεμα ερωτήσεων', data.shuffleQs ? 'ναι' : 'όχι'], ['Ανακάτεμα επιλογών', data.shuffleOpts ? 'ναι' : 'όχι']];
  const help = [['Οδηγίες συμπλήρωσης (φύλλο «Ερωτήσεις»)'], [''],
    ['Κάθε ερώτηση έχει Ενότητα και Α/Α. Οι ενότητες εμφανίζονται με τη σειρά που γράφονται.'],
    ['Πολλαπλής επιλογής: επιλογές στις στήλες Α–ΣΤ· «Σωστή» = το γράμμα (π.χ. Β).'],
    ['Σωστό/Λάθος: «Σωστή» = Σωστό ή Λάθος (στις Α/Β μπορείτε να αλλάξετε τις λέξεις, π.χ. Ναι/Όχι).'],
    ['Συμπλήρωση κενών: «Κείμενο» με τις σωστές λέξεις σε [αγκύλες], π.χ. «Ο [ήλιος] λάμπει». Εναλλακτικές σωστές: [ήλιος|Ήλιος].'],
    ['   «Ρύθμιση» = λίστα → ο μαθητής διαλέγει από λίστα· οι στήλες Α–ΣΤ δίνουν παραπλανητικές λέξεις. «αυστηρά» = μετρούν οι τόνοι.'],
    ['Επιλογή λέξεων: «Κείμενο» με τις σωστές λέξεις σε [αγκύλες]· ο μαθητής τις πατά.'],
    ['Τύποι με λίστα — μία γραμμή ανά στοιχείο, με τον ΙΔΙΟ Α/Α (Τύπος και Εκφώνηση μόνο στην 1η γραμμή):'],
    ['   Αντιστοίχιση: Α = στοιχείο αριστερής στήλης, Β = το σωστό ταίρι του.'],
    ['   Αναδιάταξη: Α = περίοδος, με τη ΣΩΣΤΗ σειρά. «Ρύθμιση» = σταθερή 1η → η 1η μένει στη θέση της.'],
    ['   Ταξινόμηση: Α = κατηγορία, Β = στοιχείο της (μία γραμμή για κάθε στοιχείο).'],
    ['   Σταυρόλεξο: Α = λέξη, Β = ορισμός. Το πλέγμα στήνεται αυτόματα. «Ρύθμιση» = διάταξη 2, 3… για άλλη τοποθέτηση.'],
    ['Προαιρετικά: Σχόλιο σωστού, Σχόλιο λάθους, Παραπομπή (π.χ. θεωρία), Δυσκολία (1–5).'],
    ['Πολλαπλής επιλογής: «Σχόλιο Α»–«Σχόλιο ΣΤ» = σχόλιο που εμφανίζεται όταν ο μαθητής διαλέξει τη συγκεκριμένη επιλογή.'],
    ['Δέχεται επίσης αρχεία με τη μορφή ΤΥΠΟΣ Α (στήλες ID, Κατηγορία, Δυσκολία, Τύπος YN/MC/DD/CLK/GAP/ORD/SORT, Απόσπασμα, Κείμενο Ερώτησης…).'],
    ['   ORD: περίοδοι με τη σωστή σειρά στο «Απόσπασμα», χωρισμένες με «|» (Σωστή Απάντηση = σταθερή 1η, προαιρετικά).'],
    ['   SORT: Αριστερά 1–4 = κατηγορίες· Δεξιά 1–4 = τα στοιχεία της αντίστοιχης κατηγορίας, χωρισμένα με «|».'],
    ['Φύλλο «Ενότητες»: τίτλος, συγγραφέας, άξονες κάθε κάρτας. Φύλλο «Γενικά»: η αρχική οθόνη.']];
  return { rows, decks, gen, help };
}
async function exportQuizXlsx(data, fileName) {
  const X = await loadXlsx();
  const { rows, decks, gen, help } = quizToSheets(data);
  const wb = X.utils.book_new();
  const ws = X.utils.aoa_to_sheet(rows);
  ws['!cols'] = [14, 5, 18, 40, 22, 22, 22, 22, 18, 18, 10, 50, 14, 24, 24, 16, 9, 24, 24, 24, 24, 20, 20].map((w) => ({ wch: w }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  X.utils.book_append_sheet(wb, ws, 'Ερωτήσεις');
  const wd = X.utils.aoa_to_sheet(decks); wd['!cols'] = [16, 34, 22, 34].map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, wd, 'Ενότητες');
  const wg = X.utils.aoa_to_sheet(gen); wg['!cols'] = [{ wch: 22 }, { wch: 60 }]; X.utils.book_append_sheet(wb, wg, 'Γενικά');
  const wh = X.utils.aoa_to_sheet(help); wh['!cols'] = [{ wch: 120 }]; X.utils.book_append_sheet(wb, wh, 'Οδηγίες');
  const name = (String(fileName || 'kouiz').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'kouiz') + '.xlsx';
  const blob = new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
// Ένα παράδειγμα από κάθε τύπο — για «Υπόδειγμα Excel»
function sampleQuizData(credits) {
  const d = newQuiz(credits, 'quiz-xlsx-deck'); d.title = 'Κουίζ από Excel'; d.heading = 'Κουίζ από *Excel*';
  d.decks = [{ label: 'Ενότητα 1', ktitle: 'Παραδείγματα τύπων', author: '', sub: 'Ένα παράδειγμα από κάθε τύπο', qs: [
    { ...newQuestion('mcq'), q: 'Ποια έγκλιση εκφράζει εντολή;', opts: ['Οριστική', 'Προστακτική', 'Υποτακτική', ''], ans: 1 },
    { ...newQuestion('tf'), q: 'Η παθητική σύνταξη αποσιωπά συχνά τον δράστη.', ans: 0 },
    { ...newQuestion('drag'), tgts: ['Μεταφορά', 'Παρομοίωση', 'Υπερβολή'], items: ['«μύγα ενοχλητική»', '«σαν μύγα»', '«χίλιες φορές»'], ans: [0, 1, 2] },
    { ...newQuestion('gap'), text: 'Η ονοματοποίηση κάνει τον λόγο πιο [πυκνό] και [απρόσωπο].', mode: 'select', distractors: ['ζωντανό'] },
    { ...newQuestion('click'), q: 'Επίλεξε τα ρήματα.', text: 'Ο Θανάσης [έπαιζε] κάθε βράδυ και [ξεχνούσε] τον χρόνο.' },
    { ...newQuestion('order'), lines: ['Ο αθλητισμός ωφελεί τον άνθρωπο.', 'Αρχικά, ενισχύει την υγεία.', 'Επιπλέον, μειώνει το άγχος.', 'Συνεπώς, αξίζει να γίνει συνήθεια.'], fixFirst: true },
    { ...newQuestion('sort'), cats: [{ name: 'Αιτιολογικές', items: ['επειδή έβρεχε', 'αφού το ήθελες'] }, { name: 'Τελικές', items: ['για να μάθει', 'να τον δει'] }] },
    { ...newQuestion('clkmc'), q: 'Εντόπισε την αναφορική πρόταση.', text: 'Το βιβλίο [που μου έδωσες] είναι ωραίο.', q2: 'Ποια είναι η συντακτική λειτουργία της;', opts: ['Υποκείμενο', 'Προσδιορισμός', 'Αντικείμενο', ''], ans: 1 },
    { ...newQuestion('clkyn'), q: 'Εντόπισε τη δευτερεύουσα πρόταση.', text: 'Θα έρθω [όταν τελειώσω].', q2: 'Είναι χρονική;', ans: 0 },
    { ...newQuestion('clkgap'), q: 'Εντόπισε το αναφορικό επίρρημα.', text: 'Πήγαμε [όπου] μας είπες.', q2: 'Γράψε το είδος του: __________ επίρρημα.', gapAns: 'τοπικό' },
    { ...newQuestion('yngap'), q: 'Είναι αναφορική η πρόταση «που μου έδωσες»;', text: 'Το βιβλίο που μου έδωσες είναι ωραίο.', q2: 'Γράψε την αναφορική αντωνυμία που αντικαθιστά το «που»: το βιβλίο __________ μου έδωσες.', ans: 0, gapAns: 'το οποίο' },
    { ...newQuestion('cw'), words: [{ w: 'μεταφορά', c: 'Σχήμα λόγου με μεταφορά σημασίας' }, { w: 'παρομοίωση', c: 'Σύγκριση με το «σαν»' }, { w: 'ασύνδετο', c: 'Παράθεση χωρίς συνδέσμους' }, { w: 'αντίθεση', c: 'Αντιπαράθεση εννοιών' }] },
  ] }];
  return d;
}
// Μορφή εφαρμογών ΜΗΤΣΕΛΟΣ: ID | Ενεργό | Κατηγορία | Δυσκολία | Τύπος (YN/MC/DD/CLK/GAP) | Απόσπασμα |
// Κείμενο Ερώτησης | Επιλογή Α–Δ | Σωστή Απάντηση | Αριστερά 1–4 | Δεξιά 1–4 | Λέξη-Στόχος | Διόρθωση 1–4 | Θεωρία
const stripTags = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').trim();
// mx (προαιρετικό): συλλέγει την αρχική γραμμή κάθε ερώτησης, ώστε η εξαγωγή να γράφει ξανά την ΙΔΙΑ μορφή.
// Ανενεργές γραμμές και τύποι που δεν επεξεργάζονται εδώ (CLKMC, CLKYN, CLKGAP…) δεν χάνονται: μένουν αυτούσιες στο mx.raw.
const xlLat = (s) => s.replace(/[αβεζηικμνορτυχ]/g, (ch) => ({ α: 'a', β: 'b', ε: 'e', ζ: 'z', η: 'h', ι: 'i', κ: 'k', μ: 'm', ν: 'n', ο: 'o', ρ: 'p', τ: 't', υ: 'y', χ: 'x' }[ch]));
function mitselosRows(all, hi, col, getDeck, warnings, mx) {
  const T = { yn: 'tf', mc: 'mcq', dd: 'drag', clk: 'click', gap: 'gap', ord: 'order', sort: 'sort', cat: 'sort', clkmc: 'clkmc', clkyn: 'clkyn', clktf: 'clkyn', clkgap: 'clkgap', yngap: 'yngap', mcgap: 'mcgap' };
  const keep = (pos, r) => { if (mx) mx.raw.push({ pos, row: r.slice() }); };
  all.slice(hi + 1).forEach((r, ri) => {
    if (!r.some((c) => c)) return;
    const line = hi + ri + 2, id = col(r, 'ID') || ('γρ. ' + line);
    if (/^(false|0|οχι|ψευδεσ|no)$/.test(xlN(col(r, 'Ενεργό')))) { keep(ri, r); return; }
    const raw = col(r, 'Τύπος'), tk = xlLat(xlN(raw)), t = T[tk] || T[xlN(raw)] || xlType(raw);
    if (!t || t === '?') { keep(ri, r); warnings.push(`${id}: ο τύπος «${raw || '—'}» δεν επεξεργάζεται εδώ` + (mx ? ' — μένει αυτούσιος στην εξαγωγή xlsx.' : ' — παραλείφθηκε.')); return; }
    const cat = col(r, 'Κατηγορία'), deck = getDeck(cat ? (/^[\d.]+$/.test(cat) ? 'Ενότητα ' + cat : cat) : '');
    const exc = stripTags(col(r, 'Απόσπασμα')), qt = stripTags(col(r, 'Κείμενο Ερώτησης'));
    const withExc = (x) => (exc ? `*${exc.replace(/\*/g, '')}*\n\n` : '') + x;
    const fixes = [1, 2, 3, 4].map((i) => stripTags(col(r, 'Διόρθωση ' + i)));
    const L = (s) => ['α', 'β', 'γ', 'δ', 'ε', 'στ'].indexOf(xlN(s));
    let q = null;
    if (t === 'tf') {
      q = { ...newQuestion('tf'), q: withExc(qt), labels: [col(r, 'Επιλογή Α') || 'Ναι', col(r, 'Επιλογή Β') || 'Όχι'], ans: L(col(r, 'Σωστή Απάντηση')) === 1 ? 1 : 0 };
    } else if (t === 'mcq') {
      const o = ['Α', 'Β', 'Γ', 'Δ'].map((k) => stripTags(col(r, 'Επιλογή ' + k))); while (o.length > 2 && !o[o.length - 1]) o.pop();
      let ans = L(col(r, 'Σωστή Απάντηση')); if (ans < 0 || ans >= o.length) { warnings.push(`${id}: δεν βρέθηκε σωστή απάντηση — ορίστηκε η Α.`); ans = 0; }
      q = { ...newQuestion('mcq'), q: withExc(qt), opts: o, ans };
      const nf = fixes.filter(Boolean).length;
      if (nf > 1) q.fbs = o.map((_, k) => fixes[k] || ''); else if (nf === 1) { q.fbC = fixes.find(Boolean); q.fbW = q.fbC; }
    } else if (t === 'drag') {
      const lefts = [1, 2, 3, 4].map((i) => stripTags(col(r, 'Αριστερά ' + i))).filter(Boolean);
      const rights = [1, 2, 3, 4].map((i) => stripTags(col(r, 'Δεξιά ' + i))).filter(Boolean);
      const ans = lefts.map((_, i) => i);
      [...col(r, 'Σωστή Απάντηση').matchAll(/Αριστερά\s*(\d+)\s*(?:→|->|=)\s*Δεξιά\s*(\d+)/gi)].forEach((m) => { const a = +m[1] - 1, b = +m[2] - 1; if (a >= 0 && a < lefts.length && b >= 0 && b < rights.length) ans[a] = b; });
      q = { ...newQuestion('drag'), q: withExc(qt), tgts: lefts, items: rights, ans };
    } else if (COMBO_T.includes(t)) {
      // Σύνθετοι: «Κείμενο Ερώτησης» = οδηγία 1ου σκέλους || οδηγία 2ου σκέλους
      const qp = qt.split('||'); const q1 = qp[0].trim(), q2 = qp.slice(1).join('||').trim();
      let text = exc; const miss = [];
      const ynF = t === 'yngap' || t === 'mcgap';
      if (!ynF) col(r, 'Λέξη-Στόχος').split('|').map((x) => x.trim()).filter(Boolean).forEach((w) => {
        const tryMark = (x) => { const i = text.indexOf(x); if (i < 0 || !x) return false; text = text.slice(0, i) + '[' + x + ']' + text.slice(i + x.length); return true; };
        if (!tryMark(w)) { const parts = w.split('/').map((x) => x.trim()).filter(Boolean); if (!(parts.length > 1 && parts.every(tryMark))) miss.push(w); }
      });
      if (miss.length) warnings.push(`${id}: η λέξη-στόχος «${miss.join(', ')}» δεν βρέθηκε στο απόσπασμα.`);
      const sw = stripTags(col(r, 'Σωστή Απάντηση'));
      q = { ...newQuestion(t), q: q1 || (ynF ? '' : 'Εντόπισε τις λέξεις που ζητούνται.'), q2, text };
      if (t === 'clkmc') {
        const o = ['Α', 'Β', 'Γ', 'Δ'].map((k) => stripTags(col(r, 'Επιλογή ' + k))); while (o.length > 2 && !o[o.length - 1]) o.pop();
        let ans = L(sw); if (ans < 0 || ans >= o.length) { warnings.push(`${id}: δεν βρέθηκε σωστή απάντηση — ορίστηκε η Α.`); ans = 0; }
        q.opts = o; q.ans = ans;
        const nf = fixes.filter(Boolean).length; if (nf > 1) q.fbs = o.map((_, k) => fixes[k] || '');
      } else if (t === 'clkyn') {
        q.labels = [col(r, 'Επιλογή Α') || 'Ναι', col(r, 'Επιλογή Β') || 'Όχι']; q.ans = L(sw) === 1 ? 1 : 0;
      } else if (t === 'clkgap') {
        q.gapAns = sw;
      } else if (t === 'mcgap') {
        const o = ['Α', 'Β', 'Γ', 'Δ'].map((k) => stripTags(col(r, 'Επιλογή ' + k))); while (o.length > 2 && !o[o.length - 1]) o.pop();
        const gt = !sw.includes('||'), sp = gt ? sw.split(/→|->/) : sw.split('||');
        let ans = L(sp[0].trim()); if (ans < 0 || ans >= o.length) { warnings.push(`${id}: MCGAP — δεν βρέθηκε το γράμμα της σωστής επιλογής — ορίστηκε η Α.`); ans = 0; }
        q.opts = o; q.ans = ans; q.gapAns = sp.slice(1).join(gt ? '→' : '||').trim(); q.gate = gt;
        if (!gt && !q.gapAns) warnings.push(`${id}: MCGAP — η «Σωστή Απάντηση» θέλει τη μορφή «Α || απάντηση κενού».`);
        const nf = fixes.filter(Boolean).length; if (nf > 1) q.fbs = o.map((_, k) => fixes[k] || '');
      } else {
        q.labels = [col(r, 'Επιλογή Α') || 'Ναι', col(r, 'Επιλογή Β') || 'Όχι'];
        if (sw.includes('||')) { const sp = sw.split('||'); q.ans = L(sp[0].trim()) === 1 ? 1 : 0; q.gapAns = sp.slice(1).join('||').trim(); q.gate = false;
          if (!q.gapAns) warnings.push(`${id}: YNGAP — η «Σωστή Απάντηση» θέλει τη μορφή «Α || απάντηση κενού».`); }
        else { const sp = sw.split(/→|->/); q.ans = L(sp[0].trim()) === 1 ? 1 : 0; q.gapAns = (sp[1] || '').trim(); q.gate = true; }
      }
    } else if (t === 'click') {
      let text = exc; const miss = [];
      col(r, 'Λέξη-Στόχος').split('|').map((x) => x.trim()).filter(Boolean).forEach((w) => {
        const tryMark = (x) => { const i = text.indexOf(x); if (i < 0 || !x) return false; text = text.slice(0, i) + '[' + x + ']' + text.slice(i + x.length); return true; };
        if (!tryMark(w)) { const parts = w.split('/').map((x) => x.trim()).filter(Boolean); if (!(parts.length > 1 && parts.every(tryMark))) miss.push(w); }
      });
      if (miss.length) warnings.push(`${id}: η λέξη-στόχος «${miss.join(', ')}» δεν βρέθηκε στο απόσπασμα.`);
      q = { ...newQuestion('click'), q: qt || 'Επίλεξε τις λέξεις που ζητούνται.', text };
    } else if (t === 'gap') {
      const alts = col(r, 'Σωστή Απάντηση').split(/[|/]/).map((x) => x.trim()).filter(Boolean);
      const m = qt.match(/^(συμπλ[ηή]ρωσε[^.:]*[.:])\s*/i);
      let instr = m ? m[1] : 'Συμπλήρωσε το κενό.', rest = m ? qt.slice(m[0].length) : qt;
      const blank = '[' + (alts.join('|') || '…') + ']', word = /\p{L}/u.test(alts[0] || '');
      // «αξιοποι__στε» (κενό μέσα σε λέξη) → όλη η λέξη· «____διαφέρει» → κενό + διάστημα
      const fill = (x) => { const m = x.match(/\p{L}+_{2,3}\p{L}+/u); if (m) return x.replace(m[0], blank);
        return x.replace(/(\p{L})?_{2,}(\p{L})?/u, (_, a, c) => (a ? a + (word ? ' ' : '') : '') + blank + (c ? ' ' + c : '')); };
      if (/_{2,}/.test(rest)) q = { ...newQuestion('gap'), q: withExc(instr), text: fill(rest) };
      else if (/_{2,}/.test(exc)) q = { ...newQuestion('gap'), q: qt || 'Συμπλήρωσε το κενό.', text: fill(exc) }; // το κενό είναι στο απόσπασμα
      else { warnings.push(`${id}: δεν βρέθηκε «____» στο κείμενο — το κενό μπήκε στο τέλος.`); q = { ...newQuestion('gap'), q: withExc(instr), text: rest + ' ' + blank }; }
    } else if (t === 'order') {
      // ORD: οι περίοδοι με τη ΣΩΣΤΗ σειρά στο «Απόσπασμα», χωρισμένες με «|» (ή στις Επιλογές Α–Δ)
      let lines = exc.split('|').map((x) => x.trim()).filter(Boolean);
      if (lines.length < 2) lines = stripTags(col(r, 'Σωστή Απάντηση')).split('|').map((x) => x.trim()).filter(Boolean);
      if (lines.length < 2) lines = ['Α', 'Β', 'Γ', 'Δ'].map((k) => stripTags(col(r, 'Επιλογή ' + k))).filter(Boolean);
      if (lines.length < 2) { keep(ri, r); warnings.push(`${id}: ORD χωρίς περιόδους (γράψτε τες στο «Απόσπασμα» χωρισμένες με «|») — παραλείφθηκε.`); return; }
      q = { ...newQuestion('order'), q: qt || 'Βάλε τις περιόδους στη σωστή σειρά.', lines, fixFirst: /σταθερ|fix/.test(xlN(col(r, 'Σωστή Απάντηση'))) };
    } else if (t === 'sort' && tk === 'cat') {
      const names = ['Α', 'Β', 'Γ', 'Δ'].map((k) => stripTags(col(r, 'Επιλογή ' + k)));
      const cats = names.map((name) => ({ name, items: [] }));
      col(r, 'Σωστή Απάντηση').split('|').forEach((pair) => { const m = pair.split(/→|->|=/); if (m.length < 2) return; const k = L(m[m.length - 1].trim()); const it = stripTags(m.slice(0, -1).join('→')).trim(); if (k >= 0 && k < cats.length && it) cats[k].items.push(it); });
      const cs = cats.filter((c) => c.name || c.items.length);
      if (cs.length < 2) { keep(ri, r); warnings.push(`${id}: CAT με λιγότερες από 2 κατηγορίες — παραλείφθηκε.`); return; }
      q = { ...newQuestion('sort'), q: withExc(qt || 'Ταξινόμησε τα στοιχεία στις σωστές κατηγορίες.'), cats: cs };
    } else if (t === 'sort') {
      // SORT: Αριστερά 1–4 = κατηγορίες· Δεξιά 1–4 = τα στοιχεία της καθεμιάς, χωρισμένα με «|»
      const cats = [1, 2, 3, 4].map((i) => ({ name: stripTags(col(r, 'Αριστερά ' + i)), items: stripTags(col(r, 'Δεξιά ' + i)).split('|').map((x) => x.trim()).filter(Boolean) })).filter((c) => c.name || c.items.length);
      if (cats.length < 2) { keep(ri, r); warnings.push(`${id}: SORT με λιγότερες από 2 κατηγορίες (Αριστερά 1–4 / Δεξιά 1–4) — παραλείφθηκε.`); return; }
      q = { ...newQuestion('sort'), q: withExc(qt || 'Ταξινόμησε τα στοιχεία στις σωστές κατηγορίες.'), cats };
    }
    if (!q) { keep(ri, r); warnings.push(`${id}: ο τύπος «${raw}» δεν υποστηρίζεται σε αυτή τη μορφή` + (mx ? ' — μένει αυτούσιος στην εξαγωγή xlsx.' : ' — παραλείφθηκε.')); return; }
    if (t !== 'mcq' && !((t === 'clkmc' || t === 'mcgap') && q.fbs) && fixes[0]) { q.fbC = fixes[0]; q.fbW = fixes[0]; }
    const df = parseInt(col(r, 'Δυσκολία')); if (df >= 1 && df <= 5) q.diff = df;
    if (mx) { q.mx = { pos: ri, row: r.slice() }; q.th = String(col(r, 'Θεωρία') || '').trim(); }
    deck.qs.push(q);
  });
}
// ── Εγγενής ανάγνωση xlsx (zip + XML) → { SheetNames, sheets: { όνομα: [[κελιά]] } } ──
function unzipIdx(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Δεν είναι αρχείο xlsx');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {}; const td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    out[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { m, cs, lo }; p += 46 + nl + xl + cl;
  }
  return { u8, dv, out };
}
async function unzipTxt(z, name) {
  const f = z.out[name]; if (!f) return null;
  const { u8, dv } = z; const h = f.lo; const s = h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true);
  const data = u8.subarray(s, s + f.cs);
  if (f.m === 0) return new TextDecoder().decode(data);
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();
  return new TextDecoder().decode(buf);
}
const xDoc = (t) => new DOMParser().parseFromString(t, 'application/xml');
const xAll = (n, tag) => Array.from(n.getElementsByTagNameNS('*', tag));
const xTxt = (n) => xAll(n, 't').filter((t) => !(t.parentNode && t.parentNode.localName === 'rPh')).map((t) => t.textContent).join('');
const xCol = (ref) => { let k = 0; for (const ch of String(ref).replace(/\d+/g, '')) k = k * 26 + (ch.charCodeAt(0) - 64); return k - 1; };
async function readXlsxNative(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  const z = unzipIdx(new Uint8Array(buf));
  const wbX = await unzipTxt(z, 'xl/workbook.xml'); if (!wbX) throw new Error('Λείπει το workbook.xml');
  const relX = await unzipTxt(z, 'xl/_rels/workbook.xml.rels'); const rels = {};
  if (relX) xAll(xDoc(relX), 'Relationship').forEach((r) => { let t = r.getAttribute('Target') || ''; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t; rels[r.getAttribute('Id')] = t.replace(/\/\.\//g, '/'); });
  const ssX = await unzipTxt(z, 'xl/sharedStrings.xml'); const shared = ssX ? xAll(xDoc(ssX), 'si').map(xTxt) : [];
  const SheetNames = []; const sheets = {};
  for (const sh of xAll(xDoc(wbX), 'sheet')) {
    const name = sh.getAttribute('name');
    const rid = sh.getAttribute('r:id') || (Array.from(sh.attributes).find((a) => a.localName === 'id' && a.name !== 'sheetId') || {}).value;
    const sx = rels[rid] ? await unzipTxt(z, rels[rid]) : null; if (sx == null) continue;
    const rows = [];
    xAll(xDoc(sx), 'row').forEach((rowEl) => {
      const row = [];
      xAll(rowEl, 'c').forEach((c, i) => {
        const ci = c.getAttribute('r') ? xCol(c.getAttribute('r')) : i; const t = c.getAttribute('t'); const vEl = xAll(c, 'v')[0]; const v = vEl ? vEl.textContent : '';
        row[ci] = t === 's' ? (shared[parseInt(v, 10)] ?? '') : t === 'inlineStr' ? xTxt(c) : t === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : v;
      });
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
      if (row.some((x) => String(x).trim() !== '')) rows.push(row);
    });
    SheetNames.push(name); sheets[name] = rows;
  }
  if (!SheetNames.length) throw new Error('Δεν βρέθηκαν φύλλα');
  return { SheetNames, sheets };
}

// Ανάγνωση xlsx/csv → δεδομένα κουίζ  { data, n, warnings }
async function importQuizXlsx(file, credits) {
  const buf = await file.arrayBuffer();
  let wb = null;
  if (/\.xlsx$/i.test(file.name || '')) { try { wb = await readXlsxNative(buf); } catch { wb = null; } }
  if (!wb) {
    const X = await loadXlsx(); const w = X.read(buf, { type: 'array' }); const sheets = {};
    w.SheetNames.forEach((n) => { sheets[n] = X.utils.sheet_to_json(w.Sheets[n], { header: 1, defval: '', raw: false, blankrows: false }); });
    wb = { SheetNames: w.SheetNames, sheets };
  }
  const findSheet = (re) => wb.SheetNames.find((n) => re.test(xlN(n)));
  const aoa = (name) => (name ? (wb.sheets[name] || []).map((r) => r.map((c) => String(c == null ? '' : c))) : []);
  const qName = findSheet(/ερωτησ/) || wb.SheetNames[0];
  const all = aoa(qName).map((r) => r.map((c) => String(c == null ? '' : c).trim()));
  const hi = all.findIndex((r) => r.some((c) => xlN(c) === 'τυποσ'));
  if (hi < 0) throw new Error('Δεν βρέθηκε γραμμή επικεφαλίδων με στήλη «Τύπος» (φύλλο «' + qName + '»).');
  const H = {}; all[hi].forEach((c, i) => { const k = xlN(c); if (k && H[k] == null) H[k] = i; });
  const col = (r, name) => { const i = H[xlN(name)]; return i == null ? '' : (r[i] || ''); };
  const warnings = []; const decks = []; const deckOf = {};
  let cur = null, lastDeck = '';
  const getDeck = (label) => { const k = label || 'Ενότητα 1'; if (!deckOf[k]) { deckOf[k] = { label: k, ktitle: '', author: '', sub: '', qs: [] }; decks.push(deckOf[k]); } return deckOf[k]; };
  const finish = () => {
    if (!cur) return; const { t, rows, b, deck } = cur;
    let q = null; const r0 = rows[0];
    const opts = (r) => XL_OPT.map((o) => col(r, o));
    if (t === 'mcq') { const o = opts(r0); while (o.length > 2 && !o[o.length - 1]) o.pop(); const s = xlN(col(r0, 'Σωστή')); let ans = LABS.findIndex((L) => xlN(L) === s); if (ans < 0 && /^\d+$/.test(s)) ans = +s - 1; if (ans < 0) ans = o.findIndex((x) => xlN(x) === s && s); if (ans < 0) { ans = 0; warnings.push(`${deck.label} · ${b.n}: δεν βρέθηκε σωστή απάντηση — ορίστηκε η Α.`); } q = { ...newQuestion('mcq'), opts: o, ans }; }
    else if (t === 'tf') { const L = [col(r0, 'Α') || 'Σωστό', col(r0, 'Β') || 'Λάθος']; const s = xlN(col(r0, 'Σωστή')); const ans = (s === xlN(L[1]) || /^λαθ|^οχι|^β$|^false|^0$/.test(s)) ? 1 : 0; q = { ...newQuestion('tf'), labels: L, ans }; }
    else if (t === 'gap') { const set = xlSettings(col(r0, 'Ρύθμιση')); q = { ...newQuestion('gap'), text: col(r0, 'Κείμενο') || b.q, mode: set.some((x) => /^λιστ|^επιλογ|select/.test(x)) ? 'select' : 'type', strict: set.some((x) => /^αυστηρ|strict/.test(x)), distractors: opts(r0).filter(Boolean) }; if (q.text === b.q) b.q = ''; }
    else if (t === 'click') { q = { ...newQuestion('click'), text: col(r0, 'Κείμενο') }; }
    else if (t === 'drag') { const pr = rows.map((r) => [col(r, 'Α'), col(r, 'Β')]).filter((p) => p[0] || p[1]); q = { ...newQuestion('drag'), tgts: pr.map((p) => p[0]), items: pr.map((p) => p[1]), ans: pr.map((_, i) => i) }; }
    else if (t === 'order') { q = { ...newQuestion('order'), lines: rows.map((r) => col(r, 'Α')).filter(Boolean), fixFirst: xlSettings(col(r0, 'Ρύθμιση')).some((x) => /^σταθερ|^fix/.test(x)) }; }
    else if (t === 'sort') { const cats = []; rows.forEach((r) => { const c = col(r, 'Α'), it = col(r, 'Β'); if (!c && !it) return; let cc = cats.find((x) => xlN(x.name) === xlN(c)); if (!cc) { cc = { name: c, items: [] }; cats.push(cc); } if (it) cc.items.push(it); }); q = { ...newQuestion('sort'), cats: cats.length ? cats : newQuestion('sort').cats }; }
    else if (t === 'cw') { const m = col(r0, 'Ρύθμιση').match(/\d+/); q = { ...newQuestion('cw'), words: rows.map((r) => ({ w: col(r, 'Α'), c: col(r, 'Β') })).filter((x) => x.w || x.c), seed: m ? Math.max(1, +m[0]) : 1 }; }
    if (q) {
      if (b.q) q.q = b.q; q.fbC = b.fbC; q.fbW = b.fbW; q.ref = b.ref;
      const df = parseInt(col(r0, 'Δυσκολία')); if (df >= 1 && df <= 5) q.diff = df;
      if (t === 'mcq') { const fb = q.opts.map((_, k) => col(r0, 'Σχόλιο ' + XL_OPT[k])); if (fb.some(Boolean)) q.fbs = fb; }
      deck.qs.push(q);
    }
    cur = null;
  };
  const isMit = H[xlN('Κείμενο Ερώτησης')] != null && H[xlN('Κατηγορία')] != null;
  // Μορφή ΜΗΤΣΕΛΟΣ: κρατάμε ολόκληρο το βιβλίο (επικεφαλίδες, φύλλα «Κατηγορίες», «Θεωρία» κ.ά.) για την εξαγωγή στην ίδια μορφή
  const mx = isMit ? { v: 1, sheet: qName, header: all[hi].slice(), pre: all.slice(0, hi), raw: [], order: wb.SheetNames.slice(), sheets: {} } : null;
  if (mx) wb.SheetNames.forEach((n) => { if (n !== qName) mx.sheets[n] = aoa(n); });
  if (isMit) mitselosRows(all, hi, col, getDeck, warnings, mx);
  else all.slice(hi + 1).forEach((r, ri) => {
    if (!r.some((c) => c)) return;
    const label = col(r, 'Ενότητα') || lastDeck || 'Ενότητα 1'; lastDeck = label;
    const n = col(r, 'Α/Α'), tRaw = col(r, 'Τύπος'), t = xlType(tRaw);
    const sameQ = cur && cur.deck.label === label && (n ? n === cur.b.n : !t) && XL_MULTI.includes(cur.t) && (!t || t === cur.t);
    if (sameQ) { cur.rows.push(r); return; }
    finish();
    if (t === '?' || !t) { warnings.push(`Γραμμή ${hi + ri + 2}: άγνωστος τύπος «${tRaw || '—'}» — παραλείφθηκε.`); return; }
    cur = { t, rows: [r], deck: getDeck(label), b: { n: n || String(ri), q: col(r, 'Εκφώνηση'), fbC: col(r, 'Σχόλιο σωστού'), fbW: col(r, 'Σχόλιο λάθους'), ref: col(r, 'Παραπομπή') } };
  });
  finish();
  // Ενότητες
  const dRows = aoa(findSheet(/^ενοτητ/));
  if (dRows.length > 1) {
    const h = dRows[0].map(xlN); const ix = (re) => h.findIndex((x) => re.test(x));
    const iL = ix(/^ενοτητ/), iT = ix(/^τιτλ/), iA = ix(/^συγγραφ|^πηγ/), iS = ix(/^θεματ|^αξον/);
    dRows.slice(1).forEach((r) => { const L = String(r[iL] || '').trim(); if (!L) return; const d = deckOf[L] || (decks.push(deckOf[L] = { label: L, ktitle: '', author: '', sub: '', qs: [] }), deckOf[L]); if (iT >= 0) d.ktitle = String(r[iT] || '').trim(); if (iA >= 0) d.author = String(r[iA] || '').trim(); if (iS >= 0) d.sub = String(r[iS] || '').trim(); });
  }
  const data = newQuiz(credits, 'quiz-xlsx-deck');
  const gRows = aoa(findSheet(/^γενικ/));
  const yes = (v) => /^(ναι|ν|yes|1|true|x|✓)$/.test(xlN(v));
  gRows.forEach((r) => { const k = xlN(r[0]), v = String(r[1] == null ? '' : r[1]).trim(); if (!k) return;
    if (/^τιτλοσ εφαρμ/.test(k)) data.title = v; else if (/^μικρη/.test(k)) data.eyebrow = v; else if (/^μεγαλ/.test(k)) data.heading = v; else if (/^υποτιτλ/.test(k)) data.subtitle = v;
    else if (/^ονομα|^υπογραφ|^δημιουργ/.test(k)) data.credits = v; else if (/^χρονολογ|^ετοσ/.test(k)) { if (+v) data.year = +v; } else if (/^ανακατεμα ερωτ/.test(k)) data.shuffleQs = yes(v); else if (/^ανακατεμα επιλ/.test(k)) data.shuffleOpts = yes(v); });
  data.decks = decks.filter((d) => d.qs.length);
  if (mx) {
    // Ονόματα βημάτων από το φύλλο «Κατηγορίες» → τίτλος κάθε κάρτας-ενότητας
    const cr = mx.sheets[Object.keys(mx.sheets).find((n) => /^κατηγορ/.test(xlN(n)))] || [];
    if (cr.length) { const h = cr[0].map(xlN); const ik = h.indexOf('κατηγορια'), iv = h.indexOf('περιγραφη');
      if (ik >= 0 && iv >= 0) cr.slice(1).forEach((r) => { const d = deckOf['Ενότητα ' + String(r[ik] || '').trim()]; if (d && !d.ktitle) d.ktitle = String(r[iv] || '').trim(); }); }
    data.mx = mx;
    data.theory = theoryFromRows(mx.sheets[Object.keys(mx.sheets).find((n) => /^θεωρ/.test(xlN(n)))] || []);
  }
  if (!data.title) data.title = String(file.name || '').replace(/\.(xlsx|xls|csv|ods)$/i, '');
  if (mx) data.mxName = String(file.name || '').replace(/\.(xlsx|xls|csv|ods)$/i, '');
  const n = data.decks.reduce((s, d) => s + d.qs.length, 0);
  if (!n) throw new Error('Δεν βρέθηκαν ερωτήσεις στο αρχείο.' + (warnings.length ? '\n' + warnings.slice(0, 5).join('\n') : ''));
  if (mx) { const nd = normalizeQuiz(data); nd.decks.forEach((d) => d.qs.forEach((q) => { if (q.mx) q.mx.sig = mxSig(q); })); return { data: nd, n, warnings, hasGen: gRows.length > 1, mx: true }; }
  return { data, n, warnings, hasGen: gRows.length > 1 };
}

// ═════════════════════════════════════════════════════════════════
// Εξαγωγή στη ΜΟΡΦΗ ΜΗΤΣΕΛΟΣ (ίδιες στήλες και φύλλα με το αρχικό xlsx)
// Αμετάβλητες ερωτήσεις → η αρχική γραμμή αυτούσια (με τις ετικέτες <b><i>…).
// Διορθωμένες → ξαναγράφονται μόνο τα πεδία που άλλαξαν· νέες → νέο ID. Οι διαγραμμένες φεύγουν.
// ═════════════════════════════════════════════════════════════════
// ── Κάρτες θεωρίας (φύλλο «Θεωρία»: στήλες Θεωρία, Τίτλος, Σύνοψη ή Σημείο 1, Σημείο 2…) ──
const thSig = (c) => JSON.stringify([String(c.k || '').trim(), c.title || '', (c.points || []).map((x) => String(x))]);
function theoryFromRows(rows) {
  if (!rows || !rows.length) return [];
  const h = rows[0].map((x) => String(x == null ? '' : x).trim()); const ik = h.indexOf('Θεωρία'), it = h.indexOf('Τίτλος'), is = h.indexOf('Σύνοψη');
  const ip = h.map((x, i) => (/^Σημείο\s*\d+$/.test(x) ? i : -1)).filter((i) => i >= 0);
  if (ik < 0) return [];
  const out = [];
  rows.slice(1).forEach((r, ri) => {
    const k = String(r[ik] == null ? '' : r[ik]).trim(); if (!k) return;
    let points = ip.map((i) => String(r[i] || '').replace(/\r/g, '').trim()).filter(Boolean);
    if (!points.length && is >= 0) points = String(r[is] || '').replace(/\r/g, '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    const c = { k, title: it >= 0 ? String(r[it] || '').trim() : '', points: points.length ? points : [''], _r: ri + 1 };
    c._sig = thSig(c); out.push(c);
  });
  return out;
}
// Ξαναγράφει το φύλλο «Θεωρία» από τις κάρτες· όσες δεν άλλαξαν μένουν αυτούσιες
function theoryToRows(cards, orig) {
  const rows0 = orig && orig.length ? orig.map((r) => r.slice()) : [['Θεωρία', 'Τίτλος', 'Σύνοψη']];
  const h = rows0[0].map((x) => String(x == null ? '' : x).trim());
  let ik = h.indexOf('Θεωρία'), it = h.indexOf('Τίτλος'), is = h.indexOf('Σύνοψη');
  if (ik < 0) { h.push('Θεωρία'); ik = h.length - 1; } if (it < 0) { h.push('Τίτλος'); it = h.length - 1; }
  const ip = h.map((x, i) => (/^Σημείο\s*\d+$/.test(x) ? i : -1)).filter((i) => i >= 0);
  if (!ip.length && is < 0) { h.push('Σύνοψη'); is = h.length - 1; }
  const need = Math.max(0, ...cards.map((c) => (c.points || []).filter((x) => String(x).trim()).length));
  if (ip.length) while (ip.length < need) { h.push('Σημείο ' + (ip.length + 1)); ip.push(h.length - 1); }
  const out = [h];
  cards.forEach((c) => {
    if (c._r && c._sig === thSig(c) && rows0[c._r]) { const r = rows0[c._r].slice(); while (r.length < h.length) r.push(''); out.push(r); return; }
    const r = h.map(() => ''); const k = String(c.k || '').trim();
    r[ik] = /^\d+$/.test(k) ? Number(k) : k; r[it] = c.title || '';
    const pts = (c.points || []).map((x) => String(x).trim()).filter(Boolean);
    if (ip.length) pts.forEach((x, i) => { r[ip[i]] = x; }); else r[is] = pts.join('\n\n');
    out.push(r);
  });
  return out;
}
// Ίδια μορφοποίηση με τις εφαρμογές (για την προεπισκόπηση της κάρτας)
const RICH_ICONS = { 'π': '📌', '!': '⚠️', 'ι': '💡', 'ν': '✅', 'ο': '❌', 'β': '➡️', 'χ': '🖋️' };
function fmtRichPreview(s) {
  const esc = String(s == null ? '' : s).replace(/\r/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/&lt;(\/?)(b|i|u|br)\s*\/?&gt;/gi, '<$1$2>');
  let t = esc.replace(/\*\*\*(?=\S)([^*\n]*?\S)\*\*\*/g, '<b><i>$1</i></b>')
    .replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*(?=\S)([^*\n]*?\S)\*(?!\*)/g, '$1<i>$2</i>')
    .replace(/(^|[^_])__(?=[^_\s])([^_\n]*?[^_\s])__(?!_)/g, '$1<u>$2</u>');
  return t.split('\n').map((l) => {
    l = l.replace(/^(\s*)\{([πι!νοβχ])\}\s*/, (m, sp, k) => sp + RICH_ICONS[k] + ' ').replace(/^(\s*)\\\{/, '$1{');
    return /^\s*[-•]\s+/.test(l) ? '• ' + l.replace(/^\s*[-•]\s+/, '') : l;
  }).join('<br>');
}
const mxSig = (q) => JSON.stringify([q.t, q.q, q.opts, q.ans, q.labels, q.tgts, q.items, q.text, q.lines, q.cats, q.fbC, q.fbW, q.fbs, q.diff, q.mode, q.distractors, q.fixFirst, q.strict, q.q2, q.gapAns, q.th, q.gate]);
// Νέο αρχείο (χωρίς αρχικό xlsx): οι στήλες και τα φύλλα της μορφής ΜΗΤΣΕΛΟΣ (όπως στις Αναφορικές)
const MX_HEADER = ['ID', 'Ενεργό', 'Κατηγορία', 'Δυσκολία', 'Τύπος', 'Απόσπασμα', 'Κείμενο Ερώτησης', 'Επιλογή Α', 'Επιλογή Β', 'Επιλογή Γ', 'Επιλογή Δ', 'Σωστή Απάντηση', 'Αριστερά 1', 'Αριστερά 2', 'Αριστερά 3', 'Αριστερά 4', 'Δεξιά 1', 'Δεξιά 2', 'Δεξιά 3', 'Δεξιά 4', 'Λέξη-Στόχος', 'Διόρθωση 1', 'Διόρθωση 2', 'Διόρθωση 3', 'Διόρθωση 4', 'Θεωρία'];
const mxEmpty = () => ({ v: 1, fresh: true, sheet: 'Ερωτήσεις', header: MX_HEADER.slice(), pre: [], raw: [], order: ['Ερωτήσεις', 'Κατηγορίες', 'Θεωρία'], sheets: { 'Κατηγορίες': [['Κατηγορία', 'Περιγραφή']], 'Θεωρία': [['Θεωρία', 'Τίτλος', 'Σύνοψη']] } });
// Κατηγορία της ενότητας: «Ενότητα 2.1» → 2.1 · σε νέο αρχείο, ενότητες χωρίς τέτοιο αριθμό → 1.1, 2.1, 3.1…
let mxCatIdx = null;
const mxCat = (dk) => { const k = String(dk.label || '').replace(/^ενότητα\s+/i, '').trim(); if (mxCatIdx && !/^\d+(\.\d+)?$/.test(k)) return mxCatIdx.get(dk) || k; return /^\d+$/.test(k) && mxCatIdx ? k + '.1' : k; };
function mitselosSheets(data0, warnings) {
  const data = data0.mx ? data0 : { ...data0, mx: mxEmpty() };
  mxCatIdx = data.mx.fresh ? new Map(data.decks.map((dk, i) => [dk, (i + 1) + '.1'])) : null;
  const mx = data.mx; const H = mx.header; const hk = H.map(xlN);
  const ci = (name) => hk.indexOf(xlN(name));
  const iID = ci('ID');
  const used = new Set(); let maxN = 0, pref = 'Q', width = 3;
  const allRows = [...mx.raw.map((x) => x.row)]; data.decks.forEach((d) => d.qs.forEach((q) => { if (q.mx) allRows.push(q.mx.row); }));
  allRows.forEach((r) => { const m = String(r[iID] || '').match(/^(.*?)(\d+)$/); if (m) { if (+m[2] >= maxN) { maxN = +m[2]; pref = m[1]; width = m[2].length; } } });
  const newId = () => { let id; do { maxN += 1; id = pref + String(maxN).padStart(width, '0'); } while (used.has(id)); return id; };
  const out = mx.raw.map((x) => ({ pos: x.pos, row: x.row.slice() }));
  out.forEach((x) => used.add(String(x.row[iID] || '')));
  const LET = ['Α', 'Β', 'Γ', 'Δ'];
  data.decks.forEach((dk) => {
    let lastPos = -1, k = 0;
    // Πιο συχνή θεωρία της ενότητας → για τις νέες ερωτήσεις
    const thCnt = {}; dk.qs.forEach((q) => { if (q.mx) { const v = q.mx.row[ci('Θεωρία')]; if (v) thCnt[v] = (thCnt[v] || 0) + 1; } });
    const thDef = Object.keys(thCnt).sort((a, b) => thCnt[b] - thCnt[a])[0] || '';
    dk.qs.forEach((q) => {
      const o = q.mx ? q.mx.row : null;
      const row = o ? o.slice() : H.map(() => '');
      while (row.length < H.length) row.push('');
      const id0 = o ? String(o[iID] || '') : '';
      const sameCell = (a, b) => { const n = (x) => stripTags(x).replace(/\s*\|\|\s*/g, '||').replace(/\s*\|\s*/g, '|'); return n(a) === n(b); };
      const set = (name, v) => { const i = ci(name); if (i < 0) return; const val = v == null ? '' : String(v); row[i] = o && sameCell(o[i], val) ? o[i] : val; };
      if (!o) { set('Ενεργό', 'TRUE'); set('Θεωρία', q.th || thDef); }
      else if (q.th != null) set('Θεωρία', q.th);
      if (!o || q.mx.sig !== mxSig(q)) {
        const m = String(q.q || '').match(/^\*([\s\S]*?)\*\n\n([\s\S]*)$/); const exc = m ? m[1] : '', qt = m ? m[2] : String(q.q || '');
        const oT = o ? xlLat(xlN(o[ci('Τύπος')])) : '';
        // Άλλαξε ο τύπος → καθαρίζουν οι στήλες του παλιού τύπου
        const FAM = { tf: ['yn'], mcq: ['mc'], drag: ['dd'], click: ['clk'], gap: ['gap'], order: ['ord'], sort: ['cat', 'sort'], clkmc: ['clkmc'], clkyn: ['clkyn', 'clktf'], clkgap: ['clkgap'], yngap: ['yngap'], mcgap: ['mcgap'] };
        if (o && !(FAM[q.t] || []).includes(oT)) ['Απόσπασμα', 'Επιλογή Α', 'Επιλογή Β', 'Επιλογή Γ', 'Επιλογή Δ', 'Σωστή Απάντηση', 'Αριστερά 1', 'Αριστερά 2', 'Αριστερά 3', 'Αριστερά 4', 'Δεξιά 1', 'Δεξιά 2', 'Δεξιά 3', 'Δεξιά 4', 'Λέξη-Στόχος', 'Διόρθωση 2', 'Διόρθωση 3', 'Διόρθωση 4'].forEach((c) => { const i = ci(c); if (i >= 0) row[i] = ''; });
        const typ = (code, alts) => set('Τύπος', o && alts.includes(oT) ? o[ci('Τύπος')] : code);
        const fix = (arr) => [0, 1, 2, 3].forEach((i) => set('Διόρθωση ' + (i + 1), arr[i] || ''));
        if (q.t === 'tf') {
          typ('YN', ['yn']); set('Απόσπασμα', exc); set('Κείμενο Ερώτησης', qt);
          set('Επιλογή Α', (q.labels || [])[0] || 'Ναι'); set('Επιλογή Β', (q.labels || [])[1] || 'Όχι'); set('Επιλογή Γ', ''); set('Επιλογή Δ', '');
          set('Σωστή Απάντηση', q.ans ? 'Β' : 'Α'); fix([q.fbC || q.fbW || '']);
        } else if (q.t === 'mcq') {
          typ('MC', ['mc']); set('Απόσπασμα', exc); set('Κείμενο Ερώτησης', qt);
          const ops = (q.opts || []).slice(0, 4); if ((q.opts || []).length > 4) warnings.push(`${id0 || 'νέα ερώτηση'}: πάνω από 4 επιλογές — γράφτηκαν οι 4 πρώτες.`);
          LET.forEach((L, i) => set('Επιλογή ' + L, ops[i] || '')); set('Σωστή Απάντηση', LET[q.ans] || 'Α');
          const fbs = Array.isArray(q.fbs) && q.fbs.some(Boolean) ? q.fbs : null; fix(fbs || [q.fbC || q.fbW || '']);
        } else if (q.t === 'drag') {
          typ('DD', ['dd']); set('Απόσπασμα', exc); set('Κείμενο Ερώτησης', qt);
          const n = Math.min(4, (q.tgts || []).length); if ((q.tgts || []).length > 4) warnings.push(`${id0 || 'νέα ερώτηση'}: πάνω από 4 ζεύγη — γράφτηκαν τα 4 πρώτα.`);
          const its = [...Array(n).keys()].map((i) => String((q.items || [])[i] || '').trim());
          // Ίδια δεξιά στοιχεία με το αρχικό → μένει η αρχική σειρά της δεξιάς στήλης· αλλιώς ανακατεύονται (κυκλικά)
          const oR = o ? [1, 2, 3, 4].map((i) => stripTags(o[ci('Δεξιά ' + i)])).filter(Boolean) : [];
          const R = oR.length === n && [...oR].sort().join('\u0001') === [...its].sort().join('\u0001') ? oR : [...Array(n).keys()].map((i) => its[(i + 1) % n]);
          const taken = new Set(); const rightOf = its.map((it) => { const j = R.findIndex((x, k) => x === it && !taken.has(k)); taken.add(j); return j; });
          [0, 1, 2, 3].forEach((i) => { set('Αριστερά ' + (i + 1), i < n ? q.tgts[i] : ''); set('Δεξιά ' + (i + 1), i < n ? R[i] : ''); });
          set('Σωστή Απάντηση', [...Array(n).keys()].map((i) => `Αριστερά ${i + 1}→Δεξιά ${rightOf[i] + 1}`).join('| ') + '|');
          fix([q.fbC || q.fbW || '']);
        } else if (COMBO_T.includes(q.t)) {
          const code = q.t.toUpperCase(); typ(code, FAM[q.t]);
          const q2 = String(q.q2 || '').trim(); set('Κείμενο Ερώτησης', (q.q || '') + (q2 ? ' || ' + q2 : ''));
          set('Απόσπασμα', String(q.text || '').replace(/\[([^\]]+)\]/g, '$1')); set('Λέξη-Στόχος', q.t === 'yngap' || q.t === 'mcgap' ? '' : marked(q.text).join('|'));
          const yl = (q.labels || []);
          if (q.t === 'clkmc') {
            const ops = (q.opts || []).slice(0, 4); LET.forEach((L, i) => set('Επιλογή ' + L, ops[i] || '')); set('Σωστή Απάντηση', LET[q.ans] || 'Α');
            const fbs = Array.isArray(q.fbs) && q.fbs.some(Boolean) ? q.fbs : null; fix(fbs || [q.fbC || q.fbW || '']);
          } else if (q.t === 'mcgap') {
            const ops = (q.opts || []).slice(0, 4); LET.forEach((L, i) => set('Επιλογή ' + L, ops[i] || '')); const g = String(q.gapAns || '').trim(), a = LET[q.ans] || 'Α';
            set('Σωστή Απάντηση', q.gate ? a + (g ? ' → ' + g : '') : a + ' || ' + g);
            const fbs = Array.isArray(q.fbs) && q.fbs.some(Boolean) ? q.fbs : null; fix(fbs || [q.fbC || q.fbW || '']);
          } else {
            if (q.t === 'clkgap') LET.forEach((L) => set('Επιλογή ' + L, ''));
            else { const dflt = (L, v, d) => (o && !String(o[ci('Επιλογή ' + L)] || '').trim() && (v || d) === d ? '' : v || d); set('Επιλογή Α', dflt('Α', yl[0], 'Ναι')); set('Επιλογή Β', dflt('Β', yl[1], 'Όχι')); set('Επιλογή Γ', ''); set('Επιλογή Δ', ''); }
            const g = String(q.gapAns || '').trim();
            set('Σωστή Απάντηση', q.t === 'clkyn' ? (q.ans ? 'Β' : 'Α') : q.t === 'clkgap' ? g : q.gate ? (q.ans ? 'Β' : 'Α') + (g ? ' → ' + g : '') : (q.ans ? 'Β' : 'Α') + ' || ' + g);
            fix([q.fbC || q.fbW || '']);
          }
        } else if (q.t === 'click') {
          typ('CLK', ['clk']); set('Απόσπασμα', String(q.text || '').replace(/\[([^\]]+)\]/g, '$1')); set('Κείμενο Ερώτησης', q.q || '');
          set('Λέξη-Στόχος', marked(q.text).join('|')); fix([q.fbC || q.fbW || '']);
        } else if (q.t === 'gap') {
          typ('GAP', ['gap']);
          const filled = String(q.text || '').replace(/\[[^\]]+\]/g, '__________');
          set('Σωστή Απάντηση', marked(q.text).map((b) => b.split('|').map((x) => x.trim()).join('/')).join('|'));
          const oExc = o ? stripTags(o[ci('Απόσπασμα')]) : '';
          if (!o || /_{2,}/.test(oExc) || !exc) { set('Απόσπασμα', filled); set('Κείμενο Ερώτησης', qt); }
          else { set('Απόσπασμα', exc); set('Κείμενο Ερώτησης', (qt ? qt + ' ' : '') + filled); }
          fix([q.fbC || q.fbW || '']);
        } else if (q.t === 'order') {
          typ('ORD', ['ord']); set('Κείμενο Ερώτησης', q.q || '');
          const lines = (q.lines || []).map((l) => String(l).trim()).filter(Boolean);
          if (o && stripTags(o[ci('Απόσπασμα')]).includes('|')) set('Απόσπασμα', lines.join('|')); else set('Σωστή Απάντηση', lines.join('|'));
          fix([q.fbC || q.fbW || '']);
        } else if (q.t === 'sort') {
          typ('CAT', ['cat']); set('Απόσπασμα', exc); set('Κείμενο Ερώτησης', qt);
          const cs = (q.cats || []).map((c) => ({ name: String(c.name || '').trim(), items: (c.items || []).map((x) => String(x).trim()).filter(Boolean) })).filter((c) => c.name || c.items.length).slice(0, 4);
          LET.forEach((L, i) => set('Επιλογή ' + L, cs[i] ? cs[i].name : ''));
          set('Σωστή Απάντηση', cs.flatMap((c, i) => c.items.map((it) => it + '→' + LET[i])).join('|'));
          fix([q.fbC || q.fbW || '']);
        } else { warnings.push(`${id0 || 'νέα ερώτηση'}: ο τύπος «${q.t}» δεν υπάρχει στη μορφή xlsx — παραλείφθηκε.`); return; }
        set('Δυσκολία', q.diff || (o ? o[ci('Δυσκολία')] : '') || 1);
      }
      const cat = mxCat(dk); if (cat && ci('Κατηγορία') >= 0 && stripTags(row[ci('Κατηγορία')]) !== cat) row[ci('Κατηγορία')] = cat;
      let id = String(row[iID] || '');
      if (!id || used.has(id)) { id = newId(); row[iID] = id; }
      used.add(id);
      const pos = o ? q.mx.pos : lastPos + 0.001 * ++k; if (o) { lastPos = q.mx.pos; k = 0; }
      out.push({ pos, row });
    });
  });
  out.sort((a, b) => a.pos - b.pos);
  const qRows = [...mx.pre, H, ...out.map((x) => x.row)];
  // Φύλλο «Κατηγορίες»: τίτλοι από τις κάρτες-ενότητες (και νέες ενότητες)
  const sheets = { ...mx.sheets };
  const cName = Object.keys(sheets).find((n) => /^κατηγορ/.test(xlN(n)));
  if (cName && sheets[cName].length) {
    const cr = sheets[cName].map((r) => r.slice()); const h = cr[0].map(xlN); const ik = h.indexOf('κατηγορια'), iv = h.indexOf('περιγραφη');
    if (ik >= 0 && iv >= 0) data.decks.forEach((dk) => {
      const key = mxCat(dk); if (!key) return; const r = cr.find((x, i) => i > 0 && String(x[ik] || '').trim() === key);
      if (r) { if (dk.ktitle && String(r[iv] || '').trim() !== dk.ktitle.trim()) r[iv] = dk.ktitle; }
      else { const nr = cr[0].map(() => ''); nr[ik] = key; nr[iv] = dk.ktitle || (mx.fresh ? dk.label || '' : ''); cr.push(nr); }
    });
    sheets[cName] = cr;
  }
  if (Array.isArray(data0.theory)) {
    let tName = Object.keys(sheets).find((n) => /^θεωρ/.test(xlN(n)));
    if (!tName) { tName = 'Θεωρία'; if (mx.order && !mx.order.includes(tName)) mx.order = [...mx.order, tName]; }
    sheets[tName] = theoryToRows(data0.theory, sheets[tName]);
  }
  mxCatIdx = null;
  return { qRows, sheets, mx };
}
async function exportMitselosXlsx(data, fileName) {
  const X = await loadXlsx(); const warnings = [];
  const { qRows, sheets, mx } = mitselosSheets(data, warnings);
  const wb = X.utils.book_new();
  const order = mx.order && mx.order.length ? mx.order : [mx.sheet, ...Object.keys(sheets)];
  order.forEach((n) => {
    const rows0 = n === mx.sheet ? qRows : sheets[n]; if (!rows0) return;
    // Ακέραιοι («1», «1.0») ξαναγράφονται ως αριθμοί, όπως στο αρχικό — εκτός από ID και Κατηγορία (π.χ. «1.10»)
    const hdr = (rows0.find((r) => r.some((c) => String(c).trim())) || []).map(xlN);
    const rows = rows0.map((r, ri) => (r === rows0[0] && ri === 0 ? r : r.map((c, j) => { const v = String(c == null ? '' : c); if (/^(TRUE|FALSE)$/.test(v)) return v === 'TRUE'; return /^(id|κατηγορια)$/.test(hdr[j] || '') || !/^-?\d+(\.0+)?$/.test(v) ? v : Number(v); })));
    const ws = X.utils.aoa_to_sheet(rows);
    if (n === mx.sheet) ws['!cols'] = mx.header.map((h) => ({ wch: /Απόσπασμα|Κείμενο|Διόρθωση/.test(h) ? 48 : /Επιλογή|Αριστερά|Δεξιά|Λέξη|Σωστή/.test(h) ? 22 : 9 }));
    X.utils.book_append_sheet(wb, ws, n.slice(0, 31));
  });
  const name = (String(fileName || 'quiz_data').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'quiz_data') + '.xlsx';
  const blob = new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { warnings, n: qRows.length - 1 - mx.pre.length };
}

function buildHtml(tpl, data) {
  const json = JSON.stringify(cleanForExport(data))
    .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const title = String(data.title || 'Κουίζ').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return tpl
    .replace(MARK_RE, () => '/*QUIZ_DATA_START*/' + json + '/*QUIZ_DATA_END*/')
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + title + '</title>');
}
function parseHtml(html) {
  const m = String(html || '').match(MARK_RE);
  if (!m) return null;
  try { const d = JSON.parse(m[1]); return d && Array.isArray(d.decks) ? d : null; } catch { return null; }
}
const safeName = (s) => (String(s || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Κουίζ').slice(0, 80);
const withHtml = (s) => (/\.html?$/i.test(s) ? s : s + '.html');
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const lsSet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ═════════════════════════════════════════════════════════════════
export default function Creator() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [step, setStep] = useState('pick');          // pick | edit
  const [tplId, setTplId] = useState('quiz-deck');
  const [tplCache, setTplCache] = useState({});      // { [id]: html } — φορτώνονται όλα τα πρότυπα
  const [cwInfo, setCwInfo] = useState(null);        // { unplaced: [[λέξεις που δεν χώρεσαν] ανά ενότητα] } από την προεπισκόπηση
  const [data, setData] = useState(null);
  const [sel, setSel] = useState({ d: 0, q: 0 });
  const [editing, setEditing] = useState(null);      // { id, name, folderId } — υπάρχουσα εφαρμογή στο Drive
  const [drive, setDrive] = useState(null);          // { appsFolderId, folders, appsSub, apps }
  const [draft, setDraft] = useState(null);
  const [panel, setPanel] = useState('question');    // question | deck | general
  const [saveOpen, setSaveOpen] = useState(false);
  const [loadingApp, setLoadingApp] = useState('');
  const [narrow, setNarrow] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);
  const fileRef = useRef(null);
  const xlRef = useRef(null);
  const [xlBusy, setXlBusy] = useState(false);
  const savedJson = useRef(null); // περιεχόμενο όπως είναι αποθηκευμένο στο Drive → πρόχειρο μόνο αν υπάρχουν αλλαγές

  const tpl = tplOf(tplId);
  const isCw = tpl.kind === 'cw';
  const isPara = tpl.kind === 'para';
  const isSort = tpl.kind === 'sort';
  const isStory = tpl.kind === 'story'; // «Σενάριο σε στάδια»: ενότητα = στάδιο, decks[].ps = κάρτες / προτάσεις / ερωτήσεις
  const isHub = tpl.kind === 'hub'; // «Κέλυφος με πόρτες»: ενότητα = πόρτα, χωρίς ασκήσεις
  const isPS = isPara || isSort || isStory; // ασκήσεις στο decks[].ps
  const curDeck = data?.decks?.[sel?.d || 0];
  const newPItem = isStory ? () => newStoryItem(curDeck?.type) : isSort ? newSortItem : newParaItem;
  const probsOfP = isStory ? (x) => problemsOfStoryItem(x, curDeck) : isSort ? problemsOfSort : problemsOfPara;
  const pWord = isStory ? ['στοιχείο', 'στοιχεία', 'του στοιχείου'] : isSort ? ['άσκηση', 'ασκήσεις', 'της άσκησης'] : ['παράγραφο', 'παράγραφοι', 'της παραγράφου'];
  const storyUi = { S, C, Field, FormTitle, IconBtn };
  const tplHtml = tplCache[tpl.id] || '';
  const token = session?.accessToken;

  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 980);
    on(); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on);
  }, []);
  useEffect(() => { setDraft(lsGet(DRAFT_KEY)); }, []);
  useEffect(() => {
    TEMPLATES.forEach((t) => {
      fetch(t.file + '?v=' + Date.now(), { cache: 'no-store' }).then((r) => r.text())
        .then((h) => setTplCache((c) => ({ ...c, [t.id]: h }))).catch(() => {});
    });
  }, []);
  // Η προεπισκόπηση του σταυρόλεξου ενημερώνει ποιες λέξεις δεν χώρεσαν στο πλέγμα
  useEffect(() => {
    const on = (e) => { if (e.data && e.data.type === 'lev-cw-info') setCwInfo(e.data); };
    window.addEventListener('message', on); return () => window.removeEventListener('message', on);
  }, []);

  // Φάκελοι + εφαρμογές του χρήστη (ίδια API με το index.js)
  const loadDrive = useCallback(async () => {
    try {
      const [rf, rr] = await Promise.all([fetch('/api/folders'), fetch('/api/registry')]);
      const f = await rf.json(); const r = await rr.json();
      const files = Array.isArray(r.files) ? r.files : [];
      const isFolder = (x) => x.mimeType === 'application/vnd.google-apps.folder';
      const appsSub = files.filter((x) => isFolder(x) && x.folderId === f.appsFolderId);
      const apps = files.filter((x) => !isFolder(x) && (/\.html?$/i.test(x.name || '') || x.mimeType === 'text/html'))
        .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
      const libFolderIds = new Set((f.folders || []).map((x) => x.id));
      const lib = files.filter((x) => !isFolder(x) && libFolderIds.has(x.folderId) && !x.linkUrl
        && (/pdf|google-apps\.(document|presentation)|officedocument|msword|ms-powerpoint/i.test(x.mimeType || '') || /\.(pdf|docx?|pptx?)$/i.test(x.name || '')))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'el'));
      setDrive({ appsFolderId: f.appsFolderId, folders: f.folders || [], appsSub, apps, lib });
    } catch { setDrive({ error: true, folders: [], appsSub: [], apps: [] }); }
  }, []);
  useEffect(() => { if (status === 'authenticated') loadDrive(); }, [status, loadDrive]);

  // Αυτόματη αποθήκευση πρόχειρου (στη συσκευή)
  useEffect(() => {
    if (step !== 'edit' || !data) return;
    // Ίδιο με την αποθηκευμένη στο Drive εφαρμογή → δεν υπάρχει πρόχειρο (σβήνεται)
    if (savedJson.current && JSON.stringify(data) === savedJson.current) { lsSet(DRAFT_KEY, null); return; }
    const t = setTimeout(() => lsSet(DRAFT_KEY, { data, editing, at: Date.now() }), 600);
    return () => clearTimeout(t);
  }, [data, editing, step]);

  const defaultCredits = () => {
    const n = session?.user?.name || '';
    return n;
  };
  const startNew = (id) => { savedJson.current = null; setTplId(id); setCwInfo(null); setData(tplOf(id).kind === 'hub' ? newHub(defaultCredits()) : tplOf(id).kind === 'story' ? newStory(defaultCredits()) : tplOf(id).kind === 'cw' ? newCw(defaultCredits()) : tplOf(id).kind === 'para' ? newPara(defaultCredits()) : tplOf(id).kind === 'sort' ? newSort(defaultCredits()) : newQuiz(defaultCredits(), id)); setEditing(null); setSel({ d: 0, q: 0 }); setPanel('general'); setStep('edit'); };
  // fromDrive: άνοιγμα αποθηκευμένης εφαρμογής → δεν είναι πρόχειρο μέχρι να γίνει αλλαγή
  const openData = (d, ed, fromDrive) => { const nd = normalizeData(d); setTplId(tplIdOfData(d)); setCwInfo(null); savedJson.current = fromDrive ? JSON.stringify(nd) : null; setData(nd); setEditing(ed || null); setSel({ d: 0, q: 0 }); setPanel(isHubData(d) ? 'general' : 'question'); setStep('edit'); };

  const openDriveApp = async (f) => {
    if (!token) return;
    setLoadingApp(f.id);
    try {
      const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}?alt=media`, { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = parseHtml(await r.text());
      if (!d) alert('Η εφαρμογή «' + f.name + '» δεν δημιουργήθηκε με πρότυπο του Δημιουργού, οπότε δεν μπορεί να ανοίξει εδώ.');
      else openData(d, { id: f.id, name: f.name, folderId: f.folderId }, true);
    } catch (e) { alert('Δεν ήταν δυνατό το άνοιγμα: ' + e.message); }
    setLoadingApp('');
  };
  // ?edit=<fileId> → άνοιγμα κατευθείαν (σύνδεσμος από τον ΛΕΒΙΑΘΑΝ)
  useEffect(() => {
    const id = router.query.edit;
    if (!id || !drive || step !== 'pick') return;
    const f = drive.apps.find((x) => x.id === id);
    if (f) openDriveApp(f);
  }, [router.query.edit, drive]); // eslint-disable-line react-hooks/exhaustive-deps

  const openLocalFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const d = parseHtml(await f.text());
    if (!d) alert('Το αρχείο δεν δημιουργήθηκε με πρότυπο του Δημιουργού.');
    else openData(d, null);
  };

  // ── Ενημερώσεις δεδομένων ──
  const upd = (fn) => setData((prev) => { const n = JSON.parse(JSON.stringify(prev)); fn(n); return n; });
  const deck = data?.decks[sel.d];
  const q = (isCw || isPS || isHub) ? null : deck?.qs[sel.q];
  const pItem = isPS ? deck?.ps[sel.q] : null;
  const setQ = (patch) => upd((n) => { Object.assign(n.decks[sel.d].qs[sel.q], patch); });

  const addQuestion = (t) => {
    upd((n) => { n.decks[sel.d].qs.push(newQuestion(t)); });
    setSel((s) => ({ d: s.d, q: data.decks[s.d].qs.length }));
    setPanel('question');
  };
  const moveQ = (i, dir) => {
    const j = i + dir; if (j < 0 || j >= deck.qs.length) return;
    upd((n) => { const a = n.decks[sel.d].qs; [a[i], a[j]] = [a[j], a[i]]; });
    setSel((s) => ({ ...s, q: j }));
  };
  const dupQ = (i) => { upd((n) => { const a = n.decks[sel.d].qs; a.splice(i + 1, 0, JSON.parse(JSON.stringify(a[i]))); }); setSel((s) => ({ ...s, q: i + 1 })); };
  const delQ = (i) => {
    if (deck.qs.length === 1) { alert('Η ενότητα χρειάζεται τουλάχιστον μία ερώτηση.'); return; }
    if (!confirm('Διαγραφή της ερώτησης ' + (i + 1) + ';')) return;
    upd((n) => { n.decks[sel.d].qs.splice(i, 1); });
    setSel((s) => ({ ...s, q: Math.max(0, Math.min(s.q, deck.qs.length - 2)) }));
  };
  const addDeck = () => {
    upd((n) => { n.decks.push(isHub ? newHubDoor(n.decks.length + 1) : isStory ? newStoryDeck(n.decks.length + 1, n.decks[n.decks.length - 1]?.type || 'sort') : isCw ? newCwDeck(n.decks.length + 1) : isPara ? newParaDeck(n.decks.length + 1) : isSort ? newSortDeck(n.decks.length + 1) : newDeck(n.decks.length + 1)); });
    setSel({ d: data.decks.length, q: 0 }); setPanel('deck');
  };
  const delDeck = (i) => {
    if (data.decks.length === 1) { alert('Η εφαρμογή χρειάζεται τουλάχιστον μία ενότητα.'); return; }
    if (!confirm('Διαγραφή ολόκληρης της ενότητας «' + (data.decks[i].label || i + 1) + '» με όλο το περιεχόμενό της;')) return;
    upd((n) => { n.decks.splice(i, 1); });
    setSel({ d: Math.max(0, i - 1), q: 0 });
  };
  const changeType = (t) => {
    if (t === q.t) return;
    const filled = q.t === 'mcq' ? q.opts.some((o) => o.trim()) : q.t === 'drag' ? q.tgts.some((o) => o.trim()) : (q.t === 'gap' || q.t === 'click' || COMBO_T.includes(q.t)) ? !!String(q.text || '').trim()
      : q.t === 'order' ? (q.lines || []).some((l) => String(l).trim()) : q.t === 'sort' ? (q.cats || []).some((c) => (c.items || []).some((x) => String(x).trim())) : q.t === 'cw' ? (q.words || []).some((x) => String(x.w || '').trim()) : false;
    if (filled && !confirm('Η αλλαγή τύπου θα σβήσει τις απαντήσεις αυτής της ερώτησης (η εκφώνηση μένει). Συνέχεια;')) return;
    upd((n) => { n.decks[sel.d].qs[sel.q] = { ...newQuestion(t, q), ...(q.mx ? { mx: q.mx } : {}) }; }); // η γραμμή του xlsx (ID κ.λπ.) μένει
  };

  // ── Έλεγχος ──
  const allProblems = useMemo(() => {
    if (!data) return [];
    const out = [];
    if (isHubData(data)) data.decks.forEach((dk, di) => problemsOfHubDoor(dk).forEach((m) => out.push({ d: di, q: -1, m: 'Πόρτα: ' + m })));
    else if (isStoryData(data)) data.decks.forEach((dk, di) => { problemsOfStoryDeck(dk).forEach((m) => out.push({ d: di, q: -1, m: 'Στάδιο: ' + m })); dk.ps.forEach((x, pi) => problemsOfStoryItem(x, dk).forEach((m) => out.push({ d: di, q: pi, m }))); });
    else if (isCwData(data)) data.decks.forEach((dk, di) => problemsOfCw(dk).forEach((m) => out.push({ d: di, q: -2, m })));
    else if (isParaData(data)) data.decks.forEach((dk, di) => dk.ps.forEach((x, pi) => problemsOfPara(x).forEach((m) => out.push({ d: di, q: pi, m }))));
    else if (isSortData(data)) data.decks.forEach((dk, di) => dk.ps.forEach((x, pi) => problemsOfSort(x).forEach((m) => out.push({ d: di, q: pi, m }))));
    else data.decks.forEach((dk, di) => dk.qs.forEach((qq, qi) => problemsOf(qq).forEach((m) => out.push({ d: di, q: qi, m }))));
    if (!String(data.title || '').trim()) out.unshift({ d: -1, q: -1, m: 'Λείπει ο τίτλος της εφαρμογής (Γενικά).' });
    return out;
  }, [data]);
  const deckCount = (dk) => (isHub ? ((dk.appId || dk.url) ? '✓' : '') : isCw ? (dk.words || []).filter((x) => String(x.w).trim()).length : isPS ? (dk.ps || []).length : dk.qs.length);
  // Αναδιάταξη: παράγραφοι της ενότητας
  const setP = (patch) => upd((n) => { Object.assign(n.decks[sel.d].ps[sel.q], patch); });
  const addPara = () => { upd((n) => { n.decks[sel.d].ps.push(newPItem()); }); setSel((s) => ({ d: s.d, q: data.decks[s.d].ps.length })); setPanel('question'); };
  const movePara = (i, dir) => { const j = i + dir; if (j < 0 || j >= deck.ps.length) return; upd((n) => { const a = n.decks[sel.d].ps; [a[i], a[j]] = [a[j], a[i]]; }); setSel((s) => ({ ...s, q: j })); };
  const dupPara = (i) => { upd((n) => { const a = n.decks[sel.d].ps; a.splice(i + 1, 0, JSON.parse(JSON.stringify(a[i]))); }); setSel((s) => ({ ...s, q: i + 1 })); };
  const delPara = (i) => {
    if (deck.ps.length === 1) { alert('Η ενότητα χρειάζεται τουλάχιστον μία ' + pWord[0] + '.'); return; }
    if (!confirm('Διαγραφή ' + pWord[2] + ' ' + (i + 1) + ';')) return;
    upd((n) => { n.decks[sel.d].ps.splice(i, 1); });
    setSel((s) => ({ ...s, q: Math.max(0, Math.min(s.q, deck.ps.length - 2)) }));
  };
  const totalQs = data ? data.decks.reduce((s, d) => s + deckCount(d), 0) : 0;

  // ── Προεπισκόπηση ──
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewStart, setPreviewStart] = useState(false);
  useEffect(() => {
    if (!data || !tplHtml) return;
    const t = setTimeout(() => {
      const pv = `<script>window.LEV_PREVIEW=${JSON.stringify(isStory
        ? { d: previewStart || panel === 'general' || panel === 'intro' ? -1 : panel === 'final' ? 9999 : sel.d, q: sel.q }
        : { d: sel.d, q: previewStart || panel !== 'question' ? -1 : (isCw ? 0 : sel.q) })}</script>`;
      setPreviewHtml(buildHtml(tplHtml, data).replace(/<head>/i, '<head>' + pv));
    }, 450);
    return () => clearTimeout(t);
  }, [data, tplHtml, sel, panel, previewStart, isCw, isStory]);

  // ── Excel (μόνο πρότυπο κουίζ) ──
  const doExportXlsx = async (d, name) => {
    setXlBusy(true);
    try { await exportQuizXlsx(cleanForExport(d), name); } catch (e) { alert(e.message || String(e)); }
    setXlBusy(false);
  };
  const doImportXlsx = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setXlBusy(true);
    try {
      const r = await importQuizXlsx(f, defaultCredits());
      const nd = r.data.decks.length;
      const msg = `Βρέθηκαν ${r.n} ερωτήσεις σε ${nd} ${nd === 1 ? 'ενότητα' : 'ενότητες'}.` + (r.warnings.length ? '\n\nΠροσοχή:\n• ' + r.warnings.slice(0, 8).join('\n• ') + (r.warnings.length > 8 ? `\n… και ${r.warnings.length - 8} ακόμη` : '') : '');
      if (step === 'edit' && data && isXl(tpl.id)) {
        if (!confirm(msg + '\n\nΝα αντικαταστήσουν τις ενότητες και τις ερωτήσεις της εφαρμογής που επεξεργάζεστε;')) { setXlBusy(false); return; }
        const nq = normalizeData(r.data);
        upd((n) => { if (r.hasGen) ['title', 'eyebrow', 'heading', 'subtitle', 'credits', 'shuffleQs', 'shuffleOpts'].forEach((k) => { n[k] = nq[k]; }); n.decks = nq.decks; if (nq.mx) { n.mx = nq.mx; n.theory = nq.theory || []; } else delete n.mx; });
        setSel({ d: 0, q: 0 }); setPanel('question');
      } else {
        if (isXl(tpl.id)) r.data.template = tpl.id; // κρατά το πρότυπο που διαλέξατε (π.χ. ΛΕΒΙΑΘΑΝ)
        openData(r.data, null);
        alert(msg);
      }
    } catch (err) { alert('Το αρχείο Excel δεν διαβάστηκε: ' + (err.message || err)); }
    setXlBusy(false);
  };
  const doExportMx = async (d0, name0) => {
    const d = d0 && d0.decks ? d0 : data;
    setXlBusy(true);
    try {
      const r = await exportMitselosXlsx(d, name0 || d.mxName || d.title || 'quiz_data');
      if (r.warnings.length) alert('Η εξαγωγή έγινε (' + r.n + ' γραμμές ερωτήσεων).\n\nΠροσοχή:\n• ' + r.warnings.slice(0, 10).join('\n• '));
    } catch (e) { alert('Η εξαγωγή δεν έγινε: ' + (e.message || e)); }
    setXlBusy(false);
  };
  // ── Excel του «Σεναρίου σε στάδια» ──
  const doStoryExport = async (d, name) => { setXlBusy(true); try { await exportStoryXlsx(d || data, name || (d || data).title); } catch (e) { alert('Η εξαγωγή δεν έγινε: ' + (e.message || e)); } setXlBusy(false); };
  const storySample = async () => { const r = await fetch('/protypa/story-deck-sample.json?v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('Δεν βρέθηκε το δείγμα.'); return r.json(); };
  const doStorySample = async () => { setXlBusy(true); try { await exportStoryXlsx(await storySample(), 'Υπόδειγμα_σενάριο_Πλάτανος'); } catch (e) { alert(e.message || String(e)); } setXlBusy(false); };
  const doStoryImport = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setXlBusy(true);
    try {
      const r = await importStoryXlsx(f, defaultCredits());
      const msg = `Βρέθηκαν ${r.data.decks.length} στάδια με ${r.n} στοιχεία (κάρτες / προτάσεις / ερωτήσεις).` + (r.warnings.length ? '\n\nΠροσοχή:\n• ' + r.warnings.slice(0, 10).join('\n• ') + (r.warnings.length > 10 ? `\n… και ${r.warnings.length - 10} ακόμη.` : '') : '');
      if (step === 'edit' && data && isStory) {
        if (!confirm(msg + '\n\nΝα αντικαταστήσει το περιεχόμενο της εφαρμογής που επεξεργάζεστε;')) { setXlBusy(false); return; }
        const keepYear = data.year; upd((n) => { Object.keys(n).forEach((k) => { delete n[k]; }); Object.assign(n, r.data, { year: r.data.year || keepYear }); });
        setSel({ d: 0, q: 0 }); setPanel('general');
      } else { openData(r.data, null); alert(msg); }
    } catch (err) { alert('Το αρχείο Excel δεν διαβάστηκε: ' + (err.message || err)); }
    setXlBusy(false);
  };
  const finalHtml = () => buildHtml(tplHtml, data);
  const testInTab = () => { const u = URL.createObjectURL(new Blob([finalHtml()], { type: 'text/html' })); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); };

  // ═══════════════════ ΟΘΟΝΗ 1: επιλογή προτύπου ═══════════════════
  if (step === 'pick') {
    return (
      <Page>
        <TopBar right={<a href="/" style={S.linkBtn}>← ΛΕΒΙΑΘΑΝ</a>} />
        <div style={{ maxWidth: 980, margin: '0 auto', padding: '28px 18px 60px' }}>
          <div style={S.eyebrow}>Δημιουργός εφαρμογών</div>
          <h1 style={S.h1}>Από τις ερωτήσεις σου, <em style={{ color: C.purple }}>έτοιμη εφαρμογή</em></h1>
          <p style={{ color: C.muted, fontSize: 15, lineHeight: 1.6, maxWidth: 620, margin: '8px 0 26px' }}>
            Διάλεξε πρότυπο, γράψε τις ερωτήσεις με τις απαντήσεις τους και αποθήκευσε. Η εφαρμογή μπαίνει σε φάκελο του ΛΕΒΙΑΘΑΝ, έτοιμη για μοίρασμα, QR και Live.
          </p>

          {draft?.data && (
            <div style={{ ...S.card, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 22, borderLeft: `4px solid ${C.gold}` }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 700 }}>Πρόχειρο σε εξέλιξη</div>
                <div style={{ fontSize: 13, color: C.muted }}>«{draft.data.title || 'Χωρίς τίτλο'}» · {new Date(draft.at).toLocaleString('el-GR')}</div>
              </div>
              <button style={S.btnPrimary} onClick={() => openData(draft.data, draft.editing)}>Συνέχεια</button>
              <button style={S.btnGhost} onClick={() => { if (confirm('Οριστική διαγραφή του πρόχειρου;')) { lsSet(DRAFT_KEY, null); setDraft(null); } }}>Απόρριψη</button>
            </div>
          )}

          <SectionTitle>Πρότυπα</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16, marginBottom: 34 }}>
            {TEMPLATES.map((t) => (
              <div key={t.id} style={{ ...S.card, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative' }}>
                  <TemplateThumb kind={t.kind} look={t.look} />
                  {t.badge && <span style={{ position: 'absolute', top: 10, right: 10, background: '#1D6F42', color: '#fff', fontWeight: 800, fontSize: 12, letterSpacing: 1, padding: '4px 9px', borderRadius: 6, boxShadow: '0 2px 8px rgba(0,0,0,.18)' }}>{t.badge}</span>}
                </div>
                <div style={{ padding: '16px 18px 18px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                  <div style={{ fontFamily: 'Literata,serif', fontSize: 19, fontWeight: 700, color: C.navy }}>{t.name}</div>
                  <div style={{ fontSize: 13.5, color: C.muted, lineHeight: 1.55 }}>{t.desc}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {t.types.map((x) => <span key={x} style={S.pill}>{x}</span>)}
                  </div>
                  <div style={{ flex: 1 }} />
                  <button style={{ ...S.btnPrimary, alignSelf: 'flex-start' }} onClick={() => startNew(t.id)} disabled={!tplCache[t.id]}>Νέα εφαρμογή →</button>
                </div>
              </div>
            ))}
          </div>

          <SectionTitle>Επεξεργασία υπάρχουσας εφαρμογής</SectionTitle>
          <p style={{ color: C.muted, fontSize: 13.5, margin: '-4px 0 12px' }}>
            Άνοιξε μια εφαρμογή που φτιάχτηκε εδώ για να διορθώσεις ερωτήσεις ή να προσθέσεις νέα ενότητα (νέα κάρτα στην αρχική της οθόνη).
          </p>
          {status !== 'authenticated' ? (
            <div style={S.card}>
              <span style={{ fontSize: 14 }}>Συνδέσου για να δεις τις εφαρμογές σου στο Drive.</span>{' '}
              <button style={{ ...S.btnGhost, marginLeft: 8 }} onClick={() => signIn('google', { callbackUrl: '/creator' })}>Σύνδεση</button>
            </div>
          ) : !drive ? <div style={{ color: C.muted }}>Φόρτωση…</div> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 10 }}>
              {drive.apps.length === 0 && <div style={{ color: C.muted, fontSize: 14 }}>Δεν υπάρχουν ακόμη εφαρμογές HTML στον ΛΕΒΙΑΘΑΝ.</div>}
              {drive.apps.slice(0, 60).map((f) => (
                <button key={f.id} onClick={() => openDriveApp(f)} disabled={!!loadingApp}
                  style={{ ...S.card, textAlign: 'left', cursor: 'pointer', padding: '12px 14px', fontFamily: 'inherit', fontSize: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span style={{ fontSize: 18 }}>⚡</span>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                  {loadingApp === f.id && <span style={{ color: C.muted, fontSize: 12 }}>…</span>}
                </button>
              ))}
            </div>
          )}
          <div style={{ marginTop: 14 }}>
            <button style={S.btnGhost} onClick={() => fileRef.current?.click()}>📂 Άνοιγμα αρχείου από τη συσκευή</button>
            <input ref={fileRef} type="file" accept=".html,.htm,text/html" style={{ display: 'none' }} onChange={openLocalFile} />
          </div>
          <div style={{ ...S.card, marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={S.miniTitle}>📊 Δημιουργός & Επεξεργαστής xlsx τύπου Α</div>
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.55 }}>Επεξεργαστής xlsx στη μορφή των Αναφορικών (στήλες ID, Κατηγορία, Τύπος… και φύλλα «Κατηγορίες», «Θεωρία»): ανεβάστε ένα τέτοιο xlsx, διορθώστε / προσθέστε / αφαιρέστε ερωτήσεις και εξαγάγετέ το ξανά στην ίδια μορφή. Για νέο αρχείο: «Νέα εφαρμογή» στην κάρτα «Δημιουργός & Επεξεργαστής xlsx τύπου Α» ή ξεκινήστε από το υπόδειγμα.</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button style={S.btnGhost} disabled={xlBusy} onClick={() => { const d = sampleQuizData(defaultCredits()); d.decks.forEach((dk) => { dk.qs = dk.qs.filter((q) => q.t !== 'cw'); }); doExportMx(d, 'Υπόδειγμα_quiz_data'); }}>⬇ Υπόδειγμα xlsx</button>
              <button style={S.btnGhost} disabled={xlBusy} onClick={() => xlRef.current?.click()}>⬆ Άνοιγμα xlsx</button>
              {xlBusy && <span style={{ alignSelf: 'center', color: C.muted, fontSize: 13 }}>…</span>}
            </div>
            <input ref={xlRef} type="file" accept=".xlsx,.xls,.ods,.csv" style={{ display: 'none' }} onChange={doImportXlsx} />
          </div>
          <div style={{ marginTop: 14 }}>
            <StoryXlsxBox ui={storyUi} busy={xlBusy} onSample={doStorySample} onImport={doStoryImport} />
            <button style={{ ...S.btnGhost, marginTop: 8 }} disabled={xlBusy} onClick={async () => { try { const d = await storySample(); openData(d, null); } catch (e) { alert(e.message || String(e)); } }}>👁 Άνοιγμα του δείγματος (Πλάτανος) στον Δημιουργό</button>
          </div>
        </div>
      </Page>
    );
  }

  // ═══════════════════ ΟΘΟΝΗ 2: επεξεργασία ═══════════════════
  const preview = (
    <Preview html={previewHtml} onRestart={() => setPreviewStart((v) => !v)} startMode={previewStart} />
  );

  return (
    <Page>
      <TopBar
        title={data.title || 'Νέα εφαρμογή'}
        sub={editing ? 'Επεξεργασία: ' + editing.name : tpl.name}
        right={<>
          <button style={S.linkBtn} onClick={() => { setStep('pick'); setDraft(lsGet(DRAFT_KEY)); }}>← Πρότυπα</button>
          {narrow && <button style={S.btnGhostSm} onClick={() => setMobilePreview(true)}>👁 Προεπισκόπηση</button>}
          <button style={S.btnGhostSm} onClick={testInTab} title="Άνοιγμα της εφαρμογής σε νέα καρτέλα">▶ Δοκιμή</button>
          <button style={S.btnPrimarySm} onClick={() => setSaveOpen(true)}>💾 Αποθήκευση</button>
        </>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : '300px minmax(0,1fr) minmax(360px,40%)', gap: 16, padding: narrow ? 12 : 16, alignItems: 'start', maxWidth: 1700, margin: '0 auto' }}>
        {/* ── Αριστερά: γενικά, ενότητες, λίστα ερωτήσεων ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, position: narrow ? 'static' : 'sticky', top: 70 }}>
          <button onClick={() => setPanel('general')} style={{ ...S.navBtn, ...(panel === 'general' ? S.navBtnOn : {}) }}>⚙︎ Γενικά στοιχεία εφαρμογής</button>
          {tpl.id === 'quiz-paper-deck' && (
            <button onClick={() => setPanel('texts')} style={{ ...S.navBtn, ...(panel === 'texts' ? S.navBtnOn : {}) }}>📎 Κείμενα αναφοράς ({(data.textFiles || []).length + (data.texts || []).length})</button>
          )}
          {isXl(tpl.id) && (
            <button onClick={() => setPanel('theory')} style={{ ...S.navBtn, ...(panel === 'theory' ? S.navBtnOn : {}) }}>📘 Κάρτες θεωρίας ({(data.theory || []).length})</button>
          )}
          {isXl(tpl.id) && (
            <div style={{ ...S.card, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ ...S.miniTitle, margin: 0, flex: 1 }}>📊 Excel</span>
              <button style={{ ...S.btnGhostSm }} disabled={xlBusy} title="Αντικατάσταση των ερωτήσεων από αρχείο xlsx (μορφή Αναφορικών)" onClick={() => xlRef.current?.click()}>⬆ Άνοιγμα xlsx</button>
              <input ref={xlRef} type="file" accept=".xlsx,.xls,.ods,.csv" style={{ display: 'none' }} onChange={doImportXlsx} />
              {(
                <div style={{ flexBasis: '100%', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4, paddingTop: 8, borderTop: '1px solid ' + C.line }}>
                  <button style={{ ...S.btnPrimarySm }} disabled={xlBusy} title="Το xlsx στην ΙΔΙΑ μορφή με το αρχικό (ίδιες στήλες, φύλλα «Κατηγορίες», «Θεωρία»), για τη μεγάλη εφαρμογή ή το Google Sheet" onClick={() => doExportMx()}>⬇ Εξαγωγή xlsx</button>
                  <span style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.45 }}>ΤΥΠΟΣ Α (στήλες ID, Κατηγορία, Τύπος… και φύλλα «Κατηγορίες», «Θεωρία») · {!data.mx ? 'νέο αρχείο από τις ερωτήσεις του κουίζ.' : data.mx.raw.length ? data.mx.raw.length + ' γραμμές (ανενεργές ή τύποι CLKMC/CLKYN/CLKGAP) μένουν αυτούσιες.' : 'όλες οι ερωτήσεις επεξεργάζονται εδώ.'}</span>
                </div>
              )}
            </div>
          )}

          {isStory && <>
            <button onClick={() => setPanel('intro')} style={{ ...S.navBtn, ...(panel === 'intro' ? S.navBtnOn : {}) }}>🔎 Εισαγωγή: υπόθεση και πρόσωπα</button>
            <button onClick={() => setPanel('final')} style={{ ...S.navBtn, ...(panel === 'final' ? S.navBtnOn : {}) }}>🗞 Τελική σελίδα</button>
            <StoryXlsxBox ui={storyUi} compact busy={xlBusy} onExport={() => doStoryExport()} onImport={doStoryImport} />
          </>}
          <div style={S.card}>
            <div style={S.miniTitle}>{isHub ? 'Πόρτες' : isStory ? 'Στάδια' : 'Ενότητες (κάρτες αρχικής)'}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {data.decks.map((dk, i) => (
                <div key={i} style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => { setSel({ d: i, q: 0 }); setPanel('deck'); }}
                    style={{ ...S.navBtn, flex: 1, ...(sel.d === i ? S.navBtnOn : {}) }}>
                    <b style={{ opacity: .5, marginRight: 6 }}>{String(i + 1).padStart(2, '0')}</b>{isHub && <span style={{ marginRight: 4 }}>{dk.ic || '🚪'}</span>}{isStory && <span style={{ opacity: .7, marginRight: 4 }}>{storyTypeOf(dk.type).icon}</span>}{isHub ? hubDoorLabel(dk) : dk.label || 'Χωρίς όνομα'}
                    <span style={{ float: 'right', fontSize: 11, opacity: .7 }}>{deckCount(dk)}</span>
                  </button>
                </div>
              ))}
              <button style={{ ...S.btnGhost, fontSize: 13 }} onClick={addDeck}>{isHub ? '＋ Νέα πόρτα' : isStory ? '＋ Νέο στάδιο' : '＋ Νέα ενότητα'}</button>
            </div>
          </div>

          {isHub ? null : isPS ? (
            <div style={S.card}>
              <div style={{ ...S.miniTitle, display: 'flex', justifyContent: 'space-between' }}>
                <span>{isStory ? (deck.type === 'sort' ? 'Κάρτες' : deck.type === 'slots' ? 'Προτάσεις' : deck.type === 'pick' ? 'Επιλογές' : deck.type === 'order' ? 'Κρίκοι' : ['click', 'split', 'place'].includes(deck.type) ? 'Παράγραφοι' : 'Ερωτήσεις') : isSort ? 'Ασκήσεις' : 'Παράγραφοι'} · {deck.label || 'ενότητα'}</span><span>{deck.ps.length}</span>
              </div>
              <div style={{ fontSize: 11.5, color: C.muted, margin: '-4px 0 8px' }}>{isStory ? `${storyTypeOf(deck.type).label} · σύνολο ${totalQs}` : `Μία ή περισσότερες ανά ενότητα · σύνολο ${totalQs}`}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: narrow ? 'none' : '42vh', overflowY: 'auto' }}>
                {deck.ps.map((x, i) => {
                  const bad = probsOfP(x).length > 0, on = panel === 'question' && sel.q === i;
                  return (
                    <button key={i} onClick={() => { setSel({ d: sel.d, q: i }); setPanel('question'); setPreviewStart(false); }} style={{ ...S.qItem, ...(on ? S.qItemOn : {}) }}>
                      <span style={{ width: 22, fontWeight: 700, color: on ? '#fff' : C.purpleLight }}>{i + 1}</span>
                      <span style={{ width: 16, opacity: .8 }}>{isStory ? storyTypeOf(deck.type).icon : isSort ? '▤' : '⇅'}</span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>{isStory ? (storyItemLabel(x, deck.type) || <i style={{ opacity: .6 }}>κενό</i>) : isSort ? (x.title || sortCats(x).map((c) => c.name).filter(Boolean).join(' · ') || <i style={{ opacity: .6 }}>κενή άσκηση</i>) : (x.title || paraLines(x)[0] || <i style={{ opacity: .6 }}>κενή παράγραφος</i>)}</span>
                      {!isStory && <span style={{ fontSize: 11, opacity: .7 }}>{isSort ? sortCount(x) : paraLines(x).length}</span>}
                      {bad && <span title="Ελλιπής" style={{ color: on ? '#ffd7d0' : C.bad }}>!</span>}
                    </button>
                  );
                })}
              </div>
              <button style={{ ...S.btnGhost, fontSize: 13, width: '100%', marginTop: 10 }} onClick={addPara}>{isStory ? (deck.type === 'sort' ? '＋ Νέα κάρτα' : deck.type === 'slots' ? '＋ Νέα πρόταση' : deck.type === 'pick' ? '＋ Νέα επιλογή' : deck.type === 'order' ? '＋ Νέος κρίκος' : ['click', 'split', 'place'].includes(deck.type) ? '＋ Νέα παράγραφος' : '＋ Νέα ερώτηση') : isSort ? '＋ Νέα άσκηση' : '＋ Νέα παράγραφος'}</button>
            </div>
          ) : isCw ? (
            <div style={S.card}>
              <div style={{ ...S.miniTitle, display: 'flex', justifyContent: 'space-between' }}>
                <span>Λέξεις · {deck.label || 'ενότητα'}</span><span>{deckCount(deck)}</span>
              </div>
              <div style={{ fontSize: 11.5, color: C.muted, margin: '-4px 0 8px' }}>Προτείνονται 8–20 λέξεις ανά σταυρόλεξο · σύνολο {totalQs}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                {deck.words.filter((x) => String(x.w).trim()).map((x, i) => <span key={i} style={S.pill}>{cwNorm(x.w)}</span>)}
              </div>
              <button style={{ ...S.navBtn, ...(panel === 'question' ? S.navBtnOn : {}) }} onClick={() => { setPanel('question'); setPreviewStart(false); }}>✎ Λέξεις και ορισμοί</button>
            </div>
          ) : (
          <div style={S.card}>
            <div style={{ ...S.miniTitle, display: 'flex', justifyContent: 'space-between' }}>
              <span>Ερωτήσεις · {deck.label || 'ενότητα'}</span>
              <span style={{ color: [10, 20].includes(deck.qs.length) ? C.ok : C.muted }}>{deck.qs.length}</span>
            </div>
            <div style={{ fontSize: 11.5, color: C.muted, margin: '-4px 0 8px' }}>Προτείνονται 10 ή 20 ανά ενότητα · σύνολο {totalQs}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: narrow ? 'none' : '42vh', overflowY: 'auto' }}>
              {deck.qs.map((qq, i) => {
                const bad = problemsOf(qq).length > 0;
                const on = panel === 'question' && sel.q === i;
                return (
                  <button key={i} onClick={() => { setSel({ d: sel.d, q: i }); setPanel('question'); setPreviewStart(false); }}
                    style={{ ...S.qItem, ...(on ? S.qItemOn : {}) }}>
                    <span style={{ width: 22, fontWeight: 700, color: on ? '#fff' : C.purpleLight }}>{i + 1}</span>
                    <span title={typeOf(qq.t).label} style={{ minWidth: 16, whiteSpace: 'nowrap', opacity: .8 }}>{typeOf(qq.t).icon}</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>{qq.q || <i style={{ opacity: .6 }}>χωρίς εκφώνηση</i>}</span>
                    {bad && <span title="Ελλιπής" style={{ color: on ? '#ffd7d0' : C.bad }}>!</span>}
                  </button>
                );
              })}
            </div>
            <div style={{ ...S.miniTitle, marginTop: 12 }}>＋ Προσθήκη ερώτησης</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {typesFor(isXl(tpl.id)).map((t) => (
                <button key={t.t} onClick={() => addQuestion(t.t)} style={S.addBtn}><span style={{ color: C.purple }}>{t.icon}</span> {t.label}</button>
              ))}
            </div>
          </div>
          )}
        </div>

        {/* ── Κέντρο: φόρμα ── */}
        <div style={{ ...S.card, padding: narrow ? 16 : 22, minWidth: 0 }}>
          {panel === 'general' && isHub && <HubGeneralForm data={data} upd={upd} ui={storyUi} />}
          {panel === 'general' && !isHub && (isStory ? <StoryGeneralForm data={data} upd={upd} ui={storyUi} /> : <GeneralForm data={data} upd={upd} isCw={isCw} kind={tpl.kind} xl={isXl(tpl.id)} />)}
          {panel === 'intro' && isStory && <StoryIntroForm data={data} upd={upd} ui={storyUi} />}
          {panel === 'final' && isStory && <StoryFinalForm data={data} upd={upd} ui={storyUi} />}
          {panel === 'theory' && <TheoryForm cards={data.theory || []} upd={upd} />}
          {panel === 'texts' && <TextFilesForm items={data.textFiles || []} typed={(data.texts || []).length} lib={drive?.lib || []} folders={drive?.folders || []} upd={upd} />}
          {panel === 'deck' && isStory && <StageForm key={sel.d} data={data} deck={deck} index={sel.d} upd={(fn) => upd((n) => fn(n.decks[sel.d]))} onDelete={() => delDeck(sel.d)} onOpenQs={() => setPanel('question')} count={deckCount(deck)} ui={storyUi} />}
          {panel === 'deck' && isHub && deck && <DoorForm key={sel.d} deck={deck} index={sel.d} total={data.decks.length} apps={(drive?.apps || []).filter((a) => !editing || a.id !== editing.id)} upd={(fn) => upd((n) => fn(n.decks[sel.d]))} onDelete={() => delDeck(sel.d)}
            onMove={(dir) => { const j = sel.d + dir; if (j < 0 || j >= data.decks.length) return; upd((n) => { const t = n.decks[sel.d]; n.decks[sel.d] = n.decks[j]; n.decks[j] = t; }); setSel({ d: j, q: 0 }); }} ui={storyUi} />}
          {panel === 'deck' && !isStory && !isHub && <DeckForm deck={deck} index={sel.d} upd={(fn) => upd((n) => fn(n.decks[sel.d]))} onDelete={() => delDeck(sel.d)} onOpenQs={() => setPanel('question')} isCw={isCw} kind={tpl.kind} count={deckCount(deck)} />}
          {panel === 'question' && isStory && pItem && (
            <StoryItemForm key={sel.d + ':' + sel.q} deck={deck} x={pItem} index={sel.q} total={deck.ps.length} setP={setP} ui={storyUi}
              onUp={() => movePara(sel.q, -1)} onDown={() => movePara(sel.q, 1)} onDup={() => dupPara(sel.q)} onDel={() => delPara(sel.q)}
              onPrev={() => setSel((s) => ({ ...s, q: Math.max(0, s.q - 1) }))}
              onNext={() => (sel.q < deck.ps.length - 1 ? setSel((s) => ({ ...s, q: s.q + 1 })) : addPara())} />
          )}
          {panel === 'question' && isSort && pItem && (
            <SortItemForm key={sel.d + ':' + sel.q} x={pItem} index={sel.q} total={deck.ps.length} setP={setP}
              onUp={() => movePara(sel.q, -1)} onDown={() => movePara(sel.q, 1)} onDup={() => dupPara(sel.q)} onDel={() => delPara(sel.q)}
              onPrev={() => setSel((s) => ({ ...s, q: Math.max(0, s.q - 1) }))}
              onNext={() => (sel.q < deck.ps.length - 1 ? setSel((s) => ({ ...s, q: s.q + 1 })) : addPara())} />
          )}
          {panel === 'question' && isPara && pItem && (
            <ParaForm key={sel.d + ':' + sel.q} x={pItem} index={sel.q} total={deck.ps.length} setP={setP}
              onUp={() => movePara(sel.q, -1)} onDown={() => movePara(sel.q, 1)} onDup={() => dupPara(sel.q)} onDel={() => delPara(sel.q)}
              onPrev={() => setSel((s) => ({ ...s, q: Math.max(0, s.q - 1) }))}
              onNext={() => (sel.q < deck.ps.length - 1 ? setSel((s) => ({ ...s, q: s.q + 1 })) : addPara())} />
          )}
          {panel === 'question' && isCw && (
            <CwWordsForm key={sel.d} deck={deck} index={sel.d} upd={(fn) => upd((n) => fn(n.decks[sel.d]))} unplaced={(cwInfo?.unplaced || [])[sel.d] || []} />
          )}
          {panel === 'question' && q && (
            <QuestionForm key={sel.d + ':' + sel.q} adv={isXl(tpl.id)} theory={data.theory || []} q={q} index={sel.q} total={deck.qs.length} setQ={setQ} changeType={changeType}
              onUp={() => moveQ(sel.q, -1)} onDown={() => moveQ(sel.q, 1)} onDup={() => dupQ(sel.q)} onDel={() => delQ(sel.q)}
              onPrev={() => setSel((s) => ({ ...s, q: Math.max(0, s.q - 1) }))}
              onNext={() => sel.q < deck.qs.length - 1 ? setSel((s) => ({ ...s, q: s.q + 1 })) : addQuestion(q.t)} />
          )}
        </div>

        {/* ── Δεξιά: προεπισκόπηση ── */}
        {!narrow && <div style={{ position: 'sticky', top: 70 }}>{preview}</div>}
      </div>

      {narrow && mobilePreview && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,22,16,.55)', zIndex: 50, display: 'flex', flexDirection: 'column', padding: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
            <button style={{ ...S.btnPrimarySm }} onClick={() => setMobilePreview(false)}>✕ Κλείσιμο</button>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}><Preview html={previewHtml} fill initialMode="mob" onRestart={() => setPreviewStart((v) => !v)} startMode={previewStart} /></div>
        </div>
      )}

      {saveOpen && (
        <SaveDialog
          data={data} problems={allProblems} editing={editing} drive={drive} status={status} token={token} itemLbl={isStory ? 'Στοιχ.' : isPara ? 'Παρ.' : isSort ? 'Ασκ.' : 'Ερ.'}
          defaultFolder={typeof router.query.folder === 'string' ? router.query.folder : ''}
          onClose={() => setSaveOpen(false)} onGo={(p) => { setSaveOpen(false); if (p.d >= 0) { setSel({ d: p.d, q: Math.max(0, p.q) }); setPanel(isStory && p.q < 0 ? 'deck' : 'question'); } else setPanel('general'); }}
          getHtml={finalHtml}
          onSaved={(ed) => { savedJson.current = JSON.stringify(data); lsSet(DRAFT_KEY, null); setDraft(null); setEditing(ed); loadDrive(); }}
          onLogin={() => { lsSet(DRAFT_KEY, { data, editing, at: Date.now() }); signIn('google', { callbackUrl: '/creator' }); }}
        />
      )}
    </Page>
  );
}

// ═════════════════════════════════════════════════════════════════
// Φόρμες
// ═════════════════════════════════════════════════════════════════
// ── Κάρτες θεωρίας (Δημιουργός & Επεξεργαστής xlsx τύπου Α) ──
const TH_TOOLS = [
  { k: 'b', label: 'Β', title: 'Έντονα (**…**)', st: { fontWeight: 800 } },
  { k: 'i', label: 'Π', title: 'Πλάγια (*…*)', st: { fontStyle: 'italic', fontFamily: 'Literata,serif' } },
  { k: 'u', label: 'U', title: 'Υπογράμμιση (__…__)', st: { textDecoration: 'underline' } },
  { k: 'li', label: '•', title: 'Κουκκίδα στην αρχή της γραμμής' },
];
const TH_ICONS = [['π', '📌', 'Σημείο / ορισμός'], ['!', '⚠️', 'Προσοχή'], ['ι', '💡', 'Κριτήριο / ιδέα'], ['ν', '✅', 'Σωστό'], ['ο', '❌', 'Λάθος'], ['β', '➡️', 'Συμπέρασμα'], ['χ', '🖋️', 'Παράδειγμα']];
function ThPoint({ value, onChange, onDel, canDel, n }) {
  const ref = useRef(null);
  const apply = (fn) => {
    const ta = ref.current; if (!ta) return;
    const a = ta.selectionStart, b = ta.selectionEnd, v = value || '';
    const r = fn(v, a, b); onChange(r.v);
    requestAnimationFrame(() => { try { ta.focus(); ta.setSelectionRange(r.a, r.b); } catch (e) {} });
  };
  const wrap = (m) => apply((v, a, b) => {
    let x = a, y = b; while (x < y && /\s/.test(v[x])) x++; while (y > x && /\s/.test(v[y - 1])) y--;
    if (x === y) return { v: v.slice(0, a) + m + m + v.slice(a), a: a + m.length, b: a + m.length };
    return { v: v.slice(0, x) + m + v.slice(x, y) + m + v.slice(y), a: x + m.length, b: y + m.length };
  });
  const atLine = (pre) => apply((v, a, b) => {
    const ls = v.lastIndexOf('\n', a - 1) + 1; const line = v.slice(ls);
    const cur = line.match(/^(\{[πι!νοβχ]\}\s*|[-•]\s+)/); const cut = cur ? cur[0].length : 0;
    const nv = v.slice(0, ls) + pre + v.slice(ls + cut); const d = pre.length - cut;
    return { v: nv, a: a + d, b: b + d };
  });
  const tool = (t) => (t.k === 'li' ? atLine('- ') : wrap(t.k === 'b' ? '**' : t.k === 'i' ? '*' : '__'));
  const btn = { border: '1px solid ' + C.line, background: '#fff', borderRadius: 6, minWidth: 30, height: 28, cursor: 'pointer', fontSize: 14, color: C.ink, padding: '0 6px' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 11.5, color: C.muted, marginRight: 4 }}>Σημείο {n}</span>
        {TH_TOOLS.map((t) => <button key={t.k} type="button" title={t.title} style={{ ...btn, ...(t.st || {}) }} onMouseDown={(e) => e.preventDefault()} onClick={() => tool(t)}>{t.label}</button>)}
        <span style={{ width: 8 }} />
        {TH_ICONS.map(([k, ic, tt]) => <button key={k} type="button" title={tt + ' — {' + k + '} στην αρχή της γραμμής'} style={btn} onMouseDown={(e) => e.preventDefault()} onClick={() => atLine('{' + k + '} ')}>{ic}</button>)}
        <span style={{ flex: 1 }} />
        <IconBtn title="Αφαίρεση σημείου" disabled={!canDel} onClick={onDel}>✕</IconBtn>
      </div>
      <textarea ref={ref} style={{ ...S.input, minHeight: 74, fontSize: 14.5, lineHeight: 1.55 }} value={value || ''} onChange={(e) => onChange(e.target.value)}
        placeholder={'{π} **Ορισμός:** Αναφορικές ονομάζονται οι προτάσεις που…\n- κουκκίδα με *παράδειγμα*'} />
    </div>
  );
}
function ThPreview({ c }) {
  const pts = (c.points || []).filter((x) => String(x).trim());
  return (
    <div style={{ background: '#fbfaf6', border: '1px solid ' + C.line, borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ fontSize: 10.5, letterSpacing: 1.6, color: C.purpleLight, fontWeight: 700, textTransform: 'uppercase', marginBottom: 6 }}>Προεπισκόπηση · Θεωρία {c.k || '—'}</div>
      <div style={{ fontFamily: 'Literata,serif', fontSize: 17, fontWeight: 700, color: C.ink, marginBottom: 8 }} dangerouslySetInnerHTML={{ __html: fmtRichPreview(c.title || 'Τίτλος κάρτας') }} />
      {pts.length ? pts.map((x, i) => <p key={i} style={{ margin: '0 0 8px', fontSize: 14.5, lineHeight: 1.6, color: C.ink }} dangerouslySetInnerHTML={{ __html: fmtRichPreview(x) }} />)
        : <p style={{ margin: 0, fontSize: 13, color: C.muted }}>Γράψτε τα σημεία της κάρτας.</p>}
    </div>
  );
}
// «Κείμενα αναφοράς»: σύνδεση με αρχεία της Βιβλιοθήκης — τυπώνονται (προαιρετικά) πριν από τις ερωτήσεις
function TextFilesForm({ items, typed, lib, folders, upd }) {
  const [pick, setPick] = useState('');
  const setT = (i, patch) => upd((n) => { const t = (n.textFiles || []).slice(); t[i] = { ...t[i], ...patch }; n.textFiles = t; });
  const del = (i) => upd((n) => { n.textFiles = (n.textFiles || []).filter((_, k) => k !== i); });
  const move = (i, d) => upd((n) => { const t = (n.textFiles || []).slice(); const j = i + d; if (j < 0 || j >= t.length) return; [t[i], t[j]] = [t[j], t[i]]; n.textFiles = t; });
  const add = () => { const f = lib.find((x) => x.id === pick); if (!f) return; upd((n) => { n.textFiles = [...(n.textFiles || []), { id: f.id, name: f.name, pages: '' }]; }); setPick(''); };
  const used = new Set(items.map((x) => x.id));
  const byFolder = folders.map((fl) => ({ fl, files: lib.filter((x) => x.folderId === fl.id && !used.has(x.id)) })).filter((g) => g.files.length);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={S.miniTitle}>📎 Κείμενα αναφοράς</div>
        <p style={{ margin: 0, fontSize: 13, color: C.muted, lineHeight: 1.55 }}>
          Σύνδεσε ένα ή περισσότερα αρχεία της <b>Βιβλιοθήκης</b> (PDF, Google Doc, Word). Στην εκτύπωση του φύλλου, ο διακόπτης
          «Κείμενο/κείμενα αναφοράς» τα προσθέτει — ή όχι — ως ολόκληρες σελίδες πριν από τις ερωτήσεις. Η εφαρμογή κρατά μόνο τη σύνδεση:
          αν διορθώσεις το αρχείο στη Βιβλιοθήκη, τυπώνεται η νέα μορφή. Λειτουργεί όταν η εφαρμογή ανοίγει μέσα από τον ΛΕΒΙΑΘΑΝ.
        </p>
        {typed > 0 && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: C.muted }}>Η εφαρμογή έχει επίσης {typed} {typed === 1 ? 'γραμμένο κείμενο' : 'γραμμένα κείμενα'} — τυπώνονται κι αυτά με τον ίδιο διακόπτη.</p>}
      </div>
      {items.map((t, i) => (
        <div key={t.id} style={{ ...S.card, padding: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, flex: 1, minWidth: 180 }}>{i + 1}. {t.name || t.id}{!lib.some((x) => x.id === t.id) && lib.length > 0 && <span style={{ color: C.bad, fontWeight: 400, fontSize: 12 }}> — δεν βρίσκεται πια στη Βιβλιοθήκη</span>}</span>
          <span style={{ fontSize: 12.5, color: C.muted }}>Σελίδες</span>
          <input style={{ ...S.input, width: 110 }} value={t.pages || ''} onChange={(e) => setT(i, { pages: e.target.value })} placeholder="όλες · π.χ. 1 ή 1-2" />
          <IconBtn title="Πάνω" disabled={i === 0} onClick={() => move(i, -1)}>↑</IconBtn>
          <IconBtn title="Κάτω" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</IconBtn>
          <IconBtn title="Αφαίρεση σύνδεσης" danger onClick={() => del(i)}>🗑</IconBtn>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select style={{ ...S.input, flex: 1, minWidth: 220 }} value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">{lib.length ? '— Διάλεξε αρχείο της Βιβλιοθήκης —' : 'Δεν βρέθηκαν αρχεία PDF/Doc στη Βιβλιοθήκη'}</option>
          {byFolder.map(({ fl, files }) => (
            <optgroup key={fl.id} label={fl.name}>{files.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
          ))}
        </select>
        <button style={S.btnPrimarySm} disabled={!pick} onClick={add}>＋ Σύνδεση</button>
      </div>
      <p style={{ margin: 0, fontSize: 12, color: C.muted }}>Έως 6 σελίδες ανά αρχείο. Οι σελίδες τυπώνονται όπως είναι στο αρχείο (δική τους γραμματοσειρά και διάταξη).</p>
    </div>
  );
}

function TheoryForm({ cards, upd }) {
  const setC = (i, patch) => upd((n) => { n.theory = (n.theory || []).slice(); n.theory[i] = { ...n.theory[i], ...patch }; });
  const add = () => upd((n) => { const t = (n.theory || []).slice(); const nums = t.map((c) => parseInt(c.k)).filter((x) => !isNaN(x)); t.push({ k: String((nums.length ? Math.max(...nums) : 0) + 1), title: '', points: [''] }); n.theory = t; });
  const del = (i) => { if (!confirm('Διαγραφή της κάρτας θεωρίας;')) return; upd((n) => { n.theory = (n.theory || []).filter((_, k) => k !== i); }); };
  const move = (i, d) => upd((n) => { const t = (n.theory || []).slice(); const j = i + d; if (j < 0 || j >= t.length) return; [t[i], t[j]] = [t[j], t[i]]; n.theory = t; });
  const dupK = {}; cards.forEach((c) => { const k = String(c.k || '').trim(); dupK[k] = (dupK[k] || 0) + 1; });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={S.miniTitle}>📘 Κάρτες θεωρίας</div>
        <p style={{ margin: 0, fontSize: 13, color: C.muted, lineHeight: 1.55 }}>
          Εξάγονται στο φύλλο «Θεωρία» του xlsx. Ο <b>αριθμός</b> της κάρτας είναι αυτός που γράφει κάθε ερώτηση στη στήλη «Θεωρία».
          Μορφοποίηση με τα κουμπιά (ή με το χέρι): <b>**έντονα**</b>, <i>*πλάγια*</i>, <u>__υπογράμμιση__</u>, «- » κουκκίδα,
          εικονίδια στην αρχή γραμμής ({'{π}'} 📌 · {'{!}'} ⚠️ · {'{ι}'} 💡 · {'{ν}'} ✅ · {'{ο}'} ❌ · {'{β}'} ➡️ · {'{χ}'} 🖋️ παράδειγμα).
        </p>
      </div>
      {cards.map((c, i) => {
        const k = String(c.k || '').trim();
        return (
          <div key={i} style={{ ...S.card, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, color: C.muted }}>Αριθμός</span>
              <input style={{ ...S.input, width: 70, ...(k && dupK[k] > 1 ? { borderColor: C.bad } : {}) }} value={c.k || ''} onChange={(e) => setC(i, { k: e.target.value })} />
              <input style={{ ...S.input, flex: 1, minWidth: 200, fontWeight: 600 }} value={c.title || ''} onChange={(e) => setC(i, { title: e.target.value })} placeholder="Τίτλος κάρτας (π.χ. Αναφορικές αντωνυμίες και επιρρήματα)" />
              <IconBtn title="Πάνω" disabled={i === 0} onClick={() => move(i, -1)}>↑</IconBtn>
              <IconBtn title="Κάτω" disabled={i === cards.length - 1} onClick={() => move(i, 1)}>↓</IconBtn>
              <IconBtn title="Διαγραφή κάρτας" danger onClick={() => del(i)}>🗑</IconBtn>
            </div>
            {k && dupK[k] > 1 && <div style={{ fontSize: 12, color: C.bad }}>Ο αριθμός {k} υπάρχει και σε άλλη κάρτα.</div>}
            {(c.points || ['']).map((x, j) => (
              <ThPoint key={j} n={j + 1} value={x} canDel={(c.points || []).length > 1}
                onChange={(v) => { const pts = (c.points || ['']).slice(); pts[j] = v; setC(i, { points: pts }); }}
                onDel={() => setC(i, { points: (c.points || []).filter((_, m) => m !== j) })} />
            ))}
            <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => setC(i, { points: [...(c.points || []), ''] })}>＋ Σημείο</button>
            <ThPreview c={c} />
          </div>
        );
      })}
      <button style={{ ...S.btnPrimarySm, alignSelf: 'flex-start' }} onClick={add}>＋ Νέα κάρτα θεωρίας</button>
    </div>
  );
}

function GeneralForm({ data, upd, isCw, kind, xl }) {
  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; upd((n) => { n[k] = v; }); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow="Γενικά" title="Η αρχική οθόνη της εφαρμογής" />
      <Field label="Τίτλος εφαρμογής" hint="Γίνεται και όνομα αρχείου στον ΛΕΒΙΑΘΑΝ.">
        <input style={S.input} value={data.title} onChange={set('title')} placeholder={isCw ? 'π.χ. Σταυρόλεξα — Σχήματα λόγου' : kind === 'para' ? 'π.χ. Αναδιάταξη — Η δομή της παραγράφου' : kind === 'sort' ? 'π.χ. Ταξινόμηση — Είδη δευτερευουσών προτάσεων' : 'π.χ. Κουίζ — 14η Διδακτική πρόταση'} autoFocus />
      </Field>
      <Field label="Μικρή επικεφαλίδα (πάνω από τον τίτλο)">
        <input style={S.input} value={data.eyebrow} onChange={set('eyebrow')} />
      </Field>
      <Field label="Μεγάλος τίτλος αρχικής" hint="Με *αστεράκια* μια λέξη γίνεται πλάγια και μωβ. Αν μείνει κενό, μπαίνει ο τίτλος εφαρμογής.">
        <input style={S.input} value={data.heading} onChange={set('heading')} placeholder="π.χ. 14η Διδακτική *πρόταση*" />
      </Field>
      <Field label="Υπότιτλος / οδηγίες">
        <textarea style={{ ...S.input, minHeight: 70 }} value={data.subtitle} onChange={set('subtitle')} />
      </Field>
      <Field label="Όνομα δημιουργού (προαιρετικό)" hint={`Κάτω μέρος της εφαρμογής και της εκτύπωσης: © ΛΕΒΙΑΘΑΝ ${data.year || new Date().getFullYear()}${String(data.credits || '').trim() ? ' · ' + String(data.credits).trim().replace(/[\s,·–—-]*\b(19|20)\d{2}\s*$/, '') : ''}`}>
        <input style={S.input} value={data.credits} onChange={set('credits')} placeholder="π.χ. Σπύρος Μητσέλος" />
      </Field>
      {!isCw && kind !== 'para' && kind !== 'sort' && <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <label style={S.check}><input type="checkbox" checked={!!data.shuffleQs} onChange={set('shuffleQs')} /> Ανακάτεμα σειράς ερωτήσεων</label>
        <label style={S.check}><input type="checkbox" checked={!!data.shuffleOpts} onChange={set('shuffleOpts')} /> Ανακάτεμα επιλογών (πολλαπλής)</label>
      </div>}
      {xl && (
        <Field label="Ροή ανά κάρτα θεωρίας" hint="Οι ερωτήσεις κάθε ενότητας ομαδοποιούνται κατά κάρτα θεωρίας (στήλη «Θεωρία»). Ο μαθητής απαντά λίγες ερωτήσεις από κάθε κάρτα· με ένα λάθος προστίθενται 2 ερωτήσεις (η λάθος ξανά + μία νέα της ίδιας κάρτας)· αν κάνει λάθος και σε αυτές, βλέπει τη θεωρία και διαλέγει «Επανάληψη κάρτας» ή «Συνέχεια».">
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={S.check}><input type="checkbox" checked={!!data.flowTheory} onChange={set('flowTheory')} /> Ενεργή</label>
            {!!data.flowTheory && <label style={{ ...S.check, gap: 8 }}>Ερωτήσεις ανά κάρτα
              <input type="number" min={1} max={10} style={{ ...S.input, width: 70 }} value={data.perTheory || 3}
                onChange={(e) => { const v = Math.max(1, Math.min(10, parseInt(e.target.value) || 3)); upd((n) => { n.perTheory = v; }); }} /></label>}
          </div>
        </Field>
      )}
    </div>
  );
}

function DeckForm({ deck, index, upd, onDelete, onOpenQs, isCw, kind, count }) {
  const set = (k) => (e) => { const v = e.target.value; upd((d) => { d[k] = v; }); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow={'Ενότητα ' + String(index + 1).padStart(2, '0')} title="Η κάρτα της ενότητας στην αρχική οθόνη" />
      <Field label="Ετικέτα κάρτας" hint={isCw ? 'π.χ. Ενότητα 1 — εμφανίζεται και πάνω αριστερά στη διάρκεια του σταυρόλεξου.' : (kind === 'para' || kind === 'sort') ? 'π.χ. Ενότητα 1 — εμφανίζεται και πάνω αριστερά στη διάρκεια της άσκησης.' : 'π.χ. Κείμενο 1 — εμφανίζεται και πάνω αριστερά στη διάρκεια του κουίζ.'}>
        <input style={S.input} value={deck.label} onChange={set('label')} autoFocus />
      </Field>
      <Field label="Τίτλος (πλάγια γράμματα)">
        <input style={S.input} value={deck.ktitle} onChange={set('ktitle')} placeholder="π.χ. «Ήμουν χαμένος σε εικονικό κόσμο»" />
      </Field>
      <Field label="Συγγραφέας / πηγή">
        <input style={S.input} value={deck.author} onChange={set('author')} placeholder="π.χ. Γιάννης Παπαδόπουλος" />
      </Field>
      <Field label="Θεματικοί άξονες">
        <input style={S.input} value={deck.sub} onChange={set('sub')} placeholder="π.χ. Αφήγηση · Μαρτυρία · Άποψη ειδικών" />
      </Field>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
        <button style={S.btnPrimary} onClick={onOpenQs}>{isCw ? `Στις λέξεις (${count}) →` : kind === 'para' ? `Στις παραγράφους (${count}) →` : kind === 'sort' ? `Στις ασκήσεις (${count}) →` : `Στις ερωτήσεις (${count}) →`}</button>
        <div style={{ flex: 1 }} />
        <button style={{ ...S.btnGhost, color: C.bad, borderColor: 'rgba(196,74,61,.35)' }} onClick={onDelete}>Διαγραφή ενότητας</button>
      </div>
    </div>
  );
}

// Σταυρόλεξο: λέξεις και ορισμοί μιας ενότητας
function CwWordsForm({ deck, index, upd, unplaced }) {
  const [paste, setPaste] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const probs = problemsOfCw(deck);
  const setW = (i, k, v) => upd((d) => { d.words[i][k] = v; });
  const add = () => upd((d) => { d.words.push(newWord()); });
  const del = (i) => upd((d) => { d.words.splice(i, 1); if (!d.words.length) d.words.push(newWord()); });
  // Επικόλληση λίστας: «λέξη — ορισμός», «λέξη: ορισμός» ή λέξη<Tab>ορισμός, μία ανά γραμμή
  const importPaste = () => {
    const rows = paste.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^(.+?)\s*(?:\t|\s[—–-]\s|:)\s*(.+)$/);
      return m ? { w: m[1].trim(), c: m[2].trim() } : { w: l, c: '' };
    });
    if (!rows.length) return;
    upd((d) => { d.words = d.words.filter((x) => String(x.w).trim() || String(x.c).trim()).concat(rows); });
    setPaste(''); setShowPaste(false);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow={'Ενότητα ' + String(index + 1).padStart(2, '0') + ' · Σταυρόλεξο'} title="Λέξεις και ορισμοί" />
      <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.55, marginTop: -6 }}>
        Γράψε κάθε λέξη και τον ορισμό της. Η λέξη μπορεί να γραφτεί με πεζά και τόνους — στο σταυρόλεξο μπαίνει με <b>κεφαλαία χωρίς τόνους</b>.
        Το πλέγμα στήνεται αυτόματα (δες την προεπισκόπηση). Προτείνονται 8–20 λέξεις.
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {deck.words.map((x, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <span style={{ width: 22, paddingTop: 10, fontWeight: 700, color: C.purpleLight, fontSize: 13, textAlign: 'right', flexShrink: 0 }}>{i + 1}</span>
            <input style={{ ...S.input, width: '34%', minWidth: 0, flexShrink: 0, fontWeight: 600 }} value={x.w} placeholder="λέξη" onChange={(e) => setW(i, 'w', e.target.value)} />
            <textarea style={{ ...S.input, flex: 1, minWidth: 0 }} rows={Math.min(5, Math.max(1, Math.ceil(String(x.c || '').length / 38)))} value={x.c} placeholder="ορισμός / ερώτηση"
              onChange={(e) => setW(i, 'c', e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (i === deck.words.length - 1) add(); } }} />
            <IconBtn danger title="Διαγραφή" onClick={() => del(i)}>✕</IconBtn>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={S.btnGhost} onClick={add}>＋ Λέξη</button>
        <button style={S.btnGhost} onClick={() => setShowPaste((v) => !v)}>📋 Επικόλληση λίστας</button>
        <div style={{ flex: 1 }} />
        <button style={S.btnGhost} onClick={() => upd((d) => { d.seed = ((d.seed | 0) || 1) + 1; })} title="Άλλη τοποθέτηση των λέξεων στο πλέγμα">🔀 Νέα διάταξη πλέγματος</button>
      </div>
      {showPaste && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'rgba(107,63,160,.04)', borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 12.5, color: C.muted }}>Μία λέξη ανά γραμμή: <b>λέξη — ορισμός</b> ή <b>λέξη: ορισμός</b> (ή αντιγραφή δύο στηλών από Excel/Sheets).</div>
          <textarea style={{ ...S.input, minHeight: 120 }} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'μεταφορά — Σχήμα λόγου που…\nπαρομοίωση: Σύγκριση με το «σαν»'} />
          <div><button style={S.btnPrimarySm} onClick={importPaste} disabled={!paste.trim()}>Προσθήκη στη λίστα</button></div>
        </div>
      )}
      {unplaced.length > 0 && (
        <div style={{ background: '#fff7e0', border: `1px solid ${C.gold}`, borderRadius: 8, padding: '10px 14px', fontSize: 13.5, lineHeight: 1.5 }}>
          ⚠ Δεν χώρεσαν στο πλέγμα: <b>{unplaced.join(', ')}</b>. Πάτησε «Νέα διάταξη πλέγματος», ή άλλαξε/πρόσθεσε λέξεις με κοινά γράμματα.
        </div>
      )}
      {probs.length > 0 && (
        <div style={{ background: 'rgba(196,74,61,.06)', borderLeft: `3px solid ${C.bad}`, padding: '10px 14px', borderRadius: 6, fontSize: 13.5, color: C.bad, lineHeight: 1.6 }}>
          {probs.map((m, i) => <div key={i}>• {m}</div>)}
        </div>
      )}
    </div>
  );
}

// Αναδιάταξη: μία παράγραφος (περίοδοι με τη ΣΩΣΤΗ σειρά, μία ανά γραμμή)
function ParaForm({ x, index, total, setP, onUp, onDown, onDup, onDel, onPrev, onNext }) {
  const probs = problemsOfPara(x);
  const text = (x.lines || []).join('\n');
  const [whole, setWhole] = useState('');
  const doSplit = () => { const parts = splitSentences(whole); if (parts.length) { setP({ lines: parts }); setWhole(''); } };
  const n = paraLines(x).length;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <FormTitle eyebrow={`Παράγραφος ${index + 1} / ${total}`} title="Αναδιάταξη παραγράφου" />
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 4 }}>
          <IconBtn title="Πάνω" onClick={onUp} disabled={index === 0}>↑</IconBtn>
          <IconBtn title="Κάτω" onClick={onDown} disabled={index === total - 1}>↓</IconBtn>
          <IconBtn title="Αντίγραφο" onClick={onDup}>⧉</IconBtn>
          <IconBtn title="Διαγραφή" onClick={onDel} danger>🗑</IconBtn>
        </div>
      </div>
      <Field label="Τίτλος (προαιρετικός)" hint="π.χ. το θέμα της παραγράφου — εμφανίζεται στην αριστερή στήλη.">
        <input style={S.input} value={x.title} onChange={(e) => setP({ title: e.target.value })} placeholder="π.χ. Η αξία της ανάγνωσης" />
      </Field>
      <Field label="Πηγή (προαιρετική)">
        <input style={S.input} value={x.src} onChange={(e) => setP({ src: e.target.value })} placeholder="π.χ. Κείμενο 3, Νεοελληνική Γλώσσα Β΄ Λυκείου" />
      </Field>
      <div style={{ background: 'rgba(107,63,160,.04)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>Γρήγορα: επικόλλησε όλη την παράγραφο</div>
        <textarea style={{ ...S.input, minHeight: 70, fontFamily: 'Literata,serif', fontSize: 14.5 }} value={whole} onChange={(e) => setWhole(e.target.value)} placeholder="Επικόλλησε εδώ την παράγραφο όπως είναι στο κείμενο…" />
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button style={S.btnPrimarySm} onClick={doSplit} disabled={!whole.trim()}>✂ Χωρισμός σε περιόδους</button>
          <span style={{ fontSize: 12, color: C.muted }}>Χωρίζει σε κάθε τελεία, ερωτηματικό, θαυμαστικό. Έλεγξε το αποτέλεσμα από κάτω (π.χ. συντομογραφίες όπως «π.χ.»).</span>
        </div>
      </div>
      <Field label={`Περίοδοι με τη ΣΩΣΤΗ σειρά — μία ανά γραμμή (${n})`} hint="Ο μαθητής θα τις δει ανακατεμένες. Αλλαγή γραμμής = νέα περίοδος.">
        <textarea style={{ ...S.input, minHeight: 200, fontFamily: 'Literata,serif', fontSize: 15, lineHeight: 1.6 }} value={text}
          onChange={(e) => setP({ lines: e.target.value.split('\n') })} placeholder={'Θεματική περίοδος…\nΠρώτη λεπτομέρεια…\nΔεύτερη λεπτομέρεια…\nΚατακλείδα…'} />
      </Field>
      <label style={S.check}><input type="checkbox" checked={!!x.fixFirst} onChange={(e) => setP({ fixFirst: e.target.checked })} /> Η πρώτη περίοδος (θεματική) μένει σταθερή στη θέση της — πιο εύκολη άσκηση</label>
      <Field label="Σχόλιο μετά τη λύση (προαιρετικό)" hint="π.χ. ποιες διαρθρωτικές λέξεις δείχνουν τη σειρά.">
        <textarea style={{ ...S.input, minHeight: 60 }} value={x.fb} onChange={(e) => setP({ fb: e.target.value })} placeholder="π.χ. Θεματική περίοδος → «Αρχικά» → «Επιπλέον» → «Έτσι» → κατακλείδα «Συνεπώς»." />
      </Field>
      {probs.length > 0 && (
        <div style={{ background: 'rgba(196,74,61,.06)', borderLeft: `3px solid ${C.bad}`, padding: '10px 14px', borderRadius: 6, fontSize: 13.5, color: C.bad }}>
          {probs.map((m, i) => <div key={i}>• {m}</div>)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, borderTop: `1px solid ${C.line}`, paddingTop: 12 }}>
        <button style={S.btnGhost} onClick={onPrev} disabled={index === 0}>← Προηγούμενη</button>
        <div style={{ flex: 1 }} />
        <button style={S.btnPrimary} onClick={onNext}>{index < total - 1 ? 'Επόμενη →' : '＋ Νέα παράγραφος'}</button>
      </div>
    </div>
  );
}

// Ταξινόμηση: μία άσκηση (κατηγορίες με τα στοιχεία τους)
function SortItemForm({ x, index, total, setP, onUp, onDown, onDup, onDel, onPrev, onNext }) {
  const probs = problemsOfSort(x);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <FormTitle eyebrow={`Άσκηση ${index + 1} / ${total}`} title="Ταξινόμηση σε κατηγορίες" />
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 4 }}>
          <IconBtn title="Πάνω" onClick={onUp} disabled={index === 0}>↑</IconBtn>
          <IconBtn title="Κάτω" onClick={onDown} disabled={index === total - 1}>↓</IconBtn>
          <IconBtn title="Αντίγραφο" onClick={onDup}>⧉</IconBtn>
          <IconBtn title="Διαγραφή" onClick={onDel} danger>🗑</IconBtn>
        </div>
      </div>
      <Field label="Τίτλος (προαιρετικός)" hint="Εμφανίζεται στην αριστερή στήλη· αν μείνει κενός, μπαίνουν τα ονόματα των κατηγοριών.">
        <input style={S.input} value={x.title} onChange={(e) => setP({ title: e.target.value })} placeholder="π.χ. Είδη επιρρηματικών προτάσεων" />
      </Field>
      <Field label="Πηγή (προαιρετική)">
        <input style={S.input} value={x.src} onChange={(e) => setP({ src: e.target.value })} placeholder="π.χ. Κείμενο 3, Νεοελληνική Γλώσσα Β΄ Λυκείου" />
      </Field>
      <SortFields q={x} setQ={setP} />
      <div style={{ fontSize: 12.5, color: C.muted, marginTop: -6 }}>Σύνολο στοιχείων: <b>{sortCount(x)}</b> · προτείνονται 6–20 ανά άσκηση.</div>
      <Field label="Σχόλιο μετά τη λύση (προαιρετικό)" hint="π.χ. ποιες λέξεις-κλειδιά βοηθούν στην ταξινόμηση.">
        <textarea style={{ ...S.input, minHeight: 60 }} value={x.fb} onChange={(e) => setP({ fb: e.target.value })} placeholder="π.χ. Αιτιολογικές: επειδή, αφού, γιατί · Τελικές: για να, να · Χρονικές: όταν, μόλις." />
      </Field>
      {probs.length > 0 && (
        <div style={{ background: 'rgba(196,74,61,.06)', borderLeft: `3px solid ${C.bad}`, padding: '10px 14px', borderRadius: 6, fontSize: 13.5, color: C.bad }}>
          {probs.map((m, i) => <div key={i}>• {m}</div>)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, borderTop: `1px solid ${C.line}`, paddingTop: 12 }}>
        <button style={S.btnGhost} onClick={onPrev} disabled={index === 0}>← Προηγούμενη</button>
        <div style={{ flex: 1 }} />
        <button style={S.btnPrimary} onClick={onNext}>{index < total - 1 ? 'Επόμενη →' : '＋ Νέα άσκηση'}</button>
      </div>
    </div>
  );
}

// ── Πεδία των νέων τύπων ερώτησης του κουίζ ──
function OrderFields({ q, setQ }) {
  const [whole, setWhole] = useState('');
  const n = (q.lines || []).filter((l) => String(l).trim()).length;
  return (
    <>
      <div style={{ background: 'rgba(107,63,160,.04)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>Γρήγορα: επικόλλησε όλη την παράγραφο</div>
        <textarea style={{ ...S.input, minHeight: 60, fontFamily: 'Literata,serif', fontSize: 14.5 }} value={whole} onChange={(e) => setWhole(e.target.value)} placeholder="Επικόλλησε εδώ την παράγραφο…" />
        <div><button style={S.btnPrimarySm} disabled={!whole.trim()} onClick={() => { const parts = splitSentences(whole); if (parts.length) { setQ({ lines: parts }); setWhole(''); } }}>✂ Χωρισμός σε περιόδους</button></div>
      </div>
      <Field label={`Περίοδοι με τη ΣΩΣΤΗ σειρά — μία ανά γραμμή (${n})`} hint="Ο μαθητής τις βλέπει ανακατεμένες. Μέσα στο κουίζ προτείνονται 3–8 περίοδοι.">
        <textarea style={{ ...S.input, minHeight: 150, fontFamily: 'Literata,serif', fontSize: 15, lineHeight: 1.6 }} value={(q.lines || []).join('\n')} onChange={(e) => setQ({ lines: e.target.value.split('\n') })} />
      </Field>
      <label style={S.check}><input type="checkbox" checked={!!q.fixFirst} onChange={(e) => setQ({ fixFirst: e.target.checked })} /> Η πρώτη περίοδος (θεματική) μένει σταθερή</label>
    </>
  );
}
function SortFields({ q, setQ }) {
  const cats = q.cats || [];
  const setCat = (i, patch) => setQ({ cats: cats.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  return (
    <Field label="Κατηγορίες και τα στοιχεία τους" hint="Ένα στοιχείο ανά γραμμή. Ο μαθητής τα βλέπει όλα ανακατεμένα και τα βάζει στη σωστή κατηγορία. Προτείνονται 2–4 κατηγορίες.">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10 }}>
        {cats.map((c, i) => (
          <div key={i} style={{ border: `1.5px solid ${C.line}`, borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 6, background: '#fff' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <input style={{ ...S.input, fontWeight: 700 }} value={c.name} placeholder={`Κατηγορία ${i + 1}`} onChange={(e) => setCat(i, { name: e.target.value })} />
              <IconBtn danger title="Διαγραφή κατηγορίας" disabled={cats.length <= 2} onClick={() => setQ({ cats: cats.filter((_, j) => j !== i) })}>✕</IconBtn>
            </div>
            <textarea style={{ ...S.input, minHeight: 90 }} value={(c.items || []).join('\n')} placeholder={'στοιχείο 1\nστοιχείο 2'} onChange={(e) => setCat(i, { items: e.target.value.split('\n') })} />
          </div>
        ))}
      </div>
      {cats.length < 5 && <div><button style={{ ...S.btnGhost, fontSize: 13 }} onClick={() => setQ({ cats: [...cats, { name: '', items: [''] }] })}>＋ Κατηγορία</button></div>}
    </Field>
  );
}
function MiniCwFields({ q, setQ }) {
  const words = q.words || [];
  const setW = (i, k, v) => setQ({ words: words.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  return (
    <Field label={`Λέξεις και ορισμοί (${words.filter((x) => String(x.w || '').trim()).length})`} hint="Το πλέγμα στήνεται αυτόματα. Μέσα στο κουίζ προτείνονται 3–8 λέξεις· για μεγαλύτερα υπάρχει το πρότυπο «Σταυρόλεξα ενοτήτων».">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {words.map((x, i) => (
          <div key={i} style={{ display: 'flex', gap: 6 }}>
            <input style={{ ...S.input, width: '34%', minWidth: 0, flexShrink: 0, fontWeight: 600 }} value={x.w} placeholder="λέξη" onChange={(e) => setW(i, 'w', e.target.value)} />
            <input style={{ ...S.input, flex: 1, minWidth: 0 }} value={x.c} placeholder="ορισμός" onChange={(e) => setW(i, 'c', e.target.value)} />
            <IconBtn danger title="Διαγραφή" onClick={() => setQ({ words: words.length > 1 ? words.filter((_, j) => j !== i) : [{ w: '', c: '' }] })}>✕</IconBtn>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
        <button style={{ ...S.btnGhost, fontSize: 13 }} onClick={() => setQ({ words: [...words, { w: '', c: '' }] })}>＋ Λέξη</button>
        <button style={{ ...S.btnGhost, fontSize: 13 }} onClick={() => setQ({ seed: ((q.seed | 0) || 1) + 1 })}>🔀 Νέα διάταξη πλέγματος</button>
      </div>
    </Field>
  );
}

// Σύνθετοι τύποι (ΤΥΠΟΣ Α): 1ο σκέλος εντοπισμός ή Ναι/Όχι · 2ο σκέλος πολλαπλή, Ναι/Όχι ή κενό
function ComboFields({ q, setQ }) {
  const isGap = q.t === 'clkgap' || q.t === 'yngap' || q.t === 'mcgap', ynF = q.t === 'yngap' || q.t === 'mcgap';
  const yesNo = (label) => (
    <Field label={label}>
      <div style={{ display: 'flex', gap: 8 }}>
        {(q.labels || ['Ναι', 'Όχι']).map((l, i) => (
          <button key={i} onClick={() => setQ({ ans: i })}
            style={{ ...S.bigChoice, ...(q.ans === i ? { background: C.ok, color: '#fff', borderColor: C.ok } : {}) }}>{q.ans === i ? '✓ ' : ''}{l}</button>
        ))}
      </div>
    </Field>
  );
  const optsEd = (label) => (
    <Field label={label} hint="Πάτησε τον κύκλο για να ορίσεις τη σωστή.">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(q.opts || []).map((o, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button onClick={() => setQ({ ans: i })} title="Σωστή" style={{ ...S.radio, ...(q.ans === i ? S.radioOn : {}) }}>{q.ans === i ? '✓' : LABS[i]}</button>
                <input style={{ ...S.input, ...(q.ans === i ? { borderColor: C.ok, background: 'rgba(45,142,78,.05)' } : {}) }} value={o}
                  onChange={(e) => { const a = [...q.opts]; a[i] = e.target.value; setQ({ opts: a }); }} placeholder={'Επιλογή ' + LABS[i]} />
                <IconBtn title="Αφαίρεση" disabled={q.opts.length <= 2} onClick={() => setQ({ opts: q.opts.filter((_, k) => k !== i), ans: q.ans === i ? 0 : q.ans > i ? q.ans - 1 : q.ans })}>✕</IconBtn>
              </div>
            ))}
            {q.opts.length < 4 && <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => setQ({ opts: [...q.opts, ''] })}>＋ Επιλογή</button>}
          </div>
        </Field>
  );
  return (
    <>
      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5, margin: '-4px 0 10px' }}>Το 2ο σκέλος εμφανίζεται στον μαθητή μόνο αν απαντήσει σωστά στο 1ο· αν το 1ο είναι λάθος, λάθος είναι όλη η ερώτηση.</div>
      {ynF && (
        <Field label="Απόσπασμα (προαιρετικό)" hint="Η πρόταση ή το κείμενο που κρίνει ο μαθητής.">
          <textarea style={{ ...S.input, minHeight: 80, fontFamily: 'Literata,serif', fontSize: 15, lineHeight: 1.7 }} value={q.text || ''} onChange={(e) => setQ({ text: e.target.value })} placeholder="Το βιβλίο που μου έδωσες είναι ωραίο." />
        </Field>
      )}
      {q.t === 'yngap' && yesNo('Σωστή απάντηση του 1ου σκέλους')}
      {q.t === 'mcgap' && optsEd('Επιλογές του 1ου σκέλους')}
      <Field label="2ο σκέλος — οδηγία" hint={isGap ? 'Για κενό μέσα στην πρόταση γράψτε __________ (10 κάτω παύλες)· αλλιώς ο μαθητής γράφει σε πλαίσιο κάτω από την οδηγία.' : 'π.χ. «Ποιο είναι το είδος της;»'}>
        <textarea style={{ ...S.input, minHeight: 56, fontFamily: 'Literata,serif', fontSize: 15 }} value={q.q2 || ''} onChange={(e) => setQ({ q2: e.target.value })}
          placeholder={isGap ? 'Γράψε την αναφορική αντωνυμία: το βιβλίο __________ μου έδωσες.' : 'Ποια είναι η συντακτική λειτουργία της;'} />
      </Field>
      {q.t === 'clkmc' && optsEd('Επιλογές του 2ου σκέλους')}
      {q.t === 'clkyn' && yesNo('Σωστή απάντηση του 2ου σκέλους')}
      {isGap && (
        <Field label="Σωστή απάντηση του κενού" hint="Εναλλακτικές αποδεκτές με «/» (π.χ. το οποίο/που)· για πολλά κενά, χωρίστε τα με «|».">
          <input style={S.input} value={q.gapAns || ''} onChange={(e) => setQ({ gapAns: e.target.value })} placeholder="το οποίο" />
        </Field>
      )}
    </>
  );
}

function QuestionForm({ adv, theory, q, index, total, setQ, changeType, onUp, onDown, onDup, onDel, onPrev, onNext }) {
  const probs = problemsOf(q);
  const taRef = useRef(null);
  const wrapSel = () => {
    const ta = taRef.current; if (!ta) return;
    const { selectionStart: a, selectionEnd: b, value } = ta;
    if (a === b) { alert('Επίλεξε πρώτα (σέρνοντας με το ποντίκι ή το δάχτυλο) τη λέξη ή φράση μέσα στο κείμενο.'); return; }
    const pick = value.slice(a, b);
    const lead = pick.match(/^\s*/)[0], trail = pick.match(/\s*$/)[0];
    const core = pick.trim();
    if (!core) return;
    setQ({ text: value.slice(0, a) + lead + '[' + core + ']' + trail + value.slice(b) });
    setTimeout(() => { ta.focus(); }, 0);
  };
  const clearMarks = () => setQ({ text: q.text.replace(/\[([^\]|]+)(\|[^\]]*)?\]/g, '$1') });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <FormTitle eyebrow={`Ερώτηση ${index + 1} / ${total}`} title={typeOf(q.t).label} />
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 4 }}>
          <IconBtn title="Πάνω" onClick={onUp} disabled={index === 0}>↑</IconBtn>
          <IconBtn title="Κάτω" onClick={onDown} disabled={index === total - 1}>↓</IconBtn>
          <IconBtn title="Αντίγραφο" onClick={onDup}>⧉</IconBtn>
          <IconBtn title="Διαγραφή" onClick={onDel} danger>🗑</IconBtn>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {typesFor(adv).map((t) => (
          <button key={t.t} onClick={() => changeType(t.t)} style={{ ...S.typeChip, ...(q.t === t.t ? S.typeChipOn : {}) }}>{t.icon} {t.label}</button>
        ))}
      </div>

      <Field label={q.t === 'tf' ? 'Πρόταση προς κρίση' : (q.t === 'gap' || q.t === 'click') ? 'Οδηγία (αριστερή στήλη)' : q.t === 'yngap' ? '1ο σκέλος — ερώτηση Ναι / Όχι' : q.t === 'mcgap' ? '1ο σκέλος — ερώτηση πολλαπλής επιλογής' : COMBO_T.includes(q.t) ? '1ο σκέλος — οδηγία εντοπισμού' : 'Εκφώνηση'}
        hint={q.t === 'click' ? 'π.χ. «Επίλεξε τα ρήματα σε παθητική φωνή»' : q.t === 'yngap' ? 'π.χ. «Είναι αναφορική η πρόταση «που μου έδωσες»;»' : COMBO_T.includes(q.t) ? 'π.χ. «Εντόπισε την αναφορική πρόταση»' : null}>
        <textarea style={{ ...S.input, minHeight: 64, fontFamily: 'Literata,serif', fontSize: 15 }} value={q.q} onChange={(e) => setQ({ q: e.target.value })} autoFocus={!q.q} />
      </Field>

      {/* ── Πολλαπλής ── */}
      {q.t === 'mcq' && (
        <Field label="Επιλογές" hint="Πάτησε τον κύκλο για να ορίσεις τη σωστή.">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {q.opts.map((o, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button onClick={() => setQ({ ans: i })} title="Σωστή"
                  style={{ ...S.radio, ...(q.ans === i ? S.radioOn : {}) }}>{q.ans === i ? '✓' : LABS[i]}</button>
                <input style={{ ...S.input, ...(q.ans === i ? { borderColor: C.ok, background: 'rgba(45,142,78,.05)' } : {}) }} value={o}
                  onChange={(e) => { const a = [...q.opts]; a[i] = e.target.value; setQ({ opts: a }); }} placeholder={'Επιλογή ' + LABS[i]} />
                <IconBtn title="Αφαίρεση" disabled={q.opts.length <= 2} onClick={() => {
                  const a = q.opts.filter((_, k) => k !== i);
                  setQ({ opts: a, ans: q.ans === i ? 0 : q.ans > i ? q.ans - 1 : q.ans, ...(Array.isArray(q.fbs) ? { fbs: q.fbs.filter((_, k) => k !== i) } : {}) });
                }}>✕</IconBtn>
              </div>
            ))}
            {q.opts.length < 6 && <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }} onClick={() => setQ({ opts: [...q.opts, ''] })}>＋ Επιλογή</button>}
          </div>
        </Field>
      )}

      {/* ── Σωστό / Λάθος ── */}
      {q.t === 'tf' && (
        <>
          <Field label="Μορφή κουμπιών">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[['Σωστό', 'Λάθος'], ['Ναι', 'Όχι']].map((l) => (
                <button key={l[0]} onClick={() => setQ({ labels: l })} style={{ ...S.typeChip, ...(q.labels[0] === l[0] ? S.typeChipOn : {}) }}>{l[0]} / {l[1]}</button>
              ))}
            </div>
          </Field>
          <Field label="Σωστή απάντηση">
            <div style={{ display: 'flex', gap: 8 }}>
              {q.labels.map((l, i) => (
                <button key={i} onClick={() => setQ({ ans: i })}
                  style={{ ...S.bigChoice, ...(q.ans === i ? { background: C.ok, color: '#fff', borderColor: C.ok } : {}) }}>{q.ans === i ? '✓ ' : ''}{l}</button>
              ))}
            </div>
          </Field>
        </>
      )}

      {/* ── Αντιστοίχιση ── */}
      {q.t === 'drag' && (
        <Field label="Ζεύγη" hint="Αριστερά η σταθερή θέση (κατηγορία/όρος), δεξιά το στοιχείο που σέρνει ο μαθητής. Ίδια ετικέτα σε δύο θέσεις = κοινή κατηγορία.">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {q.tgts.map((t, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 18px 1.4fr 30px', gap: 6, alignItems: 'center' }}>
                <input style={{ ...S.input, fontWeight: 700 }} value={t} placeholder={'Θέση ' + (i + 1)}
                  onChange={(e) => { const a = [...q.tgts]; a[i] = e.target.value; setQ({ tgts: a }); }} />
                <span style={{ textAlign: 'center', color: C.purpleLight }}>⇄</span>
                <input style={S.input} value={q.items[i]} placeholder="Στοιχείο"
                  onChange={(e) => { const a = [...q.items]; a[i] = e.target.value; setQ({ items: a }); }} />
                <IconBtn title="Αφαίρεση" disabled={q.tgts.length <= 2} onClick={() => {
                  const tg = q.tgts.filter((_, k) => k !== i), it = q.items.filter((_, k) => k !== i);
                  setQ({ tgts: tg, items: it, ans: tg.map((_, k) => k) });
                }}>✕</IconBtn>
              </div>
            ))}
            {q.tgts.length < 8 && <button style={{ ...S.btnGhost, alignSelf: 'flex-start', fontSize: 13 }}
              onClick={() => setQ({ tgts: [...q.tgts, ''], items: [...q.items, ''], ans: [...q.tgts, ''].map((_, k) => k) })}>＋ Ζεύγος</button>}
          </div>
        </Field>
      )}

      {/* ── Κενά / Επιλογή λέξεων ── */}
      {(q.t === 'gap' || q.t === 'click' || (COMBO_T.includes(q.t) && q.t !== 'yngap' && q.t !== 'mcgap')) && (
        <Field label={q.t === 'gap' || q.t === 'click' ? 'Κείμενο' : 'Απόσπασμα (με τη λέξη-στόχο σε [αγκύλες])'}
          hint={q.t === 'gap'
            ? 'Βάλε κάθε σωστή απάντηση σε [αγκύλες] — γίνεται κενό. Εναλλακτικές αποδεκτές: [πυκνό|δύσκολο].'
            : 'Βάλε σε [αγκύλες] τις λέξεις ή φράσεις που πρέπει να επιλέξει ο μαθητής. Όλες οι άλλες λέξεις είναι επίσης πατήσιμες.'}>
          <textarea ref={taRef} style={{ ...S.input, minHeight: 120, fontFamily: 'Literata,serif', fontSize: 15, lineHeight: 1.7 }}
            value={q.text} onChange={(e) => setQ({ text: e.target.value })} placeholder={q.t === 'gap' ? 'Η ονοματοποίηση κάνει τον λόγο πιο [πυκνό].' : 'Ο Θανάσης [έπαιζε] κάθε βράδυ και [ξεχνούσε] τον χρόνο.'} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button style={S.btnPrimarySm} onMouseDown={(e) => e.preventDefault()} onClick={wrapSel}>
              [ ] {q.t === 'gap' ? 'Κάνε κενό την επιλεγμένη λέξη' : 'Σημείωσε ως σωστή'}
            </button>
            {marked(q.text).length > 0 && <button style={S.btnGhostSm} onClick={clearMarks}>Καθάρισμα αγκυλών</button>}
            <span style={{ fontSize: 12.5, color: C.muted, alignSelf: 'center' }}>
              {marked(q.text).length} {q.t === 'gap' ? 'κενά' : 'σωστές'}: {marked(q.text).map((m) => m.split('|')[0]).join(' · ')}
            </span>
          </div>
        </Field>
      )}
      {q.t === 'gap' && (
        <>
          <Field label="Τρόπος απάντησης">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={() => setQ({ mode: 'type' })} style={{ ...S.typeChip, ...(q.mode !== 'select' ? S.typeChipOn : {}) }}>⌨ Πληκτρολόγηση</button>
              <button onClick={() => setQ({ mode: 'select' })} style={{ ...S.typeChip, ...(q.mode === 'select' ? S.typeChipOn : {}) }}>▾ Επιλογή από λίστα</button>
            </div>
          </Field>
          {q.mode === 'select' && (
            <Field label="Παραπλανητικές λέξεις στη λίστα" hint="Χωρισμένες με κόμμα. Η λίστα κάθε κενού περιέχει όλες τις σωστές + αυτές.">
              <input style={S.input} value={(q.distractors || []).join(', ')} onChange={(e) => setQ({ distractors: e.target.value.split(',') })} placeholder="π.χ. αραιό, απλό" />
            </Field>
          )}
          {q.mode !== 'select' && (
            <label style={S.check}><input type="checkbox" checked={!!q.strict} onChange={(e) => setQ({ strict: e.target.checked })} />
              Αυστηρός έλεγχος τόνων (αλλιώς το «πυκνο» μετρά σωστό)</label>
          )}
        </>
      )}

      {/* ── Σύνθετοι τύποι ── */}
      {COMBO_T.includes(q.t) && <ComboFields q={q} setQ={setQ} />}
      {/* ── Αναδιάταξη ── */}
      {q.t === 'order' && <OrderFields q={q} setQ={setQ} />}
      {/* ── Ταξινόμηση ── */}
      {q.t === 'sort' && <SortFields q={q} setQ={setQ} />}
      {/* ── Μικρό σταυρόλεξο ── */}
      {q.t === 'cw' && <MiniCwFields q={q} setQ={setQ} />}

      {adv && <Field label="Βαθμός δυσκολίας (προαιρετικός)" hint="Ο μαθητής μπορεί να διαλέξει δυσκολία στην αρχική οθόνη· το ίδιο φίλτρο υπάρχει και στην εκτύπωση.">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <button key={v} onClick={() => setQ({ diff: v || undefined })} title={v ? 'Βαθμός ' + v : 'Χωρίς βαθμό'}
              style={{ ...S.typeChip, ...((+q.diff || 0) === v ? S.typeChipOn : {}) }}>{v ? `${v} ${'●'.repeat(v)}` : '—'}</button>
          ))}
        </div>
      </Field>}
      {adv && <Field label="Κάρτα θεωρίας" hint="Η κάρτα που ανοίγει ο μαθητής από αυτή την ερώτηση (στήλη «Θεωρία» του xlsx). Οι κάρτες γράφονται στο «📘 Κάρτες θεωρίας».">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[{ k: '', title: 'Καμία' }, ...theory.filter((c) => String(c.k || '').trim())].map((c) => (
            <button key={c.k || '-'} onClick={() => setQ({ th: c.k })} title={c.title || ''}
              style={{ ...S.typeChip, ...(String(q.th || '') === String(c.k) ? S.typeChipOn : {}) }}>{c.k ? c.k + ' · ' + (String(c.title || '').replace(/[*_]/g, '').slice(0, 28) || 'χωρίς τίτλο') : '—'}</button>
          ))}
          {q.th && !theory.some((c) => String(c.k) === String(q.th)) && <span style={{ ...S.typeChip, ...S.typeChipOn }}>{q.th} (δεν υπάρχει κάρτα)</span>}
        </div>
      </Field>}

      <details style={{ background: 'rgba(107,63,160,.04)', borderRadius: 10, padding: '10px 14px' }} open={!!(q.fbC || q.fbW || q.ref || (Array.isArray(q.fbs) && q.fbs.some((x) => String(x || '').trim())))}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13.5, color: C.purple }}>Ανατροφοδότηση / διόρθωση (προαιρετικά)</summary>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
          <Field label="✓ Σχόλιο όταν απαντά σωστά" hint="Κενό → «Σωστά!»">
            <textarea style={{ ...S.input, minHeight: 50 }} value={q.fbC} onChange={(e) => setQ({ fbC: e.target.value })} />
          </Field>
          <Field label="✗ Σχόλιο / διόρθωση όταν απαντά λάθος" hint="Κενό → εμφανίζεται αυτόματα η σωστή απάντηση.">
            <textarea style={{ ...S.input, minHeight: 50 }} value={q.fbW} onChange={(e) => setQ({ fbW: e.target.value })} />
          </Field>
          {adv && q.t === 'mcq' && (
            <Field label="Σχόλιο για κάθε επιλογή (προαιρετικό)" hint="Εμφανίζεται όταν ο μαθητής διαλέξει τη συγκεκριμένη επιλογή· όπου είναι κενό, ισχύουν τα παραπάνω σχόλια.">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {q.opts.map((o, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ width: 22, paddingTop: 9, fontWeight: 700, color: q.ans === i ? C.ok : C.purple }}>{LABS[i]}</span>
                    <textarea style={{ ...S.input, minHeight: 40 }} value={(q.fbs || [])[i] || ''} placeholder={o ? 'Αν διαλέξει: ' + o : ''}
                      onChange={(e) => { const a = q.opts.map((_, k) => (q.fbs || [])[k] || ''); a[i] = e.target.value; setQ({ fbs: a }); }} />
                  </div>
                ))}
              </div>
            </Field>
          )}
          <Field label="Παραπομπή (μικρά πλάγια, κάτω από το σχόλιο)">
            <input style={S.input} value={q.ref} onChange={(e) => setQ({ ref: e.target.value })} placeholder="π.χ. Κείμενο 1 · Ερ. 3 · Κριτήριο εθισμού" />
          </Field>
        </div>
      </details>

      {probs.length > 0 && (
        <div style={{ background: 'rgba(196,74,61,.07)', borderLeft: `3px solid ${C.bad}`, padding: '8px 12px', borderRadius: 6, fontSize: 13, color: C.bad }}>
          {probs.map((p) => <div key={p}>• {p}</div>)}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>
        <button style={S.btnGhost} onClick={onPrev} disabled={index === 0}>← Προηγούμενη</button>
        <div style={{ flex: 1 }} />
        <button style={S.btnPrimary} onClick={onNext}>{index < total - 1 ? 'Επόμενη →' : '＋ Νέα ερώτηση ίδιου τύπου'}</button>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════
// Αποθήκευση
// ═════════════════════════════════════════════════════════════════
function SaveDialog({ data, problems, editing, drive, status, token, onClose, onGo, getHtml, onSaved, onLogin, defaultFolder, itemLbl = 'Ερ.' }) {
  const [name, setName] = useState(editing?.name || withHtml(safeName(data.title)));
  const [mode, setMode] = useState(editing ? 'overwrite' : 'new');
  // Προεπιλογή: ο φάκελος της εφαρμογής ή ο υποφάκελος από όπου ξεκίνησε (?folder=)
  const [folderId, setFolderId] = useState(editing?.folderId || defaultFolder || '');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  // Νέα αρχεία μπαίνουν ΜΟΝΟ στον φάκελο «Εφαρμογές» ή σε υποφάκελό του
  useEffect(() => {
    if (!drive?.appsFolderId) return;
    const allowed = [drive.appsFolderId, ...drive.appsSub.map((s) => s.id)];
    if (!allowed.includes(folderId)) setFolderId(drive.appsFolderId);
  }, [drive, folderId]);

  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([getHtml()], { type: 'text/html' }));
    a.download = withHtml(safeName(name.replace(/\.html?$/i, '')));
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const html = getHtml();
      const fname = withHtml(safeName(name.replace(/\.html?$/i, '')));
      const auth = { Authorization: 'Bearer ' + token };
      let doc, fid = folderId;
      if (mode === 'overwrite' && editing) {
        // Αντικατάσταση περιεχομένου του ίδιου αρχείου (ίδιο id → οι σύνδεσμοι/QR μένουν ίδιοι)
        const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(editing.id)}?uploadType=media&fields=id,name,mimeType`,
          { method: 'PATCH', headers: { ...auth, 'Content-Type': 'text/html; charset=UTF-8' }, body: new Blob([html], { type: 'text/html' }) });
        doc = await r.json();
        if (!doc.id) throw new Error(doc.error?.message || 'αποτυχία ενημέρωσης');
        if (fname !== editing.name) {
          const r2 = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(editing.id)}?fields=id,name,mimeType`,
            { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: fname }) });
          const d2 = await r2.json(); if (d2.id) doc = d2;
        }
        fid = editing.folderId;
      } else {
        if (!fid) throw new Error('Διάλεξε φάκελο.');
        const metadata = { name: fname, mimeType: 'text/html', parents: [fid] };
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', new Blob([html], { type: 'text/html' }));
        const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType', { method: 'POST', headers: auth, body: form });
        doc = await r.json();
        if (!doc.id) throw new Error(doc.error?.message || 'αποτυχία ανεβάσματος');
      }
      // Εγγραφή στο μητρώο του ΛΕΒΙΑΘΑΝ → εμφανίζεται στις Εφαρμογές / στον φάκελο
      const rr = await fetch('/api/registry', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: [{ id: doc.id, name: doc.name, mimeType: doc.mimeType || 'text/html', folderId: fid, creator: String(data?.template || 'yes') }] }) });
      if (!rr.ok) throw new Error('το αρχείο ανέβηκε, αλλά δεν καταχωρίστηκε στον ΛΕΒΙΑΘΑΝ');
      const ed = { id: doc.id, name: doc.name, folderId: fid };
      onSaved(ed); setDone(ed); setMode('overwrite');
    } catch (e) { setErr(e.message || 'Σφάλμα'); }
    setBusy(false);
  };

  const folderLabel = (id) => {
    if (!drive) return '';
    if (id === drive.appsFolderId) return '⚡ Εφαρμογές';
    const s = drive.appsSub.find((x) => x.id === id); if (s) return '⚡ Εφαρμογές › ' + s.name;
    const f = drive.folders.find((x) => x.id === id); return f ? '📁 ' + f.name : '';
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,22,16,.45)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }} onClick={onClose}>
      <div style={{ ...S.card, width: 'min(560px,100%)', maxHeight: '92vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <FormTitle eyebrow="Αποθήκευση" title={done ? 'Η εφαρμογή αποθηκεύτηκε' : 'Στον ΛΕΒΙΑΘΑΝ (Google Drive)'} />

        {done ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
            <div style={{ background: 'rgba(45,142,78,.09)', borderLeft: `3px solid ${C.ok}`, padding: '10px 14px', borderRadius: 6, fontSize: 14, lineHeight: 1.55 }}>
              ✓ <b>{done.name}</b> στο <b>{folderLabel(done.folderId) || 'φάκελο'}</b>.<br />
              Από τον ΛΕΒΙΑΘΑΝ τη μοιράζεις, βγάζεις QR ή την ανοίγεις σε Live, όπως κάθε εφαρμογή.
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a href="/" style={{ ...S.btnPrimary, textDecoration: 'none' }}>Στον ΛΕΒΙΑΘΑΝ →</a>
              <button style={S.btnGhost} onClick={onClose}>Συνέχεια επεξεργασίας</button>
            </div>
            <div style={{ fontSize: 12.5, color: C.muted }}>Οι επόμενες αποθηκεύσεις ενημερώνουν το ίδιο αρχείο, οπότε σύνδεσμοι και QR δεν αλλάζουν.</div>
          </div>
        ) : problems.length > 0 ? (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 14, marginBottom: 8 }}>Πριν την αποθήκευση, συμπλήρωσε {problems.length === 1 ? 'το εξής' : `τα εξής ${problems.length}`}:</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
              {problems.slice(0, 40).map((p, i) => (
                <button key={i} onClick={() => onGo(p)} style={{ ...S.qItem, color: C.bad }}>
                  <span style={{ minWidth: 70, fontWeight: 700 }}>{p.d >= 0 ? (p.q >= 0 ? `Εν.${p.d + 1} · ${itemLbl}${p.q + 1}` : `Εν.${p.d + 1}`) : 'Γενικά'}</span>
                  <span style={{ flex: 1, textAlign: 'left' }}>{p.m}</span><span>→</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button style={S.btnGhost} onClick={onClose}>Κλείσιμο</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
            <Field label="Όνομα αρχείου">
              <input style={S.input} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            {status !== 'authenticated' ? (
              <div style={{ fontSize: 14 }}>Για αποθήκευση στο Drive χρειάζεται σύνδεση (το πρόχειρο κρατιέται).{' '}
                <button style={{ ...S.btnPrimarySm, marginLeft: 6 }} onClick={onLogin}>Σύνδεση με Google</button></div>
            ) : (
              <>
                {editing && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={() => setMode('overwrite')} style={{ ...S.typeChip, ...(mode === 'overwrite' ? S.typeChipOn : {}) }}>↻ Ενημέρωση του υπάρχοντος</button>
                    <button onClick={() => setMode('new')} style={{ ...S.typeChip, ...(mode === 'new' ? S.typeChipOn : {}) }}>＋ Ως νέο αρχείο</button>
                  </div>
                )}
                {mode === 'new' ? (
                  <Field label="Αποθήκευση στον φάκελο «Εφαρμογές»" hint={drive?.appsSub?.length ? 'Ή σε έναν από τους υποφακέλους του.' : null}>
                    {!drive ? <div style={{ color: C.muted }}>Φόρτωση φακέλων…</div> : (
                      <select style={S.input} value={folderId} onChange={(e) => setFolderId(e.target.value)}>
                        {drive.appsFolderId && <option value={drive.appsFolderId}>⚡ Εφαρμογές</option>}
                        {drive.appsSub.map((s) => <option key={s.id} value={s.id}>⚡ Εφαρμογές › {s.name}</option>)}
                      </select>
                    )}
                  </Field>
                ) : (
                  <div style={{ fontSize: 13.5, color: C.muted }}>Θα ενημερωθεί το «{editing.name}» στο {folderLabel(editing.folderId) || 'ίδιο φάκελο'}. Σύνδεσμοι και QR μένουν ίδιοι.</div>
                )}
              </>
            )}
            {err && <div style={{ color: C.bad, fontSize: 13.5 }}>✗ {err}</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>
              {status === 'authenticated' && <button style={S.btnPrimary} onClick={save} disabled={busy || (mode === 'new' && !folderId)}>{busy ? 'Αποθήκευση…' : '💾 Αποθήκευση στο Drive'}</button>}
              <button style={S.btnGhost} onClick={download}>⬇ Λήψη .html</button>
              <div style={{ flex: 1 }} />
              <button style={S.linkBtn} onClick={onClose}>Άκυρο</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════
// Μικρά δομικά στοιχεία
// ═════════════════════════════════════════════════════════════════
function Preview({ html, fill, onRestart, startMode, initialMode }) {
  const [mode, setMode] = useState(initialMode || 'desk');
  const boxRef = useRef(null);
  const [w, setW] = useState(500);
  useEffect(() => {
    if (!boxRef.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(boxRef.current); return () => ro.disconnect();
  }, []);
  const vw = mode === 'desk' ? 1100 : 390, vh = mode === 'desk' ? 720 : 760;
  const scale = Math.min(1, w / vw);
  return (
    <div style={{ ...S.card, padding: 10, height: fill ? '100%' : 'auto', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
        <span style={{ ...S.miniTitle, margin: 0, flex: 1 }}>Προεπισκόπηση</span>
        <button onClick={onRestart} style={{ ...S.typeChip, ...(startMode ? S.typeChipOn : {}), padding: '4px 10px' }} title="Αρχική οθόνη ή τρέχουσα ερώτηση">⌂ Αρχική</button>
        <button onClick={() => setMode('desk')} style={{ ...S.typeChip, ...(mode === 'desk' ? S.typeChipOn : {}), padding: '4px 10px' }}>🖥</button>
        <button onClick={() => setMode('mob')} style={{ ...S.typeChip, ...(mode === 'mob' ? S.typeChipOn : {}), padding: '4px 10px' }}>📱</button>
      </div>
      <div ref={boxRef} style={{ position: 'relative', width: '100%', height: fill ? '100%' : vh * scale, flex: fill ? 1 : 'none', overflow: 'hidden', borderRadius: 8, background: C.cream, border: `1px solid ${C.line}` }}>
        <iframe title="Προεπισκόπηση" srcDoc={html} sandbox="allow-scripts allow-modals"
          style={{ position: 'absolute', left: Math.max(0, (w - vw * scale) / 2), top: 0, width: vw, height: fill ? `${100 / scale}%` : vh, border: 0, transform: `scale(${scale})`, transformOrigin: '0 0', background: C.cream }} />
      </div>
    </div>
  );
}

function TemplateThumb({ kind, look }) {
  if (look === 'leviathan') {
    const tones = [['#F7F3E8', '#E9E0C8'], ['#FAE0CC', '#F0C4A0'], ['#F0E4A8', '#D9BE52']];
    return (
      <div style={{ height: 150, background: '#F5F0E1', position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 16, background: '#1a1a1a' }} />
        <img src="/logo.png" alt="" style={{ position: 'absolute', left: '50%', top: 12, transform: 'translateX(-50%)', height: 40, mixBlendMode: 'multiply' }} />
        <div style={{ position: 'absolute', left: '50%', top: 58, transform: 'translateX(-50%)', width: 34, height: 3, borderRadius: 3, background: 'linear-gradient(90deg,#00A9C2 0 50%,#F39200 50% 100%)' }} />
        <div style={{ position: 'absolute', left: '50%', top: 72, transform: 'translateX(-50%)', display: 'flex', gap: 8 }}>
          {tones.map(([bg, bd], i) => (
            <div key={i} style={{ width: 62, height: 56, background: bg, border: `1px solid ${bd}`, borderRadius: 12, boxShadow: '0 4px 12px rgba(26,26,26,.07)', padding: '6px 8px' }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0F1E33', opacity: .2 }}>0{i + 1}</div>
              <div style={{ height: 3, width: 34, background: '#5C5330', opacity: .5, marginTop: 4, borderRadius: 2 }} />
              <div style={{ height: 3, width: 24, background: '#5C5330', opacity: .25, marginTop: 4, borderRadius: 2 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (look === 'paper' || look === 'archaia') {
    const P = look === 'paper'
      ? { bg: '#FAF9F5', card: '#fff', line: '#E8E4DA', acc: '#C15F3C', ink: '#2B2A26', font: 'Georgia,serif', r: 10 }
      : { bg: '#F3E9D2', card: '#FBF5E6', line: '#D8C29A', acc: '#9E3B22', ink: '#2A211B', font: 'Georgia,serif', r: 2 };
    return (
      <div style={{ height: 150, background: P.bg, position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
        {look === 'archaia' && <><div style={{ position: 'absolute', left: 12, right: 12, top: 12, height: 4, borderTop: '1px solid rgba(42,33,27,.45)', borderBottom: '1px solid rgba(42,33,27,.45)' }} />
          <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, height: 4, borderTop: '1px solid rgba(42,33,27,.45)', borderBottom: '1px solid rgba(42,33,27,.45)' }} /></>}
        <div style={{ position: 'absolute', left: '50%', top: 30, transform: 'translateX(-50%)', textAlign: 'center', fontFamily: P.font, color: P.ink, fontSize: 15, letterSpacing: look === 'archaia' ? 2 : 0, textTransform: look === 'archaia' ? 'uppercase' : 'none', whiteSpace: 'nowrap' }}>
          {look === 'archaia' ? 'Κουίζ' : <>Κουίζ <i style={{ color: P.acc }}>ενοτήτων</i></>}
          <div style={{ width: 30, height: 2, background: P.acc, margin: '6px auto 0' }} />
        </div>
        <div style={{ position: 'absolute', left: '50%', top: 72, transform: 'translateX(-50%)', display: 'flex', gap: 8 }}>
          {['01', '02', '03'].map((n, i) => (
            <div key={n} style={{ width: 62, height: 52, background: P.card, border: `1px solid ${i === 0 ? P.acc : P.line}`, borderRadius: P.r, boxShadow: '0 4px 12px rgba(26,22,16,.08)', padding: '6px 8px', position: 'relative', overflow: 'hidden' }}>
              {look === 'paper' && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: P.acc }} />}
              <div style={{ fontFamily: P.font, fontSize: 15, color: P.ink, opacity: .25 }}>{n}</div>
              <div style={{ height: 3, width: 34, background: P.acc, opacity: .6, marginTop: 4 }} />
              <div style={{ height: 3, width: 24, background: P.line, marginTop: 4 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (kind === 'hub') {
    return (
      <div style={{ height: 150, background: '#ede6d8', position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        {[['🖍️', 1], ['✍️', 0], ['📖', -1]].map(([ic, st], i) => (
          <div key={i} style={{ width: 70, height: 96, background: '#fffdf8', borderRadius: 3, boxShadow: '0 4px 12px rgba(60,40,10,.15)', padding: 8, position: 'relative', opacity: st < 0 ? .6 : 1 }}>
            <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: '50%', border: `2px ${st > 0 ? 'solid #2E7D4F' : 'dashed #b9ae98'}`, background: st > 0 ? '#DDF0E4' : 'transparent', fontSize: 10, color: '#2E7D4F', display: 'grid', placeItems: 'center' }}>{st > 0 ? '✓' : st < 0 ? '🔒' : ''}</div>
            <div style={{ fontSize: 22, marginTop: 14 }}>{ic}</div>
            <div style={{ height: 4, width: 44, background: '#22201c', opacity: .5, borderRadius: 2, marginTop: 8 }} />
            <div style={{ height: 3, width: 50, background: '#7b7466', opacity: .35, borderRadius: 2, marginTop: 6 }} />
            <div style={{ height: 10, width: 50, background: st < 0 ? '#cfc6b4' : '#C0392B', borderRadius: 3, marginTop: 10 }} />
          </div>
        ))}
      </div>
    );
  }
  if (kind === 'story') {
    return (
      <div style={{ height: 150, background: '#f6f1e7', position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 14, display: 'flex', gap: 5 }}>
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < 3 ? '#2f6e43' : i === 3 ? '#1f1b16' : '#d8cfbd' }} />)}
        </div>
        <div style={{ position: 'absolute', left: 16, top: 32, width: 150, background: '#fff4c2', borderRadius: '2px 2px 10px 2px', padding: '8px 10px', boxShadow: '0 4px 10px rgba(60,40,10,.15)', transform: 'rotate(-1.5deg)' }}>
          <div style={{ height: 3, width: 110, background: '#7a5d00', opacity: .45, borderRadius: 2 }} /><div style={{ height: 3, width: 90, background: '#7a5d00', opacity: .3, borderRadius: 2, marginTop: 5 }} /><div style={{ height: 3, width: 100, background: '#7a5d00', opacity: .3, borderRadius: 2, marginTop: 5 }} />
          <div style={{ fontSize: 9, fontStyle: 'italic', color: '#7a5d00', textAlign: 'right', marginTop: 4 }}>— εντολή</div>
        </div>
        <div style={{ position: 'absolute', right: 16, top: 36, display: 'flex', gap: 5 }}>
          {['Α', 'Β'].map((h) => <div key={h} style={{ width: 52, height: 64, border: '1.5px dashed #b9ae98', borderRadius: 8, background: 'rgba(255,255,255,.6)', fontSize: 9, fontWeight: 700, color: '#b3261e', textAlign: 'center', paddingTop: 4 }}>{h}</div>)}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, background: '#fffdf8', borderTop: '1px solid #e3d9c6', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 14px' }}>
          <span style={{ fontSize: 10, border: '1px solid #e3d9c6', borderRadius: 6, padding: '2px 8px' }}>← Πίσω</span>
          <span style={{ fontSize: 15 }}>🤖</span>
          <span style={{ fontSize: 10, background: '#1f1b16', color: '#fff', borderRadius: 6, padding: '3px 8px' }}>Επόμενο →</span>
        </div>
      </div>
    );
  }
  if (kind === 'sort') {
    const bins = [['Α', ['▬▬', '▬▬▬']], ['Β', ['▬▬▬', '▬']], ['Γ', ['▬▬']]];
    return (
      <div style={{ height: 150, background: C.cream, position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
        <div style={{ position: 'absolute', width: 190, height: 190, borderRadius: '50%', left: -70, top: -80, background: C.gold }}>
          <div style={{ position: 'absolute', inset: '16%', borderRadius: '50%', background: '#F0C9A8' }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: '#D94F4F' }} /></div>
        </div>
        <div style={{ position: 'absolute', width: 200, height: 200, borderRadius: '50%', right: -80, bottom: -100, background: `linear-gradient(135deg,${C.navy},${C.cyan})` }}>
          <div style={{ position: 'absolute', inset: '18%', borderRadius: '50%', background: C.cyan }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: C.gold }} /></div>
        </div>
        <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'flex', gap: 6 }}>
          {bins.map(([h, items], i) => (
            <div key={i} style={{ width: 56, background: '#fff', borderRadius: 6, boxShadow: '2px 4px 12px rgba(26,22,16,.12)', border: '1.5px solid rgba(107,63,160,.18)', overflow: 'hidden' }}>
              <div style={{ background: `linear-gradient(135deg,${C.purple},${C.purpleDark})`, color: '#fff', fontSize: 9, fontWeight: 700, padding: '3px 5px' }}>{h}</div>
              <div style={{ padding: 4, display: 'flex', flexDirection: 'column', gap: 3, minHeight: 44 }}>
                {items.map((t, j) => <span key={j} style={{ fontSize: 7, color: C.purple, border: `1px solid ${C.purpleLight}`, borderRadius: 99, padding: '1px 4px', alignSelf: 'flex-start', letterSpacing: -1 }}>{t}</span>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (kind === 'para') {
    const rows = [['3', '75%', C.purpleLight], ['1', '90%', C.purple], ['4', '60%', C.purpleLight], ['2', '82%', C.purpleLight]];
    return (
      <div style={{ height: 150, background: C.cream, position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
        <div style={{ position: 'absolute', width: 190, height: 190, borderRadius: '50%', left: -70, top: -80, background: C.gold }}>
          <div style={{ position: 'absolute', inset: '16%', borderRadius: '50%', background: '#F0C9A8' }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: '#D94F4F' }} /></div>
        </div>
        <div style={{ position: 'absolute', width: 200, height: 200, borderRadius: '50%', right: -80, bottom: -100, background: `linear-gradient(135deg,${C.navy},${C.cyan})` }}>
          <div style={{ position: 'absolute', inset: '18%', borderRadius: '50%', background: C.cyan }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: C.gold }} /></div>
        </div>
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 170, transform: 'translate(-50%,-50%)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {rows.map(([n, w, col], i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', borderRadius: 6, padding: '5px 7px', boxShadow: '2px 4px 12px rgba(26,22,16,.12)', border: `1.5px solid ${i === 1 ? C.purple : 'rgba(107,63,160,.18)'}`, transform: i === 1 ? 'translateX(10px) rotate(-2deg)' : 'none' }}>
              <span style={{ fontSize: 10, color: C.purpleLight }}>⠿</span>
              <span style={{ fontFamily: 'Literata,serif', fontWeight: 700, fontSize: 11, color: C.purple }}>{n}</span>
              <span style={{ height: 4, width: w, background: col, opacity: .45, borderRadius: 2 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (kind === 'cw') {
    const cells = [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [3, 2], [3, 4], [4, 1], [4, 2], [4, 3], [4, 4], [5, 4]];
    return (
      <div style={{ height: 150, background: C.cream, position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
        <div style={{ position: 'absolute', width: 190, height: 190, borderRadius: '50%', left: -70, top: -80, background: C.gold }}>
          <div style={{ position: 'absolute', inset: '16%', borderRadius: '50%', background: '#F0C9A8' }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: '#D94F4F' }} /></div>
        </div>
        <div style={{ position: 'absolute', width: 200, height: 200, borderRadius: '50%', right: -80, bottom: -100, background: `linear-gradient(135deg,${C.navy},${C.cyan})` }}>
          <div style={{ position: 'absolute', inset: '18%', borderRadius: '50%', background: C.cyan }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: C.gold }} /></div>
        </div>
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 5 * 20, height: 6 * 20, transform: 'translate(-50%,-50%)', background: '#fff', borderRadius: 6, boxShadow: '2px 4px 14px rgba(26,22,16,.14)' }}>
          {cells.map(([r, c], i) => (
            <div key={i} style={{ position: 'absolute', left: c * 20, top: r * 20, width: 20, height: 20, border: `1.5px solid ${C.navy}`, background: r === 2 ? 'rgba(107,63,160,.18)' : '#fff', fontSize: 11, fontWeight: 700, color: C.purple, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {r === 2 ? 'ΛΕΞΗ!'[c] : ''}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div style={{ height: 150, background: C.cream, position: 'relative', overflow: 'hidden', borderBottom: `1px solid ${C.line}` }}>
      <div style={{ position: 'absolute', width: 190, height: 190, borderRadius: '50%', left: -70, top: -80, background: C.gold }}>
        <div style={{ position: 'absolute', inset: '16%', borderRadius: '50%', background: '#F0C9A8' }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: '#D94F4F' }} /></div>
      </div>
      <div style={{ position: 'absolute', width: 200, height: 200, borderRadius: '50%', right: -80, bottom: -100, background: `linear-gradient(135deg,${C.navy},${C.cyan})` }}>
        <div style={{ position: 'absolute', inset: '18%', borderRadius: '50%', background: C.cyan }}><div style={{ position: 'absolute', inset: '25%', borderRadius: '50%', background: C.gold }} /></div>
      </div>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {['01', '02', '03'].map((n, i) => (
          <div key={n} style={{ width: 62, height: 78, background: '#fff', borderRadius: 6, boxShadow: '2px 4px 14px rgba(26,22,16,.14)', borderLeft: `3px solid ${C.purple}`, padding: 6, outline: i === 0 ? `2px solid ${C.purple}` : 'none' }}>
            <div style={{ fontFamily: 'Literata,serif', fontWeight: 700, fontSize: 18, color: C.purple, opacity: i === 0 ? .4 : .1 }}>{n}</div>
            <div style={{ height: 4, width: '70%', background: C.purpleLight, opacity: .4, borderRadius: 2, marginTop: 4 }} />
            <div style={{ height: 4, width: '90%', background: C.ink, opacity: .15, borderRadius: 2, marginTop: 5 }} />
            <div style={{ height: 4, width: '55%', background: C.coral, opacity: .5, borderRadius: 2, marginTop: 5 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Page({ children }) {
  return (
    <>
      <Head>
        <title>Δημιουργός εφαρμογών · ΛΕΒΙΑΘΑΝ</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link href="https://fonts.googleapis.com/css2?family=Literata:ital,wght@0,400;0,700;1,400&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet" />
      </Head>
      <style jsx global>{`
        html, body { background: ${C.cream}; color: ${C.ink}; margin: 0; font-family: 'Source Sans 3', system-ui, sans-serif; }
        * { box-sizing: border-box; }
        button { font-family: inherit; }
        button:disabled { opacity: .4; cursor: default !important; }
        input:focus, textarea:focus, select:focus { outline: none; border-color: ${C.purple} !important; box-shadow: 0 0 0 3px rgba(107,63,160,.12); }
      `}</style>
      <div style={{ minHeight: '100vh' }}>{children}</div>
    </>
  );
}
function TopBar({ title, sub, right }) {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(250,250,247,.94)', backdropFilter: 'blur(6px)', borderBottom: `1px solid ${C.line}`, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div style={{ width: 30, height: 30, borderRadius: '50%', background: `linear-gradient(135deg,${C.navy},${C.cyan})`, position: 'relative', flexShrink: 0 }}>
        <div style={{ position: 'absolute', inset: 9, borderRadius: '50%', background: C.gold }} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 10, letterSpacing: 2.5, textTransform: 'uppercase', color: C.purpleLight, fontWeight: 700 }}>ΛΕΒΙΑΘΑΝ · Δημιουργός</div>
        {title && <div style={{ fontFamily: 'Literata,serif', fontWeight: 700, fontSize: 16, color: C.navy, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title} <span style={{ fontFamily: 'Source Sans 3', fontWeight: 400, fontSize: 12, color: C.muted }}>· {sub}</span></div>}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{right}</div>
    </div>
  );
}
const SectionTitle = ({ children }) => <div style={{ fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', fontWeight: 700, color: C.purpleLight, margin: '0 0 12px' }}>{children}</div>;
const FormTitle = ({ eyebrow, title }) => (
  <div>
    <div style={{ fontSize: 10.5, letterSpacing: 2.5, textTransform: 'uppercase', color: C.purpleLight, fontWeight: 700 }}>{eyebrow}</div>
    <div style={{ fontFamily: 'Literata,serif', fontSize: 21, fontWeight: 700, color: C.navy, marginTop: 2 }}>{title}</div>
  </div>
);
const Field = ({ label, hint, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
    <span style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>{label}</span>
    {children}
    {hint && <span style={{ fontSize: 12, color: C.muted, lineHeight: 1.45 }}>{hint}</span>}
  </div>
);
const IconBtn = ({ children, danger, ...p }) => (
  <button {...p} style={{ width: 30, height: 30, borderRadius: 7, border: `1px solid ${danger ? 'rgba(196,74,61,.3)' : C.line}`, background: '#fff', cursor: 'pointer', color: danger ? C.bad : C.purple, fontSize: 13, flexShrink: 0 }}>{children}</button>
);

const S = {
  eyebrow: { fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', color: C.purpleLight, fontWeight: 700 },
  h1: { fontFamily: 'Literata,serif', fontSize: 'clamp(26px,4vw,38px)', color: C.navy, margin: '6px 0 0', lineHeight: 1.2 },
  card: { background: '#fff', borderRadius: 12, boxShadow: '2px 6px 22px rgba(26,22,16,.08)', border: `1px solid ${C.line}`, padding: 16 },
  pill: { fontSize: 11.5, fontWeight: 600, color: C.purpleDark, background: 'rgba(107,63,160,.08)', borderRadius: 999, padding: '3px 9px' },
  miniTitle: { fontSize: 10.5, letterSpacing: 1.8, textTransform: 'uppercase', fontWeight: 700, color: C.purpleLight, marginBottom: 8 },
  input: { width: '100%', padding: '9px 12px', border: `1.5px solid ${C.line}`, borderRadius: 8, fontSize: 14.5, fontFamily: 'inherit', background: '#fff', color: C.ink, resize: 'vertical' },
  check: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' },
  btnPrimary: { padding: '10px 20px', background: `linear-gradient(135deg,${C.purple},${C.purpleDark})`, color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: 'pointer', boxShadow: '0 3px 12px rgba(107,63,160,.25)' },
  btnPrimarySm: { padding: '7px 14px', background: `linear-gradient(135deg,${C.purple},${C.purpleDark})`, color: '#fff', border: 'none', borderRadius: 7, fontWeight: 700, fontSize: 13, cursor: 'pointer' },
  btnGhost: { padding: '9px 16px', background: '#fff', color: C.purple, border: `1.5px solid rgba(107,63,160,.28)`, borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: 'pointer' },
  btnGhostSm: { padding: '6px 12px', background: '#fff', color: C.purple, border: `1.5px solid rgba(107,63,160,.28)`, borderRadius: 7, fontWeight: 700, fontSize: 13, cursor: 'pointer' },
  linkBtn: { background: 'none', border: 'none', color: C.purple, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', textDecoration: 'none', padding: '6px 4px' },
  navBtn: { width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8, border: `1px solid ${C.line}`, background: '#fff', cursor: 'pointer', fontSize: 14, color: C.ink },
  navBtnOn: { background: C.purple, color: '#fff', borderColor: C.purple },
  qItem: { display: 'flex', gap: 6, alignItems: 'center', width: '100%', padding: '7px 9px', borderRadius: 7, border: '1px solid transparent', background: 'rgba(107,63,160,.04)', cursor: 'pointer', fontSize: 13.5, color: C.ink },
  qItemOn: { background: C.purple, color: '#fff' },
  addBtn: { padding: '7px 8px', borderRadius: 7, border: `1px dashed rgba(107,63,160,.35)`, background: '#fff', cursor: 'pointer', fontSize: 12.5, textAlign: 'left', color: C.ink },
  typeChip: { padding: '6px 12px', borderRadius: 999, border: `1.5px solid ${C.line}`, background: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: C.ink },
  typeChipOn: { background: C.purple, color: '#fff', borderColor: C.purple },
  radio: { width: 32, height: 32, borderRadius: '50%', border: `2px solid ${C.line}`, background: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 12, color: C.purpleLight, flexShrink: 0 },
  radioOn: { background: C.ok, borderColor: C.ok, color: '#fff' },
  bigChoice: { flex: 1, padding: '12px', borderRadius: 10, border: `2px solid ${C.line}`, background: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 15 },
};
