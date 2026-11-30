// pages/api/networks/merge.js
// POST → Συνένωση κειμένων (PDF) + σελίδα ερωτήσεων
//         Αποθήκευση στον φάκελο που επέλεξε ο εκπαιδευτικός (network.folderId)
//
// body: { network: { id, name, folderId, items:[{fileId, name, questions}], pdfFileId? } }
// response: { pdfFileId, pdfFilename }

import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { getDrive, loadRegistry, saveRegistry } from '../../../lib/drive';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';

// ── Γραμματοσειρές: ΠΡΩΤΑ τοπικά από τον φάκελο fonts/ του repo (ανεξαρτησία
// από τρίτους) — τα remote URLs μένουν μόνο ως δίχτυ αν λείψει κάποιο αρχείο.
const FONT_URL = 'https://raw.githubusercontent.com/ONLYOFFICE/core-fonts/master/crosextra/Carlito-Regular.ttf';
const FONT_BOLD_URL = 'https://raw.githubusercontent.com/ONLYOFFICE/core-fonts/master/crosextra/Carlito-Bold.ttf';
// Impact (MS core fonts, με ελληνικά γλυφά) — για τον τίτλο «ΕΡΩΤΗΣΕΙΣ»
const FONT_TITLE_URL = 'https://raw.githubusercontent.com/daggy1234/oldapi/master/impact.ttf';

async function fetchRemote(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch { return null; }
}
// Τα τρία readFileSync γράφονται με ΣΤΑΘΕΡΑ paths (όχι μεταβλητή) ώστε το
// file tracing του Vercel να συμπεριλάβει σίγουρα τα fonts/ στο deployment.
function localCarlito() {
  try { return fs.readFileSync(path.join(process.cwd(), 'fonts', 'carlito.ttf')); } catch { return null; }
}
function localCarlitoBold() {
  try { return fs.readFileSync(path.join(process.cwd(), 'fonts', 'carlito-bold.ttf')); } catch { return null; }
}
function localImpact() {
  try { return fs.readFileSync(path.join(process.cwd(), 'fonts', 'impact.ttf')); } catch { return null; }
}

function bufferToStream(buffer) {
  const readable = new Readable();
  readable.push(buffer);
  readable.push(null);
  return readable;
}

async function fetchFont() {
  return localCarlito() || await fetchRemote(FONT_URL);
}
async function fetchBoldFont() {
  return localCarlitoBold() || await fetchRemote(FONT_BOLD_URL);
}
// Επιστρέφει null σε ολική αποτυχία → ο τίτλος πέφτει σε Carlito Bold (να μη σπάει η συγχώνευση)
async function fetchTitleFont() {
  return localImpact() || await fetchRemote(FONT_TITLE_URL);
}

/**
 * Κατεβάζει ένα αρχείο από το Drive ως PDF.
 * — Google Docs/Slides/Sheets → export σε PDF
 * — PDF → direct download
 * — DOCX/PPTX/κ.λπ. → μετατροπή μέσω Google Docs copy → export PDF → διαγραφή copy
 */
async function getFileAsPdf(drive, fileId) {
  // 1. Πάρε mimeType
  const meta = await drive.files.get({ fileId, fields: 'mimeType' });
  const mime = meta.data.mimeType;

  // 2. Google Workspace → export απευθείας
  if (mime && mime.startsWith('application/vnd.google-apps.')) {
    const exported = await drive.files.export(
      { fileId, mimeType: 'application/pdf' },
      { responseType: 'arraybuffer' }
    );
    return Buffer.from(exported.data);
  }

  // 3. Ήδη PDF → download
  if (mime === 'application/pdf') {
    const downloaded = await drive.files.get(
      { fileId, alt: 'media' },
      { responseType: 'arraybuffer' }
    );
    return Buffer.from(downloaded.data);
  }

  // 4. DOCX/PPTX/XLS/κ.λπ. → μετατροπή μέσω Google copy
  const googleMimeMap = {
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'application/vnd.google-apps.document',
    'application/msword': 'application/vnd.google-apps.document',
    'application/rtf': 'application/vnd.google-apps.document',
    'text/plain': 'application/vnd.google-apps.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'application/vnd.google-apps.presentation',
    'application/vnd.ms-powerpoint': 'application/vnd.google-apps.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'application/vnd.google-apps.spreadsheet',
    'application/vnd.ms-excel': 'application/vnd.google-apps.spreadsheet',
  };

  const googleMime = googleMimeMap[mime];
  if (googleMime) {
    const copy = await drive.files.copy({
      fileId,
      requestBody: { mimeType: googleMime, name: '__leviathan_temp__' },
      fields: 'id',
    });
    try {
      const exported = await drive.files.export(
        { fileId: copy.data.id, mimeType: 'application/pdf' },
        { responseType: 'arraybuffer' }
      );
      return Buffer.from(exported.data);
    } finally {
      try { await drive.files.delete({ fileId: copy.data.id }); } catch (_) {}
    }
  }

  // 5. Fallback → download ως έχει
  const downloaded = await drive.files.get(
    { fileId, alt: 'media' },
    { responseType: 'arraybuffer' }
  );
  return Buffer.from(downloaded.data);
}

export default async function handler(req, res) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed' });

  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });

  const { network } = req.body;
  if (!network?.items?.length)
    return res.status(400).json({ error: 'No items' });

  const drive = getDrive(session.accessToken);

  try {
    const mergedPdf = await PDFDocument.create();
    mergedPdf.registerFontkit(fontkit);

    // ── 1. Πρόσθεσε κάθε κείμενο ως σελίδες PDF ─────────────────────
    for (const item of network.items) {
      try {
        const buffer = await getFileAsPdf(drive, item.fileId);
        const srcPdf = await PDFDocument.load(buffer);
        const pages = await mergedPdf.copyPages(srcPdf, srcPdf.getPageIndices());
        pages.forEach((p) => mergedPdf.addPage(p));
      } catch (e) {
        console.error(`Error loading PDF for ${item.name}:`, e.message);
      }
    }

    // ── 2. Σελίδα ερωτήσεων ──────────────────────────────────────────
    const CODE_ORDER = ['Α', 'Β1', 'Β2', 'Β3', 'Γ', 'Δ'];
    // Φίλτρο: μόνο τσεκαρισμένες ερωτήσεις (αν υπάρχει πεδίο selected)
    const rawQs = network.items
      .flatMap((item) => (item.questions || []).map((q) => ({ ...q })))
      .filter((q) => q.text?.trim());
    const hasSelection = rawQs.some((q) => typeof q.selected === 'boolean');
    const filteredQs = hasSelection ? rawQs.filter((q) => q.selected === true) : rawQs;
    // Ομαδοποίηση: αν υπάρχουν 2× Β1, ενώνονται σε μία Β1
    const allQuestions = CODE_ORDER
      .map((code) => {
        const texts = filteredQs.filter((q) => q.code === code).map((q) => q.text.trim());
        return texts.length > 0 ? { code, text: texts.join('\n\n') } : null;
      })
      .filter(Boolean);
    // Ερωτήσεις χωρίς κωδικό (fallback)
    const noCodeQs = filteredQs.filter((q) => !q.code || !CODE_ORDER.includes(q.code));
    noCodeQs.forEach((q) => allQuestions.push({ code: '', text: q.text.trim() }));

    if (allQuestions.length > 0) {
      const fontBytes = await fetchFont();
      const boldBytes = await fetchBoldFont();
      const titleBytes = await fetchTitleFont();
      const font = await mergedPdf.embedFont(fontBytes);
      const fontBold = await mergedPdf.embedFont(boldBytes);
      const fontTitle = titleBytes ? await mergedPdf.embedFont(titleBytes) : fontBold;

      const pageWidth = 595;
      const pageHeight = 842;
      const margin = 71;
      const lineHeight = 18;
      const maxWidth = pageWidth - margin * 2;

      // Πάντα νέα σελίδα για ερωτήσεις (ασφαλές — δεν ζωγραφίζει σε copied pages)
      let page = mergedPdf.addPage([pageWidth, pageHeight]);
      let y = pageHeight - margin;

      // Τίτλος — Impact 24pt, 80% μαύρο
      page.drawText('ΕΡΩΤΗΣΕΙΣ', {
        x: margin, y, size: 24, font: fontTitle, color: rgb(0.2, 0.2, 0.2),
      });
      y -= lineHeight * 2.5;

      // Justified line helper
      const drawJustifiedLine = (words, size, useFont, isLast, xStart, availWidth) => {
        const startX = xStart || margin;
        const lineWidth = availWidth || maxWidth;
        if (y < margin + lineHeight) {
          page = mergedPdf.addPage([pageWidth, pageHeight]);
          y = pageHeight - margin;
        }
        if (!words.length) return;
        if (isLast || words.length === 1) {
          page.drawText(words.join(' '), { x: startX, y, size, font: useFont, color: rgb(0, 0, 0) });
        } else {
          const totalWordWidth = words.reduce((sum, w) => sum + useFont.widthOfTextAtSize(w, size), 0);
          const extraSpace = (lineWidth - totalWordWidth) / (words.length - 1);
          let cx = startX;
          for (const w of words) {
            page.drawText(w, { x: cx, y, size, font: useFont, color: rgb(0, 0, 0) });
            cx += useFont.widthOfTextAtSize(w, size) + extraSpace;
          }
        }
        y -= lineHeight;
      };

      // Word-wrap + justify helper
      const drawWrappedJustified = (text, size, useFont) => {
        const paragraphs = text.split(/\n/);
        for (let pi = 0; pi < paragraphs.length; pi++) {
          const para = paragraphs[pi].trim();
          if (!para) { y -= lineHeight * 0.6; continue; }
          const words = para.split(/\s+/);
          let lineWords = [];
          for (const word of words) {
            const testLine = [...lineWords, word].join(' ');
            if (useFont.widthOfTextAtSize(testLine, size) > maxWidth && lineWords.length > 0) {
              drawJustifiedLine(lineWords, size, useFont, false);
              lineWords = [word];
            } else {
              lineWords.push(word);
            }
          }
          if (lineWords.length > 0) {
            drawJustifiedLine(lineWords, size, useFont, true); // τελευταία γραμμή → αριστερά
          }
          if (pi < paragraphs.length - 1) y -= lineHeight * 0.3;
        }
      };

      for (const q of allQuestions) {
        if (q.code) {
          const prefix = `${q.code}. `;
          const prefixWidth = fontBold.widthOfTextAtSize(prefix, 12);
          if (y < margin + lineHeight) {
            page = mergedPdf.addPage([pageWidth, pageHeight]);
            y = pageHeight - margin;
          }
          page.drawText(prefix, { x: margin, y, size: 12, font: fontBold, color: rgb(0, 0, 0) });
          const remainingWidth = maxWidth - prefixWidth;
          // Χωρίζουμε στην ΠΡΩΤΗ αλλαγή παραγράφου: μόνο η 1η παράγραφος μπαίνει
          // δίπλα στο πρόθεμα («Α. »)· το υπόλοιπο κείμενο περνά ΑΥΤΟΥΣΙΟ (με τα \n)
          // στο drawWrappedJustified, ώστε οι αλλαγές παραγράφου να διατηρούνται.
          const fullText = q.text || '';
          const nlIdx = fullText.indexOf('\n');
          const firstPara = (nlIdx === -1 ? fullText : fullText.slice(0, nlIdx)).trim();
          const restText = nlIdx === -1 ? '' : fullText.slice(nlIdx + 1);
          const firstParaWords = firstPara.split(/\s+/).filter(w => w);
          let firstLineWords = [];
          for (const word of firstParaWords) {
            const testLine = [...firstLineWords, word].join(' ');
            if (font.widthOfTextAtSize(testLine, 12) > remainingWidth && firstLineWords.length > 0) break;
            firstLineWords.push(word);
          }
          const restParaWords = firstParaWords.slice(firstLineWords.length);
          const isLastLine = restParaWords.length === 0 && !restText.trim();
          // Πρώτη γραμμή — justified αν υπάρχει συνέχεια
          if (firstLineWords.length > 0) {
            drawJustifiedLine(firstLineWords, 12, font, isLastLine, margin + prefixWidth, remainingWidth);
          } else {
            y -= lineHeight;
          }
          // Υπόλοιπο 1ης παραγράφου (wrap σε πλήρες πλάτος)
          if (restParaWords.length > 0) {
            drawWrappedJustified(restParaWords.join(' '), 12, font);
          }
          // Υπόλοιπες παράγραφοι — αυτούσιες, με τα \n άθικτα
          if (restText.trim()) {
            drawWrappedJustified(restText, 12, font);
          }
        } else {
          drawWrappedJustified(q.text || '', 12, font);
        }
        y -= 8;
      }
    }

    // ── 3. Αποθήκευση PDF στο Drive ──────────────────────────────────
    const pdfBytes = await mergedPdf.save();
    const pdfBuffer = Buffer.from(pdfBytes);
    // Προεπιλεγμένο όνομα για ΝΕΟ PDF· σε ανανέωση κρατιέται το τρέχον όνομα του αρχείου
    // στο Drive (ώστε να μη χάνεται μια μετονομασία του χρήστη)
    let filename = `${network.name}.pdf`;

    let pdfFileId = network.pdfFileId;
    const targetFolder = network.folderId || null;

    if (pdfFileId) {
      // Ενημέρωση υπάρχοντος PDF — αν το id είναι ξεπερασμένο/διαγραμμένο,
      // ΜΗΝ αποτύχει όλη η συγχώνευση: συνέχισε με δημιουργία νέου.
      try {
        const up = await drive.files.update({
          fileId: pdfFileId,
          media: {
            mimeType: 'application/pdf',
            body: bufferToStream(pdfBuffer),
          },
          fields: 'id, name',
        });
        if (up?.data?.name) filename = up.data.name;
      } catch (e) {
        console.error('[merge] update failed for', pdfFileId, '→ creating new:', e.message);
        pdfFileId = null;
      }
    }
    if (!pdfFileId) {
      // Δημιουργία νέου PDF στον επιλεγμένο φάκελο
      const requestBody = { name: filename, mimeType: 'application/pdf' };
      if (targetFolder) requestBody.parents = [targetFolder];

      const created = await drive.files.create({
        requestBody,
        media: {
          mimeType: 'application/pdf',
          body: bufferToStream(pdfBuffer),
        },
        fields: 'id, name',
      });
      pdfFileId = created.data.id;
    }

    // ── 4. Ενημέρωση registry ────────────────────────────────────────
    try {
      const reg = await loadRegistry(drive);

      // 4a. Ενημέρωση network metadata
      if (Array.isArray(reg.networks)) {
        const idx = reg.networks.findIndex((n) => n.id === network.id);
        if (idx >= 0) {
          reg.networks[idx].pdfFileId = pdfFileId;
          reg.networks[idx].pdfFilename = filename;
          reg.networks[idx].updatedAt = Date.now();
        }
      }

      // 4b. Καταχώρηση PDF στα αρχεία (ώστε να φαίνεται στον φάκελο)
      if (!reg.files) reg.files = [];
      const existingIdx = reg.files.findIndex((f) => f.id === pdfFileId);
      // Σειριοποίηση τελικών ερωτήσεων (ομαδοποιημένες ανά κωδικό)
      const questionsJson = allQuestions.length > 0 ? JSON.stringify(allQuestions) : '';
      const fileEntry = {
        id: pdfFileId,
        name: filename,
        mimeType: 'application/pdf',
        networkId: network.id, // μόνιμη ταυτότητα: το αρχείο «ξέρει» το δίκτυό του
        folderId: targetFolder,
        tags: ['Δίκτυο'],
        comment: `Δίκτυο: ${network.name}`,
        info: '',
        questions: questionsJson,
        links: [],
        published: false,
        visibility: 'none',
        favorite: false,
        openCount: 0,
        openedAt: null,
        addedAt: Date.now(),
      };
      if (existingIdx >= 0) {
        // Ενημέρωση υπάρχοντος — κρατάμε tags/comment/info, ενημερώνουμε ερωτήσεις
        reg.files[existingIdx].name = filename;
        reg.files[existingIdx].mimeType = 'application/pdf';
        reg.files[existingIdx].networkId = network.id; // μόνιμη ταυτότητα
        reg.files[existingIdx].questions = questionsJson;
      } else {
        reg.files.push(fileEntry);
      }

      await saveRegistry(drive, reg);
    } catch (e) {
      // Μη κρίσιμο — το PDF δημιουργήθηκε, απλά δεν ενημερώθηκε το registry
      console.error('Registry update after merge:', e.message);
    }

    return res.status(200).json({ pdfFileId, pdfFilename: filename });
  } catch (error) {
    console.error('Merge error:', error);
    return res.status(500).json({ error: error.message || 'Merge failed' });
  }
}

export const config = {
  api: { bodyParser: { sizeLimit: '10mb' } },
};
