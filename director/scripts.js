/**
 * The camera scripts of the live stream: data, not code (docs/PLAN-NANA-LIVE-V2.md "Thiết kế máy quay" §8).
 * Pure: no THREE, no DOM. Used by ./core.js when a style passes `scripts` (STREAM_STYLE does).
 *
 *   JOBS        which job (kind) she is at, read from her act (first) or the spot she stands at (then); a kind holds
 *               until another is read (a look round at the stove is still cooking)
 *   SCRIPTS     per kind: `open` (the shot a new job opens on), `cycle` (the shots after it, in turn), `hands` (hand
 *               work: the hands insert comes every other shot and holds stay in the lower part of their range: `holdK`),
 *               `insert` (where the hands and the work are: metres ahead of her, height share, camera pitch)
 *   HAND_ACTS   the acts that are hand work (the measure: an insert on the hands every ~60 s, never her back)
 *   BPM         the music's tempo by file name (music/catalog.md): the cuts fall on its bars
 */

export const HAND_ACTS = Object.freeze(['life_cook', 'home_stir', 'life_stir', 'home_water', 'life_water', 'home_crank',
  'life_write', 'life_read', 'life_sweep', 'life_feed_hens', 'home_pick', 'home_tea',
  // (near shots 20/12: every act with its hands insert in director/near.js NEAR_ACTS)
  'life_chop', 'life_peel', 'life_knead', 'life_wash_dishes', 'life_wipe', 'life_taste', 'life_pour_honey', 'sew', 'life_knit',
  'fishing', 'life_fish_wait', 'life_fish_bait', 'life_fish_reel', 'life_milk_cow', 'life_feed_sheep', 'life_water_dipper']);

/** Kind by act (unambiguous acts only), then by spot; `keep` spots keep a kind already read there (a sip while reading). */
export const JOBS = Object.freeze({
  act: {
    life_cook: 'cook', life_stir: 'cook', home_stir: 'cook', life_read: 'read', life_write: 'write', life_sweep: 'sweep',
    life_feed_hens: 'hens', life_water: 'water', home_crank: 'water', home_water: 'water', home_tea: 'tea',
    home_sleep: 'sleep', sleep: 'sleep', life_sit_porch: 'porch', life_swing: 'swing', life_rock_chair: 'rock',
    life_chop: 'cook', life_peel: 'cook', life_knead: 'cook', life_wash_dishes: 'cook', life_wipe: 'cook', life_taste: 'cook',
    sew: 'craft', life_knit: 'craft', fishing: 'fish', life_fish_wait: 'fish', life_fish_bait: 'fish', life_fish_reel: 'fish', life_fish_cast: 'fish',
    life_milk_cow: 'hens', life_feed_sheep: 'hens', life_water_dipper: 'water',
  },
  spot: {
    stove: 'cook', coop: 'hens', coopGate: 'hens', coopNest: 'hens', shed: 'hens',
    bedBeet: 'water', bedCabbage: 'water', bedCarrot: 'water', bedPumpkin: 'water', wellFront: 'water', gardenGate: 'water',
    bedSide: 'sleep', porch: 'porch', steps: 'porch', teaNorth: 'tea', teaSouth: 'tea',
    // the new home's own spots (?stage=v2, stage/data/home.json)
    sink: 'cook', counter: 'cook', kitchenCounter: 'cook', basin: 'cook', diningTable: 'tea', table: 'tea', desk: 'write',
    bookshelf: 'read', armchair: 'read', window: 'tea', bed: 'sleep', bedSideSpot: 'sleep', feedBin: 'hens', well: 'water',
    bed_1: 'water', bed_2: 'water', bed_3: 'water', bed_4: 'water', bed_5: 'water', bed_6: 'water', vegRows: 'water', plot: 'water',
    swing: 'swing',
    porch_rocker: 'porch', porch_table: 'porch', porchStepsSeat: 'porch', rocker: 'porch', compost: 'water',
    sewing: 'craft', workbench: 'craft', jetty: 'fish', jettyEnd: 'fish',
  },
  // at these spots a kind read from an act stays (reading / writing at the tea table is not tea)
  keep: { teaNorth: ['read', 'write', 'tea'], teaSouth: ['read', 'write', 'tea'], stove: ['cook', 'tea'], wellFront: ['water'], porch: ['porch', 'sweep', 'tea'],
    diningTable: ['read', 'write', 'tea'], desk: ['read', 'write', 'tea'], armchair: ['read', 'write', 'tea'], window: ['read', 'tea'], sink: ['cook', 'tea'], porch_rocker: ['porch', 'read', 'tea'] },
  // a new kind must hold this long before it opens a new job (a sip of tea in the middle of reading is no new job)
  settleSec: 20,
  // acts that belong to many jobs (a sip, a pour, a stir, a pick): they name a job only when none is read yet
  minor: ['home_tea', 'home_water', 'home_stir', 'home_pick'],
});

const HANDS = (ahead, focusH, pitch) => ({ ahead, focusH, pitch });
/** One camera script per kind of job. */
export const SCRIPTS = Object.freeze({
  cook: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.45, 0.42, 26), holdK: 0.35 },
  tea: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.4, 0.42, 26), holdK: 0.35 },
  water: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.55, 0.3, 28), holdK: 0.35 },
  hens: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.55, 0.3, 28), holdK: 0.35 },
  read: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.3, 0.42, 28), holdK: 0.35 },
  write: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.35, 0.42, 30), holdK: 0.35 },
  // (near shots 20/12) sewing / knitting at the sewing table or in the armchair, fishing at the jetty: the hands insert in turn
  craft: { hands: true, open: 'EST', cycle: ['MED', 'INSERT', 'WIDE', 'INSERT'], insert: HANDS(0.3, 0.4, 28), holdK: 0.35 },
  fish: { hands: true, open: 'EST', cycle: ['WIDE', 'INSERT', 'MED', 'INSERT'], insert: HANDS(0.35, 0.4, 24), holdK: 0.35 },
  sweep: { hands: true, open: 'EST', cycle: ['WIDE', 'INSERT', 'MED', 'INSERT'], insert: HANDS(0.6, 0.22, 26), holdK: 0.35 },
  porch: { hands: false, open: 'EST', cycle: ['WIDE', 'MED', 'WIDE', 'EST'], holdK: 1 },
  // the swing and the rocker (owner 20/12): beats from a table (`beats`, tried in turn, each its own lens spec over the shot type's):
  // the side view of the whole arc (the swing runs along her facing: the lens square to it), a soft close on her face looking far,
  // a low wide with the sky behind her; 20-40 s. `sway`: the lens breathes up and down with the swing (amp m, period s), gently.
  swing: { hands: false, open: 'WIDE', cycle: ['WIDE', 'CLOSE', 'WIDE'], holdK: 1, beats: [
    { key: 'side', type: 'WIDE', spec: { dist: 5.2, yaw: [62], pitch: 11, fov: 40, hold: [25, 40], move: 'pan', third: [0, -0.05] }, sway: { amp: 0.04, period: 2.86 } },
    { key: 'face', type: 'CLOSE', spec: { dist: 2.1, yaw: [14, 28], pitch: 3, fov: 25, hold: [20, 30], move: 'pan' }, sway: { amp: 0.03, period: 2.86 } },
    { key: 'sky', type: 'WIDE', spec: { dist: 3.0, yaw: [20, 35], pitch: -4, fov: 48, hold: [25, 40], move: 'pan', third: [0.25, -0.2] }, sway: { amp: 0.04, period: 2.86 } },
  ] },
  rock: { hands: false, open: 'WIDE', cycle: ['WIDE', 'CLOSE', 'WIDE'], holdK: 1, beats: [
    { key: 'side', type: 'WIDE', spec: { dist: 4.2, yaw: [80], pitch: 6, fov: 40, hold: [25, 40], move: 'pan', third: [0, -0.05] }, sway: { amp: 0.025, period: 4 } },
    { key: 'face', type: 'CLOSE', spec: { dist: 2.1, yaw: [14, 28], pitch: 3, fov: 25, hold: [20, 30], move: 'pan' }, sway: { amp: 0.02, period: 4 } },
    { key: 'sky', type: 'WIDE', spec: { dist: 3.0, yaw: [20, 35], pitch: -3, fov: 48, hold: [25, 40], move: 'pan', third: [0.25, -0.2] }, sway: { amp: 0.025, period: 4 } },
  ] },
  // (asleep for hours: the room wide, her face on the pillow from either side, close on her face; never the same angle twice)
  sleep: { hands: false, open: 'EST', cycle: ['WIDE', 'MED', 'WIDE', 'CLOSE', 'WIDE', 'EST'], holdK: 1 },
  idle: { hands: false, open: 'WIDE', cycle: ['WIDE', 'MED', 'WIDE', 'EST'], holdK: 1 },
});

/** The kind of job of `nana` ({ act }) at `spot`, given the kind read before (`prev`). */
export function kindOf(act, spot, prev = null) {
  const byAct = act && JOBS.act[act];
  if (byAct && !(prev && JOBS.minor.includes(act))) return byAct;
  if (spot && JOBS.keep[spot] && prev && JOBS.keep[spot].includes(prev)) return prev;
  if (spot && JOBS.spot[spot]) return JOBS.spot[spot];
  return prev;
}

/** Tempo (beats per minute) of the music by its file name or title; tracks not listed: 60. */
export const BPM = Object.freeze([
  ['drifting-moonlight-sleep', 70], ['drifting into moonlight', 70],
  ['voice-mountain-mist', 58], ['mountain mist', 58],
  ['rain-paper-window-5', 60],
  ['rain-paper-window', 56], ['rain on the paper window', 56],
]);
export function bpmOf(name) {
  const s = String(name || '').toLowerCase();
  for (const [k, v] of BPM) if (s.includes(k)) return v;
  return 60;
}
