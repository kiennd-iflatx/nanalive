// (brain-decide, the home's things) What she can do with each thing of the home the page sends in its first state:
// state.things = [{ id, kind, spot, acts: [...] }] (the contract: docs/HOME-THINGS.md, the private Sở Thú yard + the new
// main house). Every thing gets a use: its own acts (the swing, the carousel, the seesaw, the rocking chair, the window
// seat, the telescope, the treehouse…) or, a thing with no act of hers, a look at it there. The play job (trees/
// play.json), the read job (the rocking chair), the stargazing (the telescope), a viewer's "đi xích đu đi" and the
// model's plans all use them; the model is told exactly which things there are, so it never makes one up.
import { normalize } from '../util.js';

const key = (k) => String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The kinds she knows by name: the viewers' words for them, the acts that belong to them (THING_ACTS), the card. */
export const THING_INFO = [
  { kinds: ['rocker', 'rockingchair', 'rockchair'], name: 'ghế bập bênh', words: /ghế bập bênh|ghế đu|ghế lắc|ghe bap benh/u, acts: ['life_rock_chair', 'sit_chair'], title: 'Đung đưa ghế bập bênh' },
  { kinds: ['swing'], name: 'xích đu', words: /xích đu|xich du|đánh đu|đu dây/u, acts: ['life_swing'], title: 'Chơi xích đu' },
  { kinds: ['carousel', 'merrygoround'], name: 'vòng ngựa gỗ', words: /vòng ngựa|ngựa gỗ|ngựa quay|đu quay|vong ngua|carousel/u, acts: ['life_carousel'], title: 'Cưỡi vòng ngựa gỗ' },
  { kinds: ['seesaw'], name: 'bập bênh', words: /bập bênh|bap benh|seesaw/u, acts: ['life_seesaw'], title: 'Chơi bập bênh' },
  { kinds: ['windowseat', 'windowbench', 'window'], name: 'ghế cửa sổ', words: /ghế cửa sổ|bên cửa sổ|ngồi cửa sổ|ghe cua so/u, acts: ['sit_window'], title: 'Ngồi ghế cửa sổ ngắm ra ngoài' },
  { kinds: ['telescope'], name: 'kính thiên văn', words: /kính thiên văn|kính viễn vọng|kinh thien van|telescope/u, acts: ['life_telescope'], title: 'Ngắm qua kính thiên văn' },
  { kinds: ['treehouse'], name: 'nhà cây', words: /nhà cây|nhà trên cây|nha cay|treehouse/u, acts: ['life_treehouse'], title: 'Leo lên nhà cây' },
  { kinds: ['bench'], name: 'ghế dài', words: /ghế dài|băng ghế/u, acts: ['sit_chair'], title: 'Ngồi ghế dài nghỉ chân' },
  { kinds: ['well'], name: 'giếng', words: /giếng/u, acts: [], title: 'Ra giếng ngó xuống' },
  { kinds: ['coop', 'henhouse'], name: 'chuồng gà', words: /chuồng gà/u, acts: [], title: 'Ghé chuồng gà' },
  { kinds: ['beehive', 'hive'], name: 'tổ ong', words: /tổ ong/u, acts: [], title: 'Ngắm tổ ong từ xa' },
  { kinds: ['scarecrow'], name: 'bù nhìn', words: /bù nhìn/u, acts: [], title: 'Chỉnh mũ cho bù nhìn' },
  { kinds: ['laundry', 'laundryline'], name: 'dây phơi', words: /dây phơi/u, acts: [], title: 'Ngó dây phơi' },
  { kinds: ['lamp', 'lamppost'], name: 'cột đèn', words: /cột đèn/u, acts: [], title: 'Ngắm cột đèn' },
  { kinds: ['bridge', 'plankbridge'], name: 'cầu gỗ', words: /cầu gỗ|cây cầu/u, acts: [], title: 'Đứng trên cầu gỗ' },
  { kinds: ['shed'], name: 'nhà kho', words: /nhà kho/u, acts: [], title: 'Ghé nhà kho' },
  { kinds: ['sunflowers', 'flowerbed'], name: 'luống hoa', words: /hướng dương|luống hoa/u, acts: [], title: 'Ngắm luống hoa' },
  { kinds: ['pond'], name: 'ao', words: /bờ ao/u, acts: [], title: 'Ra bờ ao ngắm cá' },
];
const BY_KIND = new Map(THING_INFO.flatMap((t) => t.kinds.map((k) => [k, t])));
export const thingInfo = (kind) => BY_KIND.get(key(kind)) || null;
/** the acts that need their thing (she cannot swing with no swing) */
export const THING_ACTS = new Set(THING_INFO.flatMap((t) => t.acts).filter((a) => a !== 'sit_chair'));

/** The page's things, each with the acts she can do there (the page's own list, only her real acts) and a card. A
 *  thing with no act of hers: look at it there. */
export function liveThings(layer) {
  const L = layer; const things = L.vocab.live?.things || [];
  const real = (a) => L.vocab.actOk(a) || (L.cfg.postures || []).includes(a);
  return things.map((t) => {
    const info = thingInfo(t.kind);
    // only the acts the page itself lists (its stage plays them): an older page sends things with no acts, and its
    // stage does not know life_swing yet, so those things are only looked at
    const acts = Array.isArray(t.acts) ? t.acts.filter(real) : [];
    return { id: t.id, kind: t.kind, spot: t.spot, acts, name: info?.name || t.kind, title: info?.title || `Ngắm ${t.kind}`, look: !acts.length };
  }).filter((t) => t.spot);
}

const POLITE = /(đi|nha|nhé|nhe|nhá|giùm|dùm|với|đi mà|được không|đc ko|dc ko|please|pls)[\s!.~?]*$/iu;
const VERB = /(?:^|\s)(đi|chơi|ngồi|lên|ra|leo|cưỡi|ngắm|nhìn|thử|đu|quay)(?=\s)/u;
/** "đi xích đu đi", "chơi vòng ngựa nha", "Nana lên nhà cây đi": the thing's info (known kinds only) or null */
export function thingAsk(text) {
  const t = normalize(text);
  if (!POLITE.test(t) || !VERB.test(` ${t}`)) return null;
  return THING_INFO.find((x) => x.words.test(t)) || null;
}

/** one of the home's things: by kinds (comma list, '' = any), an act wanted, only where she is (near), only those
 *  with acts of hers (use 'acts') or only those to look at (use 'look'); the least recently used first */
export function pickThing(layer, { kinds = '', act = null, near = false, use = '' } = {}) {
  const L = layer;
  const want = String(kinds || '').split(',').map(key).filter(Boolean);
  let list = liveThings(L).filter((t) => !want.length || want.includes(key(t.kind)) || want.some((w) => thingInfo(t.kind)?.kinds.includes(w)));
  if (act) list = list.filter((t) => t.acts.includes(act));
  if (use === 'acts') list = list.filter((t) => t.acts.length);
  if (use === 'look') list = list.filter((t) => !t.acts.length);
  if (near) list = list.filter((t) => L.isAt(L.spotOf(t.spot)));
  if (!list.length) return null;
  const used = L.thingUsed || (L.thingUsed = new Map());
  list.sort((a, b) => (used.get(a.id) ?? -Infinity) - (used.get(b.id) ?? -Infinity) || L.rand() - 0.5);
  const t = list[0];
  used.set(t.id, L.now());
  const spot = L.spotOf(t.spot) || t.spot;
  const a = act && t.acts.includes(act) ? act : t.acts.length ? t.acts[0] : 'home_look'; // (the page's first act is the thing's own)
  return { ...t, spot, act: a };
}
