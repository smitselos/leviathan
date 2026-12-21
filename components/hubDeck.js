// components/hubDeck.js — ΛΕΒΙΑΘΑΝ · Δημιουργός εφαρμογών
// Πρότυπο «Κέλυφος με πόρτες» (public/protypa/doors-hub.html): μια αρχική σελίδα με πόρτες,
// καθεμιά ανοίγει μια εφαρμογή του ΛΕΒΙΑΘΑΝ (π.χ. «Σενάριο σε στάδια»). Ξεκλείδωμα με τη σειρά,
// πρόοδος και κοινό δίπλωμα. Οι εφαρμογές του Δημιουργού αναφέρουν μόνες τους πότε ολοκληρώθηκαν.
//
// Δεδομένα: { template:'doors-hub', title, eyebrow, heading, subL, subR, lead, lock, freeLabel, dipTitle, dipText, credits, year,
//             decks:[ πόρτα: { label, no, ic, what, p, li, appId, appName, url, next } ] }
//   label: τίτλος πόρτας (*πλάγια* = κόκκινα) · li: μία γραμμή ανά σημείο · appId: εφαρμογή του ΛΕΒΙΑΘΑΝ · url: ή σύνδεσμος
const s = (v) => String(v == null ? '' : v);
const tr = (v) => s(v).trim();

export const newHubDoor = (n) => ({ label: '', no: 'Πόρτα ' + n, ic: '', what: '', p: '', li: '', appId: '', appName: '', url: '', next: '', ps: [] });
export function newHub(credits) {
  return { v: 1, template: 'doors-hub', title: '', eyebrow: '', heading: '', subL: '', subR: '', lead: '', lock: true, freeLabel: '',
    dipTitle: 'Συγχαρητήρια!', dipText: '', credits: credits || '', year: new Date().getFullYear(), decks: [newHubDoor(1), newHubDoor(2), newHubDoor(3)] };
}
export const isHubData = (d) => d && d.template === 'doors-hub';
export function normalizeHub(d) {
  const out = { ...newHub(''), ...d, template: 'doors-hub' };
  out.lock = d.lock !== false;
  out.decks = (Array.isArray(d.decks) && d.decks.length ? d.decks : [newHubDoor(1)]).map((x, i) => ({ ...newHubDoor(i + 1), ...x, ps: [] }));
  return out;
}
export const hubDoorLabel = (x) => tr(x.label).replace(/\*+/g, '') || tr(x.no);
export function problemsOfHubDoor(x) {
  const p = [];
  if (!tr(x.label)) p.push('Λείπει ο τίτλος της πόρτας.');
  if (!tr(x.appId) && !tr(x.url)) p.push('Δεν ορίστηκε εφαρμογή: διάλεξε από τις εφαρμογές σου ή γράψε σύνδεσμο.');
  return p;
}

const FMT = 'Μορφοποίηση: *πλάγια* (στους τίτλους γίνονται κόκκινα), **έντονα**.';
function TA({ ui, value, onChange, rows = 3, placeholder, serif }) {
  return <textarea style={{ ...ui.S.input, minHeight: rows * 24 + 16, ...(serif ? { fontFamily: 'Literata,serif', fontSize: 15, lineHeight: 1.55 } : {}) }} value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}
function IN({ ui, value, onChange, placeholder, style }) {
  return <input style={{ ...ui.S.input, ...(style || {}) }} value={value == null ? '' : value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export function HubGeneralForm({ data, upd, ui }) {
  const { Field, FormTitle, S, C } = ui; const set = (k) => (v) => upd((n) => { n[k] = v; });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <FormTitle eyebrow="Κέλυφος με πόρτες" title="Η αρχική σελίδα" />
      <Field label="Τίτλος εφαρμογής" hint="Όνομα αρχείου και τίτλος καρτέλας."><IN ui={ui} value={data.title} onChange={set('title')} placeholder="π.χ. Η παράγραφος · Ο κύκλος ενός άρθρου" /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Field label="Μικρή επικεφαλίδα (πάνω)"><IN ui={ui} value={data.eyebrow} onChange={set('eyebrow')} placeholder="Νεοελληνική Γλώσσα Γυμνασίου · Η παράγραφος" /></Field>
        <Field label="Μεγάλος τίτλος" hint={FMT}><IN ui={ui} value={data.heading} onChange={set('heading')} placeholder="Ο κύκλος *ενός άρθρου*" /></Field>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Field label="Γραμμή κάτω από τον τίτλο: αριστερά"><IN ui={ui} value={data.subL} onChange={set('subL')} placeholder="Η Φωνή του Σχολείου" /></Field>
        <Field label="Γραμμή κάτω από τον τίτλο: δεξιά"><IN ui={ui} value={data.subR} onChange={set('subR')} placeholder="Γραφείο σύνταξης" /></Field>
      </div>
      <Field label="Εισαγωγικό κείμενο" hint={FMT}><TA ui={ui} rows={3} serif value={data.lead} onChange={set('lead')} placeholder="Πέρασε από τους τρεις ρόλους και μάθε…" /></Field>
      <div style={S.miniTitle}>Σειρά</div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={data.lock !== false} onChange={(e) => set('lock')(e.target.checked)} /> Κάθε πόρτα ανοίγει όταν ολοκληρωθεί η προηγούμενη</label>
      {data.lock !== false && <Field label="Κείμενο του διακόπτη για τον εκπαιδευτικό (προαιρετικό)"><IN ui={ui} value={data.freeLabel} onChange={set('freeLabel')} placeholder="Ελεύθερη πρόσβαση σε όλες τις πόρτες (για τον εκπαιδευτικό)" /></Field>}
      <div style={S.miniTitle}>Δίπλωμα (όταν ολοκληρωθούν όλες)</div>
      <Field label="Τίτλος διπλώματος"><IN ui={ui} value={data.dipTitle} onChange={set('dipTitle')} placeholder="Δίπλωμα «Μάστορα της παραγράφου»" /></Field>
      <Field label="Κείμενο διπλώματος" hint={FMT}><TA ui={ui} rows={2} serif value={data.dipText} onChange={set('dipText')} /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
        <Field label="Δημιουργός"><IN ui={ui} value={data.credits} onChange={set('credits')} /></Field>
        <Field label="Έτος"><IN ui={ui} value={data.year} onChange={(v) => set('year')(+v || v)} /></Field>
      </div>
      <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.55 }}>Οι εφαρμογές που φτιάχτηκαν με το «Σενάριο σε στάδια» ενημερώνουν μόνες τους το κέλυφος όταν ολοκληρωθούν και δείχνουν κουμπί «Συνέχεια →» προς την επόμενη πόρτα. Για να τις ανοίγουν οι μαθητές, πρέπει να είναι κοινοποιημένες, όπως και το ίδιο το κέλυφος.</div>
    </div>
  );
}

export function DoorForm({ deck, index, total, upd, onDelete, onMove, apps, ui }) {
  const { Field, FormTitle, IconBtn, S, C } = ui; const set = (k) => (v) => upd((d) => { d[k] = v; });
  const list = Array.isArray(apps) ? apps : [];
  const chosen = list.find((a) => a.id === deck.appId);
  const probs = problemsOfHubDoor(deck);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        <FormTitle eyebrow={'Πόρτα ' + (index + 1) + ' / ' + total} title="Η πόρτα και η εφαρμογή της" />
        <div style={{ flex: 1 }} />
        <IconBtn title="Αριστερά" onClick={() => onMove(-1)} disabled={index === 0}>←</IconBtn>
        <IconBtn title="Δεξιά" onClick={() => onMove(1)} disabled={index === total - 1}>→</IconBtn>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 2fr', gap: 10 }}>
        <Field label="Ετικέτα"><IN ui={ui} value={deck.no} onChange={set('no')} placeholder="Ρόλος 1" /></Field>
        <Field label="Εικονίδιο"><IN ui={ui} value={deck.ic} onChange={set('ic')} placeholder="🖍️" /></Field>
        <Field label="Τίτλος" hint={FMT}><IN ui={ui} value={deck.label} onChange={set('label')} placeholder="Γίνε *επιμελητής*" /></Field>
      </div>
      <Field label="Τι μαθαίνει (μικρή γραμμή)"><IN ui={ui} value={deck.what} onChange={set('what')} placeholder="Τα γνωρίσματα της παραγράφου" /></Field>
      <Field label="Περιγραφή" hint={FMT}><TA ui={ui} rows={2} serif value={deck.p} onChange={set('p')} placeholder="Ένας συμμαθητής έστειλε ένα άρθρο γραμμένο βιαστικά…" /></Field>
      <Field label="Σημεία — ένα ανά γραμμή (προαιρετικά)"><TA ui={ui} rows={3} value={deck.li} onChange={set('li')} placeholder={'νοηματική αυτοτέλεια\nοπτική διάκριση'} /></Field>
      <div style={S.miniTitle}>Η εφαρμογή που ανοίγει</div>
      <Field label="Από τις εφαρμογές σου στον ΛΕΒΙΑΘΑΝ" hint={list.length ? 'Οι εφαρμογές του φακέλου σας, πιο πρόσφατες πρώτα.' : 'Συνδεθείτε για να δείτε τη λίστα, ή γράψτε σύνδεσμο από κάτω.'}>
        <select style={S.input} value={deck.appId || ''} onChange={(e) => { const a = list.find((x) => x.id === e.target.value); upd((d) => { d.appId = e.target.value; d.appName = a ? a.name : ''; if (e.target.value) d.url = ''; }); }}>
          <option value="">— καμία —</option>
          {deck.appId && !chosen && <option value={deck.appId}>{deck.appName || deck.appId}</option>}
          {list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      {!deck.appId && <Field label="ή σύνδεσμος" hint="Σύνδεσμος εφαρμογής του ΛΕΒΙΑΘΑΝ ή του Google Drive, ή οποιαδήποτε διεύθυνση."><IN ui={ui} value={deck.url} onChange={set('url')} placeholder="https://…" /></Field>}
      <Field label="Κουμπί στο τέλος της εφαρμογής (προαιρετικό)" hint="Κενό = «Συνέχεια: (επόμενη πόρτα) →» ή, στην τελευταία, «Επιστροφή στην αρχική →»."><IN ui={ui} value={deck.next} onChange={set('next')} /></Field>
      {probs.length > 0 && <div style={{ background: 'rgba(196,74,61,.06)', borderLeft: `3px solid ${C.bad}`, padding: '10px 14px', borderRadius: 6, fontSize: 13.5, color: C.bad }}>{probs.map((m, i) => <div key={i}>• {m}</div>)}</div>}
      <div style={{ display: 'flex', marginTop: 6 }}>
        <div style={{ flex: 1 }} />
        <button style={{ ...S.btnGhost, color: C.bad, borderColor: 'rgba(196,74,61,.35)' }} onClick={onDelete}>Διαγραφή πόρτας</button>
      </div>
    </div>
  );
}
