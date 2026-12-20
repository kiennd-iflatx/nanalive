// stage-night: the night in her home. Going to bed (on the bed's edge, the lamp, her hat off onto the nightstand, the
// lamp out, lying back round onto the bed, the blanket up) and waking (the blanket down, up onto the edge, a stretch,
// the hat back on, up); the app's own way up; the cat on the bed's foot; talking in her sleep and the zZ; the curtains;
// the moon through the bedroom window.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { atBedEdge, putToBed } from '../src/lab/night-views.js';
import { throughWindow } from '../src/home/cams.js';

const stageP = createStage(null, { library: false, rand: () => 0.5 });
const flush = async () => { for (let k = 0; k < 8; k += 1) await null; };
// runs the stage for secs (30 frames a second, the acts' steps between frames); every frame: her feet, her hips,
// her heading, the beats she sent
async function run(s, secs, fn = null) {
  const n = s.nana; const out = [];
  for (let i = 0; i < Math.round(secs * 30); i += 1) {
    fn?.(i); await flush(); s.update(1 / 30);
    n.object3d.updateMatrixWorld(true);
    const b = n.model.bones; const foot = (k) => b[`${k}Foot`].getWorldPosition(new THREE.Vector3()).add(b[`${k}ToeBase`].getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    out.push({ t: (i + 1) / 30, hips: b.Hips.getWorldPosition(new THREE.Vector3()), heading: n.heading, L: foot('Left'), R: foot('Right'), clip: n.motion });
  }
  return out;
}
// how far a foot slides over the frames (it stays on the floor: within 1 cm of its lowest), cm
const slide = (F, k) => { const low = Math.min(...F.map((f) => f[k].y)); const d = F.filter((f) => f[k].y <= low + 0.01); return d.length < 2 ? 0 : Math.max(...d.map((f) => Math.hypot(f[k].x - d[0][k].x, f[k].z - d[0][k].z))) * 100; };
// the biggest step of her hips from one frame to the next (cm) and of her heading (deg)
const jumps = (F) => { let p = 0; let h = 0; for (let i = 1; i < F.length; i += 1) { p = Math.max(p, F[i].hips.distanceTo(F[i - 1].hips) * 100); h = Math.max(h, Math.abs(Math.atan2(Math.sin(F[i].heading - F[i - 1].heading), Math.cos(F[i].heading - F[i - 1].heading))) * 180 / Math.PI); } return { p, h }; };

test('to bed at night: the edge, the lamp on, the hat onto the nightstand, the lamp out, lying back round, the blanket up; her feet stay sitting down, nothing jumps', async () => {
  const s = await stageP; const n = s.nana;
  s.setTimeOfDay(22.2, { instant: true }); atBedEdge(s);
  const lamp = []; const was = n.onBeat; n.onBeat = (k, v) => { if (k === 'bedLamp') lamp.push(v); was(k, v); };
  n.hatMoves = [];
  const F = await run(s, 14, (i) => { if (i === 0) n.actor.act('sleep'); });
  n.onBeat = was;
  assert.equal(n.bed?.phase, 'in'); assert.equal(n.motion, 'sleep');
  assert.equal(s.states.blanket, 1); assert.equal(s.states.lamps, 0); assert.equal(s.states.bedLamp, 0);
  assert.deepEqual(lamp, [1, 0], 'the bed lamp on while she sits, off before she lies down');
  assert.equal(n.hatAt, 'put');
  const hook = s.hooks['nightstand.hat'].getWorldPosition(new THREE.Vector3());
  const rim = n.model.hat.userData.bottom.clone().applyMatrix4(n.model.hat.matrixWorld);
  assert.ok(rim.distanceTo(hook) < 0.01, `the hat sits on the nightstand (${(rim.distanceTo(hook) * 100).toFixed(1)} cm)`);
  assert.ok(n.hatMoves.length === 2 && n.hatMoves.every((m) => m.travel < 0.06), `the hat goes from her head to her hand to the nightstand: ${n.hatMoves.map((m) => (m.travel * 100).toFixed(1)).join(' / ')} cm by itself`);
  const sit = F.filter((f) => f.t <= 1.0);
  assert.ok(slide(sit, 'L') < 1.5 && slide(sit, 'R') < 1.5, `sitting down on the edge: feet ${slide(sit, 'L').toFixed(1)} / ${slide(sit, 'R').toFixed(1)} cm`);
  const j = jumps(F); assert.ok(j.p < 4 && j.h < 4, `no jump: hips ${j.p.toFixed(1)} cm, heading ${j.h.toFixed(1)}° a frame at most`);
  const bed = s.spots.bed; const hp = n.hipPoint();
  assert.ok(Math.hypot(hp.x - bed.x, hp.z - bed.z) < 0.02 && Math.abs(n.position.y - bed.y) < 0.02, 'lying where the bed is');
  assert.ok(Math.hypot(n.position.x - bed.x, n.position.z - bed.z) < 0.01, 'her place: the bed\'s spot (the app reports it)');
});

test('waking: the blanket down, round onto the edge, a stretch, the lamp in the dark, the hat back on, up and a step out', async () => {
  const s = await stageP; const n = s.nana;
  s.setTimeOfDay(5.4, { instant: true }); putToBed(s, { pets: false });
  n.hatMoves = []; const clips = new Set();
  const F = await run(s, 15, (i) => { if (i === 0) n.actor.act('home_wake'); });
  for (const f of F) clips.add(f.clip);
  for (const c of ['push_blanket', 'bed_out', 'stretch_sit', 'stand_up']) assert.ok(clips.has(c), c);
  assert.equal(n.bed, null); assert.equal(n.hatAt, 'head');
  assert.ok(n.model.hat.position.length() < 1e-3 && n.model.hat.quaternion.angleTo(new THREE.Quaternion()) < 1e-3, 'the hat as it was on her head');
  assert.ok(n.hatMoves.every((m) => m.travel < 0.06), `the hat by itself: ${n.hatMoves.map((m) => (m.travel * 100).toFixed(1)).join(' / ')} cm`);
  assert.equal(s.states.blanket, 0); assert.equal(s.states.bedLamp, 'auto'); assert.equal(s.states.lamps, 'auto');
  const up = F.filter((f) => f.clip === 'stand_up');
  assert.ok(up.length > 10 && slide(up, 'L') < 1.5 && slide(up, 'R') < 1.5, `up off the edge: feet ${slide(up, 'L').toFixed(1)} / ${slide(up, 'R').toFixed(1)} cm`);
  // the bed part only: the step out after stand_up is the ordinary chair step out (walk_slow start, same as off a chair)
  const bedPart = F.slice(0, F.findIndex((f) => /^walk/.test(f.clip)) + 1 || F.length);
  const j = jumps(bedPart); assert.ok(j.p < 4 && j.h < 4, `no jump: hips ${j.p.toFixed(1)} cm, heading ${j.h.toFixed(1)}° a frame at most`);
});

test('the app\'s way up from the bed (sit_up_bed, then stand_up_floor, then a walk): the bed\'s own way, the hat on', async () => {
  const s = await stageP; const n = s.nana;
  s.setTimeOfDay(7, { instant: true }); putToBed(s, { pets: false });
  let up = false; let walked = null;
  n.play('sit_up_bed', { fade: 0.3 }).then(() => n.play('stand_up_floor', { fade: 0.3 })).then(() => { up = true; return n.walkTo('stove'); }).then((ok) => { walked = ok; });
  await run(s, 40, () => {});
  assert.ok(up && walked === true, 'up and walked');
  assert.equal(n.hatAt, 'head'); assert.equal(n.bed, null); assert.equal(n.atSpot, 'stove');
  assert.equal(s.states.bedLamp, 'auto', 'the bed lamp back to the lamps\' hours');
});

test('the cat: in through the house and up onto the bed\'s foot while she sleeps, curled there facing her; down when she gets up', async () => {
  const s = await stageP; const n = s.nana; const c = s.animals.cat;
  s.setTimeOfDay(22.5, { instant: true }); atBedEdge(s);
  c.perch = null; c.toBed = false; c.hold = false; c.object3d.position.set(0.8, 0, 7.5); c.pickTarget();
  let onAt = null;
  await run(s, 60, (i) => { if (i === 0) n.actor.act('sleep'); if (onAt == null && c.perch) onAt = i / 30; });
  assert.ok(onAt != null, 'on the bed');
  const top = s.animals.bed.top();
  assert.ok(c.object3d.position.distanceTo(new THREE.Vector3(top.x, top.y, top.z)) < 0.05 && c.lie > 0.9, 'curled up on the blanket at the foot');
  s.setTimeOfDay(6.5, { instant: true });
  await run(s, 12, (i) => { if (i === 0) n.actor.act('home_wake'); });
  assert.ok(!c.perch && c.object3d.position.y < 0.05, 'down again');
});

test('asleep: she talks in her sleep now and then (40–80 s), the zZ rise beside her head, never over her face', async () => {
  const s = await stageP; const n = s.nana;
  s.setTimeOfDay(1, { instant: true }); putToBed(s, { pets: false });
  let talks = 0; const was = n.onBeat; n.onBeat = (k, v) => { if (k === 'sleepTalk') talks += 1; was(k, v); };
  let over = 0; let frames = 0; let mouth = 0;
  for (let i = 0; i < 30 * 600; i += 3) {
    s.update(0.1); frames += 1;
    if (n.model.face.talkFrame >= 0) mouth += 1;
    if (i % 30) continue;
    n.object3d.updateMatrixWorld(true);
    const head = n.model.bones.Head; const face = head.localToWorld(new THREE.Vector3(0, 0.22, 0.22));
    for (const z of n.zz.children) if (z.scale.x > 0.2 && z.getWorldPosition(new THREE.Vector3()).distanceTo(face) < 0.18) over += 1;
  }
  n.onBeat = was;
  assert.ok(talks >= 7 && talks <= 15, `${talks} times in 10 min`);
  assert.ok(mouth > 0 && mouth < frames * 0.15, 'the lips move, now and then');
  assert.ok(n.zz.visible && over === 0, `zZ over her face ${over} times`);
  n.play('idle', { fade: 0 }); n.bed = null; s.update(0.1);
  assert.equal(n.zz.visible, false, 'awake: no zZ');
});

test('the curtains: at the window she turns to it and draws them; at a seat window too; every curtain but the bedroom\'s moves', async () => {
  const s = await stageP; const n = s.nana;
  s.setTimeOfDay(21.5, { instant: true }); s.setState('curtains', 0); s.night.settle();
  n.bed = null; n.stopWalk(); n.hipShift.set(0, 0, 0); n.position.set(3, 0, -2); n.play('idle', { fade: 0 });
  let done = false;
  n.walkTo('window').then(() => n.actor.act('home_curtains_close')).then(() => { done = true; });
  await run(s, 25);
  assert.equal(s.states.curtains, 1);
  assert.ok(Math.abs(Math.atan2(Math.sin(n.heading), Math.cos(n.heading))) < 0.1, `facing the window (${(n.heading * 180 / Math.PI).toFixed(0)}°)`);
  for (const c of s.home.curtains) for (const p of c.panels) assert.ok(Math.abs(p.scale.x - (c.fixed ? c.open : c.closed)) < 0.02, `${c.wall} ${c.at}`);
  n.actor.act('home_curtains_open'); await run(s, 6);
  assert.equal(s.states.curtains, 0);
  for (const c of s.home.curtains) for (const p of c.panels) assert.ok(Math.abs(p.scale.x - c.open) < 0.02);
  assert.ok(done);
});

test('the moon: at night a light through the bedroom window onto her pillow (and none by day); the moon in the sky; no shaft in the air (the Zoo game has none)', async () => {
  const s = await stageP;
  s.setTimeOfDay(23.5, { instant: true }); s.setWeather({ kind: 'clear', instant: true }); s.update(0.1);
  const m = s.night.moon; const L = m.light.getWorldPosition(new THREE.Vector3()); const T = m.light.target.getWorldPosition(new THREE.Vector3());
  const bed = s.spots.bed; const pillow = new THREE.Vector3(bed.x - Math.sin(bed.facing) * 0.6, 0.5, bed.z - Math.cos(bed.facing) * 0.6);
  assert.ok(m.light.intensity > 0.5 && m.light.castShadow && m.disc.visible && !m.shaft.visible);
  const toP = pillow.clone().sub(L).normalize(); const axis = T.clone().sub(L).normalize();
  assert.ok(toP.dot(axis) > Math.cos(m.light.angle), 'the pillow in its cone');
  assert.ok(throughWindow(s.data.house, L.toArray(), pillow.toArray()), 'through the window\'s glass');
  s.setTimeOfDay(12, { instant: true }); s.update(0.1);
  assert.ok(m.light.intensity === 0 && !m.disc.visible && !m.shaft.visible, 'none by day');
});

test('the bed made again: folding the blanket by the bed, or a while after she is up by day', async () => {
  const s = await stageP; const n = s.nana;
  s.setTimeOfDay(9, { instant: true }); putToBed(s, { pets: false });
  n.bed = null; n.play('idle', { fade: 0 }); n.position.set(3.5, 0, -5.2);
  s.setState('blanket', 0); n.actor.act('life_fold'); s.update(0.1);
  assert.equal(s.states.blanket, 'made');
  s.setState('blanket', 0); n.actor.act('idle'); n.position.set(0, 0, -3);
  for (let i = 0; i < 100; i += 1) s.update(1);
  assert.equal(s.states.blanket, 'made');
});

test('polish-1: the bed lamp glows warm when on (its shade, a halo, a pool on the nightstand, a patch on the wall), none when off', async () => {
  const s = await stageP; const night = s.night;
  s.setTimeOfDay(23, { instant: true });
  const q = night.glows[0];
  assert.ok(q && q.wall, 'the bed lamp, the wall behind it');
  s.setState('bedLamp', 1); for (let i = 0; i < 30; i += 1) s.update(1 / 30);
  assert.ok(q.l.light.intensity >= 1.0, `the lamp's light ${q.l.light.intensity.toFixed(2)}`);
  assert.ok(q.shade.visible && q.shade.material.opacity > 0.9 && q.haloMat.opacity > 0.4 && q.pool.material.opacity > 0.4 && q.wall.material.opacity > 0.35, 'lit');
  s.setState('bedLamp', 0); for (let i = 0; i < 30; i += 1) s.update(1 / 30);
  assert.ok(!q.shade.visible && !q.halo.visible && !q.pool.visible && !q.wall.visible, 'off');
  s.setState('bedLamp', 'auto');
});

test('polish-1: drawn curtains at night: deep folds when open, a gap in the middle with the night\'s light through it, the cloth faintly lit from behind', async () => {
  const s = await stageP; const night = s.night;
  s.setTimeOfDay(23, { instant: true });
  const b = night.behind[0]; const c = b.c;
  s.setState('curtains', 0); night.settle(); s.update(1 / 30);
  assert.ok(c.panels[0].scale.z > 2.5 && !b.gap.visible, `open: bunched (folds ×${c.panels[0].scale.z.toFixed(1)}), no light behind`);
  s.setState('curtains', 1); night.settle(); s.update(1 / 30);
  assert.ok(Math.abs(c.panels[0].scale.z - 1) < 1e-6, 'drawn: the folds hang');
  const gap = c.w + 0.36 - 2 * c.closed; assert.ok(gap > 0.02 && gap < 0.05, `a gap in the middle: ${(gap * 100).toFixed(1)} cm`);
  assert.ok(b.gap.visible && b.gap.material.opacity > 0.4 && b.streak.visible, 'the light through the gap and on the floor');
  assert.ok(c.panels[0].material.emissiveIntensity > 0.1 && c.panels[0].material !== c.panels[1].material, 'the cloth lit from behind');
  s.setTimeOfDay(12, { instant: true }); s.update(1 / 30);
  assert.ok(!b.gap.visible && c.panels[0].material.emissiveIntensity === 0, 'by day: nothing');
  s.setState('curtains', 0); night.settle();
});

test('polish-1: the blanket\'s edges round, a soft mound over her when it is pulled up, none when it is made', async () => {
  const s = await stageP; const g = s.night.blanket.group;
  const mound = g.children.find((o) => o.name === 'blanket:mound'); const rolls = g.children.filter((o) => o.name === 'blanket:roll');
  assert.equal(rolls.length, 4);
  s.setState('blanket', 1); s.night.settle(); assert.ok(mound.visible && mound.scale.y > 0.06, `over her: ${mound.scale.y.toFixed(2)}`);
  s.setState('blanket', 'made'); s.night.settle(); assert.ok(!mound.visible, 'made: flat');
});
