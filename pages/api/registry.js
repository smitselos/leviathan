// pages/api/registry.js
// GET    → { folders, files }
// POST   → προσθήκη/ενημέρωση αρχείων  body:{ files:[{id,name,mimeType,folderId,...}] }
// PATCH  → ενημέρωση ενός αρχείου       body:{ id, name?, tags?, comment?, questions?, favorite?, recordOpen? }
//          name → μετονομασία (μητρώο + πραγματικό αρχείο στο Drive + δημοσιευμένη λίστα)
//          recordOpen:true → openCount++ και openedAt=now (για Πρόσφατα/Δημοφιλή)
// DELETE → αφαίρεση αρχείου             body:{ id, deleteFromDrive:bool }
import { getServerSession } from 'next-auth/next';
import { authOptions } from './auth/[...nextauth]';
import { getDrive, loadRegistry, saveRegistry, trashDriveFile, trashPdfCopies } from '../../lib/drive';
import { createClient } from '@vercel/kv';

// Μετονομασία δημοσιευμένου αρχείου → ενημέρωση και της λίστας στο KV (σελίδα τάξης)
async function renameInPublished(email, id, name) {
  try {
    const kv = createClient({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
    for (const key of ['published_items', email ? `published:${email}` : null].filter(Boolean)) {
      const items = await kv.get(key);
      if (!Array.isArray(items) || !items.some((x) => x.id === id)) continue;
      await kv.set(key, items.map((x) => x.id === id ? { ...x, name } : x));
    }
  } catch (e) { /* η μετονομασία στο μητρώο ισχύει ούτως ή άλλως */ }
}
export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  if (session.error) return res.status(401).json({ error: session.error });
  const drive = getDrive(session.accessToken);
  try {
    if (req.method === 'GET') {
      const reg = await loadRegistry(drive);
      return res.status(200).json({ folders: reg.folders, files: reg.files });
    }
    if (req.method === 'POST') {
      const incoming = Array.isArray(req.body?.files) ? req.body.files : [];
      if (!incoming.length) return res.status(400).json({ error: 'No files provided' });
      const reg = await loadRegistry(drive);
      const byId = new Map(reg.files.map((f) => [f.id, f]));
      for (const f of incoming) {
        if (!f.id || !f.name) continue;
        const prev = byId.get(f.id) || {};
        byId.set(f.id, {
          id: f.id,
          name: f.name,
          mimeType: f.mimeType || prev.mimeType || null,
          folderId: f.folderId || prev.folderId || null,
          tags: Array.isArray(f.tags) ? f.tags : (prev.tags || []),
          comment: typeof f.comment === 'string' ? f.comment : (prev.comment || ''),
          info: typeof f.info === 'string' ? f.info : (prev.info || ''),
          questions: typeof f.questions === 'string' ? f.questions : (prev.questions || ''),
          links: Array.isArray(f.links) ? f.links : (prev.links || []),
          published: typeof f.published === 'boolean' ? f.published : (prev.published || false),
          visibility: typeof f.visibility === 'string' ? f.visibility : (prev.visibility || 'none'),
          publishedAt: f.publishedAt || prev.publishedAt || null, // σειρά «Απεσταλμένων» — να μη χάνεται σε re-POST
          sentTo: f.sentTo || prev.sentTo || null, // ημερομηνία αποστολής ανά παραλήπτη
          pdfId: f.pdfId || prev.pdfId || null, // PDF αντίγραφο Office — να μη χάνεται σε re-POST
          // ── Ταυτότητα «Δικτύου Κειμένων»: πρέπει να ΕΠΙΒΙΩΝΕΙ σε κάθε re-POST ──
          // Χωρίς αυτά, το συγχωνευμένο PDF «ξεχνά» σε ποιο δίκτυο ανήκει και το 🔄
          // «δεν βρίσκει το δίκτυο κειμένων».
          networkId: f.networkId || prev.networkId || null,
          _isNetwork: typeof f._isNetwork === 'boolean' ? f._isNetwork : (prev._isNetwork || false),
          favorite: typeof f.favorite === 'boolean' ? f.favorite : (prev.favorite || false),
          // Σύνδεσμος «Πολυμέσων» (βίντεο/ιστότοπος) + πεδία εφαρμογής — να μη χάνονται σε re-POST
          linkUrl: typeof f.linkUrl === 'string' ? f.linkUrl : (prev.linkUrl || null),
          ghUrl: f.ghUrl || prev.ghUrl || null,
          isApp: typeof f.isApp === 'boolean' ? f.isApp : (prev.isApp || false),
          // Εφαρμογή του Δημιουργού (πρότυπο) → κουμπί «Επεξεργασία» στις Εφαρμογές· '' = ελέγχθηκε, δεν είναι
          ...(typeof f.creator === 'string' ? { creator: f.creator } : (typeof prev.creator === 'string' ? { creator: prev.creator } : {})),
          openCount: prev.openCount || 0,
          openedAt: prev.openedAt || null,
          addedAt: prev.addedAt || Date.now(),
          // Διατήρηση πεδίων αποστολής (μαθητής) — να μη χάνονται σε re-POST
          sent: typeof f.sent === 'boolean' ? f.sent : (prev.sent || false),
          sentAt: f.sentAt || prev.sentAt || null,
          recipients: Array.isArray(f.recipients) ? f.recipients : (prev.recipients || []),
        });
      }
      reg.files = Array.from(byId.values());
      await saveRegistry(drive, reg);
      return res.status(200).json({ folders: reg.folders, files: reg.files });
    }
    if (req.method === 'PATCH') {
      const { id, name, tags, comment, info, questions, links, visibility, favorite, recordOpen, networkId, _isNetwork, creator } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const reg = await loadRegistry(drive);
      const idx = reg.files.findIndex((f) => f.id === id);
      if (idx === -1) return res.status(404).json({ error: 'File not found' });
      // Μετονομασία: πρώτα το πραγματικό αρχείο στο Drive, μετά το μητρώο
      let renamed = false, driveRenamed = null;
      if (typeof name === 'string' && name.trim() && name.trim() !== reg.files[idx].name) {
        const newName = name.trim().slice(0, 250);
        try { await drive.files.update({ fileId: id, requestBody: { name: newName } }); driveRenamed = true; }
        catch (e) { driveRenamed = false; }
        reg.files[idx].name = newName;
        renamed = true;
      }
      // Ταυτότητα «Δικτύου Κειμένων» — να ΓΡΑΦΕΤΑΙ (αλλιώς το 🔄 δεν βρίσκει το δίκτυο)
      if (typeof networkId === 'string') reg.files[idx].networkId = networkId;
      if (typeof _isNetwork === 'boolean') reg.files[idx]._isNetwork = _isNetwork;
      if (Array.isArray(tags)) reg.files[idx].tags = tags;
      if (typeof comment === 'string') reg.files[idx].comment = comment;
      if (typeof info === 'string') reg.files[idx].info = info;
      if (typeof questions === 'string') reg.files[idx].questions = questions;
      if (Array.isArray(links)) reg.files[idx].links = links;
      if (typeof visibility === 'string') reg.files[idx].visibility = visibility;
      if (typeof favorite === 'boolean') reg.files[idx].favorite = favorite;
      if (typeof creator === 'string') reg.files[idx].creator = creator;
      if (recordOpen) {
        reg.files[idx].openCount = (reg.files[idx].openCount || 0) + 1;
        reg.files[idx].openedAt = Date.now();
      }
      await saveRegistry(drive, reg);
      if (renamed && reg.files[idx].visibility && reg.files[idx].visibility !== 'none') {
        await renameInPublished(session.user?.email, id, reg.files[idx].name);
      }
      return res.status(200).json({ folders: reg.folders, files: reg.files, ...(renamed ? { driveRenamed } : {}) });
    }
    if (req.method === 'DELETE') {
      const { id, deleteFromDrive } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const reg = await loadRegistry(drive);
      reg.files = reg.files.filter((f) => f.id !== id);
      if (deleteFromDrive) {
        try { await trashDriveFile(drive, id); } catch (e) {}
        // Και τα PDF αντίγραφα του «Live PDF» — να μην ορφανεύουν στο Drive
        try { await trashPdfCopies(drive, id); } catch (e) {}
      }
      await saveRegistry(drive, reg);
      return res.status(200).json({ folders: reg.folders, files: reg.files });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('[registry]', e.message);
    return res.status(500).json({ error: 'Registry operation failed' });
  }
}
