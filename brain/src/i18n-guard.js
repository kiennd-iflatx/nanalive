// (owner 21/12: "English is the main, big line everywhere on the picture") The watch over every command that carries text to
// the page: which shown text has no English (docs/TEXT-LANGUAGES.md lists the places). Used at run time (brain.js: one log line
// `[i18n] no English: <op> <text>` per text, counted in /health i18n.missing) and by test/english-first.test.js.
//   gapsOf(cmd, { names }) -> [{ field, text }]   pure
// A reply to a viewer (reply / lang) is shown in that viewer's language only: a gap only when an English viewer gets Vietnamese.
// The viewers' own words (visitor say, names) are never a gap.
import { looksVi } from './i18n.js';

const has = (s) => typeof s === 'string' && s.trim() !== '';

export function gapsOf(c, { names = [] } = {}) {
  const out = [];
  const vi = (s) => looksVi(s, names);
  const viEn = (s) => looksVi(s, names, { sentence: true });
  const need = (field, text, en) => { if (has(text) && (!has(en) || viEn(en))) out.push({ field, text: has(en) ? `${text} (en: ${en})` : String(text) }); };
  switch (c?.op) {
    case 'say': case 'pet_say':
      if (c.reply || c.lang) { if (c.lang === 'en' && vi(c.text)) out.push({ field: 'reply(en)', text: String(c.text) }); } else need('en', c.text, c.en);
      break;
    case 'activity': if (has(c.job)) need('jobEn', c.job, c.jobEn); else need('en', c.text, c.en); break;
    case 'diary': need('en', c.text, c.en); break;
    case 'music': if (has(c.title) && vi(c.title)) out.push({ field: 'title', text: c.title }); break;
    case 'poll':
      if (c.off) break;
      need('questionEn', c.question, c.questionEn);
      (c.options || []).forEach((o, i) => need(`optionsEn[${i}]`, o, c.optionsEn?.[i]));
      break;
    case 'board':
      if (!c.show) break;
      need('titleEn', c.title, c.titleEn);
      if (has(c.forName)) need('forNameEn', c.forName, c.forNameEn);
      (c.materials || []).forEach((m, i) => need(`materials[${i}].nameEn`, m.name, m.nameEn));
      (c.steps || []).forEach((x, i) => need(`steps[${i}].en`, x.text, x.en));
      break;
    default: break;
  }
  return out;
}

/** The run-time watch: each text is logged once, all are counted. */
export class I18nGuard {
  constructor({ log = () => {}, names = () => [], max = 500 } = {}) { this.log = log; this.names = names; this.max = max; this.seen = new Set(); this.missing = 0; this.last = []; }
  check(c) {
    const gaps = gapsOf(c, { names: this.names() });
    for (const g of gaps) this.note(`${c.op}.${g.field}`, g.text);
    return gaps;
  }
  /** a text (or a word inside an English line: i18n.js en()) without English */
  note(where, text) {
    this.missing += 1;
    const k = `${where}|${text}`;
    if (this.seen.has(k)) return;
    if (this.seen.size >= this.max) this.seen.delete(this.seen.values().next().value);
    this.seen.add(k); this.last = [...this.last, `${where} ${String(text).slice(0, 80)}`].slice(-5);
    this.log(`[i18n] no English: ${where} ${String(text).slice(0, 160)}`);
  }
  health() { return { missing: this.missing, texts: this.seen.size, last: this.last }; }
}
