/**
 * A song's script on the page (stage/src/song/script.js laid it on the song's times): the pets' moments, the yard's animals that stand for the lens, the word effects, her
 * stamps (mud and boot prints), the thing in her hand. Everything by the song's clock, each once; end() gives all of it back.
 *   const acts = createActs({ plan, perf, fx, nana, audience, yard (startYardAnimals), groundAt, place, camera, sun })   acts.tick(t)   acts.who(): whom the lens may look at   acts.end()
 */
import { Vector3 } from 'three';
import { GESTURE } from '../../../stage/src/nana/sing-clips.js';

const TALL = { cow: 0.75, sheep: 0.6, pig: 0.45, duck: 0.25, chicken: 0.3 }; const TOP = { cow: 1.45, sheep: 1.15, pig: 0.95, duck: 0.65, chicken: 0.65, cat: 0.62, dog: 0.68, her: 1.62 };
export function createActs({ plan, perf, fx, nana, audience, yard = null, groundAt, markAt = groundAt, place, camera, sun = null, log = () => {} }) {
  const X = plan.script; const at = { pets: 0, fx: 0, stamp: 0 }; const V = new Vector3(); let held = null; let print = 0; const who = {}; const heldAnimals = [];
  // (the yard's animals the script shows: the nearest one awake of each kind stands still from now on (its own mind waits, as while she milks it); a second sheep beside the first)
  for (const kind of new Set(X.yard.map((y) => y.kind))) {
    const L = (yard ? yard.list : []).filter((a) => a.type === kind && a.g && a.g.visible !== false && !a.wishHold && !a._held).sort((a, b) => (a.state === 'sleep') - (b.state === 'sleep') || Math.hypot(a.g.position.x - place.x, a.g.position.z - place.z) - Math.hypot(b.g.position.x - place.x, b.g.position.z - place.z));
    if (!L.length) { log(`no ${kind} in the yard`); continue; } const a = L[0]; const b = kind === 'sheep' ? L.find((q) => q !== a && q.sp === a.sp) : null;
    for (const q of [a, b]) if (q) { heldAnimals.push([q, { state: q.state, x: q.g.position.x, z: q.g.position.z, heading: q.heading }]); q.wishHold = true; q.vel = 0; q.amp = 0; if (q.state !== 'sleep') q.state = 'idle'; if (sun) q.heading = Math.atan2(-(sun.position.z - sun.target.position.z), sun.position.x - sun.target.position.x) + 0.6; } // (its face to the light)
    if (b) { b.heading = a.heading; b.g.position.x = a.g.position.x + Math.sin(a.heading) * 1.05; b.g.position.z = a.g.position.z + Math.cos(a.heading) * 1.05; }
    who[kind] = { animal: a, mate: b, x: 0, y: 0, z: 0, front: 0, h: TALL[kind], top: TOP[kind] };
  }
  for (const kind of ['cat', 'dog']) if (audience.pet(kind)) who[kind] = { pet: audience.pet(kind), x: 0, y: 0, z: 0, front: 0, h: 0.32, top: TOP[kind] };
  const where = () => {
    for (const w of Object.values(who)) { if (w.pet) { const o = w.pet.object3d; const there = w.pet.hold || !w.pet.songAt; const p = there ? o.position : w.pet.songAt; w.x = p.x; w.y = o.position.y; w.z = p.z; w.front = there ? o.rotation.y : Math.atan2(place.x - p.x, place.z - p.z); } /* (still on its way: where it will sit) */ else { const p = w.animal.g.position; const q = w.mate ? w.mate.g.position : p; w.x = (p.x + q.x) / 2; w.y = groundAt(p.x, p.z); w.z = (p.z + q.z) / 2; w.front = Math.atan2(Math.cos(w.animal.heading), -Math.sin(w.animal.heading)); } }
    return who;
  };
  const her = () => ({ x: nana.position.x, y: nana.position.y, z: nana.position.z });
  const foot = (f) => { nana.model.bones[f === 'L' ? 'LeftToeBase' : 'RightToeBase'].getWorldPosition(V); return { x: V.x, y: markAt(V.x, V.z), z: V.z }; };
  function word(o, t) {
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
    const c = perf.cueAt(t); const g = c && GESTURE[c.g]; const want = g && g.prop && t > c.in + 0.15 && t < c.out - 0.02 ? g.prop : null; if (want !== held) { held = want; nana.hold(want, 'Right'); }
  }
  function end() { if (held) nana.hold(null, 'Right'); held = null; for (const [a, was] of heldAnimals) { a.wishHold = false; if (a.state === 'idle') a.timer = 1; void was; } heldAnimals.length = 0; }
  return { tick, end, who: where, /** May the lens look at it now (a pet still on its way: not yet). */ ready: (k) => !who[k] || !who[k].pet || !!who[k].pet.hold };
}
