/**
 * A song's script on the page (stage/src/song/script.js laid it on the song's times): the pets' moments, the yard's animals that stand for the lens, the word effects, her
 * stamps (mud and boot prints), the thing in her hand, the few things a story cannot do without (THINGS). Everything by the song's clock, each once; end() gives all of it back.
 *   const acts = createActs({ plan, perf, fx, nana, audience, yard (startYardAnimals), groundAt, place, camera, sun })   acts.tick(t)   acts.who(): whom the lens may look at   acts.end()
 */
import { Group, Mesh, Vector3 } from 'three';
import { GESTURE } from '../../../stage/src/nana/sing-clips.js';
import { bake } from '../../../stage/src/nana/model.js';
import { FZ } from '../../../stage/src/nana/faces.js';
import { SCALE } from '../../../stage/src/nana/rig.js';
import { KIND } from './fx.js';

const TALL = { cow: 0.75, sheep: 0.6, pig: 0.45, duck: 0.25, chicken: 0.3 }; const TOP = { cow: 1.45, sheep: 1.15, pig: 0.95, duck: 0.65, chicken: 0.65, cat: 0.62, dog: 0.68, her: 1.62 };
/* The birds come to her (no lens for one far away in its pond): beside her for as long as the cue says (`duck: 30`), there and gone in a puff of feathers, on the beat, a jump on their word; [x, z] m from her, scale. */
const BESIDE = { duck: { k: 1.08, at: [[0.72, 0.28], [-0.72, 0.28]] }, chicken: { k: 1.12, at: [[0.7, 0.42]] } };
/* The things (metres, but the hat: the cow's own units; the crumbs: her face's). An effect brings one: { kind: 'sparkle', thing: 'pot' }; again: it stays; `as`: how it is now (pot: 'empty', bread: 'gone'); off: true. */
const PAINT = { iron: 0x4a4650, ironDark: 0x35323b, broth: 0xc9782e, carrot: 0xd9682a, leek: 0x6f9c48, spud: 0xd2b264, log: 0x6b4426, fire: 0xf08a2c, core: 0xffc95a, straw: 0xcfa954, strawDark: 0xa9823a, red: 0xc23b3b, wood: 0x9a6a3a, woodDark: 0x74502c, crust: 0xb8722f, crumb: 0xe0ab5c, cloth: 0xc9d3dc, blue: 0x5f86c4 };
const wall = (w, h, t, c, y) => [[w, h, t, c, 0, y, w / 2 - t / 2], [w, h, t, c, 0, y, -w / 2 + t / 2], [t, h, w - 2 * t, c, w / 2 - t / 2, y, 0], [t, h, w - 2 * t, c, -w / 2 + t / 2, y, 0]];
const THINGS = {
  pot: { z: 0.62, stand: [...wall(0.6, 0.28, 0.05, 'iron', 0.28), ...wall(0.66, 0.05, 0.07, 'ironDark', 0.43), [0.5, 0.05, 0.5, 'ironDark', 0, 0.16, 0], [0.09, 0.05, 0.16, 'ironDark', 0.36, 0.35, 0], [0.09, 0.05, 0.16, 'ironDark', -0.36, 0.35, 0],
    [0.5, 0.07, 0.08, 'log', 0, 0.04, 0.08, [0, 0.5, 0]], [0.5, 0.07, 0.08, 'log', 0, 0.045, -0.02, [0, -0.6, 0]], [0.12, 0.12, 0.1, 'fire', 0.1, 0.09, 0.14, [0, 0.4, 0.2]], [0.12, 0.13, 0.1, 'fire', -0.1, 0.09, 0.13, [0, -0.3, -0.2]], [0.08, 0.09, 0.06, 'core', 0, 0.08, 0.2]],
  full: [[0.5, 0.03, 0.5, 'broth', 0, 0.39, 0], [0.1, 0.05, 0.08, 'carrot', 0.12, 0.41, 0.1, [0, 0.6, 0.1]], [0.09, 0.05, 0.08, 'carrot', -0.14, 0.41, -0.06, [0, 1.2, 0]], [0.1, 0.06, 0.1, 'spud', -0.05, 0.41, 0.15, [0, 0.3, 0]], [0.09, 0.05, 0.1, 'spud', 0.13, 0.41, -0.12], [0.05, 0.05, 0.11, 'leek', -0.16, 0.41, 0.1, [0, 0.9, 0]], [0.05, 0.05, 0.1, 'leek', 0.02, 0.41, -0.03, [0, 2, 0]]] },
  bread: { x: 0.74, z: 0.34, stand: [...wall(0.4, 0.34, 0.04, 'wood', 0.18), [0.48, 0.05, 0.42, 'woodDark', 0, 0.37, 0], [0.3, 0.012, 0.44, 'cloth', 0, 0.4, 0]],
    full: [[0.32, 0.13, 0.19, 'crust', 0, 0.475, 0], [0.26, 0.05, 0.15, 'crust', 0, 0.555, 0], [0.03, 0.02, 0.17, 'crumb', -0.08, 0.585, 0, [0, 0.4, 0]], [0.03, 0.02, 0.17, 'crumb', 0, 0.585, 0, [0, 0.4, 0]], [0.03, 0.02, 0.17, 'crumb', 0.08, 0.585, 0, [0, 0.4, 0]]],
    gone: [[-0.1, 0.05], [-0.03, -0.08], [0.05, 0.1], [0.11, -0.03], [0.02, 0.02], [-0.07, 0.13], [0.09, -0.11]].map(([x, z], i) => [0.035 + 0.01 * (i % 3), 0.025, 0.03, i % 2 ? 'crust' : 'crumb', x, 0.415, z, [0, i, 0]]) },
  hat: { stand: [[0.7, 0.045, 0.68, 'straw', 0.1, 0.07, 0], [0.4, 0.24, 0.42, 'straw', 0.08, 0.2, 0], [0.42, 0.075, 0.44, 'red', 0.08, 0.13, 0], [0.3, 0.02, 0.3, 'strawDark', 0.08, 0.325, 0], [0.05, 0.13, 0.13, 'red', 0.31, 0.15, 0.1], [0.05, 0.06, 0.06, 'core', 0.33, 0.15, 0.1]] },
  crumbs: { stand: [[0.07, 0.06, 0.03, 'crumb', 0.19, 0.36, FZ + 0.02], [0.05, 0.05, 0.03, 'crust', 0.24, 0.29, FZ + 0.02], [0.05, 0.04, 0.03, 'crumb', -0.18, 0.3, FZ + 0.02], [0.04, 0.04, 0.03, 'crust', 0.12, 0.24, FZ + 0.02], [0.04, 0.04, 0.03, 'crumb', -0.23, 0.38, FZ + 0.02]] },
  pillow: { stand: [[0.38, 0.26, 0.1, 'cloth', 0, 0, 0], [0.3, 0.19, 0.15, 'cloth', 0, 0, 0], [0.385, 0.05, 0.105, 'blue', 0, 0.06, 0], [0.385, 0.05, 0.105, 'blue', 0, -0.06, 0]] },
  boot: { stand: [[0.09, 0.13, 0.085, 'red', 0, -0.115, 0], [0.13, 0.055, 0.085, 'red', 0.03, -0.165, 0], [0.1, 0.03, 0.095, 'straw', 0, -0.055, 0]] },
};
function createThings({ nana, place, markAt, who, fx }) {
  const scene = fx.root.parent; const mat = nana.model.props.mat; const L = {}; let steam = 0;
  const mesh = (list, scale = 1, off) => { const m = new Mesh(bake(list, PAINT, off, scale), mat); m.castShadow = m.receiveShadow = true; return m; };
  function show(name, o = {}) {
    const T = THINGS[name]; if (!T) return; let q = L[name];
    if (!q) {
      q = L[name] = { g: new Group() }; q.g.name = `song:${name}`;
      if (name === 'hat') { const w = who[o.on]; if (w && w.animal && w.animal.head) { q.g.add(mesh(T.stand)); w.animal.head.add(q.g); } } else if (name === 'boot') { for (const l of who.chicken?.animal.legs || []) { const m = mesh(T.stand); l.add(m); (q.more ||= []).push(m); } } else if (name === 'crumbs') { const F = nana.model.face; q.g.add(mesh(T.stand, SCALE, F.offset)); nana.model.bones.Head.add(q.g); } else {
        q.g.add(mesh(T.stand)); for (const k of ['full', 'gone']) if (T[k]) q.g.add(q[k] = mesh(T[k])); scene.add(q.g);
        if (name !== 'pillow') { const s = Math.sin(place.front); const c = Math.cos(place.front); const x = T.x || 0; q.g.position.set(place.x + x * c + T.z * s, 0, place.z - x * s + T.z * c); q.g.position.y = markAt(q.g.position.x, q.g.position.z); q.g.rotation.y = place.front; }
      }
    }
    q.g.visible = !o.off; for (const m of q.more || []) m.visible = !o.off; q.as = o.as || 'full'; if (q.full) q.full.visible = q.as === 'full'; if (q.gone) q.gone.visible = q.as === 'gone';
  }
  const A = new Vector3(); const B = new Vector3();
  function tick(t, act, turn) {
    const p = L.pot; if (p && p.g.visible && p.as === 'full') { p.full.rotation.y = 0.35 * Math.sin(t * 1.3); p.full.position.y = 0.006 * Math.sin(t * 7); if (t > steam) { steam = t + 0.26; const q = p.g.position; fx.spawn(KIND.dot, q.x + (Math.random() - 0.5) * 0.36, q.y + 0.46, q.z + (Math.random() - 0.5) * 0.3, 0, 0.35, 0, 1.6, 0.05, fx.C.c, 0.12, t); } }
    const hug = act && act.thing === 'pillow'; if (hug || L.pillow) show('pillow', { off: !hug });
    if (hug) { nana.model.bones.LeftHand.getWorldPosition(A); nana.model.bones.RightHand.getWorldPosition(B); const g = L.pillow.g; g.position.copy(A).add(B).multiplyScalar(0.5); g.rotation.set(0.12, place.front + turn, 0.12 * Math.sin(t * 1.4)); g.position.y += 0.02; }
  }
  return { show, tick, has: (n) => !!L[n], end() { for (const q of Object.values(L)) { for (const m of [q.g, ...(q.more || [])]) { m.removeFromParent(); m.traverse((o) => o.geometry && o.geometry.dispose()); } } } };
}
export function createActs({ plan, perf, fx, nana, audience, yard = null, groundAt, markAt = groundAt, place, camera, sun = null, log = () => {} }) {
  const X = plan.script; const at = { pets: 0, fx: 0, stamp: 0 }; const V = new Vector3(); let held = null; let print = 0; const who = {}; const heldAnimals = [];
  // (the yard's animals the script shows: the nearest one awake of each kind stands still from now on (its own mind waits, as while she milks it); a second sheep beside the first)
  const birds = []; for (const [kind, S] of Object.entries(BESIDE)) if (X.yard.some((y) => y.kind === kind)) bring(kind, S);
  function bring(kind, S) {
    const y0 = groundAt(place.x, place.z); const c = Math.cos(place.front); const s = Math.sin(place.front); const L = (yard ? yard.list : []).filter((a) => a.type === kind && a.g && !a.wishHold && !a._held); if (!L.length) log(`no ${kind} in the yard`);
    const spots = S.at.filter(([x]) => !(X.fx.some((f) => f.thing === 'bread') && x > 0)); /* (the bread's crate has that side) */
    L.slice(0, spots.length).forEach((a, i) => {
      const g = a.g; const [x, z] = [1, 0.86, 0.72].map((k) => [spots[i][0] * k, spots[i][1]]).map(([u, w]) => [place.x + u * c + w * s, place.z - u * s + w * c]).find((q) => Math.abs(groundAt(q[0], q[1]) - y0) < 0.14) || []; if (x == null) { log(`no place for the ${kind}`); return; }
      heldAnimals.push([a, { state: a.state, x: g.position.x, y: g.position.y, z: g.position.z, heading: a.heading, scale: g.scale.x, roll: g.rotation.x }]); a.wishHold = true; a.vel = 0; a.state = 'idle';
      const b = { a, kind, x, z, y: markAt(x, z), i, front: place.front - Math.sign(spots[i][0]) * 0.3, turn: 0, k: g.scale.x * S.k, u: 0, home: g.position.clone() }; birds.push(b); who[kind] ||= { bird: b, animal: a, mate: null, x, y: b.y, z, front: b.front, h: TALL[kind], top: TOP[kind] * 1.2 };
    });
  }
  if (who.chicken && !who.duck) who.duck = who.chicken; // (camera.js has one shot of a bird, `duck`: the hen beside her is looked at with it)
  const things = createThings({ nana, place, markAt, who, fx }); if (who.chicken && !X.fx.some((f) => f.thing === 'boot')) things.show('boot'); // (a part from later in the song: she has them on already)
  for (const kind of new Set(X.yard.map((y) => y.kind))) if (!BESIDE[kind]) {
    const L = (yard ? yard.list : []).filter((a) => a.type === kind && a.g && a.g.visible !== false && !a.wishHold && !a._held).sort((a, b) => (a.state === 'sleep') - (b.state === 'sleep') || Math.hypot(a.g.position.x - place.x, a.g.position.z - place.z) - Math.hypot(b.g.position.x - place.x, b.g.position.z - place.z));
    if (!L.length) { log(`no ${kind} in the yard`); continue; } const a = L[0]; const b = kind === 'sheep' ? L.find((q) => q !== a && q.sp === a.sp) : null;
    for (const q of [a, b]) if (q) { heldAnimals.push([q, { state: q.state, x: q.g.position.x, z: q.g.position.z, heading: q.heading }]); q.wishHold = true; q.vel = 0; q.amp = 0; if (q.state !== 'sleep') q.state = 'idle'; if (sun) q.heading = Math.atan2(-(sun.position.z - sun.target.position.z), sun.position.x - sun.target.position.x) + 0.6; } // (its face to the light)
    if (b) { b.heading = a.heading; b.g.position.x = a.g.position.x + Math.sin(a.heading) * 1.05; b.g.position.z = a.g.position.z + Math.cos(a.heading) * 1.05; }
    who[kind] = { animal: a, mate: b, x: 0, y: 0, z: 0, front: 0, h: TALL[kind], top: TOP[kind] };
  }
  for (const kind of ['cat', 'dog']) if (audience.pet(kind)) who[kind] = { pet: audience.pet(kind), x: 0, y: 0, z: 0, front: 0, h: 0.32, top: TOP[kind] };
  const where = () => {
    for (const w of Object.values(who)) { if (w.bird) { w.x = w.bird.x; w.y = w.bird.y; w.z = w.bird.z; w.front = w.bird.front; /* (its own yard pulls it back between two frames; and one that turned its back is seen from behind) */ } else if (w.pet) { const o = w.pet.object3d; const there = w.pet.hold || !w.pet.songAt; const p = there ? o.position : w.pet.songAt; w.x = p.x; w.y = o.position.y; w.z = p.z; w.front = there ? o.rotation.y : Math.atan2(place.x - p.x, place.z - p.z); } /* (still on its way: where it will sit) */ else { const p = w.animal.g.position; const q = w.mate ? w.mate.g.position : p; w.x = (p.x + q.x) / 2; w.y = groundAt(p.x, p.z); w.z = (p.z + q.z) / 2; w.front = Math.atan2(Math.cos(w.animal.heading), -Math.sin(w.animal.heading)); } }
    return who;
  };
  const her = () => ({ x: nana.position.x, y: nana.position.y, z: nana.position.z });
  const foot = (f) => { nana.model.bones[f === 'L' ? 'LeftToeBase' : 'RightToeBase'].getWorldPosition(V); return { x: V.x, y: markAt(V.x, V.z), z: V.z }; };
  function word(o, t) {
    if (o.thing) { const had = things.has(o.thing); things.show(o.thing, o); if (had && !o.as && !o.off) return; /* (it is there already: no second puff) */ } if (o.turn != null) for (const b of birds) if (b.kind === o.on || o.on === 'duck' && who.duck === who.chicken) b.turn = o.turn * Math.PI / 180;
    const w = o.on && who[o.on] ? where()[o.on] : null; const c = camera(); const p = w || (o.kind === 'mud' || o.kind === 'splash' || o.on === 'feet' ? { ...foot('L') } : her()); const b = perf.body(o.t);
    if (o.kind === 'splash') { const r = foot('R'); p.x = (p.x + r.x) / 2; p.z = (p.z + r.z) / 2; } else if (!w && o.on !== 'feet') { const s = Math.sin(place.front); const k = Math.cos(place.front); const z = b.z * 0.36 + (o.z || 0); const x = b.x * 0.36; p.x += x * k + z * s; p.z += -x * s + z * k; }
    const facing = Math.atan2(c.position.x - p.x, c.position.z - p.z); const marks = o.kind === 'puddle' || o.kind === 'shine';
    const top = (w ? w.top : TOP.her) + (w ? 0 : (b.y - b.hop) * 0.36); const list = o.on === 'sheep' && w && w.mate ? [w.animal.g.position, w.mate.g.position].map((q) => ({ x: q.x, y: w.y, z: q.z })) : [p];
    if (marks) { const r = (o.size || 0.8) * 0.7; p.y = Math.max(...[[0, 0], [r, r], [r, -r], [-r, r], [-r, -r]].map(([u, w]) => markAt(p.x + u, p.z + w))); }
    for (const q of list) fx.word(o.kind, o, q, { top, front: marks ? place.front : facing, t });
  }
  function tick(t) {
    while (at.pets < X.pets.length && X.pets[at.pets].t <= t) { const c = X.pets[at.pets++]; if (t - c.t < 0.6) audience.cue(c.kind, c.bit || c.step); }
    while (at.fx < X.fx.length && X.fx[at.fx].t <= t) { const o = X.fx[at.fx++]; if (t - o.t < 0.6) word(o, t); }
    while (at.stamp < perf.stamps.length && perf.stamps[at.stamp].t <= t) { const s = perf.stamps[at.stamp++]; if (t - s.t > 0.3 || !X.stamp) continue; const p = foot(s.f); fx.word(X.stamp, { n: s.air ? 14 : 10 }, p, { t }); if (X.stamp === 'mud') { fx.mark('print', p, 0.135, place.front + perf.body(t).yaw + (s.f === 'L' ? 0.12 : -0.12) + 0.09 * Math.sin((print += 1) * 7), 60, t); } }
    for (const b of birds) { // (after their own pose: on the beat, from foot to foot; up on their word)
      const n = plan.score.beat(t); let up = 0.05 * Math.abs(Math.sin(Math.PI * n)); let on = false; for (const y of X.yard) if (y.kind === b.kind) { const u = (t - y.t - 1 - b.i * 0.09) / 0.42; if (u > 0 && u < 1) up += 0.2 * Math.sin(Math.PI * u); if (t > y.t + 0.7 && t < y.t + y.sec) on = true; }
      const g = b.a.g; if (on !== b.on) { if (b.on != null || on && t > plan.part.t0) fx.word('feathers', { n: 9 }, { x: b.x, y: b.y, z: b.z }, { top: 0.35, t }); b.on = on; if (on) b.a.heading = Math.atan2(-Math.cos(b.front), Math.sin(b.front)); } b.u = Math.max(0, Math.min(1, b.u + (on ? 0.12 : -0.12))); if (!b.u) { g.scale.setScalar(b.k / BESIDE[b.kind].k); g.position.copy(b.home); continue; } g.scale.setScalar(b.k * b.u);
      b.a.heading += Math.atan2(Math.sin(Math.atan2(-Math.cos(b.front + b.turn), Math.sin(b.front + b.turn)) - b.a.heading), Math.cos(Math.atan2(-Math.cos(b.front + b.turn), Math.sin(b.front + b.turn)) - b.a.heading)) * 0.2; g.position.set(b.x, b.y + up, b.z); g.rotation.y = b.a.heading; g.rotation.x = 0.13 * Math.sin(Math.PI * n + b.i * Math.PI);
    }
    const c = perf.cueAt(t); const g = c && GESTURE[c.g]; things.tick(t, g && t > c.in + 0.1 && t < c.out ? g : null, perf.body(t).yaw); const want = g && g.prop && t > c.in + 0.15 && t < c.out - 0.02 ? g.prop : null; if (want !== held) { held = want; nana.hold(want, 'Right'); }
  }
  function end() { if (held) nana.hold(null, 'Right'); held = null; things.end(); for (const [a, was] of heldAnimals) { a.wishHold = false; if (a.state === 'idle') a.timer = 1; if (was.scale) { a.g.position.set(was.x, was.y, was.z); a.g.scale.setScalar(was.scale); a.g.rotation.x = was.roll; a.heading = was.heading; } } birds.length = 0; heldAnimals.length = 0; }
  return { tick, end, who: where, /** May the lens look at it now (a pet still on its way: not yet). */ ready: (k) => !who[k] || !who[k].pet || !!who[k].pet.hold };
}
