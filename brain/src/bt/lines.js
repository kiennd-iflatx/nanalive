// brain-lines: what Nana says, without saying the same line twice in 2 real hours.
//   The bank (bt-lines.json): { key: [line, …] }, key = '<tree>.<slot>' for a tree's Say (cook.open, hens.mid, …) or a
//   shared table (greet, rainOut, thanks…). A line may start with tags in brackets: it is said only when every tag
//   fits now: a season (xuân hạ thu đông), the weather (nắng mưa tuyết; nắng = not raining, not snowing), a part of
//   the day by the game hour (sáng 5-11, trưa 11-13.5, chiều 13.5-18, tối 18-22, khuya 22-5). '|' = either:
//   "[đông sáng|trưa] Lạnh ghê, …" = in winter, in the morning or at noon.
//   The memory (LineMemory, in memory meta.saidLines: it survives a restart): every line said (by code or by the model)
//   with when; a line is "said" again when its plain words are the same. chooseLine picks one not said in the window
//   and not opening with the same two words as the line just before; none left: null (her own lines: silence) or,
//   for an answer to a viewer, the one said longest ago.

export const SEASON_VI = { spring: 'xuân', summer: 'hạ', autumn: 'thu', winter: 'đông' };
export const PARTS = ['sáng', 'trưa', 'chiều', 'tối', 'khuya'];
export const TAGS = new Set(['xuân', 'hạ', 'thu', 'đông', 'nắng', 'mưa', 'tuyết', 'tuyếtphủ', 'ướt', ...PARTS]);
export const partOf = (h) => (h >= 5 && h < 11 ? 'sáng' : h >= 11 && h < 13.5 ? 'trưa' : h >= 13.5 && h < 18 ? 'chiều' : h >= 18 && h < 22 ? 'tối' : 'khuya');
export const REPEAT_MS = 2 * 3600e3;

/** "[đông sáng|trưa] text" -> { tags: [['đông'], ['sáng', 'trưa']], text }. */
export function parseLine(s) {
  const m = /^\s*\[([^\]]*)\]\s*/.exec(String(s));
  if (!m) return { tags: [], text: String(s).trim() };
  return { tags: m[1].trim().split(/\s+/).filter(Boolean).map((g) => g.split('|')), text: String(s).slice(m[0].length).trim() };
}
/** now: { season: 'đông', weather: 'nắng', part: 'sáng' } */
export const fits = (tags, now) => tags.every((alts) => alts.some((t) => t === now.season || t === now.weather || t === now.ground || t === now.part));

/** The plain words of a line (case, marks of punctuation, emoji and spaces aside): two lines are the same when these are. */
export const plainWords = (t) => String(t).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** Its opening: the first two words. */
export const openingOf = (t) => plainWords(t).split(' ').slice(0, 2).join(' ');

export class LineMemory {
  /** meta: an object kept with the memory (meta.saidLines = [[words, at], …], meta.lastOpening). save(): persist it. */
  constructor(meta = {}, { windowMs = REPEAT_MS, save = () => {} } = {}) {
    this.meta = meta; this.windowMs = windowMs; this.saveFn = save;
    if (!Array.isArray(meta.saidLines)) meta.saidLines = [];
    this.at = new Map(meta.saidLines);
  }
  lastAt(text) { return this.at.get(plainWords(text)); }
  recent(text, now) { const a = this.lastAt(text); return a != null && now - a < this.windowMs; }
  get lastOpening() { return this.meta.lastOpening || null; }
  note(text, now) {
    const w = plainWords(text); if (!w) return;
    this.at.set(w, now); this.meta.lastOpening = openingOf(text);
    for (const [k, a] of this.at) if (now - a >= this.windowMs * 1.25) this.at.delete(k);
    this.meta.saidLines = [...this.at];
    this.saveFn();
  }
}

/**
 * One line of list (tags filtered by now, then filled by fill) not said within the window, not opening like the last
 * line. force: when every one was said (an answer to a viewer), the one said longest ago. Else null.
 */
export function chooseLine(list, { fill = (s) => s, rand = Math.random, mem = null, now = 0, at = {}, force = false } = {}) {
  const cand = [];
  for (const raw of [].concat(list || [])) { const p = parseLine(raw); if (p.text && fits(p.tags, at)) cand.push(fill(p.text)); }
  const uniq = [...new Set(cand)].filter((t) => t && t.trim());
  if (!uniq.length) return null;
  if (!mem) return uniq[Math.floor(rand() * uniq.length) % uniq.length];
  const fresh = uniq.filter((t) => !mem.recent(t, now));
  const open = mem.lastOpening;
  const best = fresh.filter((t) => openingOf(t) !== open);
  const pool = best.length ? best : fresh;
  if (pool.length) return pool[Math.floor(rand() * pool.length) % pool.length];
  if (!force) return null;
  const old = uniq.map((t) => [t, mem.lastAt(t) ?? -Infinity]).sort((x, y) => x[1] - y[1]);
  const notSameOpen = old.find(([t]) => openingOf(t) !== open);
  return (notSameOpen || old[0])[0];
}

/** The keys of the bank and their lines (the _doc entry aside). */
export function bankKeys(bank) { return Object.keys(bank || {}).filter((k) => !k.startsWith('_')); }
