// The subtitle's lines, pure (main-v2.js draws them). (owner 20-21/12) Her own lines: English big, the audience's language small
// under it; no English = the small line alone (ui-kit pair: never another language in the big line). A line that answers a viewer
// (reply: true, lang): that viewer's language only, one big line. The cat's lines (pet_say) the same, with "🐱 Cat:" in front.
import { T, tx, subLang, showSecond } from './ui-kit.js';

const cut = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
/** what goes in the small line: the brain's own (sub), else the Vietnamese text when that is the audience's language */
const small = (raw, text, en) => cut(raw.sub, 300) || (subLang() === 'vi' || !en ? text : '');

/** raw = the brain's say / pet_say -> { plain: true, text } (a reply) | { text (small), en (big) } */
export function subtitleLines(raw, text = cut(raw?.text, 300)) {
  const en = cut(raw?.en, 300);
  const cat = raw?.op === 'pet_say';
  const reply = raw?.reply === true || (cat && typeof raw.lang === 'string');
  const names = tx(T.cat);
  const tag = (s, n) => (s && cat ? `🐱 ${n}: ${s}` : s);
  if (reply) { const useEn = raw.lang === 'en' && en; return { plain: true, text: tag(useEn ? en : text, raw.lang === 'vi' ? T.cat.vi : names.en), en: '' }; }
  return { plain: false, text: tag(small(raw || {}, text, en), showSecond() ? names.vi : names.en), en: tag(en, names.en) };
}
