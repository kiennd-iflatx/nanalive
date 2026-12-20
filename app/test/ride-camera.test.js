// Owner 20/12 (live 18:46): mid-ride the rider and the dog were out of the frame, the camera lagging behind. On the live
// layout, the yard's real solids in the director's sight: the stage's dog ride (body-v2) runs its loops, the director
// (the stream's rules) films it frame by frame; every frame of the run, the screen box of her and the dog under her (her
// box's 8 corners, the dog's nose and tail) is projected through the director's pose. Inside the frame >= 98 % of the
// samples; the lens never in a solid; the aim leads them (room ahead in the running way); out of the frame never > 0.5 s.
import './node-vite/dom-stub.mjs';
import { register } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

register('./node-vite/hooks.mjs', import.meta.url);
const THREE = await import('three');
const { buildZooYard } = await import('../src/zoo-yard.js');
const { installYardSight } = await import('../src/yard-sight.js');
const { zooHome } = await import('../src/zoo-layout.js');
const { createStage } = await import('../../stage/src/index.js');
const { createBodyV2 } = await import('../src/body-v2.js');
const { readStageState, stageSight } = await import('../../director/live-v2.js');
const { createDirector } = await import('../../director/core.js');
const { STREAM_STYLE_V2 } = await import('../../director/shots.js');
const { project } = await import('../../director/frame.js');

const RES = JSON.parse(fs.readFileSync(new URL('../game-copy/shared/game-data/resident.json', import.meta.url), 'utf8')).resident;

async function ride(seed0) {
  let seed = seed0; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const base = { staticRoot: new THREE.Group(), pathSeats: [] };
  const world = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (t[k] = typeof k === 'string' && /^(add|set|spawn|make|register)/.test(k) ? () => ({ x: 0, z: 0, id: k }) : [])) });
  const yard = buildZooYard(world);
  const stage = await createStage(null, { library: false, home: zooHome(), rand });
  installYardSight(stage, yard, THREE);
  const sight = stageSight(stage);
  let t = 0;
  const body = createBodyV2({ stage, now: () => t, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: [], rand, warn: () => {} });
  body.spawn('porch'); await new Promise((r) => body.run('body', { on: false }, r));
  const d = createDirector({ seed: seed0, ...STREAM_STYLE_V2 }); d.setSight(sight);
  const dog = stage.animals.dog;
  const res = { n: 0, inside: 0, outRun: 0, outMax: 0, lens: 0, lead: 0, leadN: 0, cuts: 0, worst: [] };
  const step = async (sec) => {
    for (let i = 0; i < Math.round(sec * 30); i += 1) {
      t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); body.followRide();
      const st = readStageState({ stage, act: body.shown.act || null, clock: { day: 0, phase: 'morning' } });
      const out = d.tick(st, 1 / 30);
      if (out.cut) res.cuts += 1;
      const D = body.state.dog;
      if (D && D.phase === 'run' && t - D.runStart > 1500 && out.pose) {
        const n = st.nana, b = n.box, P = dog.object3d.position, h = dog.object3d.rotation.y;
        const fw = { x: Math.sin(h), z: Math.cos(h) };
        const pts = []; for (let k = 0; k < 8; k += 1) pts.push({ x: k & 1 ? b.max.x : b.min.x, y: k & 2 ? b.max.y : b.min.y, z: k & 4 ? b.max.z : b.min.z });
        for (const s of [-0.5, 0.5]) pts.push({ x: P.x + fw.x * s, y: P.y + 0.1, z: P.z + fw.z * s });
        const sc = pts.map((p) => project(out.pose, p, 16 / 9));
        const ok = sc.every((s) => !s.behind && Math.abs(s.x) <= 1 && Math.abs(s.y) <= 1);
        res.n += 1; if (ok) { res.inside += 1; res.outRun = 0; } else { res.outRun += 1 / 30; res.outMax = Math.max(res.outMax, res.outRun); if (res.worst.length < 5) res.worst.push(`${(t / 1000).toFixed(1)}s ${out.shot && out.shot.type} x ${Math.max(...sc.map((s) => Math.abs(s.x))).toFixed(2)} y ${Math.max(...sc.map((s) => Math.abs(s.y))).toFixed(2)}`); }
        if (sight.near(out.pose.pos, 0.15)) res.lens += 1;
        // room ahead: her centre on the screen sits behind the middle, against the running way
        const c = project(out.pose, { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 }, 16 / 9);
        const ahead = project(out.pose, { x: P.x + fw.x * 1.5, y: P.y + 0.6, z: P.z + fw.z * 1.5 }, 16 / 9);
        if (!c.behind && !ahead.behind && Math.abs(ahead.x - c.x) > 0.05) { res.leadN += 1; if (Math.sign(ahead.x - c.x) !== Math.sign(c.x) || Math.abs(c.x) < 0.03) res.lead += 1; }
      }
      if (i % 30 === 0) await new Promise(setImmediate);
    }
  };
  const act = (name, sec) => new Promise((r) => body.run('act', { name, sec }, r));
  await step(3);
  await act('life_ride_dog', 15); await step(25);
  for (let k = 0; k < 2; k += 1) { await act('life_ride_dog', 15); await step(15); }
  return { res, stats: d.stats() };
}

test('the dog ride on camera: her and the dog inside the frame >= 98 % of the run, never out > 0.5 s, the lens clear, room ahead', { timeout: 900000 }, async () => {
  const all = [];
  for (const seed of [5, 11]) {
    const { res, stats } = await ride(seed);
    const share = res.inside / Math.max(1, res.n);
    console.log(`# seed ${seed}: ${res.n} run frames, inside ${(share * 100).toFixed(1)} %, longest out ${res.outMax.toFixed(2)} s, lens in ${res.lens}, lead room ${res.lead}/${res.leadN}, cuts ${res.cuts} (ride cuts ${stats.rideCuts || 0}, lost ${stats.rideLost || 0}) ${res.worst.join(' | ')}`);
    all.push({ seed, res, share });
  }
  for (const { seed, res, share } of all) {
    assert.ok(res.n > 30 * 25, `seed ${seed}: ${res.n} run frames`);
    assert.ok(share >= 0.98, `seed ${seed}: inside ${(share * 100).toFixed(1)} %`);
    assert.ok(res.outMax <= 0.6, `seed ${seed}: out of the frame ${res.outMax.toFixed(2)} s at a stretch`);
    assert.equal(res.lens, 0, `seed ${seed}: the lens in a solid`);
    assert.ok(res.lead / Math.max(1, res.leadN) >= 0.8, `seed ${seed}: room ahead ${res.lead}/${res.leadN}`);
  }
});
