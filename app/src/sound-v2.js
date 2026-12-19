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

/** Each sound's own level (dB, at full: the voice's peak before the bed's level and the distance). */
export const LEVEL = {
  bird: -24, coo: -27, insects: -28, frog: -28, wind: -27, hush: -38, rainLeaves: -19, rainRoof: -18, drop: -26, room: -50,
  fire: -31, crackle: -23, boil: -33, bubble: -27, water: -23, splash: -25, sweep: -26, knock: -15, step: -22,
  tuk: -27, cluck: -22, meow: -27,
};
/** The whole bed's level after the voices (measured: docs/APP-SOUND-NOP.md, -24..-30 LUFS at the usual distance). */
export const MASTER = dB(0);

/* ── the scene ── */
const WATER = /^(rinse|wash_dishes|water|water_dipper)$/; // (her clip: water runs while she does it)
const SWEEP = /^(sweep|sweep_small)$/;
const KNOCK = /^(chop|chop_board)$/;
const FIRE_WORK = /^(stoke_fire|blow_fire)$/;
const nightOf = (h) => smooth(19.5, 21, h) + 1 - smooth(4, 5.5, h); // (1 at night, 0 by day)
const insideBox = (h, x, z) => !!h && x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;
const _v = new Vector3(); const _w = new Vector3();
const pt = (v) => ({ x: v.x, y: v.y, z: v.z });
const itemAt = (data, kind) => { const i = (data?.items || []).find((it) => it.kind === kind); return i ? { x: i.at[0], y: 0.6, z: i.at[1] } : null; };

/** What the sound needs to know now (plain numbers; read once a frame). */
export function sense(stage, camera) {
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
    nana: { x: hip.x, y: n.position.y, z: hip.z, in: insideBox(house, hip.x, hip.z), motion: n.motion || '', walking: !!n.walk },
    plant: n.plant ? { foot: n.plant.foot, hold: !!n.plant.hold } : null, feet: { Left: foot('Left'), Right: foot('Right') },
    hand: bonePt('RightHand'), steam: !!stage.states?.steam,
    stove: itemAt(data, 'cookstove'), basin: itemAt(data, 'basin'), pond: itemAt(data, 'pond'),
    stones: (data.items || []).filter((i) => i.kind === 'stepStone').map((i) => ({ x: i.at[0], z: i.at[1] })),
    bridge: itemAt(data, 'plankBridge'),
    hens: zoo?.hens ? zoo.hens.map((h) => ({ x: h.object3d.position.x, z: h.object3d.position.z, cluck: h.cluck || 0, shown: h.object3d.visible !== false })) : [],
    cat: zoo?.cat ? { x: zoo.cat.object3d.position.x, y: zoo.cat.object3d.position.y, z: zoo.cat.object3d.position.z, shown: zoo.cat.object3d.visible !== false } : null,
  };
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
  birds: { spring: 1.2, summer: 1, autumn: 0.7, winter: 0.3 },
  insects: { spring: 0.5, summer: 1, autumn: 0.8, winter: 0 },
  frogs: { spring: 1, summer: 0.8, autumn: 0.2, winter: 0 },
};
const bySeason = (k, s) => (s ? SEASON[k][s] : SEASON[k].summer);

/**
 * The planner: step(scene, t, dt) → { beds: { name: { g, m, pan, f } }, events: [{ kind, t, g, pan, m, ... }] }.
 * g is a share of the sound's LEVEL (0..1, the distance in it), m the share heard through a wall (0..1).
 */
export function createPlanner({ rand = Math.random } = {}) {
  const next = {}; // the next time of each random process
  const poisson = (key, rate, t, dt, fn) => { // events at a mean rate (/s) over [t, t + dt)
    if (!(rate > 0)) { next[key] = undefined; return; }
    if (next[key] == null || next[key] < t - 1) next[key] = t + (-Math.log(1 - rand()) / rate);
    while (next[key] < t + dt) { fn(next[key]); next[key] += -Math.log(1 - rand()) / rate; }
  };
  let plantWas = null; let holdWas = false; let footSteps = 0;
  const hand = { y: null, v: 0, hi: -Infinity, sp: 0, last: null };
  let gust = 0.5; let gustTo = 0.5; let gustAt = 0;
  const meowAt = { t: null };
  const tukAt = { t: null };

  function step(s, t, dt) {
    const beds = {}; const events = [];
    const w = s.weather; const night = nightOf(s.hour); const day = 1 - night;
    const snow = clamp(Math.max(w.snow * 1.5, w.kind === 'snow' ? 0.6 : 0)); const rain = w.rain; // (falling snow: a soft silence) const rain = w.rain;
    const wet = clamp(rain * 1.4);
    const outM = s.camIn ? 1 : 0; // (the outside heard from inside: through the walls)
    const near = (p, ref = REF) => { if (!p) return { g: 0, m: 0, pan: 0, d: Infinity }; const d = Math.hypot(p.x - s.cam.x, (p.y ?? s.cam.y) - s.cam.y, p.z - s.cam.z); const inside = insideBox(s.house, p.x, p.z); const m = inside !== s.camIn ? 1 : 0; return { g: distanceGain(d, ref) * (m ? WALL : 1), m, pan: panOf(s, p), d }; };

    // the place
    beds.wind = { g: (0.12 + 0.88 * w.wind ** 1.3) * (0.55 + 0.6 * gust) * (1 - 0.6 * snow) * (s.camIn ? WALL : 1), m: outM, f: 260 + 420 * gust, pan: 0 };
    beds.hush = { g: snow * (s.camIn ? WALL : 1), m: outM, pan: 0 }; // (the snow: a low soft hush)
    beds.insects = { g: night * bySeason('insects', s.season) * (1 - 0.8 * wet) * (1 - snow) * (s.camIn ? WALL : 1), m: outM, pan: 0 };
    beds.rainLeaves = { g: s.camIn ? 0 : rain, m: 0, pan: 0 };
    beds.rainRoof = { g: s.camIn ? rain : 0, m: 0, pan: 0 };
    beds.room = { g: s.camIn ? 1 : 0, m: 0, pan: 0 };
    if (t > gustAt) { gustTo = 0.15 + 0.85 * rand(); gustAt = t + 1.5 + 3 * rand(); }
    gust += (gustTo - gust) * (1 - Math.exp(-dt / 1.8));

    poisson('bird', BIRD_RATE(s.hour) * bySeason('birds', s.season) * (1 - 0.85 * wet) * (1 - snow) * day, t, dt, (at) => {
      const a = rand() * Math.PI * 2; const d = 5 + 20 * rand(); const p = { x: s.cam.x + Math.cos(a) * d, y: 4, z: s.cam.z + Math.sin(a) * d };
      const k = s.hour < 9.5 && rand() < 0.22 ? 'coo' : 'bird';
      events.push({ kind: k, t: at, g: distanceGain(d, 6) * (s.camIn ? WALL : 1), m: outM, pan: panOf(s, p), song: Math.floor(rand() * 4), seed: rand() });
    });
    const pond = near(s.pond, 6);
    poisson('frog', 0.9 * night * bySeason('frogs', s.season) * (1 + 0.6 * wet) * (1 - snow) * (pond.g > 0.02 ? 1 : 0), t, dt, (at) => {
      events.push({ kind: 'frog', t: at, g: pond.g * (0.6 + 0.4 * rand()), m: pond.m, pan: clamp(pond.pan + (rand() - 0.5) * 0.4, -1, 1), seed: rand() });
    });
    poisson('drop', rain * 16, t, dt, (at) => events.push({ kind: 'drop', t: at, g: 0.4 + 0.6 * rand(), m: 0, pan: (rand() - 0.5) * 1.4, roof: s.camIn, seed: rand() }));

    // the stove: always a little fire; more while she cooks (the pot steams) or stokes it
    const stove = near(s.stove ? { ...s.stove, y: 0.3 } : null);
    const work = FIRE_WORK.test(s.nana.motion) ? 1.4 : s.steam ? 1 : 0.45;
    beds.fire = { g: stove.g * work, m: stove.m, pan: stove.pan };
    poisson('crackle', stove.g > 0.01 ? 2.5 + 4 * work : 0, t, dt, (at) => events.push({ kind: 'crackle', t: at, g: stove.g * Math.min(1, work) * (0.25 + 0.75 * rand() ** 2), m: stove.m, pan: stove.pan, big: rand() < 0.08, seed: rand() }));
    const pot = near(s.stove && s.steam ? { ...s.stove, y: 0.75 } : null);
    beds.boil = { g: pot.g, m: pot.m, pan: pot.pan };
    poisson('bubble', pot.g > 0.01 ? 11 : 0, t, dt, (at) => events.push({ kind: 'bubble', t: at, g: pot.g * (0.3 + 0.7 * rand()), m: pot.m, pan: pot.pan, f: 320 + 420 * rand() }));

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
    // the whole: duller in the snow (a soft silence)
    const soft = 1 - 0.6 * snow;
    return { beds, events, soft, steps: footSteps };
  }
  return { step };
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
  };
  const BED_LEVEL = { wind: LEVEL.wind, hush: LEVEL.hush, insects: LEVEL.insects, rainLeaves: LEVEL.rainLeaves, rainRoof: LEVEL.rainRoof, room: LEVEL.room, fire: LEVEL.fire, boil: LEVEL.boil, water: LEVEL.water, sweep: LEVEL.sweep };
  const BED_TAU = { sweep: 0.05, water: 0.25 };

  // the one-shot sounds
  const SONGS = [
    (t, e) => { for (let k = 0; k < 2 + (e.seed * 3 | 0); k += 1) { tone(t + k * 0.24, { f0: 5200, f1: 4700, dur: 0.07, g: e.g, pan: e.pan, m: e.m }); tone(t + k * 0.24 + 0.09, { f0: 3900, f1: 3600, dur: 0.06, g: e.g * 0.8, pan: e.pan, m: e.m }); } }, // tee-chu tee-chu
    (t, e) => { const n = 6 + (e.seed * 6 | 0); for (let k = 0; k < n; k += 1) { const f = 2600 + 2400 * rand(); tone(t + k * 0.075, { f0: f, f1: f * (0.85 + 0.3 * rand()), dur: 0.05, g: e.g * (0.6 + 0.4 * rand()), pan: e.pan, m: e.m }); } }, // a warble
    (t, e) => { for (let k = 0; k < 3; k += 1) tone(t + k * 0.11, { f0: 3000, f1: 4800, dur: 0.035, g: e.g, pan: e.pan, m: e.m }); }, // chirps
    (t, e) => { tone(t, { f0: 4200, f1: 2600, dur: 0.35, g: e.g * 0.8, pan: e.pan, m: e.m }); tone(t + 0.42, { f0: 4300, f1: 2500, dur: 0.3, g: e.g * 0.6, pan: e.pan, m: e.m }); }, // a falling whistle
  ];
  const STEP = {
    wood: (t, g, e) => { tone(t, { f0: 150, f1: 95, dur: 0.08, g: g * 0.5, pan: e.pan, m: e.m }); burst(t, { buf: 'pink', type: 'bandpass', f: 520, q: 0.9, a: 0.003, d: 0.05, g: g * 1.2, pan: e.pan, m: e.m }); if (e.seed < 0.08) tone(t + 0.03, { type: 'sawtooth', f0: 290, f1: 330, dur: 0.18, g: g * 0.08, pan: e.pan, m: e.m, filter: ['bandpass', 900, 6] }); },
    grass: (t, g, e) => { burst(t, { buf: 'white', type: 'bandpass', f: 2600 + 800 * e.seed, q: 0.6, a: 0.012, d: 0.11, g: g * 0.55, pan: e.pan, m: e.m }); burst(t + 0.04, { buf: 'pink', type: 'bandpass', f: 1500, q: 0.8, a: 0.01, d: 0.08, g: g * 0.35, pan: e.pan, m: e.m }); },
    stone: (t, g, e) => { burst(t, { buf: 'white', type: 'bandpass', f: 1300, q: 1.2, d: 0.025, g: g * 0.8, pan: e.pan, m: e.m }); tone(t, { f0: 420, f1: 300, dur: 0.04, g: g * 0.25, pan: e.pan, m: e.m }); },
    snow: (t, g, e) => { for (let k = 0; k < 7; k += 1) burst(t + k * 0.017 + 0.01 * rand(), { buf: 'white', type: 'bandpass', f: 1500 + 2500 * rand(), q: 1.5, d: 0.012, g: g * 0.45, pan: e.pan, m: e.m }); },
  };
  const ONE = {
    bird: (e) => SONGS[e.song % SONGS.length](e.t, { ...e, g: e.g * dB(LEVEL.bird) }),
    coo: (e) => { const g = e.g * dB(LEVEL.coo); tone(e.t, { f0: 540, f1: 620, f2: 560, dur: 0.32, a: 0.05, g, pan: e.pan, m: e.m }); tone(e.t + 0.45, { f0: 600, f1: 650, f2: 520, dur: 0.6, a: 0.08, g, pan: e.pan, m: e.m }); tone(e.t + 1.15, { f0: 560, f1: 600, f2: 500, dur: 0.38, a: 0.05, g: g * 0.8, pan: e.pan, m: e.m }); },
    frog: (e) => { const g = e.g * dB(LEVEL.frog); const f = 210 + 120 * e.seed; for (let k = 0; k < 2 + (e.seed * 2 | 0); k += 1) tone(e.t + k * 0.1, { type: 'sawtooth', f0: f, f1: f * 0.92, dur: 0.06, a: 0.008, g, pan: e.pan, m: e.m, filter: ['bandpass', 800 + 500 * e.seed, 3] }); },
    drop: (e) => { const g = e.g * dB(LEVEL.drop); if (e.roof) burst(e.t, { buf: 'brown', type: 'lowpass', f: 1100, q: 1, d: 0.04, g, pan: e.pan }); else burst(e.t, { buf: 'white', type: 'bandpass', f: 2500 + 2500 * e.seed, q: 1.4, d: 0.015, g: g * 0.8, pan: e.pan }); },
    crackle: (e) => { const g = e.g * dB(LEVEL.crackle); burst(e.t, { buf: 'white', type: 'highpass', f: e.big ? 900 : 1800, q: 0.7, a: 0.0008, d: e.big ? 0.03 : 0.008, g: e.big ? g * 1.3 : g, pan: e.pan, m: e.m }); },
    bubble: (e) => tone(e.t, { f0: e.f, f1: e.f * 1.7, dur: 0.03, a: 0.002, g: e.g * dB(LEVEL.bubble), pan: e.pan, m: e.m }),
    splash: (e) => { tone(e.t, { f0: e.f, f1: e.f * 1.5, dur: 0.025, a: 0.002, g: e.g * dB(LEVEL.splash), pan: e.pan, m: e.m }); burst(e.t, { buf: 'white', type: 'bandpass', f: 2200, q: 0.8, d: 0.04, g: e.g * dB(LEVEL.splash) * 0.7, pan: e.pan, m: e.m }); },
    knock: (e) => { const g = e.g * dB(LEVEL.knock); tone(e.t, { type: 'triangle', f0: 230, f1: 150, dur: 0.07, a: 0.001, g, pan: e.pan, m: e.m }); burst(e.t, { buf: 'white', type: 'bandpass', f: 2400, q: 1.2, a: 0.0005, d: 0.01, g: g * 0.5, pan: e.pan, m: e.m }); },
    step: (e) => { const g = e.g * dB(LEVEL.step); (STEP[e.surface] || STEP.grass)(e.t, g, e); if (e.wet > 0.3 && e.surface === 'grass') burst(e.t + 0.02, { buf: 'white', type: 'bandpass', f: 900, q: 2, d: 0.05, g: g * 0.3 * e.wet, pan: e.pan, m: e.m }); },
    tuk: (e) => { const g = e.g * dB(LEVEL.tuk); for (let k = 0; k < e.n; k += 1) tone(e.t + k * 0.16 + 0.03 * rand(), { type: 'sawtooth', f0: 420, f1: 380, dur: 0.06, a: 0.006, g, pan: e.pan, m: e.m, filter: ['bandpass', 950, 4] }); },
    cluck: (e) => tone(e.t, { type: 'sawtooth', f0: 450, f1: 760, f2: 600, dur: 0.22, a: 0.01, g: e.g * dB(LEVEL.cluck), pan: e.pan, m: e.m, filter: ['bandpass', 1150, 3] }),
    meow: (e) => { const g = e.g * dB(LEVEL.meow); for (const [f, q, k] of [[850, 2.5, 1], [2100, 4, 0.5]]) tone(e.t, { type: 'sawtooth', f0: 520, f1: 780, f2: 600, dur: 0.7, a: 0.08, g: g * k, pan: e.pan, m: e.m, filter: ['bandpass', f, q] }); },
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
    for (const e of plan.events) if (e.g > 0.003 && ONE[e.kind]) ONE[e.kind]({ ...e, g: Math.min(1, e.g), t: Math.max(t, e.t) });
    top.frequency.setTargetAtTime(2500 + 8500 * clamp(plan.soft ?? 1), t, 2);
  }
  return { apply, master, beds };
}

/** ?sound=0 turns the sound off (anything else: on). */
export const soundWanted = (search) => new URLSearchParams(search || '').get('sound') !== '0';

/** The page's glue: an AudioContext of its own (started at once on the stream, else at the first touch). */
export function startSound({ stage, camera, search = (typeof location !== 'undefined' ? location.search : '') } = {}) {
  if (!soundWanted(search) || typeof AudioContext === 'undefined') return null;
  const ctx = new AudioContext({ latencyHint: 'playback' });
  const voices = createVoices(ctx, ctx.destination);
  const planner = createPlanner();
  const wake = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  wake(); for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, wake, { passive: true });
  const AHEAD = 0.03;
  return {
    ctx, planner, voices,
    update(dt) { if (ctx.state !== 'running') return; try { voices.apply(planner.step(sense(stage, camera), ctx.currentTime + AHEAD, dt), ctx.currentTime + AHEAD); } catch (e) { console.warn('[sound]', e.message); } },
  };
}
