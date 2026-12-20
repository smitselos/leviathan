// Συναρμολόγηση του προτύπου «Σενάριο σε στάδια» (public/protypa/story-deck.html)
// από τις πηγές protypa-src/story-deck/{shell,inner}.html.
// Χρήση: node scripts/build-story-deck.js
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'protypa-src', 'story-deck');
const shell = fs.readFileSync(path.join(dir, 'shell.html'), 'utf8');
const inner = fs.readFileSync(path.join(dir, 'inner.html'), 'utf8');
if (!shell.includes("'__APP_B64__'")) throw new Error('Λείπει το __APP_B64__ από το shell.html');
const out = shell.replace("'__APP_B64__'", "'" + Buffer.from(inner, 'utf8').toString('base64') + "'");
fs.writeFileSync(path.join(__dirname, '..', 'public', 'protypa', 'story-deck.html'), out);
console.log('OK: public/protypa/story-deck.html', out.length, 'bytes');
