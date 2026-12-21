// (brain-decide, the home's things) What she can do with each thing of the home the page sends in its first state:
// state.things = [{ id, kind, spot, acts: [...] }] (the contract: docs/HOME-THINGS.md, the private Sở Thú yard + the new
// main house). Every thing gets a use: its own acts (the swing, the carousel, the seesaw, the rocking chair, the window
// seat, the telescope, the treehouse…) or, a thing with no act of hers, a look at it there. The play job (trees/
// play.json), the read job (the rocking chair), the stargazing (the telescope), a viewer's "đi xích đu đi" and the
// model's plans all use them; the model is told exactly which things there are, so it never makes one up.
import { normalize } from '../util.js';
import { placeFit, nowOf, GO_PLACES } from './places.js';
import { plain } from './replies.js';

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
  { kinds: ['bench'], name: 'bậc thềm', words: /ghế dài|băng ghế|bậc thềm/u, acts: ['sit_chair'], title: 'Ngồi bậc thềm nghỉ chân' },
  { kinds: ['armchair'], name: 'ghế bành', words: /ghế bành|ghế sofa|sofa/u, acts: ['sit_chair'], title: 'Ngồi ghế bành' },
  { kinds: ['cookstove', 'stove'], name: 'bếp lò', words: null, acts: [], title: 'Ghé bếp lò' },
  { kinds: ['counter'], name: 'quầy bếp', words: null, acts: [], title: 'Ghé quầy bếp' },
  { kinds: ['cuttingboard'], name: 'cái thớt', words: null, acts: [], title: 'Lau cái thớt' },
  { kinds: ['basin', 'sink'], name: 'chậu rửa', words: null, acts: [], title: 'Ghé chậu rửa' },
  { kinds: ['table', 'diningtable'], name: 'bàn ăn', words: null, acts: [], title: 'Ngồi bàn ăn' },
  { kinds: ['workbench'], name: 'bàn nhồi bột', words: null, acts: [], title: 'Ghé bàn nhồi bột' },
  { kinds: ['sewingtable'], name: 'bàn may', words: /bàn may/u, acts: [], title: 'Ngồi bàn may khâu vài mũi' },
  { kinds: ['bookshelf'], name: 'kệ sách', words: null, acts: [], title: 'Ngó kệ sách' },
  { kinds: ['desk'], name: 'bàn viết', words: null, acts: [], title: 'Ngồi bàn viết' },
  { kinds: ['bed'], name: 'giường', words: null, acts: [], title: 'Vuốt lại chăn' },
  { kinds: ['snowman'], name: 'người tuyết', words: /người tuyết/u, acts: [], title: 'Vun thêm cho người tuyết' },
  { kinds: ['wheatpatch'], name: 'ruộng lúa mì', words: null, acts: [], title: 'Ngắm ruộng lúa mì' },
  { kinds: ['windmill'], name: 'cối xay gió', words: /cối xay gió/u, acts: [], title: 'Ngắm cối xay gió' },
  { kinds: ['jetty'], name: 'cầu câu cá', words: null, acts: [], title: 'Ra cầu câu ngắm nước' },
  { kinds: ['hutch'], name: 'chuồng thỏ', words: /chuồng thỏ|ôm thỏ|vuốt thỏ/u, acts: [], title: 'Ghé chuồng thỏ' },
  { kinds: ['well'], name: 'giếng', words: /giếng/u, acts: [], title: 'Ra giếng ngó xuống' },
  { kinds: ['coop', 'henhouse'], name: 'chuồng gà', words: /chuồng gà/u, acts: [], title: 'Ghé chuồng gà' },
  { kinds: ['beehive', 'hive'], name: 'tổ ong', words: /tổ ong/u, acts: [], title: 'Ngắm tổ ong từ xa' },
  { kinds: ['scarecrow'], name: 'bù nhìn', words: /bù nhìn/u, acts: [], title: 'Chỉnh mũ cho bù nhìn' },
  { kinds: ['laundry', 'laundryline'], name: 'dây phơi', words: /dây phơi/u, acts: [], title: 'Ngó dây phơi' },
  { kinds: ['lamp', 'lamppost'], name: 'cột đèn', words: /cột đèn/u, acts: [], title: 'Ngắm cột đèn' },
  { kinds: ['bridge', 'plankbridge'], name: 'cầu gỗ', words: /cầu gỗ|cây cầu/u, acts: [], title: 'Đứng trên cầu gỗ' },
  { kinds: ['shed'], name: 'nhà kho', words: /nhà kho/u, acts: [], title: 'Ghé nhà kho' },
  { kinds: ['sunflowers', 'flowerbed'], name: 'luống hoa', words: /hướng dương|luống hoa/u, acts: [], title: 'Ngắm luống hoa' },
  { kinds: ['pigpen'], name: 'chuồng heo', words: /chuồng heo|con heo|gãi heo/u, acts: [], title: 'Ghé chuồng heo gãi lưng heo' },
  { kinds: ['cowfield'], name: 'đồng cỏ có bò', words: /con bò|đồng cỏ|vắt sữa/u, acts: [], title: 'Ra đồng cỏ ngắm bò gặm cỏ', actTitles: { life_milk_cow: 'Vắt sữa bò' } },
  { kinds: ['sheepfold'], name: 'vườn táo có cừu', words: /con cừu|vườn táo|cho cừu/u, acts: [], title: 'Ra vườn táo ngắm cừu', actTitles: { life_feed_sheep: 'Cho cừu ăn cỏ khô', life_pat_sheep: 'Vuốt lông cừu' } },
  { kinds: ['pond'], name: 'ao', words: /bờ ao/u, acts: [], title: 'Ra bờ ao ngắm cá' },
];
const BY_KIND = new Map(THING_INFO.flatMap((t) => t.kinds.map((k) => [k, t])));
export const thingInfo = (kind) => BY_KIND.get(key(kind)) || null;
// the acts of play and rest (the play job): the swing, the seesaw, the carousel, the treehouse, the telescope, the
// rocking chair, the window seat
/** the acts that need their thing (she cannot swing with no swing) */
export const THING_ACTS = new Set(['life_swing', 'life_carousel', 'life_seesaw', 'life_rock_chair', 'sit_window', 'life_telescope', 'life_treehouse']);
// a visit by the way (the walk): kitchen and field work there stays with its own job, she only looks
const VISIT_LOOK = /cook|stir|stoke|blow_fire|chop|peel|serve|taste|rinse|wash_dishes|water_dipper|reap|bundle|feed_hens|pour_honey|hang_laundry|knead|sleep|milk_cow|feed_sheep|pat_sheep/;
const ANIMAL_WORK = /^life_(milk_cow|feed_sheep|pat_sheep)$/;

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
    const play = acts.some((a) => THING_ACTS.has(a));
    const job = !play && !!L.treeSpots?.().has(L.spotOf(t.spot) || t.spot); // a job's tree goes there (the stove, the coop…)
    const lookOnly = acts.every((a) => a === 'home_look');
    // how it gets its use: the play job, a job of hers, or a stop on the walk
    const use = play ? 'play' : job && !lookOnly ? 'job' : 'visit';
    return { id: t.id, kind: t.kind, spot: t.spot, acts, name: info?.name || t.kind, title: info?.title || `Ghé ${t.kind}`, look: !acts.length, use };
  }).filter((t) => t.spot);
}

const POLITE = /(đi|nha|nhé|nhe|nhá|giùm|dùm|với|đi mà|được không|đc ko|dc ko|please|pls)[\s!.~?]*$/iu;
const VERB = /(?:^|\s)(đi|chơi|ngồi|lên|ra|leo|cưỡi|ngắm|nhìn|thử|đu|quay)(?=\s)/u;
/** "đi xích đu đi", "chơi vòng ngựa nha", "Nana lên nhà cây đi": the thing's info (known kinds only) or null */
export function thingAsk(text) {
  const t = normalize(text);
  if (!POLITE.test(t) || !VERB.test(` ${t}`)) return null;
  return THING_INFO.find((x) => x.words && x.words.test(t)) || null;
}

const GO_ASK = Object.entries(GO_PLACES).filter(([, g]) => g.words).map(([id, g]) => [id, new RegExp(`^(?:nana )?(?:oi )?(?:di )?(?:ra|vo|vao|ve|len|xuong|go to|go) (?:${g.words})(?: (?:choi|ngoi|dao|di|nha|nhe|nana|please|pls))*$`)]);
/** the old dictionary (no model): a whole line that only sends her somewhere ("ra vườn đi", "go to the pond") -> the place id */
export function goAsk(text) {
  const t = plain(text).replace(/[^a-z0-9]+/g, ' ').trim();
  return GO_ASK.find(([, re]) => re.test(t))?.[0] || null;
}

/** one of the home's things: by kinds (comma list, '' = any), an act wanted, only where she is (near), by its use
 *  (play: the toys and seats of rest; visit: what no job of hers uses, a stop on the walk; job); the least recently
 *  used first */
export function pickThing(layer, { kinds = '', act = null, near = false, use = '', mood = '', asked = false } = {}) {
  const L = layer;
  const want = String(kinds || '').split(',').map(key).filter(Boolean);
  let list = liveThings(L).filter((t) => !want.length || want.includes(key(t.kind)) || want.some((w) => thingInfo(t.kind)?.kinds.includes(w)));
  if (act) list = list.filter((t) => t.acts.includes(act));
  if (use) list = list.filter((t) => t.use === use);
  if (near) list = list.filter((t) => L.isAt(L.spotOf(t.spot)));
  // (brain-home: places.js) only what fits now (never play outside at night or in rain or snow), what fits best first
  // (the mood she is in: play / chill / work / rest / watch), then the least recently used
  const now = nowOf(L); const fit = new Map(list.map((t) => [t.id, placeFit(t.kind, now, mood)]));
  if (!asked) list = list.filter((t) => fit.get(t.id) > 0); // (asked by a viewer: the hours and weather only shape her own picks)
  if (!list.length) return null;
  const used = L.thingUsed || (L.thingUsed = new Map());
  // (a better fit counts as unused 20 more minutes: it comes first, but nothing that fits starves)
  const eff = (t) => (used.get(t.id) ?? -Infinity) - (fit.get(t.id) - 1) * 20 * 60e3;
  list.sort((a, b) => eff(a) - eff(b) || L.rand() - 0.5);
  const t = list[0];
  used.set(t.id, L.now());
  const spot = L.spotOf(t.spot) || t.spot;
  const own = t.acts.filter((x) => !/sleep/.test(x));
  // (bugs 20/12 evening) the animals' own work (milking, feeding, patting): one of them at random when the tree asks for the
  // animals by kind; a walk's visit (no kinds) only looks
  const work = t.acts.filter((x) => ANIMAL_WORK.test(x));
  const a = act && t.acts.includes(act) ? act
    : t.use === 'play' ? t.acts.find((x) => THING_ACTS.has(x))
      : work.length && want.length ? work[Math.floor(L.rand() * work.length) % work.length]
        : t.use === 'visit' ? (own.find((x) => !VISIT_LOOK.test(x)) || 'home_look')
          : own[0] || 'home_look';
  const title = thingInfo(t.kind)?.actTitles?.[a] || t.title;
  return { ...t, spot, act: a, title, fit: fit.get(t.id) };
}
