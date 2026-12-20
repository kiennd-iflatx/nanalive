// (brain-decide) the page's home things for tests and bt-sim --things: docs/HOME-THINGS.md (body-v2 describe()), read
// from the file, and a map with every spot they name (the old yard's numbers + stand-ins for the new names)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOMESTEAD_SPOTS, spotXZ } from '../src/scene/vocab.js';

// the page's own list (docs/HOME-THINGS.md, made by body-v2 describe()): read from the file, sent the way the page sends it
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const HOME_THINGS = fs.readFileSync(path.join(HERE, '..', '..', 'docs', 'HOME-THINGS.md'), 'utf8').split('\n')
  .filter((l) => /^\| \w/.test(l) && !/^\| id /.test(l)).map((l) => l.split('|').map((x) => x.trim()))
  .map(([, id, kind, spot, acts]) => ({ id, kind, spot, acts: acts.split(',').map((a) => a.trim()).filter(Boolean) }));
// + a kind she does not know with an act that is not hers, and a thing with no acts at all
export const FAKE_THINGS = [...HOME_THINGS, { id: 'fountain1', kind: 'fountain', spot: 'pond', acts: ['splash_water'] }, { id: 'lamp1', kind: 'lamp', spot: 'lamp' }];
export const MAP = () => {
  const spots = {};
  for (const n of HOMESTEAD_SPOTS) spots[n] = spotXZ(n);
  // the new map's names the old yard file has not (stand-in places near their kind)
  Object.assign(spots, { carousel: [14, 6], seesaw: [12, 9], kitchenCounter: [-2.6, -2.2], workbench: [-1.5, -3.2], sewing: [2.2, -1.5], snowman: [3, 4], laundryLine: spotXZ('laundry') });
  for (const t of FAKE_THINGS) if (!spots[t.spot]) throw new Error(`test map: no spot ${t.spot}`);
  return spots;
};
