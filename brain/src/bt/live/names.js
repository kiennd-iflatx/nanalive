// Viewers name the animals (live content 2): "đặt tên bé bò là Mơ" -> the name is kept per animal (memory meta.liveNames,
// it survives a restart), Nana says it from then on (decorate() puts it after "bé bò" in every line she says, the model's
// prompt has it in the memory block) and the page gets `names` {animalId: name}. Only safe names (the safety filter, letters
// only, short, not a common word). First name wins when it comes alone; two different names for the same animal within
// collectSec become a poll (polls.js). Which animals take a name, the words viewers use for them: bt-live.json names.
import { plain } from '../replies.js';
import { en as toEn } from '../../i18n.js';

const TRIGGER = /(dat ten|doi ten|ten (cua|la|cho)|ten be|ten con|goi (be|con|ban|no)|ten no)/;
const NAME_AT_END = /(?:(?<![\p{L}])l[àa](?![\p{L}])|(?<![\p{L}])t[êe]n(?![\p{L}])|:)\s+([\p{L}][\p{L}\p{N}]{0,13}(?:\s[\p{L}][\p{L}\p{N}]{0,13})?)\s*[.!~?)\u{1F300}-\u{1FAFF}\s]*$/u;
const POLITE = /^(nha|nhe|nhé|di|đi|ne|nè|a|ạ|nhi|nhỉ|ha|hen|hén|ok|oi|ơi|thoi|thôi)$/;
const cap = (s) => s.split(/\s+/).map((w) => w.charAt(0).toLocaleUpperCase('vi') + w.slice(1)).join(' ');

export class Names {
  constructor(live) { this.live = live; this.L = live.L; this.S = live.data.names; this.pending = new Map(); }

  table() { const m = this.L.b.memory.meta; m.liveNames = m.liveNames || {}; return m.liveNames; }
  get(id) { return this.table()[id] || null; }
  label(id) { return this.S.label[id] || `bé ${id}`; }

  /** "đặt tên bé bò là Mơ" -> { animal, name } or null (not a naming line) */
  parse(text) {
    let p = plain(text);
    if (!TRIGGER.test(p)) return null;
    p = p.replace(/ten cho /g, 'ten ').replace(/dat cho /g, 'dat ');
    const m = NAME_AT_END.exec(String(text).trim());
    if (!m) return null;
    // (a polite ending is not part of the name: "là Mơ nha")
    let raw = m[1].trim().split(/\s+/);
    while (raw.length && POLITE.test(plain(raw[raw.length - 1]))) raw.pop();
    if (!raw.length) return null;
    const before = plain(String(text).slice(0, m.index));
    let animal = null;
    for (const [id, words] of Object.entries(this.S.words)) if (words.some((w) => new RegExp(`(^| )${w}( |$)`).test(before.replace(/ten cho /g, 'ten ')))) { animal = id; break; }
    if (!animal) return null;
    return { animal, raw: raw.join(' ') };
  }

  safeName(raw) {
    const L = this.L;
    const name = cap(raw.replace(/\s+/g, ' ').trim());
    if (!name || name.length > this.S.maxLen || !/^[\p{L}][\p{L}\p{N} ]*$/u.test(name)) return null;
    if (this.S.denyWords.includes(plain(name)) || name.split(' ').some((w) => this.S.denyWords.includes(plain(w)) && w.length <= 3)) return null;
    if (L.b.safety.hasBlocked(name) || !L.b.safety.sayIsSafe(name) || L.b.safety.hasPersonalData(name)) return null;
    return name;
  }

  // true = it was a naming line (answered)
  onChat(who, text, now) {
    const r = this.parse(text);
    if (!r) return false;
    return this.propose(who, r.animal, r.raw, now);
  }
  /** (brain intent) a name for an animal (understood) -> true (answered) */
  propose(who, animal, raw, now) {
    const r = { animal, raw: String(raw || '') };
    const L = this.L;
    const label = this.label(r.animal);
    const say = (key, vars = {}) => L.say(L.pickLine(key, { vars: { who, label, ...vars }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    if (!this.S.nameable.includes(r.animal)) { say('names.notYet'); return true; }
    const have = this.get(r.animal);
    if (have) { say('names.taken', { name: have }); return true; }
    const name = this.safeName(r.raw);
    if (!name) { say('names.bad'); return true; }
    const slot = this.pending.get(r.animal) || { at: now, cands: new Map() };
    if (![...slot.cands.values()].some((c) => c.who === who)) slot.cands.set(plain(name), { name, who });
    if (!this.pending.has(r.animal)) { this.pending.set(r.animal, slot); say('names.collect', { name }); }
    return true;
  }

  set(id, name, who, now) {
    this.table()[id] = name;
    this.L.b.memory.save();
    this.live.send({ op: 'names', names: { ...this.table() } });
    const L = this.L;
    L.say(L.pickLine('names.ok', { vars: { name, label: this.label(id), who: who || 'mọi người' }, kind: 'event' }), { kind: 'event', again: true });
    L.director.sticker('loving', now);
    L.journal(now, { kind: 'animal_named', animal: id, name, by: who });
  }

  step(now) {
    for (const [id, slot] of this.pending) {
      if (now - slot.at < this.S.collectSec * 1000) continue;
      const cands = [...slot.cands.values()];
      if (this.get(id)) { this.pending.delete(id); continue; }
      if (cands.length === 1 || this.live.polls.isOn() || !this.live.on('polls')) {
        this.pending.delete(id);
        this.set(id, cands[0].name, cands[0].who, now);
        continue;
      }
      const label = this.label(id);
      const opts = cands.slice(0, 3).map((c) => ({ label: c.name, who: c.who }));
      this.pending.delete(id);
      this.L.say(this.L.pickLine('names.poll', { vars: { label }, kind: 'event' }), { kind: 'event' });
      this.live.polls.start({ question: `Đặt tên cho ${label}: ${opts.map((o) => o.label).join(', ')}?`, questionEn: `A name for ${toEn(label) || `the ${id}`}: ${opts.map((o) => o.label).join(', ')}?`, options: opts.map((o) => ({ ...o, labelEn: o.label })), source: `names-${id}`, durationMin: Math.min(2, this.live.data.polls.durationMin), onWin: (o) => this.set(id, o.label, o.who, this.L.now()) }, now);
    }
  }

  onHello() { if (Object.keys(this.table()).length) this.live.send({ op: 'names', names: { ...this.table() } }); }

  // "bé bò" -> "bé bò Mơ" in a line she says (once, only when the name is not already in it)
  decorate(text) {
    const t = this.table();
    let out = text;
    for (const [id, name] of Object.entries(t)) {
      if (out.includes(name)) continue;
      const word = this.label(id).replace(/^bé /, '');
      out = out.replace(new RegExp(`(^|[^\\p{L}])((?:bé|con|bạn) ${word})(?![\\p{L}])`, 'iu'), (m, a, b) => `${a}${b} ${name}`);
    }
    return out;
  }

  block() { return Object.entries(this.table()).map(([id, n]) => `- ${this.label(id)}: ${n}`).join('\n'); }
}
