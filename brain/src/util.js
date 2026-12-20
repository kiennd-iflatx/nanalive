// Small shared helpers: JSON-lines files, day stamps, language guess, seeded random.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// A temp dir that is removed when the process ends (tests and sims run in their own process; also on a failed run).
const tmpMade = [];
export function mkTmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  if (!tmpMade.length) process.on('exit', () => { for (const x of tmpMade) { try { fs.rmSync(x, { recursive: true, force: true }); } catch { /* gone */ } } });
  tmpMade.push(d);
  return d;
}

export function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

export function appendJsonl(file, obj) {
  ensureDir(path.dirname(file));
  fs.appendFileSync(file, JSON.stringify(obj) + '\n');
}

export function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip a torn line */ }
  }
  return out;
}

export function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

export function writeJson(file, obj) {
  ensureDir(path.dirname(file));
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, file);
}

/** The date in Vietnam (UTC+7) whatever the machine's zone (a birthday said at 02:00 is that day's, not yesterday's UTC). */
export const vnDate = (ms) => new Date(ms + 7 * 3600e3);
export function dayStamp(ms) {
  const d = vnDate(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export function hourStamp(ms) {
  return `${dayStamp(ms)}T${String(vnDate(ms).getUTCHours()).padStart(2, '0')}`;
}

const VI_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const EN_WORDS = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'you', 'your', 'what', 'whats', 's', 'how', 'why', 'who', 'do', 'does', 'did', 'about', 'of', 'on', 'in', 'to', 'and', 'i', 'my', 'me', 'it', 'its', 'this', 'that', 'with', 'for', 'have', 'can', 'there', 'like', 'love', 'today', 'please', 'tell', 'story', 'favorite', 'favourite', 'best', 'thing', 'living', 'real', 'up']);
const VI_WORDS = /\b(chao|ban|nha+|khong|la|gi|di|oi+|ui+|toi|minh|em|anh|ko|dc|vay|the|nhe|roi|chua|ne|hong)\b/i; // (brain-requests: teencode 'nana oiii', 'an com chua')
// (i18n) scripts decide ja ko th ru ar zh; Latin text is scored by the stopwords of brain/i18n/langs.json (es fr de pt id), else en.
const SCRIPTS = [['ja', /[\u3040-\u30ff]/], ['ko', /[\uac00-\ud7af\u1100-\u11ff]/], ['th', /[\u0e00-\u0e7f]/], ['ru', /[\u0400-\u04ff]/], ['ar', /[\u0600-\u06ff]/], ['zh', /[\u4e00-\u9fff]/]];
let STOP = null;
function stopwords() {
  if (STOP) return STOP;
  STOP = {};
  try {
    const d = JSON.parse(fs.readFileSync(new URL('../i18n/langs.json', import.meta.url), 'utf8'));
    for (const [l, ws] of Object.entries(d.stopwords || {})) STOP[l] = new Set(ws.map((w) => w.toLowerCase()));
  } catch { /* no table: vi / en only */ }
  return STOP;
}
export function guessLang(text) {
  if (!text) return 'vi';
  for (const [l, re] of SCRIPTS) if (re.test(text)) return l;
  if (VI_CHARS.test(text) && /[ạảẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđư]/i.test(text)) return 'vi'; // marks only Vietnamese has
  const words = text.toLowerCase().match(/[\p{L}]+/gu) || [];
  const sc = {};
  for (const [l, set] of Object.entries(stopwords())) sc[l] = words.filter((w) => set.has(w)).length;
  const best = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
  // (owner 20/12 bug: "What's the best thing about…" was 'vi' because "the" is also teencode for "thế") English function
  // words outnumbering the teencode words of a line without Vietnamese marks: English
  if (!VI_CHARS.test(text)) { const en = words.filter((w) => EN_WORDS.has(w)).length; const vi = (text.match(new RegExp(VI_WORDS.source, 'gi')) || []).length; if (en >= 2 && en > vi) return 'en'; }
  if (VI_CHARS.test(text) || VI_WORDS.test(text)) { if (!best || best[1] < 2) return 'vi'; return best[0]; }
  if (best && best[1] >= 1 && (best[1] >= 2 || words.length <= 3)) return best[0];
  return /[a-z]/i.test(text) ? 'en' : 'vi';
}

export function normalize(text) {
  return String(text || '').toLowerCase().normalize('NFC');
}

// Mulberry32: tiny deterministic random for the mock mind and replays.
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clip(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut) + '…';
}
