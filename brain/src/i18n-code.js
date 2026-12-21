// The Vietnamese banks that live in code (not in a JSON file): quick replies, the night cat, moment lines. Kept apart from
// i18n.js so that i18n.js stays free of imports of the modules that use it. Used by the extractor and the coverage test.
import { LINES as REPLY_LINES } from './bt/replies.js';
import { CAT_BANK } from './bt/cat.js';
import { MOMENT_LINES } from './bt/moment-lines.js';
import { dataStrings, uniqueVi } from './i18n.js';
import { THING_INFO } from './bt/things.js';
import { GO_PLACES } from './bt/places.js';
import { ACT_LABELS } from './scene/vocab.js';
import { HAND_WORDS } from './bt/hand-things.js';
import { readFileSync } from 'node:fs';

export function codeStrings() {
  const g = {};
  g.replies = Object.entries(REPLY_LINES).filter(([k]) => !k.endsWith('En') && k !== 'pets').flatMap(([, v]) => v);
  g.cat = Object.values(CAT_BANK).flat();
  g.moments = Object.values(MOMENT_LINES).flat();
  // (owner 21/12: "Going to the xích đu") the nouns the lines and titles are filled with: the home's things and places, what is in
  // her hands, her wardrobe, her dances, the acts' short cards (brain/i18n/nouns.en.json)
  g.things = THING_INFO.flatMap((t) => [t.name, t.title, ...Object.values(t.actTitles || {})]);
  g.places = Object.values(GO_PLACES).map((p) => p.vi);
  g.hands = HAND_WORDS;
  g.acts = Object.values(ACT_LABELS);
  const page = JSON.parse(readFileSync(new URL('../../stage/data/perform.json', import.meta.url), 'utf8'));
  g.page = [...page.wardrobe, ...page.dances].map((x) => x.vi);
  return g;
}
export const allShownStrings = () => uniqueVi({ ...dataStrings(), ...codeStrings() });
