// The Vietnamese banks that live in code (not in a JSON file): quick replies, the night cat, moment lines. Kept apart from
// i18n.js so that i18n.js stays free of imports of the modules that use it. Used by the extractor and the coverage test.
import { LINES as REPLY_LINES } from './bt/replies.js';
import { CAT_BANK } from './bt/cat.js';
import { MOMENT_LINES } from './bt/moment-lines.js';
import { dataStrings, uniqueVi } from './i18n.js';

export function codeStrings() {
  const g = {};
  g.replies = Object.entries(REPLY_LINES).filter(([k]) => !k.endsWith('En') && k !== 'pets').flatMap(([, v]) => v);
  g.cat = Object.values(CAT_BANK).flat();
  g.moments = Object.values(MOMENT_LINES).flat();
  return g;
}
export const allShownStrings = () => uniqueVi({ ...dataStrings(), ...codeStrings() });
