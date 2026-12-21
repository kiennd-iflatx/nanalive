/**
 * Nana Live's sound of the place (app-sound): a quiet slow-living bed under the brain's music, all made here with
 * WebAudio (filtered noise, envelopes, short grains: no sound file is loaded).
 *
 *   the place by the hour and the weather: birds in the morning, insects and frogs at night (by the season), the wind
 *   (the weather's wind), rain (on the roof when the camera is inside, on the leaves outside, by how hard it falls),
 *   snow: a soft near silence (no birds, no insects, a low hush, everything duller)
 *   what she does and the things: the stove's fire crackling (more while she cooks or stokes it), the pot boiling
 *   (stage state steam), the knife on the board on her hand's own beat (life_chop), water while she rinses or washes,
 *   the broom by her hand's speed, her steps (wood indoors and on the porch and the bridge, stone on the stepping
 *   stones, grass, snow) on the foot the stage plants, the hens near their coop (louder when fed), the cat now and then
 *   level: under the music (music ~ -14 LUFS, this bed ~ -24..-30 LUFS: docs/APP-SOUND-NOP.md), near and far by the
 *   camera (a thing far from the lens is quiet; through a wall it is low and dull), never sharp (a soft top end, a
 *   limiter at the end); ?sound=0 turns it off.
 *
 * Three parts, so that node can test them: sense(stage, camera) reads the scene; createPlanner() turns a scene and a
 * clock into beds (levels to glide to) and events (one sound at a time and place); createVoices(ctx, out) plays them.
 * startSound({ stage, camera }) is the page's glue (main-v2.js).
 */
import { Vector3 } from 'three';

/* ── numbers ── */
export const dB = (d) => 10 ** (d / 20);
export const toDb = (g) => (g > 0 ? 20 * Math.log10(g) : -Infinity);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export function mulberry(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** How loud a thing at d metres from the lens is: full within REF, then -6 dB each time the distance doubles, gone by FAR. */
export const REF = 1.5; export const FAR = 32;
export function distanceGain(d, ref = REF) { if (!(d >= 0)) return 0; return Math.min(1, ref / Math.max(d, 0.05)) * (1 - smooth(FAR * 0.7, FAR, d)); }
/** A wall between the lens and the thing (one inside the house, the other out): this much quieter, and dull. */
export const WALL = dB(-9);

/** The live's day ambience (owner 20/12: the game's own is near silence by day; measured -58 LUFS in a music break).
 *  Levels in dB re the voice's LEVEL. (The synthetic breeze bed is gone for good, owner 20/12: hard on the ear.) */
export const AMBIENCE = {
  birdMul: 0.65, birdWinter: 0.5, // (winter birds were 0.3: too few to hear; owner 20/12 'chim buổi sáng vẫn quá to': half the calls (-3 dB) with LEVEL.bird -5 dB = -8 dB)
  pondDb: -33, pondRef: 6, // water by the pond when the camera is near it
  birdHouseM: 6, birdRef: 6, farmRef: 8, // (birds off within 6 m of the house; a tree's song full within 6 m, then by distance)
  farmPerMin: 2.5, farmDb: -36, // (-6 dB, owner 20/12: under the music and her voice) // a hen, cow, sheep or duck far off, a few a minute at most (day, fair weather)
  duckDb: -6,           // the ambience under the music while a track plays
};
/** Each sound's own level (dB, at full: the voice's peak before the bed's level and the distance). */
export const LEVEL = {
  bird: -33, coo: -38, insects: -28, frog: -28, wind: -33, hush: -38, rainLeaves: -19, rainRoof: -18, drop: -28, room: -50,
  fire: -31, crackle: -28, boil: -33, bubble: -30, water: -23, splash: -25, sweep: -26, knock: -15, step: -28, bell: -20,
  tuk: -27, cluck: -22, meow: -27,
  hum: -27, // (docs-hum: her hum; alone about -28 LUFS at a medium shot (1.9 m): under the place's sound, ~10 dB under the music)
};
/** The whole bed's level after the voices (measured: docs/APP-SOUND-NOP.md, -24..-30 LUFS at the usual distance). */
export const MASTER = dB(0);

/* ── the scene ── */
const WATER = /^(rinse|wash_dishes|water|water_dipper)$/; // (her clip: water runs while she does it)
const SWEEP = /^(sweep|sweep_small)$/;
const KNOCK = /^(chop|chop_board)$/;
const FIRE_WORK = /^(stoke_fire|blow_fire)$/;
const nightOf = (h) => smooth(19.5, 21, h) + 1 - smooth(4, 5.5, h); // (1 at night, 0 by day)
/** How far (x, z) is outside a box { x0, x1, z0, z1 } (0 inside; Infinity with no box). */
export const boxDist = (b, x, z) => (b ? Math.hypot(Math.max(0, b.x0 - x, x - b.x1), Math.max(0, b.z0 - z, z - b.z1)) : Infinity);
const insideBox = (h, x, z) => !!h && x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;
const _v = new Vector3(); const _w = new Vector3();
const pt = (v) => ({ x: v.x, y: v.y, z: v.z });
const itemAt = (data, kind) => { const i = (data?.items || []).find((it) => it.kind === kind); return i ? { x: i.at[0], y: 0.6, z: i.at[1] } : null; };

/** What the sound needs to know now (plain numbers; read once a frame). */
export function sense(stage, camera, { beat = null } = {}) {
  const n = stage.nana; const data = stage.data || {}; const house = data.house || null;
  const w = stage.weather || {};
  camera.updateMatrixWorld?.();
  const cam = pt(camera.getWorldPosition ? camera.getWorldPosition(_v) : camera.position);
  const e = camera.matrixWorld?.elements; const right = e ? { x: e[0], z: e[2] } : { x: 1, z: 0 };
  const hip = n.hipPoint ? n.hipPoint(_w) : n.position;
  const bones = n.model?.bones || {};
  const bonePt = (name) => (bones[name] ? pt(bones[name].getWorldPosition(new Vector3())) : pt(hip));
  const foot = (side) => { const a = bonePt(`${side}Foot`); const b = bonePt(`${side}ToeBase`); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }; };
  const zoo = stage.animals;
  return {
    hour: stage.timeOfDay ?? 12, season: stage.season || null,
    weather: { kind: w.kind || 'clear', rain: w.rain || 0, snow: w.snow || 0, wind: w.wind || 0, cover: w.cover || 0 },
    cam, right, camIn: insideBox(house, cam.x, cam.z), house, porch: house?.porch || null,
    nana: { x: hip.x, y: n.position.y, z: hip.z, in: insideBox(house, hip.x, hip.z), motion: n.motion || '', walking: !!n.walk,
      talking: !!n.talking, mouth: (n.model?.face?.talkFrame ?? -1) >= 0, head: bones.Head ? bonePt('Head') : { x: hip.x, y: n.position.y + 1.2, z: hip.z } },
    beat: beat && beat.playing && beat.bpm > 0 ? { pos: beat.pos, bpm: beat.bpm } : null, // (the music's beat: main-v2 beatNow())
    plant: n.plant ? { foot: n.plant.foot, hold: !!n.plant.hold } : null, feet: { Left: foot('Left'), Right: foot('Right') },
    hand: bonePt('RightHand'), steam: !!stage.states?.steam,
    stove: itemAt(data, 'cookstove'), basin: itemAt(data, 'basin'), pond: itemAt(data, 'pond'),
    stones: (data.items || []).filter((i) => i.kind === 'stepStone').map((i) => ({ x: i.at[0], z: i.at[1] })),
    bridge: itemAt(data, 'plankBridge'),
    hens: zoo?.hens ? zoo.hens.map((h) => ({ x: h.object3d.position.x, z: h.object3d.position.z, cluck: h.cluck || 0, shown: h.object3d.visible !== false })) : [],
    cat: zoo?.cat ? { x: zoo.cat.object3d.position.x, y: zoo.cat.object3d.position.y, z: zoo.cat.object3d.position.z, shown: zoo.cat.object3d.visible !== false } : null,
    trees: treesOf(data), pens: pensOf(stage),
    // (visitors, docs/VISITORS.md) the other walkers' steps: their planted foot (app/src/visitors.js walkers()), quieter than hers
    others: (stage.walkers ? stage.walkers() : []).map((w) => { const b = w.model?.bones || {}; const fp = (side) => (b[`${side}Foot`] ? pt(b[`${side}Foot`].getWorldPosition(new Vector3())) : pt(w.position)); return { key: w.object3d.uuid, plant: w.plant ? { foot: w.plant.foot, hold: !!w.plant.hold } : null, feet: { Left: fp('Left'), Right: fp('Right') } }; }),
    queue: stage.soundQueue ? stage.soundQueue.splice(0) : [], // (one-off sounds the page asks for: the gate's bell)
  };
}
/** Where the birds sing from (owner 20/12): the trees of the home and of the yard (the home's tree items, the yard's tree solids). */
const _trees = new WeakMap();
export function treesOf(data) {
  if (!data) return [];
  if (_trees.has(data)) return _trees.get(data);
  const out = [];
  for (const it of data.items || []) if (/tree/i.test(it.kind || '') && !/treehouse/i.test(it.kind || '')) out.push({ x: it.at[0], z: it.at[1] });
  for (const so of data.solids || []) if (/^yard:tree/.test(so.id || '')) out.push({ x: so.x, z: so.z });
  _trees.set(data, out);
  return out;
}
/** Where the far farm calls come from: the hens' pen, the meadow, the orchard, the pig pen, the pond (the spots that exist). */
function pensOf(stage) {
  const out = []; const pen = stage.data?.pen;
  if (pen) out.push({ x: (pen.x0 + pen.x1) / 2, z: (pen.z0 + pen.z1) / 2, animal: 'hen' });
  const sp = stage.spots || {};
  for (const [k, animal] of [['meadow', 'cow'], ['orchard', 'sheep'], ['pigPen', 'sheep'], ['pond', 'duck']]) if (sp[k]) out.push({ x: sp[k].x, z: sp[k].z, animal });
  return out;
}

/** What her foot meets at (x, z): 'wood' (indoors, the porch, the bridge), 'stone' (a stepping stone), 'snow', 'grass'. */
export function surfaceAt(s, x, z) {
  if (insideBox(s.house, x, z)) return 'wood';
  const p = s.porch; if (p && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return 'wood';
  if (s.bridge && Math.abs(x - s.bridge.x) < 1.1 && Math.abs(z - s.bridge.z) < 2.8) return 'wood';
  if ((s.weather?.cover || 0) > 0.3) return 'snow';
  if ((s.stones || []).some((st) => Math.hypot(st.x - x, st.z - z) < 0.42)) return 'stone';
  return 'grass';
}

/* ── the planner: beds and events ── */
const BIRD_RATE = (h) => 0.05 + 1.1 * smooth(4.8, 6, h) * (1 - smooth(8, 10, h)) + 0.25 * smooth(9, 10, h) * (1 - smooth(16.5, 19, h)) + 0.25 * smooth(16, 17.5, h) * (1 - smooth(18.5, 19.6, h));
const SEASON = {
  birds: { spring: 1.2, summer: 1, autumn: 0.7, winter: AMBIENCE.birdWinter },
  insects: { spring: 0.5, summer: 1, autumn: 0.8, winter: 0.5 },
  frogs: { spring: 1, summer: 0.8, autumn: 0.2, winter: 0 },
};
const bySeason = (k, s) => (s ? SEASON[k][s] : SEASON[k].summer);

/**
 * The planner: step(scene, t, dt) → { beds: { name: { g, m, pan, f } }, events: [{ kind, t, g, pan, m, ... }] }.
 * g is a share of the sound's LEVEL (0..1, the distance in it), m the share heard through a wall (0..1).
 */
/** A visitor's step against hers (docs/VISITORS.md: the same step, quieter). */
export const VISITOR_STEP = 0.45;
export function createPlanner({ rand = Math.random } = {}) {
  const next = {}; // the next time of each random process
  const poisson = (key, rate, t, dt, fn) => { // events at a mean rate (/s) over [t, t + dt)
    if (!(rate > 0)) { next[key] = undefined; return; }
    if (next[key] == null || next[key] < t - 1) next[key] = t + (-Math.log(1 - rand()) / rate);
    while (next[key] < t + dt) { fn(next[key]); next[key] += -Math.log(1 - rand()) / rate; }
  };
  let plantWas = null; let holdWas = false; let footSteps = 0;
  const othersWas = new Map(); // (visitors: each walker's planted foot last frame)
  const hand = { y: null, v: 0, hi: -Infinity, sp: 0, last: null };
  let gust = 0.5; let gustTo = 0.5; let gustAt = 0;
  const meowAt = { t: null };
  const birds = [0, 1, 2, 3].map(() => [rand(), rand(), rand()]); // (three of each kind)
  const tukAt = { t: null };
  // her hum: a short tune on the music's beat (its key the same all day: a gentle middle voice)
  const hum = { on: false, at: 0, q: [], key: HUM_KEYS[Math.floor(rand() * HUM_KEYS.length)], i: 2 };
  // one phrase: 5–8 notes walking up and down the five-note scale, one beat each (now and then two half beats), the
  // last held two beats and coming home; then a breath of one beat
  function phrase() {
    const n = 5 + Math.floor(rand() * 4); const out = []; let i = rand() < 0.6 ? 2 : 3 + Math.floor(rand() * 2);
    for (let k = 0; k < n; k += 1) {
      const last = k === n - 1;
      if (last) i = rand() < 0.7 ? 2 : 4;
      else if (k > 0) { const r = rand(); i = clamp(i + (r < 0.35 ? -1 : r < 0.7 ? 1 : r < 0.85 ? -2 : 2), 0, HUM_LADDER.length - 1); }
      const f = hum.key * 2 ** (HUM_LADDER[i] / 12);
      const half = !last && k < n - 2 && out.length < 7 && rand() < 0.2;
      out.push({ f, b: last ? 2 : half ? 0.5 : 1 });
      if (half) { const j = clamp(i + (rand() < 0.5 ? 1 : -1), 0, HUM_LADDER.length - 1); out.push({ f: hum.key * 2 ** (HUM_LADDER[j] / 12), b: 0.5 }); i = j; k += 1; }
    }
    out.push({ f: 0, b: 1, rest: true });
    return out;
  }

  function step(s, t, dt) {
    const beds = {}; const events = [];
    const w = s.weather; const night = nightOf(s.hour); const day = 1 - night;
    const snow = clamp(Math.max(w.snow * 1.5, w.kind === 'snow' ? 0.6 : 0)); const rain = w.rain; // (falling snow: a soft silence) const rain = w.rain;
    const wet = clamp(rain * 1.4);
    const outM = s.camIn ? 1 : 0; // (the outside heard from inside: through the walls)
    const near = (p, ref = REF) => { if (!p) return { g: 0, m: 0, pan: 0, d: Infinity }; const d = Math.hypot(p.x - s.cam.x, (p.y ?? s.cam.y) - s.cam.y, p.z - s.cam.z); const inside = insideBox(s.house, p.x, p.z); const m = inside !== s.camIn ? 1 : 0; return { g: distanceGain(d, ref) * (m ? WALL : 1), m, pan: panOf(s, p), d }; };

    // the place
    beds.wind = { g: (w.wind ** 1.3) * (0.55 + 0.6 * gust) * (1 - 0.6 * snow) * (s.camIn ? WALL : 1), m: outM, f: 260 + 420 * gust, pan: 0 };
    beds.hush = { g: snow * (s.camIn ? WALL : 1), m: outM, pan: 0 }; // (the snow: a low soft hush)
    beds.insects = { g: night * bySeason('insects', s.season) * (1 - 0.8 * wet) * (1 - 0.4 * snow) * (s.camIn ? WALL : 1), m: outM, pan: 0 }; // (the crickets sing on at night in every season, winter and the first snow too)
    beds.rainLeaves = { g: s.camIn ? 0 : rain, m: 0, pan: 0 };
    beds.rainRoof = { g: s.camIn ? rain : 0, m: 0, pan: 0 };
    beds.room = { g: s.camIn ? 1 : 0, m: 0, pan: 0 };
    const duck = s.beat ? dB(AMBIENCE.duckDb) : 1;
    const pd = near(s.pond, AMBIENCE.pondRef);
    beds.pond = { g: pd.g * (1 - snow) * duck, m: pd.m, pan: pd.pan };
    if (t > gustAt) { gustTo = 0.15 + 0.85 * rand(); gustAt = t + 1.5 + 3 * rand(); }
    gust += (gustTo - gust) * (1 - Math.exp(-dt / 1.8));

    // the birds sing from the trees (owner 20/12 "tắt tiếng chim khi Nana ở trong nhà hoặc gần nhà, chỉ khi đi gần cây cối thì
    // mới nghe"): none while the camera is inside or she is in or near the house (porch too); near trees, by their distance
    const off = s.camIn || (s.nana && (s.nana.in || boxDist(s.house, s.nana.x, s.nana.z) < AMBIENCE.birdHouseM)) || boxDist(s.house, s.cam.x, s.cam.z) < AMBIENCE.birdHouseM;
    const trees = off ? [] : (s.trees || []).map((tr) => ({ tr, g: distanceGain(Math.hypot(tr.x - s.cam.x, 4 - s.cam.y, tr.z - s.cam.z), AMBIENCE.birdRef) })).filter((x) => x.g > 0.01);
    const treeK = Math.min(1, trees.reduce((a, x) => a + x.g, 0));
    poisson('bird', AMBIENCE.birdMul * BIRD_RATE(s.hour) * bySeason('birds', s.season) * (1 - 0.85 * wet) * (1 - snow) * day * treeK, t, dt, (at) => {
      let u = rand() * trees.reduce((a, x) => a + x.g, 0); let pick = trees[0]; for (const x of trees) { u -= x.g; if (u <= 0) { pick = x; break; } }
      const p = { x: pick.tr.x + (rand() - 0.5) * 2, y: 4, z: pick.tr.z + (rand() - 0.5) * 2 };
      const k = s.hour < 9.5 && rand() < 0.22 ? 'coo' : 'bird';
      // which bird (polish-1): the magpie robin sings most at dawn, the sparrows all day; each one of a few birds living
      // round the home, who sing their own phrase again and again (as real ones do)
      const W = s.hour < 9.5 ? [0.42, 0.25, 0.2, 0.13] : [0.18, 0.37, 0.22, 0.23];
      let v = rand(); let song = 0; while (song < 3 && v > W[song]) { v -= W[song]; song += 1; }
      events.push({ kind: k, t: at, dawn: s.hour < 9.5, g: pick.g * duck, m: 0, pan: panOf(s, p), song, seed: birds[song][Math.floor(rand() * birds[song].length)] });
    });
    // a farm animal now and then (by day, fair weather), from its pen, by its distance
    const pens = s.pens || [];
    poisson('farm', pens.length ? AMBIENCE.farmPerMin / 60 * day * (1 - wet) * (1 - snow) : 0, t, dt, (at) => {
      const pen = pens[Math.floor(rand() * pens.length) % pens.length]; const p = { x: pen.x, y: 0.5, z: pen.z };
      const d = Math.hypot(p.x - s.cam.x, p.y - s.cam.y, p.z - s.cam.z);
      events.push({ kind: 'farm', animal: pen.animal, t: at, g: distanceGain(d, AMBIENCE.farmRef) * (s.camIn ? WALL : 1) * duck, m: outM, pan: panOf(s, p), seed: rand() });
    });
    const pond = near(s.pond, 6);
    poisson('frog', 0.9 * night * bySeason('frogs', s.season) * (1 + 0.6 * wet) * (1 - snow) * (pond.g > 0.02 ? 1 : 0), t, dt, (at) => {
      events.push({ kind: 'frog', t: at, g: pond.g * (0.6 + 0.4 * rand()), m: pond.m, pan: clamp(pond.pan + (rand() - 0.5) * 0.4, -1, 1), seed: rand() });
    });
    poisson('drop', rain * 12, t, dt, (at) => events.push({ kind: 'drop', t: at, g: 0.4 + 0.6 * rand(), m: 0, pan: (rand() - 0.5) * 1.4, roof: s.camIn, seed: rand() }));

    // the stove: always a little fire; more while she cooks (the pot steams) or stokes it
    const stove = near(s.stove ? { ...s.stove, y: 0.3 } : null);
    const work = FIRE_WORK.test(s.nana.motion) ? 1.4 : s.steam ? 1 : 0.45;
    beds.fire = { g: stove.g * work, m: stove.m, pan: stove.pan };
    poisson('crackle', stove.g > 0.01 ? 1.8 + 2.5 * work : 0, t, dt, (at) => events.push({ kind: 'crackle', t: at, g: stove.g * Math.min(1, work) * (0.25 + 0.75 * rand() ** 2), m: stove.m, pan: stove.pan, big: rand() < 0.08, seed: rand() }));
    const pot = near(s.stove && s.steam ? { ...s.stove, y: 0.75 } : null);
    beds.boil = { g: pot.g, m: pot.m, pan: pot.pan };
    poisson('bubble', pot.g > 0.01 ? 8 : 0, t, dt, (at) => events.push({ kind: 'bubble', t: at, g: pot.g * (0.3 + 0.7 * rand()), m: pot.m, pan: pot.pan, f: 320 + 420 * rand() }));

    // her hands: water, the broom, the knife
    const hp = near(s.hand);
    const watering = WATER.test(s.nana.motion);
    beds.water = { g: watering ? hp.g : 0, m: hp.m, pan: hp.pan };
    poisson('splash', watering && hp.g > 0.01 ? 3 : 0, t, dt, (at) => events.push({ kind: 'splash', t: at, g: hp.g * (0.4 + 0.6 * rand()), m: hp.m, pan: hp.pan, f: 600 + 900 * rand() }));
    if (hand.y != null && dt > 0) {
      const vy = (s.hand.y - hand.y) / dt; const vx = Math.hypot(s.hand.x - hand.last.x, s.hand.z - hand.last.z) / dt;
      hand.sp += (Math.hypot(vx, vy) - hand.sp) * (1 - Math.exp(-dt / 0.06));
      hand.hi = Math.max(hand.hi, s.hand.y);
      // the knife down on the board: her hand's lowest point of a stroke (going down, then not), a stroke of 1.5 cm or more
      if (KNOCK.test(s.nana.motion) && hand.v < 0 && vy >= 0 && hand.hi - s.hand.y > 0.015) {
        events.push({ kind: 'knock', t, g: hp.g * (0.8 + 0.2 * rand()), m: hp.m, pan: hp.pan, seed: rand() }); hand.hi = s.hand.y;
      }
      hand.v = vy;
    }
    hand.y = s.hand.y; hand.last = { ...s.hand };
    beds.sweep = { g: SWEEP.test(s.nana.motion) ? hp.g * clamp(hand.sp / 0.22) : 0, m: hp.m, pan: hp.pan };

    // her steps: the foot the stage plants (heel down), and the closing step's foot when it comes down
    const pl = s.plant;
    if (pl) {
      let down = null;
      if (plantWas && pl.foot !== plantWas) down = pl.foot; // (the other foot has come down and stands)
      else if (holdWas && !pl.hold) down = pl.foot === 'Left' ? 'Right' : 'Left'; // (a closing step: that foot comes down beside)
      if (down) {
        const f = s.feet[down]; const fp = near({ ...f });
        footSteps += 1;
        events.push({ kind: 'step', t, g: fp.g * (0.75 + 0.25 * rand()) * (holdWas && !pl.hold ? 0.7 : 1), m: fp.m, pan: fp.pan, surface: surfaceAt(s, f.x, f.z), foot: down, wet, seed: rand() });
      }
      plantWas = pl.foot; holdWas = pl.hold;
    } else { plantWas = null; holdWas = false; }
    // the visitors' steps (the same step, quieter: VISITOR_STEP of hers)
    for (const o of s.others || []) {
      const was = othersWas.get(o.key); const pl2 = o.plant;
      if (pl2 && was && pl2.foot !== was) { const f = o.feet[pl2.foot]; const fp = near({ ...f }); events.push({ kind: 'step', t, g: fp.g * VISITOR_STEP * (0.75 + 0.25 * rand()), m: fp.m, pan: fp.pan, surface: surfaceAt(s, f.x, f.z), foot: pl2.foot, wet, seed: rand() }); }
      othersWas.set(o.key, pl2 ? pl2.foot : null);
    }
    for (const q of s.queue || []) { const fp = near(q.at || s.cam); events.push({ ...q, t, g: fp.g * (q.g || 1), m: fp.m, pan: fp.pan }); }

    // the hens: a cluck while they run to the feed; a quiet 'tuk tuk' now and then from the nearest
    for (const h of s.hens) if (h.shown && h.cluck > 0) poisson(`hen${s.hens.indexOf(h)}`, 2.5, t, dt, (at) => { const q = near({ x: h.x, y: 0.3, z: h.z }); events.push({ kind: 'cluck', t: at, g: q.g * (0.6 + 0.4 * rand()), m: q.m, pan: q.pan, seed: rand() }); });
    if (tukAt.t == null) tukAt.t = t + 4 + 10 * rand();
    if (t >= tukAt.t) {
      tukAt.t = t + 7 + 16 * rand();
      const hs = s.hens.filter((h) => h.shown).map((h) => ({ h, q: near({ x: h.x, y: 0.3, z: h.z }) })).sort((a, b) => a.q.d - b.q.d);
      if (hs.length && night < 0.5 && hs[0].q.g > 0.02) events.push({ kind: 'tuk', t, g: hs[0].q.g, m: hs[0].q.m, pan: hs[0].q.pan, n: 2 + Math.floor(rand() * 3), seed: rand() });
    }
    // the cat: a soft meow now and then (4–9 minutes), only where the lens can hear it
    if (meowAt.t == null) meowAt.t = t + 60 + 240 * rand();
    if (t >= meowAt.t) {
      meowAt.t = t + 240 + 300 * rand();
      const q = s.cat?.shown ? near({ ...s.cat, y: (s.cat.y || 0) + 0.25 }) : null;
      if (q && q.g > 0.04) events.push({ kind: 'meow', t, g: q.g * (night > 0.5 ? 0.6 : 1), m: q.m, pan: q.pan, seed: rand() });
    }
    // her hum (docs-hum): while she hums (not walking, not speaking) a short tune on the music's beat; its sound 'mm'
    // with her mouth closed, 'la' as it opens (the stage opens and closes it); quiet, under the music
    let humPlan = null;
    if (s.nana.motion === 'hum' && !s.nana.walking && !s.nana.talking) {
      const beatLen = humBeat(s.beat?.bpm);
      if (!hum.on) { hum.on = true; hum.q = []; hum.at = onBeat(s.beat, t, t + 0.15, beatLen); }
      while (hum.at < t + dt) {
        if (!hum.q.length) { hum.q = phrase(); hum.at = onBeat(s.beat, t, hum.at, beatLen); if (hum.at >= t + dt) break; }
        const n = hum.q.shift(); events.push({ kind: 'humNote', t: hum.at, g: 1, f: n.f, d: n.b * beatLen, rest: !!n.rest });
        hum.at += n.b * beatLen;
      }
      const q = near(s.nana.head || { x: s.nana.x, y: (s.nana.y || 0) + 1.2, z: s.nana.z });
      humPlan = { g: q.g, m: q.m, pan: q.pan, mouth: !!s.nana.mouth };
    } else if (hum.on) { hum.on = false; hum.q = []; humPlan = { g: 0, m: 0, pan: 0, mouth: false }; }
    // the whole: duller in the snow (a soft silence)
    // asleep: no wind, no other bed or event; only the crickets (outside) and the room tone indoors
    if (/^(sleep|nap)/.test(s.nana.motion || '')) { for (const k of Object.keys(beds)) if (k !== 'insects' && k !== 'room') beds[k].g = 0; events.length = 0; hum.on = false; humPlan = null; }
    const soft = 1 - 0.6 * snow;
    return { beds, events, soft, steps: footSteps, hum: humPlan };
  }
  return { step };
}

/** Her hum: the five-note scale (semitones from the key, a fourth below to an octave above) and the keys she hums in. */
export const HUM_LADDER = [-5, -3, 0, 2, 4, 7, 9, 12];
export const HUM_KEYS = [261.63, 277.18, 293.66, 311.13]; // (C4..D#4: a gentle middle voice)
/** One hummed note's length (s) at the music's bpm (the director's bpmOf; none playing: 66), a fast song at half time. */
export function humBeat(bpm) { const b = bpm > 0 ? bpm : 66; return 60 / (b > 110 ? b / 2 : b); }
/** The first beat of the music at or after `at` (s, on the planner's clock, t now); no music: `at` itself. */
export function onBeat(beat, t, at, beatLen) {
  if (!beat) return at;
  const B = 60 / beat.bpm; const step = Math.max(1, Math.round(beatLen / B)); // (half time: every other beat)
  const k = Math.ceil((beat.pos + (at - t) / B - 1e-3) / step) * step;
  return t + (k - beat.pos) * B;
}

/** Left -1 .. right 1 of a point as the lens sees it (a little, never hard to one side). */
export function panOf(s, p) {
  const dx = p.x - s.cam.x; const dz = p.z - s.cam.z; const d = Math.hypot(dx, dz);
  if (d < 0.3) return 0;
  return clamp((dx * s.right.x + dz * s.right.z) / d, -1, 1) * 0.6;
}

/* ── the voices (WebAudio) ── */
function noiseBuffer(ctx, sec, kind, rand) {
  const n = Math.floor(ctx.sampleRate * sec); const b = ctx.createBuffer(1, n, ctx.sampleRate); const d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < n; i += 1) {
    const x = rand() * 2 - 1;
    if (kind === 'white') d[i] = x * 0.5;
    else if (kind === 'pink') { b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852; b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11; b6 = x * 0.115926; }
    else { last = (last + 0.02 * x) / 1.02; d[i] = last * 3.5; }
  }
  // (a loop without a click: the ends faded into each other)
  const f = Math.floor(ctx.sampleRate * 0.05); for (let i = 0; i < f; i += 1) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
  return b;
}
// the insects of a summer night: a few crickets (a short trill of 3–4 pulses every half second or so), made once
function cricketBuffer(ctx, rand) {
  const sec = 6; const sr = ctx.sampleRate; const n = sr * sec; const b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c += 1) {
    const d = b.getChannelData(c);
    for (let k = 0; k < 3; k += 1) {
      const f = 4300 + 600 * rand(); const amp = 0.18 + 0.2 * rand(); const every = 0.45 + 0.4 * rand(); const pulses = 3 + Math.floor(rand() * 2);
      for (let t0 = rand() * every; t0 < sec - 0.2; t0 += every * (0.9 + 0.2 * rand())) {
        for (let p = 0; p < pulses; p += 1) {
          const s0 = Math.floor((t0 + p * 0.033) * sr); const len = Math.floor(0.022 * sr);
          for (let i = 0; i < len && s0 + i < n; i += 1) { const e = Math.sin(Math.PI * i / len); d[s0 + i] += amp * e * e * Math.sin(2 * Math.PI * f * i / sr); }
        }
      }
    }
  }
  return b;
}

export function createVoices(ctx, out, { rand = Math.random } = {}) {
  // the buses: straight, and through a wall (low and dull); then a soft top, the snow's dullness, a limiter, the level
  const soft = ctx.createBiquadFilter(); soft.type = 'highshelf'; soft.frequency.value = 6000; soft.gain.value = -4;
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 11000; top.Q.value = 0.5;
  const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -20; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.25;
  const master = ctx.createGain(); master.gain.value = MASTER;
  const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 45; low.Q.value = 0.6; // (no rumble under the music)
  soft.connect(low).connect(top).connect(limiter).connect(master).connect(out);
  const direct = ctx.createGain(); direct.connect(soft);
  const wall = ctx.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = 700; wall.Q.value = 0.4; wall.connect(soft);
  const N = { white: noiseBuffer(ctx, 2, 'white', rand), pink: noiseBuffer(ctx, 4, 'pink', rand), brown: noiseBuffer(ctx, 4, 'brown', rand) };
  const crickets = cricketBuffer(ctx, rand);

  // an output for one sound: its level, left/right, straight or through the wall
  function outlet(t, g, pan, m) {
    const gn = ctx.createGain(); gn.gain.value = g;
    let node = gn;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); gn.connect(p); node = p; }
    node.connect(m > 0.5 ? wall : direct);
    return gn;
  }
  const filt = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // a short burst of noise through a filter: attack, decay (s)
  function burst(t, { buf = 'white', type = 'bandpass', f = 2000, q = 1, a = 0.002, d = 0.05, g = 1, pan = 0, m = 0, rate = 1 }) {
    const src = ctx.createBufferSource(); src.buffer = N[buf]; src.playbackRate.value = rate;
    const fl = filt(type, f, q); const env = ctx.createGain(); env.gain.value = 0;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + a); env.gain.setTargetAtTime(0, t + a, d / 3);
    src.connect(fl).connect(env).connect(outlet(t, g, pan, m));
    const off = rand() * (N[buf].duration - 0.5); src.start(t, Math.max(0, off)); src.stop(t + a + d * 2 + 0.05);
  }
  // a tone gliding f0 → f1 (→ f2), attack, decay (s)
  function tone(t, { type = 'sine', f0, f1 = f0, f2 = null, dur = 0.1, a = 0.005, g = 1, pan = 0, m = 0, filter = null }) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f2 != null) { o.frequency.linearRampToValueAtTime(f1, t + dur * 0.45); o.frequency.linearRampToValueAtTime(f2, t + dur); } else o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const env = ctx.createGain(); env.gain.value = 0;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + a); env.gain.setTargetAtTime(0, t + Math.max(a, dur * 0.55), dur * 0.22);
    let node = o; if (filter) { const fl = filt(filter[0], filter[1], filter[2] || 1); o.connect(fl); node = fl; }
    node.connect(env).connect(outlet(t, g, pan, m));
    o.start(t); o.stop(t + dur * 1.6 + 0.05);
  }

  // the beds: loops that glide to their level
  function bedNode(make) { const g = ctx.createGain(); g.gain.value = 0; const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; const toWall = ctx.createGain(); toWall.gain.value = 0; const toDirect = ctx.createGain(); toDirect.gain.value = 1; const tail = make(); tail.connect(g); (p ? (g.connect(p), p) : g).connect(toDirect); (p || g).connect(toWall); toDirect.connect(direct); toWall.connect(wall); return { g, p, toWall, toDirect, extra: tail.extra }; }
  const loop = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime, rand() * buf.duration * 0.9); return s; };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i += 1) nodes[i].connect(nodes[i + 1]); const last = nodes[nodes.length - 1]; return last; };
  const beds = {
    wind: bedNode(() => { const bp = filt('bandpass', 400, 0.8); const n = chain(loop(N.pink, 0.8), bp, filt('lowpass', 1400, 0.5)); n.extra = { f: bp.frequency }; return n; }),
    hush: bedNode(() => chain(loop(N.brown), filt('lowpass', 500, 0.5))),
    insects: bedNode(() => chain(loop(crickets), filt('highpass', 2500, 0.7))),
    rainLeaves: bedNode(() => chain(loop(N.pink), filt('highpass', 500, 0.5), filt('lowpass', 7000, 0.5))),
    rainRoof: bedNode(() => chain(loop(N.pink, 0.7), filt('highpass', 120, 0.5), filt('lowpass', 2000, 0.6))),
    room: bedNode(() => chain(loop(N.brown, 0.8), filt('lowpass', 260, 0.5))),
    fire: bedNode(() => chain(loop(N.brown), filt('lowpass', 380, 0.7))),
    boil: bedNode(() => chain(loop(N.white), filt('bandpass', 3800, 0.6))),
    water: bedNode(() => chain(loop(N.white, 0.9), filt('bandpass', 1700, 0.7), filt('lowpass', 5000, 0.5))),
    sweep: bedNode(() => chain(loop(N.pink, 1.2), filt('bandpass', 3200, 1.1))),
    pond: bedNode(() => chain(loop(N.white, 0.8), filt('bandpass', 900, 0.6), filt('lowpass', 2500, 0.5))),
  };
  const BED_LEVEL = { wind: LEVEL.wind, hush: LEVEL.hush, insects: LEVEL.insects, rainLeaves: LEVEL.rainLeaves, rainRoof: LEVEL.rainRoof, room: LEVEL.room, fire: LEVEL.fire, boil: LEVEL.boil, water: LEVEL.water, sweep: LEVEL.sweep, pond: AMBIENCE.pondDb };
  const BED_TAU = { sweep: 0.05, water: 0.25 };

  // her hum (docs-hum): one voice, kept while she hums: a soft glottal tone (a sawtooth with its top rolled off), a
  // slow vibrato that comes in on a held note; two mouths: 'mm' (lips closed: only the low murmur through the nose)
  // and 'la' (open: the formants of an 'a', 800 / 1150 / 2900 Hz, the first coming up from an 'l' as she opens)
  let humV = null; let mouthWas = false;
  function humVoice() {
    if (humV) return humV;
    const src = ctx.createOscillator(); src.type = 'sawtooth'; src.frequency.value = 294;
    const vib = ctx.createOscillator(); vib.frequency.value = 5.3; const vibG = ctx.createGain(); vibG.gain.value = 0; vib.connect(vibG).connect(src.frequency);
    const tilt = filt('lowpass', 2400, 0.5); src.connect(tilt);
    const mm = ctx.createGain(); mm.gain.value = 1; tilt.connect(filt('lowpass', 380, 0.9)).connect(mm);
    const la = ctx.createGain(); la.gain.value = 0;
    const F = [[800, 4, 1], [1150, 6, 0.6], [2900, 8, 0.22]].map(([f, q, g]) => { const b = filt('bandpass', f, q); const k = ctx.createGain(); k.gain.value = g * 2.2; tilt.connect(b).connect(k).connect(la); return b; });
    const note = ctx.createGain(); note.gain.value = 0; mm.connect(note); la.connect(note);
    const bed = bedNode(() => note);
    src.start(); vib.start();
    humV = { ...bed, src, vibG, mm, la, F1: F[0], note };
    return humV;
  }

  // the one-shot sounds
  // (polish-1) a creature's voice: a source gliding along a pitch path (with its overtones), a slow wobble of pitch
  // (vibrato) and of level (a burr), shaped by formants that move (a mouth, a beak, a throat) and a breath of noise
  //   path: [[s, Hz], …] from t;  harm: [[×, level], …];  vib/am: [rate Hz, depth];  formants: [{ f: [[s, Hz], …], q, g }]
  function voice(t, { type = 'sine', path, dur, a = 0.01, rel = null, g = 1, pan = 0, m = 0, harm = [[1, 1]], vib = null, am = null, formants = null, breath = 0 }) {
    const end = t + dur; const env = ctx.createGain(); env.gain.value = 0;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + a); env.gain.setValueAtTime(1, Math.max(t + a, end - (rel ?? dur * 0.3)));
    env.gain.linearRampToValueAtTime(0, end);
    let into = env;
    if (formants) { const sum = ctx.createGain(); sum.gain.value = 1; for (const fm of formants) { const bp = filt('bandpass', fm.f[0][1], fm.q || 4); bp.frequency.setValueAtTime(fm.f[0][1], t); for (const [s1, f] of fm.f.slice(1)) bp.frequency.linearRampToValueAtTime(f, t + s1); const k = ctx.createGain(); k.gain.value = fm.g ?? 1; sum.connect(bp).connect(k).connect(env); } into = sum; }
    let amp = null;
    if (am) { amp = ctx.createGain(); amp.gain.value = 1 - am[1] / 2; const lfo = ctx.createOscillator(); lfo.frequency.value = am[0]; const d = ctx.createGain(); d.gain.value = am[1] / 2; lfo.connect(d).connect(amp.gain); lfo.start(t); lfo.stop(end + 0.05); amp.connect(into); into = amp; }
    let vibG = null;
    if (vib) { const lfo = ctx.createOscillator(); lfo.frequency.value = vib[0]; vibG = ctx.createGain(); vibG.gain.value = vib[1]; lfo.connect(vibG); lfo.start(t); lfo.stop(end + 0.05); }
    for (const [mul, hg] of harm) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(path[0][1] * mul, t);
      for (const [s1, f] of path.slice(1)) o.frequency.linearRampToValueAtTime(f * mul, t + s1);
      if (vibG) { const vm = ctx.createGain(); vm.gain.value = mul; vibG.connect(vm).connect(o.frequency); }
      const hgN = ctx.createGain(); hgN.gain.value = hg; o.connect(hgN).connect(into); o.start(t); o.stop(end + 0.05);
    }
    if (breath > 0) { const src = ctx.createBufferSource(); src.buffer = N.white; const bg = ctx.createGain(); bg.gain.value = breath; src.connect(bg).connect(into); src.start(t, rand() * 1.5); src.stop(end + 0.05); }
    env.connect(outlet(t, g, pan, m));
  }
  const pick = (seed, k) => { const x = Math.sin((seed * 9301 + k * 49297) * 0.0137) * 43758.5453; return x - Math.floor(x); }; // (an individual's own choices, the same each time it sings)
  // the birds (each a real kind, its phrase from its seed with a little variation every time)
  const SONGS = [
    // chích chòe (magpie robin): a clear, varied whistled phrase: 5–9 notes over 1.8–4.4 kHz, slides, a trill, vibrato
    (t, e) => {
      const n = 5 + Math.floor(pick(e.seed, 1) * 5); let at = t;
      for (let k = 0; k < n; k += 1) {
        const f = 1800 + 2600 * pick(e.seed, k + 2); const to = f * (0.75 + 0.6 * pick(e.seed, k + 20)); const d = 0.08 + 0.17 * pick(e.seed, k + 40) * (0.85 + 0.3 * rand());
        if (pick(e.seed, k + 60) < 0.18) { for (let j = 0; j < 5; j += 1) voice(at + j * 0.035, { path: [[0, f * 1.1], [0.025, f]], dur: 0.028, a: 0.003, g: e.g * 0.7, pan: e.pan, m: e.m, harm: [[1, 1], [2, 0.08]] }); at += 0.2; continue; }
        voice(at, { path: [[0, f], [d * 0.6, (f + to) / 2], [d, to]], dur: d, a: 0.012, g: e.g * (0.7 + 0.3 * pick(e.seed, k + 80)), pan: e.pan, m: e.m, harm: [[1, 1], [2, 0.12]], vib: [28 + 10 * pick(e.seed, k), f * 0.012] });
        at += d + 0.03 + 0.09 * pick(e.seed, k + 100);
      }
    },
    // chim sẻ (sparrow): 'chilp chilp': short buzzy chirps, a quick rise and fall with overtones, uneven spacing
    (t, e) => {
      const n = 3 + Math.floor(pick(e.seed, 3) * 4); let at = t;
      for (let k = 0; k < n; k += 1) {
        const f = 3000 + 900 * pick(e.seed, 7) + 250 * (rand() - 0.5); const d = 0.06 + 0.04 * rand();
        voice(at, { type: 'triangle', path: [[0, f * 0.8], [d * 0.35, f * 1.25], [d, f * 0.9]], dur: d, a: 0.004, rel: d * 0.5, g: e.g * (0.75 + 0.25 * rand()), pan: e.pan, m: e.m, harm: [[1, 1], [2, 0.35], [3, 0.12]], am: [90, 0.5] });
        at += d + 0.08 + 0.17 * rand();
      }
    },
    // chào mào (bulbul): a bright liquid 'chéo-chào-mào' of three or four rounded notes, the middle one the highest
    (t, e) => {
      const base = 1700 + 500 * pick(e.seed, 5); const notes = [[1, 0.13], [1.45, 0.16], [1.2, 0.12], [1.32, 0.2]].slice(0, 3 + Math.floor(pick(e.seed, 6) * 2));
      let at = t;
      for (const [r, d] of notes) { const f = base * r; voice(at, { path: [[0, f * 0.9], [d * 0.3, f * 1.05], [d, f * 0.97]], dur: d, a: 0.015, g: e.g, pan: e.pan, m: e.m, harm: [[1, 1], [2, 0.2], [3, 0.06]], vib: [18, f * 0.01] }); at += d + 0.04; }
    },
    // a flock of sparrows bickering in the hedge: many quick chirps, overlapping, from two or three birds
    (t, e) => {
      for (let k = 0; k < 10 + Math.floor(rand() * 8); k += 1) {
        const f = 2800 + 1400 * rand(); const d = 0.04 + 0.04 * rand();
        voice(t + rand() * 1.6, { type: 'triangle', path: [[0, f], [d * 0.4, f * 1.2], [d, f * 0.85]], dur: d, a: 0.003, g: e.g * (0.35 + 0.4 * rand()), pan: Math.max(-1, Math.min(1, e.pan + (rand() - 0.5) * 0.4)), m: e.m, harm: [[1, 1], [2, 0.3]], am: [70, 0.4] });
      }
    },
  ];
  const STEP = {
    // (no low thump: the owner heard 'bụp bụp'; a soft light tap of the sole only)
    wood: (t, g, e) => { burst(t, { buf: 'pink', type: 'bandpass', f: 950, q: 0.7, a: 0.008, d: 0.045, g: g * 1.4, pan: e.pan, m: e.m }); burst(t + 0.012, { buf: 'white', type: 'bandpass', f: 2300, q: 0.8, a: 0.006, d: 0.03, g: g * 0.28, pan: e.pan, m: e.m }); },
    grass: (t, g, e) => { burst(t, { buf: 'white', type: 'bandpass', f: 2600 + 800 * e.seed, q: 0.6, a: 0.012, d: 0.11, g: g * 0.55, pan: e.pan, m: e.m }); burst(t + 0.04, { buf: 'pink', type: 'bandpass', f: 1500, q: 0.8, a: 0.01, d: 0.08, g: g * 0.35, pan: e.pan, m: e.m }); },
    stone: (t, g, e) => { burst(t, { buf: 'white', type: 'bandpass', f: 1300, q: 1.2, a: 0.004, d: 0.03, g: g * 0.8, pan: e.pan, m: e.m }); tone(t, { f0: 420, f1: 300, dur: 0.04, g: g * 0.25, pan: e.pan, m: e.m }); },
    snow: (t, g, e) => { for (let k = 0; k < 7; k += 1) burst(t + k * 0.017 + 0.01 * rand(), { buf: 'white', type: 'bandpass', f: 1500 + 2500 * rand(), q: 1.5, d: 0.012, g: g * 0.45, pan: e.pan, m: e.m }); },
  };
  const ONE = {
    bird: (e) => SONGS[e.song % SONGS.length](e.t, { ...e, g: e.g * dB(LEVEL.bird) * (e.dawn ? dB(-2) : 1) }),
    // cu gáy (spotted dove): a soft breathy 'cúc cu… cù' low in the throat
    coo: (e) => { const g = e.g * dB(LEVEL.coo); const b = 480 + 60 * pick(e.seed, 1); for (const [at, d, r0, r1] of [[0, 0.22, 1, 1.12], [0.34, 0.46, 1.1, 0.98], [1.0, 0.3, 1.02, 0.86]]) voice(e.t + at, { type: 'triangle', path: [[0, b * r0], [d * 0.4, b * (r0 + r1) / 2 * 1.04], [d, b * r1]], dur: d, a: 0.06, rel: d * 0.5, g, pan: e.pan, m: e.m, harm: [[1, 1], [2, 0.15]], formants: [{ f: [[0, 600]], q: 1.2, g: 1 }], breath: 0.25 }); },
    // ếch đồng (a paddy frog): 'ộp ộp': a croak is a fast train of pulses (a low buzz) through the throat's resonance,
    // twice or three times; now and then a small tree frog's 'kéc kéc'
    frog: (e) => {
      const g = e.g * dB(LEVEL.frog) * 3;
      if (pick(e.seed, 9) < 0.25) { for (let k = 0; k < 3; k += 1) voice(e.t + k * 0.13, { type: 'square', path: [[0, 1300], [0.04, 1150]], dur: 0.045, a: 0.003, g: g * 0.5, pan: e.pan, m: e.m, formants: [{ f: [[0, 2200]], q: 5 }] }); return; }
      const f = 95 + 40 * pick(e.seed, 2); const reso = 520 + 260 * pick(e.seed, 4);
      for (let k = 0; k < 2 + Math.floor(pick(e.seed, 5) * 2); k += 1) voice(e.t + k * (0.32 + 0.1 * pick(e.seed, 6)), { type: 'sawtooth', path: [[0, f * 1.15], [0.05, f], [0.17, f * 0.88]], dur: 0.17, a: 0.01, rel: 0.08, g, pan: e.pan, m: e.m, am: [f * 0.5, 0.9], formants: [{ f: [[0, reso], [0.17, reso * 0.85]], q: 6, g: 1.4 }, { f: [[0, reso * 2.3]], q: 5, g: 0.4 }] });
    },
    drop: (e) => { const g = e.g * dB(LEVEL.drop); if (e.roof) burst(e.t, { buf: 'brown', type: 'lowpass', f: 1100, q: 1, a: 0.004, d: 0.045, g, pan: e.pan }); else burst(e.t, { buf: 'white', type: 'bandpass', f: 2500 + 2500 * e.seed, q: 1.4, a: 0.004, d: 0.02, g: g * 0.8, pan: e.pan }); },
    crackle: (e) => { const g = e.g * dB(LEVEL.crackle); burst(e.t, { buf: 'white', type: 'highpass', f: e.big ? 900 : 1500, q: 0.6, a: 0.004, d: e.big ? 0.035 : 0.012, g: e.big ? g * 1.3 : g, pan: e.pan, m: e.m }); },
    bubble: (e) => tone(e.t, { f0: e.f, f1: e.f * 1.7, dur: 0.04, a: 0.005, g: e.g * dB(LEVEL.bubble), pan: e.pan, m: e.m }),
    splash: (e) => { tone(e.t, { f0: e.f, f1: e.f * 1.5, dur: 0.025, a: 0.002, g: e.g * dB(LEVEL.splash), pan: e.pan, m: e.m }); burst(e.t, { buf: 'white', type: 'bandpass', f: 2200, q: 0.8, d: 0.04, g: e.g * dB(LEVEL.splash) * 0.7, pan: e.pan, m: e.m }); },
    knock: (e) => { const g = e.g * dB(LEVEL.knock); tone(e.t, { type: 'triangle', f0: 230, f1: 150, dur: 0.07, a: 0.001, g, pan: e.pan, m: e.m }); burst(e.t, { buf: 'white', type: 'bandpass', f: 2400, q: 1.2, a: 0.0005, d: 0.01, g: g * 0.5, pan: e.pan, m: e.m }); },
    // the gate's bell (a visitor comes in): two bright strikes of a small brass bell, a long ring with its overtones
    bell: (e) => { const g = e.g * dB(LEVEL.bell); for (const [dt, f] of [[0, 1568], [0.22, 1318]]) { tone(e.t + dt, { f0: f, f1: f * 0.998, dur: 1.4, a: 0.002, g, pan: e.pan, m: e.m }); tone(e.t + dt, { f0: f * 2.76, f1: f * 2.75, dur: 0.5, a: 0.002, g: g * 0.35, pan: e.pan, m: e.m }); tone(e.t + dt, { type: 'triangle', f0: f * 5.4, f1: f * 5.3, dur: 0.15, a: 0.001, g: g * 0.15, pan: e.pan, m: e.m }); } },
    step: (e) => { const g = e.g * dB(LEVEL.step); (STEP[e.surface] || STEP.grass)(e.t, g, e); if (e.wet > 0.3 && e.surface === 'grass') burst(e.t + 0.02, { buf: 'white', type: 'bandpass', f: 900, q: 2, d: 0.05, g: g * 0.3 * e.wet, pan: e.pan, m: e.m }); },
    // a hen murmuring: 'tộc tộc': short low throat clucks, the pitch dropping fast, nasal
    tuk: (e) => { const g = e.g * dB(LEVEL.tuk) * 1.4; for (let k = 0; k < e.n; k += 1) { const f = 300 + 60 * rand(); voice(e.t + k * (0.15 + 0.06 * rand()), { type: 'sawtooth', path: [[0, f * 1.3], [0.03, f], [0.07, f * 0.85]], dur: 0.07, a: 0.004, g, pan: e.pan, m: e.m, formants: [{ f: [[0, 900]], q: 3 }, { f: [[0, 2300]], q: 5, g: 0.4 }], breath: 0.15 }); } },
    // a hen excited at the feed: 'cục cục… cục tác': quick clucks then a longer rough rising call
    cluck: (e) => {
      const g = e.g * dB(LEVEL.cluck); const f = 360 + 80 * pick(e.seed, 1);
      if (pick(e.seed, 2) < 0.6) { for (let k = 0; k < 3; k += 1) voice(e.t + k * 0.12, { type: 'sawtooth', path: [[0, f * 1.4], [0.03, f * 1.1], [0.07, f]], dur: 0.07, a: 0.004, g: g * 0.8, pan: e.pan, m: e.m, formants: [{ f: [[0, 1000]], q: 3 }, { f: [[0, 2500]], q: 5, g: 0.45 }] }); return; }
      voice(e.t, { type: 'sawtooth', path: [[0, f], [0.05, f * 1.05]], dur: 0.08, a: 0.004, g: g * 0.8, pan: e.pan, m: e.m, formants: [{ f: [[0, 950]], q: 3 }] });
      voice(e.t + 0.14, { type: 'sawtooth', path: [[0, f * 1.3], [0.12, f * 2], [0.32, f * 1.6]], dur: 0.32, a: 0.02, g, pan: e.pan, m: e.m, am: [32, 0.5], formants: [{ f: [[0, 800], [0.15, 1300], [0.32, 1100]], q: 3 }, { f: [[0, 2600]], q: 5, g: 0.5 }], breath: 0.1 });
    },
    // the cat: a soft 'mi-ao': the mouth opening (i → a → o: its two formants move), the pitch up then down, a little
    // vibrato and breath
    // one note of her hum: the pitch glides to it, a soft new start (a little dip between notes), the vibrato on a held
    // note; a rest: a breath (silent)
    humNote: (e) => {
      const h = humVoice(); const t = e.t;
      if (e.rest) { h.note.gain.setTargetAtTime(0, t, 0.06); h.vibG.gain.setTargetAtTime(0, t, 0.05); return; }
      h.src.frequency.setTargetAtTime(e.f, t, 0.03);
      h.note.gain.setTargetAtTime(0.55, Math.max(0, t - 0.05), 0.015); h.note.gain.setTargetAtTime(1, t, 0.035);
      h.vibG.gain.setTargetAtTime(0, t, 0.02); if (e.d > 0.45) h.vibG.gain.setTargetAtTime(e.f * 0.012, t + 0.3, 0.15);
    },
    // far-off farm animals (gentle): hen cluck-cluck, a cow's low 'moo', a sheep's 'meh', a duck's 'quack quack'
    farm: (e) => {
      const g = e.g * dB(AMBIENCE.farmDb); const j = pick(e.seed, 1);
      if (e.animal === 'cow') { const f = 105 + 20 * j; voice(e.t, { type: 'sawtooth', path: [[0, f], [0.5, f * 1.15], [1.3, f * 0.9]], dur: 1.3, a: 0.2, rel: 0.6, g: g * 1.6, pan: e.pan, m: e.m, vib: [5, f * 0.02], formants: [{ f: [[0, 400], [0.6, 600], [1.3, 380]], q: 3 }, { f: [[0, 900]], q: 4, g: 0.4 }], breath: 0.05 }); }
      else if (e.animal === 'sheep') { const f = 330 + 60 * j; voice(e.t, { type: 'sawtooth', path: [[0, f], [0.5, f * 0.95]], dur: 0.55, a: 0.03, rel: 0.2, g, pan: e.pan, m: e.m, am: [38, 0.8], formants: [{ f: [[0, 800], [0.5, 1100]], q: 4 }, { f: [[0, 1800]], q: 5, g: 0.4 }] }); }
      else if (e.animal === 'duck') { for (let k = 0; k < 2 + Math.floor(j * 2); k += 1) voice(e.t + k * 0.25, { type: 'sawtooth', path: [[0, 520], [0.1, 430]], dur: 0.14, a: 0.01, g: g * 0.9, pan: e.pan, m: e.m, formants: [{ f: [[0, 1100]], q: 3 }, { f: [[0, 2200]], q: 4, g: 0.4 }], breath: 0.2 }); }
      else { const f = 380 + 60 * j; for (let k = 0; k < 3; k += 1) voice(e.t + k * 0.13, { type: 'sawtooth', path: [[0, f * 1.4], [0.03, f * 1.1], [0.07, f]], dur: 0.07, a: 0.004, g: g * 0.9, pan: e.pan, m: e.m, formants: [{ f: [[0, 1000]], q: 3 }, { f: [[0, 2500]], q: 5, g: 0.45 }] }); }
    },
    meow: (e) => {
      const g = e.g * dB(LEVEL.meow); const f = 560 + 120 * pick(e.seed, 1); const d = 0.65 + 0.3 * pick(e.seed, 2);
      voice(e.t, { type: 'sawtooth', path: [[0, f], [d * 0.35, f * 1.3], [d, f * 0.82]], dur: d, a: 0.06, rel: d * 0.4, g, pan: e.pan, m: e.m, vib: [6, f * 0.02], breath: 0.12,
        formants: [{ f: [[0, 450], [d * 0.4, 850], [d, 650]], q: 3, g: 1.1 }, { f: [[0, 2300], [d * 0.4, 1500], [d, 1000]], q: 4, g: 0.7 }] });
    },
  };

  function apply(plan, t) {
    for (const [k, b] of Object.entries(plan.beds)) {
      const v = beds[k]; if (!v) continue;
      const g = clamp(b.g) * dB(BED_LEVEL[k]); const tau = BED_TAU[k] || 0.6;
      v.g.gain.setTargetAtTime(g, t, tau);
      v.toWall.gain.setTargetAtTime(b.m || 0, t, 0.3); v.toDirect.gain.setTargetAtTime(1 - (b.m || 0), t, 0.3);
      if (v.p) v.p.pan.setTargetAtTime(clamp(b.pan || 0, -1, 1), t, 0.3);
      if (v.extra?.f && b.f) v.extra.f.setTargetAtTime(b.f, t, 0.8);
    }
    if (plan.hum && (humV || plan.hum.g > 0.003)) { // her hum: its level by her distance, the mouth's sound by her mouth
      const h = humVoice(); const hp = plan.hum;
      h.g.gain.setTargetAtTime(clamp(hp.g) * dB(LEVEL.hum), t, 0.08);
      h.toWall.gain.setTargetAtTime(hp.m || 0, t, 0.3); h.toDirect.gain.setTargetAtTime(1 - (hp.m || 0), t, 0.3); if (h.p) h.p.pan.setTargetAtTime(clamp(hp.pan || 0, -1, 1), t, 0.3);
      if (hp.mouth && !mouthWas) { h.F1.frequency.setValueAtTime(380, t); h.F1.frequency.linearRampToValueAtTime(800, t + 0.08); } // ('l' → 'a')
      h.mm.gain.setTargetAtTime(hp.mouth ? 0.35 : 1, t, 0.03); h.la.gain.setTargetAtTime(hp.mouth ? 1 : 0, t, 0.03);
      mouthWas = hp.mouth;
      if (hp.g <= 0) h.note.gain.setTargetAtTime(0, t, 0.08);
    }
    for (const e of plan.events) if (e.g > 0.003 && ONE[e.kind]) ONE[e.kind]({ ...e, g: Math.min(1, e.g), t: Math.max(t, e.t) });
    top.frequency.setTargetAtTime(2500 + 8500 * clamp(plan.soft ?? 1), t, 2);
  }
  return { apply, master, beds };
}

/** ?sound=0 turns the sound off (anything else: on). */
/** Never played on the page (owner 21/12: "khó nghe lắm, nên bỏ ra đi"): the sounds made from noise: the stove, the broom,
 *  chopping (the pumpkin), rinsing and watering, splashes, the pond.
 *  The footsteps stay. To bring one back, use a real recording (CC0), not noise. */
export const OFF_SOUNDS = new Set(['fire', 'crackle', 'boil', 'bubble', 'sweep', 'knock', 'water', 'splash', 'pond']);
export const soundWanted = (search) => new URLSearchParams(search || '').get('sound') !== '0';

/** The page's glue: an AudioContext of its own (started at once on the stream, else at the first touch). */
/** What the game's sound already does (ambience by hour and weather, the animals): off here. */
const GAME_HAS_BEDS = ['wind', 'hush', 'insects', 'rainLeaves', 'rainRoof']; // (pond: ours)
const GAME_HAS_EVENTS = new Set(['frog', 'drop', 'cluck', 'tuk', 'meow']); // (birds: ours too, denser by day)
export function startSound({ stage, camera, beat = null, search = (typeof location !== 'undefined' ? location.search : '') } = {}) {
  if (!soundWanted(search) || typeof AudioContext === 'undefined') return null;
  const ctx = new AudioContext({ latencyHint: 'playback' });
  const voices = createVoices(ctx, ctx.destination);
  const planner = createPlanner();
  const wake = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  wake(); for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, wake, { passive: true });
  const AHEAD = 0.03;
  return {
    ctx, planner, voices,
    update(dt) {
      if (ctx.state !== 'running') return;
      try {
        const plan = planner.step(sense(stage, camera, { beat: beat?.() }), ctx.currentTime + AHEAD, dt);
        // the game's own sound (audio/sound.js) has the place's ambience and the animals: only what it lacks stays here
        for (const k of [...GAME_HAS_BEDS, ...OFF_SOUNDS]) delete plan.beds[k];
        plan.events = plan.events.filter((e) => !GAME_HAS_EVENTS.has(e.kind) && !OFF_SOUNDS.has(e.kind));
        voices.apply(plan, ctx.currentTime + AHEAD);
      } catch (e) { console.warn('[sound]', e.message); }
    },
  };
}
