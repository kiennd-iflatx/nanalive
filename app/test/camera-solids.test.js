// The camera never stands in a solid (owner 20/12 17:16 "cam soi hơi lạ": she climbed the tree-house and the whole frame
// was flat orange for a long time: the lens stood in the hut). In node, on the REAL yard: the game's own builders draw
// the Zoo yard (./zoo-yard.js buildZooYard, its vite imports resolved by ./node-vite) and the new house of the stage;
// Nana is put at every spot she uses (the tree-house's deck, the telescope, the swing, the house's rooms, the bridge,
// the jetty…) and every pose the director could pick for every shot type is checked with the test's OWN maths:
//   - the lens at least LENS_M outside every solid box (the yard's pieces as their meshes are, the home's boxes, the walls
//     and roofs), never under the ground;
//   - the lines from the lens to her head and her hands at least SEE clear.
// And the page's watchdog: a nearly flat frame for over a second forces a re-cut (./src/cam-watchdog.js).
import './node-vite/dom-stub.mjs';
import { register } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

register('./node-vite/hooks.mjs', import.meta.url);
const THREE = await import('three');
const { buildZooYard } = await import('../src/zoo-yard.js');
const { installYardSight, boxDist, segHits } = await import('../src/yard-sight.js');
const { zooHome } = await import('../src/zoo-layout.js');
const { createStage } = await import('../../stage/src/index.js');
const { readStageState, stageSight, houseBlocker } = await import('../../director/live-v2.js');
const { createDirector } = await import('../../director/core.js');
const { STREAM_STYLE_V2 } = await import('../../director/shots.js');

const LENS_M = 0.25; // the lens this far out of any thing (the director keeps 0.3)
const LENS_MOVE = 0.12; // (a shot under way, a drift or a walk round her: the director lets it pass a thing at 0.15 m)
const SEE = 0.7;     // this share of the lines to her head and hands clear

// the merged world as the page builds it (app/src/zoo-world.js): the yard, the house with Nana, the yard's solids put in the director's sight
const base = { staticRoot: new THREE.Group(), pathSeats: [] };
const world = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (t[k] = typeof k === 'string' && /^(add|set|spawn|make|register)/.test(k) ? () => ({ x: 0, z: 0, id: k }) : [])) });
const yard = buildZooYard(world);
const stage = await createStage(null, { library: false, home: zooHome(), animals: false });
installYardSight(stage, yard, THREE);
const sight = stageSight(stage);
const house = houseBlocker(stage);

// the truth: the yard's pieces as drawn, the home's own boxes (items, porch, walls, roofs as built)
const yardBoxes = yard.sightBoxes || [];
const { boxSight } = await import('../../director/live-v2.js');
const homeAll = boxSight(stage, { skip: /^yardSight$/ }).boxes();
const aabb = (b) => { const e = [0, 1, 2].map((a) => Math.abs(b.u[0][a]) * b.h[0] + Math.abs(b.u[1][a]) * b.h[1] + Math.abs(b.u[2][a]) * b.h[2]); return { ...b, lo: b.c.map((v, a) => v - e[a]), hi: b.c.map((v, a) => v + e[a]) }; };
const solids = [...yardBoxes, ...homeAll].map(aabb);
// (the walls and the roofs block a line as the stage cuts them for this camera: houseBlocker; for the lens they are solids)
const lineSolids = solids.filter((b) => !/(^|\/)(wall:|roof|porchRoof|chimney)/.test(b.name || ''));
const segAabb = (b, a, c) => b.lo[0] <= Math.max(a.x, c.x) && b.hi[0] >= Math.min(a.x, c.x) && b.lo[1] <= Math.max(a.y, c.y) && b.hi[1] >= Math.min(a.y, c.y) && b.lo[2] <= Math.max(a.z, c.z) && b.hi[2] >= Math.min(a.z, c.z);
const H = stage.data.house;
const inHouse = (p) => p.x > H.x0 && p.x < H.x1 && p.z > H.z0 && p.z < H.z1;

/** Is the line lens → p blocked (the last 0.15 m at her end and a box holding p not counted; the walls and roofs as the stage cuts them)? */
function lineBlocked(lens, p) {
  const len = Math.hypot(p.x - lens.x, p.y - lens.y, p.z - lens.z); if (len < 0.2) return false;
  const k = 0.15 / len, a = { x: p.x + (lens.x - p.x) * k, y: p.y + (lens.y - p.y) * k, z: p.z + (lens.z - p.z) * k };
  if (house(lens, p)) return true;
  return lineSolids.some((b) => segAabb(b, a, lens) && boxDist(b, p) > 0.02 && segHits(b, a, lens));
}
export function whyBlocked(lens, p) { return { house: house(lens, p), boxes: lineSolids.filter((b) => segAabb(b, p, lens) && boxDist(b, p) > 0.02 && segHits(b, p, lens)).map((b) => `${b.name}[${b.c.map((v) => v.toFixed(1))}|${b.h.map((v) => v.toFixed(2))}]`) }; }
if (process.env.CAM_WHY) { const [x, y, z, key] = process.env.CAM_WHY.split(','); const s0 = stage.spots[key]; const st = at(s0.x, s0.z, s0.facing || 0, null); console.log(JSON.stringify({ house: stage.data.house, her: st.nana.head, why: whyBlocked({ x: +x, y: +y, z: +z }, st.nana.head) })); }
/** What is wrong with this pose (or null). */
function fault(pose, n, opts = {}) {
  const P = pose.pos;
  const gy = stage.heightAt(P.x, P.z);
  if (P.y < gy + 0.2) return `under the ground (${(P.y - gy).toFixed(2)} m)`;
  let near = null; const M = opts.moving ? LENS_MOVE : LENS_M;
  for (const b of solids) { if (b.lo[0] > P.x + M || b.hi[0] < P.x - M || b.lo[2] > P.z + M || b.hi[2] < P.z - M || b.lo[1] > P.y + M || b.hi[1] < P.y - M) continue; const d = boxDist(b, P); if (d < M && (!near || d < near.d)) near = { d, name: b.name || '' }; }
  if (near) return `lens ${near.d.toFixed(2)} m from a solid ${near.name}`;
  if (opts.free) return null;
  const head = n.head || { x: n.x, y: n.y + 1.1, z: n.z }, r = (head.r || 0.35) * 0.6;
  const side = { x: Math.cos(Math.atan2(P.x - head.x, P.z - head.z)), z: -Math.sin(Math.atan2(P.x - head.x, P.z - head.z)) };
  const b = n.box, mid = b ? { x: (b.min.x + b.max.x) / 2, y: b.min.y + 0.5 * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 } : { x: n.x, y: n.y + 0.7, z: n.z };
  const pts = [head, { x: head.x + side.x * r, y: head.y, z: head.z + side.z * r }, { x: head.x - side.x * r, y: head.y, z: head.z - side.z * r }, mid, ...(n.hands || [])];
  const clear = pts.filter((q) => !lineBlocked(P, q)).length / pts.length;
  if (clear < SEE) return `sees ${Math.round(clear * 100)}% of her`;
  return null;
}

/** Her at a place (x, z, facing), standing, doing `act`: the director's state. */
function at(x, z, facing, act) {
  const n = stage.nana; n.walk = null;
  n.position.set(x, stage.heightAt(x, z), z); n.heading = facing || 0;
  stage.update(0.05); n.position.set(x, stage.heightAt(x, z), z); n.heading = facing || 0; stage.update(0.001);
  return readStageState({ stage, act, clock: { day: 0, phase: 'afternoon' } });
}

// the places: every spot she uses, and a few more along the bridge, the jetty and the tree-house's deck
const S = stage.spots;
const places = Object.entries(S).filter(([, s]) => Number.isFinite(s.x)).map(([k, s]) => ({ key: k, x: s.x, z: s.z, facing: s.facing || 0 }));
const along = (key, a, b, k) => { for (let i = 1; i < k; i += 1) places.push({ key: `${key}${i}`, x: a.x + (b.x - a.x) * i / k, z: a.z + (b.z - a.z) * i / k, facing: Math.atan2(b.x - a.x, b.z - a.z) }); };
if (S.bridge && S.eastGate) along('bridgeWalk', S.bridge, { x: S.bridge.x + 0.01, z: S.bridge.z + 3 }, 3);
if (S.jetty && S.jettyEnd) along('jettyWalk', S.jetty, S.jettyEnd, 4);
if (S.treehouse && S.telescope) along('deck', S.treehouse, S.telescope, 3);
const TYPES = ['EST', 'WIDE', 'MED', 'CLOSE', 'INSERT'];
const ACT = { treehouse: 'life_treehouse', telescope: 'life_telescope', diningTable: 'home_eat', stove: 'life_cook', desk: 'home_write', well: 'home_crank' };

test('the yard as the camera sees it: the tree-house, the hill, the fences and the bridge are solids', () => {
  assert.ok(yardBoxes.length > 300, `${yardBoxes.length} yard boxes`);
  const th = S.treehouse; assert.ok(th, 'the tree-house spot');
  // the hut stands on the deck, its roof above it: a point in the hut's walls is inside a solid
  const deckY = stage.heightAt(th.x, th.z);
  assert.ok(deckY > 2.5, `on the deck: ${deckY.toFixed(2)} m`);
  assert.ok(sight.boxes.count() >= yardBoxes.length, 'the director holds every yard box');
});

test('every pose the director can pick, at every place she goes, stands outside every solid and sees her', () => {
  const d = createDirector({ seed: 7, ...STREAM_STYLE_V2 });
  d.setSight(sight);
  let tDir = 0, tTruth = 0;
  const bad = [], seen = { poses: 0, places: 0 };
  for (const pl of places) {
    const st = at(pl.x, pl.z, pl.facing, ACT[pl.key] || (pl.key.startsWith('deck') ? 'life_treehouse' : null));
    d.reset(7); d.tick(st, 4); let out = null; for (let i = 0; i < 20; i += 1) out = d.tick(st, 0.1); // (the opening shot, two seconds of it)
    seen.places++;
    const poses = []; const t0 = Date.now();
    for (const t of TYPES) for (const relaxed of [false, true]) for (const p of d.shots(t, st, { relaxed })) poses.push([t + (relaxed ? '~' : ''), p]);
    if (out && out.pose) poses.push(['picked', out.pose, { moving: true }]);
    if (st.highFrame && !st.indoor) { const f = d.frame(st.highFrame, st); if (f.pose) poses.push(['high', f.pose, { free: true }]); }
    const safe = d.safeShot ? d.safeShot(st) : null; if (safe) poses.push(['safe', safe.pose]);
    const t1 = Date.now(); tDir += t1 - t0;
    for (const [t, pose, o] of poses) {
      seen.poses++;
      const f = fault(pose, st.nana, o);
      if (f) bad.push(`${pl.key} ${t}: ${f} @ ${pose.pos.x.toFixed(1)},${pose.pos.y.toFixed(1)},${pose.pos.z.toFixed(1)}`);
    }
    tTruth += Date.now() - t1;
  }
  if (process.env.CAM_TIMES) console.log(`director ${tDir} ms, truth ${tTruth} ms`);
  const kinds = {}; for (const b of bad) { const k = b.replace(/^\S+ /, '').replace(/ @.*/, '').replace(/[0-9.]+/g, '#'); kinds[k] = (kinds[k] || 0) + 1; }
  if (process.env.CAM_TIMES) console.log(kinds);
  const sample = [...new Set(bad)].slice(0, 25).join('\n  ');
  assert.equal(bad.length, 0, `${bad.length} bad of ${seen.poses} poses at ${seen.places} places:\n  ${sample}`);
});

test('on the tree-house and on the bridge the director still has a shot of her (a medium one from outside, not a lens in the hut)', () => {
  const d = createDirector({ seed: 3, ...STREAM_STYLE_V2 }); d.setSight(sight);
  for (const key of ['treehouse', 'telescope', 'bridge', 'jettyEnd', 'diningTable']) {
    const s = S[key]; const st = at(s.x, s.z, s.facing || 0, ACT[key] || null);
    d.reset(3); d.tick(st, 4); let out = null; for (let i = 0; i < 20; i += 1) out = d.tick(st, 0.1);
    const ok = ['MED', 'WIDE'].map((t) => d.shots(t, st).filter((p) => !fault(p, st.nana)).length);
    assert.ok(ok[0] + ok[1] > 0, `${key}: MED ${ok[0]} WIDE ${ok[1]} clean poses`);
    assert.ok(out && out.pose && !fault(out.pose, st.nana, { moving: true }), `${key}: the opening shot ${out && out.pose ? fault(out.pose, st.nana) : "none"} ${JSON.stringify(d.current)}`);
  }
});

test('the watchdog: a frame nearly one flat colour for over a second asks the director to re-cut, and the lens place is thrown away', async () => {
  const { createWatchdog, flatness } = await import('../src/cam-watchdog.js');
  const W = 32, H2 = 18;
  const flat = new Uint8Array(W * H2 * 4).map((_, i) => [212, 120, 48, 255][i % 4] + ((i * 7) % 3)); // (the hut's orange, a little noise)
  const scene = new Uint8Array(W * H2 * 4).map((_, i) => { const p = i >> 2, x = p % W, y = (p / W) | 0; return i % 4 === 3 ? 255 : y < 7 ? [140, 190, 235][i % 4] : (x * 13 + y * 29) % 160 + (i % 4) * 20; });
  assert.ok(flatness(flat, W, H2).sd < 5 && flatness(scene, W, H2).sd > 20, 'flat vs a picture');
  const asked = [], logged = [];
  const wd = createWatchdog({ recut: (why) => asked.push(why), log: (l) => logged.push(l) });
  for (let t = 0; t <= 3; t += 0.25) wd.sample(scene, W, H2, t, { shot: 'MED', place: 'treehouse' });
  assert.equal(wd.count, 0, 'a picture never');
  for (let t = 3.25; t <= 4.0; t += 0.25) wd.sample(flat, W, H2, t, { shot: 'MED', place: 'treehouse' });
  assert.equal(wd.count, 0, 'not before a second');
  for (let t = 4.25; t <= 4.6; t += 0.25) wd.sample(flat, W, H2, t, { shot: 'MED', place: 'treehouse' });
  assert.equal(wd.count, 1, 'flat over a second: one re-cut');
  assert.deepEqual(asked, ['watchdog:flat']);
  assert.match(logged[0], /shot MED at treehouse/);

  // the director's side: the re-cut cuts at once, never back to the thrown-away lens place
  const d = createDirector({ seed: 5, ...STREAM_STYLE_V2 }); d.setSight(sight);
  const s = S.treehouse, st = at(s.x, s.z, s.facing || 0, 'life_treehouse');
  d.tick(st, 4); let out = null; for (let i = 0; i < 10; i += 1) out = d.tick(st, 0.1);
  const was = { ...out.pose.pos };
  assert.ok(d.recut('watchdog:flat'));
  let cut = null; for (let i = 0; i < 10 && !cut; i += 1) { const o = d.tick(st, 0.1); if (o.cut) cut = o; out = o; }
  assert.ok(cut, 'a cut within a second');
  assert.ok(Math.hypot(out.pose.pos.x - was.x, out.pose.pos.y - was.y, out.pose.pos.z - was.z) > 0.6, 'another lens place');
  assert.equal(fault(out.pose, st.nana), null, 'the new shot is clean');
});
