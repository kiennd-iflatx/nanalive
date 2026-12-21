// The live's rain and puddles (owner 21/12: "Ko thấy hạt mưa. Thấy mấy vũng nước nhưng nó lại hình vuông"): drops with a
// real width in the picture, none in the house or under the porch roof, puddles that are not boxes and lie on open ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_RAIN } from '../src/live-look.js';
import { createRainSim, createLiveRain, dropWidthPx, inDry } from '../src/live-rain.js';
import { zooHome, PUDDLES } from '../src/zoo-layout.js';
import { puddleGeometry, puddleOutline } from '../../stage/src/home/puddles.js';
import { createStage } from '../../stage/src/index.js';

const MIN_PX = 3; // of a 2560x1440 picture: 1 px and more when it is watched 900 px wide
const mulberry = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const home = zooHome();
const H = home.house, P = H.porch;
const dry = [{ x0: H.x0, z0: H.z0, x1: H.x1, z1: H.z1, top: H.wallH }, { x0: P.x0, z0: P.z0, x1: P.x1, z1: P.z1, top: H.wallH - 0.5 }];
const roofed = (x, z) => (x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1) || (x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1);
const look = (p, t) => { const d = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], l = Math.hypot(...d); return { cam: { x: p[0], y: p[1], z: p[2] }, dir: { x: d[0] / l, y: d[1] / l, z: d[2] / l } }; };

test(`a drop is at least ${MIN_PX} px wide at 1440p, at every distance and lens`, () => {
  for (const L of LIVE_RAIN.layers) for (const fov of [20, 35, 50, 70]) for (let d = 0.5; d < 90; d += 0.5) {
    const w = dropWidthPx(L, d, fov);
    assert.ok(w >= MIN_PX && w <= 10, `${w} px at ${d} m, fov ${fov}`);
  }
});

test('no drop and no splash in the house or under the porch roof, from any lens, roof read from above or not', () => {
  const views = [look([7.5, 3, 13], [0, 0.8, 3]), look([0.5, 7.2, -0.6], [0, 0.4, -4.6]), look([-3, 1.6, -1], [2, 1, -5]), look([1.9, 1.5, 6.2], [-0.3, 1, 1.2])];
  for (const topAt of [() => 0, (x, z) => (roofed(x, z) ? 3 : 0)]) {
    const sim = createRainSim({ cfg: LIVE_RAIN, topAt, dry, rand: mulberry(5) });
    let seen = 0;
    for (let f = 0; f < 240; f += 1) {
      sim.step(1 / 30, { ...views[Math.floor(f / 60)], k: 1, storm: f % 2, wind: 1 });
      for (const Y of sim.layers) for (let i = 0; i < Y.count; i += 1) {
        const [x, y, z, on] = Y.pos.subarray(i * 4, i * 4 + 4); if (!on) continue; seen += 1;
        assert.ok(!inDry(dry, x, y, z) && y > topAt(x, z), `a drop at ${x},${y},${z}`);
      }
      for (let i = 0; i < sim.splashes.n; i += 1) {
        const [x, y, z, age] = sim.splashes.data.subarray(i * 4, i * 4 + 4); if (age >= 1) continue;
        assert.ok(!(roofed(x, z) && y < 2.2), `a splash on the floor at ${x},${z}`);
      }
    }
    assert.ok(seen > 100000);
  }
});

test('softer in light rain, denser in a storm, none when it is clear; rings only on the water', () => {
  const waters = [[-10, 12, 10, 16]];
  const sim = createRainSim({ cfg: LIVE_RAIN, topAt: (x, z) => (z > 12 && z < 16 ? -0.4 : 0), waters, dry, rand: mulberry(9) });
  const v = look([0, 4, 24], [0, 0, 8]);
  const drops = () => sim.layers.reduce((n, Y) => n + Y.count, 0);
  sim.step(1 / 30, { ...v, k: 0.3 }); const light = drops();
  sim.step(1 / 30, { ...v, k: 1 }); const full = drops();
  sim.step(1 / 30, { ...v, k: 1, storm: 1 }); const storm = drops();
  assert.ok(light < 0.7 * full && storm > 1.5 * full, `${light} / ${full} / ${storm}`);
  for (let f = 0; f < 60; f += 1) sim.step(1 / 30, { ...v, k: 1 });
  let rings = 0;
  for (let i = 0; i < sim.rings.n; i += 1) if (sim.rings.data[i * 4 + 3] < 1) { rings += 1; assert.ok(sim.rings.data[i * 4 + 2] > 12 && sim.rings.data[i * 4 + 2] < 16); }
  assert.ok(rings > 20, `${rings} rings`);
  sim.step(1 / 30, { ...v, k: 0 }); assert.equal(drops(), 0);
});

test('drawn as quads (no 1 px lines), hidden when it does not rain', () => {
  const r = createLiveRain({ cfg: LIVE_RAIN, house: H, porch: P, topAt: () => 0, waters: [] });
  assert.ok(r.group.children.length >= 4 && r.group.children.every((o) => o.isMesh && !o.isLineSegments && o.geometry.index.count === 6));
  r.update(1 / 30, { camera: { getWorldDirection: (o) => o.set(0, 0, -1), position: { x: 0, y: 2, z: 9 } }, k: 0 });
  assert.equal(r.group.visible, false);
});

test('puddles: rounded uneven outlines, each its own, the same every time', () => {
  const shapes = new Set();
  for (const p of PUDDLES) {
    const line = puddleOutline(p.x, p.z, p.w, p.d);
    assert.deepEqual(line, puddleOutline(p.x, p.z, p.w, p.d));
    assert.ok(line.length >= 32 && line.every(([x, z]) => Math.abs(x) <= p.w / 2 + 1e-9 && Math.abs(z) <= p.d / 2 + 1e-9));
    for (let i = 0; i < line.length; i += 1) { // (no corner: the line turns a little at every step)
      const a = line[(i + line.length - 1) % line.length], b = line[i], c = line[(i + 1) % line.length];
      const t = Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]));
      assert.ok(Math.abs(t) < 0.7, `a corner of ${t.toFixed(2)} rad`);
    }
    const g = puddleGeometry(p.x, p.z, p.w, p.d); assert.notEqual(g.type, 'BoxGeometry'); assert.ok(g.attributes.position.count > 100);
    shapes.add(line.map(([x, z]) => `${(x / p.w).toFixed(2)},${(z / p.d).toFixed(2)}`).join(' '));
  }
  assert.equal(shapes.size, PUDDLES.length);
});

test('no puddle under the house or the porch, in the water, on a thing, on the bridge or on another puddle', async () => {
  const stage = await createStage(null, { home, library: false });
  const boxes = [
    { id: 'house', x: (H.x0 + H.x1) / 2, z: (H.z0 + H.z1) / 2, w: H.x1 - H.x0, d: H.z1 - H.z0 }, { id: 'porch', x: (P.x0 + P.x1) / 2, z: (P.z0 + P.z1) / 2, w: P.x1 - P.x0, d: P.z1 - P.z0 },
    ...home.solids, ...(stage.home.obstacles || []).filter((o) => o.w && o.d),
  ];
  for (const p of PUDDLES) {
    const line = puddleOutline(p.x, p.z, p.w, p.d).map(([x, z]) => [p.x + x, p.z + z]);
    for (const b of boxes) {
      const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
      for (const [x, z] of [...line, [p.x, p.z]]) {
        const u = (x - b.x) * c - (z - b.z) * s, w = (x - b.x) * s + (z - b.z) * c;
        assert.ok(Math.abs(u) > b.w / 2 || Math.abs(w) > b.d / 2, `puddle ${p.x},${p.z} on ${b.id || b.kind}`);
      }
    }
    for (const [x, z] of line) assert.ok(Math.abs(stage.home.heightAt(x, z)) < 0.03, `puddle ${p.x},${p.z} not on flat ground`);
    for (const q of PUDDLES) if (q !== p) assert.ok(Math.abs(p.x - q.x) > (p.w + q.w) / 2 || Math.abs(p.z - q.z) > (p.d + q.d) / 2);
  }
});

test('on the stage: the puddles grow while it rains, their rings stay on them, they dry after', async () => {
  const stage = await createStage(null, { home, library: false });
  const puddles = stage.scene.getObjectsByProperty('name', 'puddle'), rings = stage.scene.getObjectByName('ripples');
  assert.equal(puddles.length, PUDDLES.length); assert.ok(puddles.every((p) => !p.visible));
  stage.setWeather({ kind: 'rain', intensity: 1, wind: 0 });
  const sizes = [];
  for (let f = 0; f < 60 * 10; f += 1) { stage.update(0.1); if (f % 60 === 59) sizes.push(puddles[0].visible ? puddles[0].scale.x : 0); }
  assert.ok(sizes[0] < sizes.at(-1) && sizes.at(-1) === 1, sizes.join(' '));
  const { aRing } = rings.geometry.attributes; const n = rings.geometry.instanceCount; assert.ok(n > 5);
  for (let i = 0; i < n; i += 1) {
    const x = aRing.getX(i), z = aRing.getZ(i), r = aRing.getW(i);
    const p = PUDDLES.find((q) => Math.abs(x - q.x) + r <= q.w / 2 + 1e-3 && Math.abs(z - q.z) + r <= q.d / 2 + 1e-3);
    assert.ok(p, `a ring of ${r} m at ${x},${z} runs off its puddle`);
  }
  stage.setWeather({ kind: 'clear', wet: 0.3, instant: true });
  stage.update(0.1); assert.ok(puddles[0].visible && puddles[0].scale.x < 1, 'shrinking');
  for (let f = 0; f < 1200; f += 1) stage.update(0.1);
  assert.ok(puddles.every((p) => !p.visible), 'dry');
});
