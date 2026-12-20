// Near shots (owner 20/12 19:14: "Nana đang viết nhật ký" at the desk, her head half the picture and cut at the top, the cap
// huge before the lens, the paper barely seen; earlier a watering close of the can alone). A dense sample on the live layout
// with the yard's real solids: Nana does each hand act at its place (desk, stove, counter, sink, sewing table, armchair,
// window, dining table, the four garden beds, the jetty's end), three moments each; every near shot the stream's director
// could cut to (its MED / CLOSE / INSERT candidates, and what it really holds over 40 s) is checked with this test's own maths:
//   - her head: whole in the picture with a margin, or out of it (at most its chin edge in);
//   - her head at most 30 % of the picture (the disc's area over the frame's; as a height share see `hMax` in the log);
//   - both hands and the work (the thing she holds, the plants before her, the page, the rod) in the picture;
//   - the lens not in a solid (>= 0.3 m from every one) and >= 70 % of the lines to her head (if in), hands and work clear.
// NEAR_LOG=1 prints the failures by kind.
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
let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const base = { staticRoot: new THREE.Group(), pathSeats: [] };
const world = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (t[k] = typeof k === 'string' && /^(add|set|spawn|make|register)/.test(k) ? () => ({ x: 0, z: 0, id: k }) : [])) });
const yard = buildZooYard(world);
const stage = await createStage(null, { library: false, home: zooHome(), rand, animals: false });
installYardSight(stage, yard, THREE);
const sight = stageSight(stage);
let t = 0;
const body = createBodyV2({ stage, emit: () => {}, now: () => t, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: Object.keys(stage.spots), rand, warn: () => {} });
const step = async (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); await new Promise(setImmediate); } };
const cmd = (op, args) => new Promise((res) => body.run(op, args, (ok, why) => res({ ok, why })));
const until = async (p, max = 40) => { let r = null; p.then((x) => { r = x; }); for (let s = 0; s < max && !r; s += 0.5) await step(0.5); return r; };

export const CASES = [
  ['desk', 'life_write'], ['desk', 'life_read'], ['stove', 'life_cook'], ['stove', 'home_stir'], ['counter', 'life_chop'], ['sink', 'life_wash_dishes'],
  ['sewing', 'sew'], ['sewing', 'life_knit'], ['armchair', 'life_read'], ['armchair', 'life_knit'], ['window', 'life_read'], ['window', 'home_tea'],
  ['diningTable', 'home_tea'], ['diningTable', 'life_write'], ['bedCarrot', 'home_water'], ['bedCabbage', 'home_water'], ['bedPumpkin', 'home_water'],
  ['bedBeet', 'home_water'], ['jettyEnd', 'life_fish_wait'], ['jettyEnd', 'life_fish_reel'],
];

const A = 16 / 9;
const avg = (ps) => ps.reduce((a, h) => ({ x: a.x + h.x / ps.length, y: a.y + h.y / ps.length, z: a.z + h.z / ps.length }), { x: 0, y: 0, z: 0 });
/** The work her hands are on, by this test's own reading: the plants before her (watering), the rod a little out (fishing), what she holds, else the surface a step before her hands. */
function workOf(n, act) {
  const m = avg(n.hands), h = stage.nana.heading, f = { x: Math.sin(h), z: Math.cos(h) };
  if (/water/.test(act)) return { x: m.x + f.x * 0.4, y: stage.heightAt(m.x + f.x * 0.4, m.z + f.z * 0.4) + 0.15, z: m.z + f.z * 0.4 };
  if (/fish/.test(act) && n.prop && n.prop[0]) { const { a, b } = n.prop[0]; const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1; const k = Math.min(1, 0.4 / l); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }; }
  if (n.tools && n.tools.length) return avg(n.tools);
  return { x: m.x + f.x * 0.2, y: m.y - 0.02, z: m.z + f.z * 0.2 };
}
/** null, or what is wrong with this near shot. */
export function fault(pose, n, act) {
  const P = pose.pos, tanV = Math.tan((pose.fov * Math.PI) / 360);
  const inPic = (q, e = 0.97) => { const s = project(pose, q, A); return !s.behind && Math.abs(s.x) <= e && Math.abs(s.y) <= e; };
  const hd = n.head; const hs = project(pose, hd, A);
  let headIn = false; let area = 0; let hShare = 0;
  if (!hs.behind) {
    const rv = hd.r / (hs.depth * tanV); const rh = rv / A; hShare = rv; // (her head's height over the picture's: 2 rv / 2)
    const out = hs.y - rv >= 1 - 0.3 * rv || hs.y + rv <= -1 || Math.abs(hs.x) - rh >= 1; // (out, its chin edge at most: 15 % of its height)
    const whole = Math.abs(hs.x) + rh <= 0.97 && hs.y + rv <= 0.95 && hs.y - rv >= -0.97;
    if (!out && !whole) return { why: 'head cut', hShare };
    headIn = whole; area = whole ? (Math.PI * rv * rh) / 4 : 0;
    if (area > 0.3) return { why: `head ${Math.round(area * 100)} % of the picture`, hShare };
  }
  if (!n.hands.every((q) => inPic(q))) return { why: 'hands out', hShare };
  const w = workOf(n, act);
  if (!inPic(w)) return { why: 'work out', hShare };
  if (sight.near(P, 0.3)) return { why: 'lens at a solid', hShare };
  const lines = [...n.hands, { ...w, y: w.y + 0.03 }, ...(headIn ? [hd] : [])];
  if (lines.filter((q) => !sight(P, q)).length / lines.length < 0.7) return { why: 'hidden', hShare };
  return { why: null, hShare, headIn };
}

test('near shots: whole head with margin or none, head <= 30 % of the picture, hands and the work in it, the lens clear', { timeout: 900000 }, async () => {
  body.spawn('porch'); await cmd('body', { on: false });
  const why = {}; const kinds = {}; let n = 0; let ok = 0; let picked = 0; let hMax = 0; const byCase = {};
  for (const [spot, act] of CASES) {
    body.spawn(spot); await until(cmd('goto', { spot }));
    cmd('act', { name: act, sec: 120 }); await step(6);
    for (let k = 0; k < 3; k += 1) {
      await step(2.5);
      const st = readStageState({ stage, act, clock: { day: 0, phase: 'afternoon' } });
      if (st.nana.lying || st.nana.moving || !st.nana.head) continue;
      const d = createDirector({ seed: 5 + n, ...STREAM_STYLE_V2 }); d.setSight(sight);
      d.tick(st, 4); for (let i = 0; i < 10; i += 1) d.tick(st, 0.1);
      const poses = ['MED', 'CLOSE', 'INSERT'].flatMap((ty) => d.shots(ty, st).map((p) => [ty, p]));
      for (let i = 0; i < 400; i += 1) { const o = d.tick(st, 0.1); if (o.shot && /^(MED|CLOSE|INSERT)$/.test(o.shot.type) && o.pose && i % 10 === 0) { poses.push([`${o.shot.type}*`, o.pose]); picked += 1; } }
      for (const [ty, p] of poses) {
        n += 1; const f = fault(p, st.nana, act); const key = `${spot}/${act}`; kinds[key] = kinds[key] || {}; kinds[key][ty] = (kinds[key][ty] || 0) + 1; byCase[key] = byCase[key] || [0, 0]; byCase[key][1] += 1;
        if (!f.why) { ok += 1; byCase[key][0] += 1; if (f.headIn) hMax = Math.max(hMax, f.hShare); } else { const kk = `${ty} ${f.why}`; why[kk] = (why[kk] || 0) + 1; if (process.env.NEAR_LOG > 1) console.log(`# bad ${key} ${kk} near=${p.near} fov=${p.fov.toFixed(0)} hShare=${f.hShare.toFixed(2)}`); }
      }
    }
  }
  const rate = n ? ok / n : 0;
  console.log(`# near shots: ${ok}/${n} pass (${(rate * 100).toFixed(1)} %), ${picked} picked samples, head height share max ${(hMax * 100).toFixed(0)} %`);
  if (process.env.NEAR_LOG) { console.log('# why', JSON.stringify(why)); console.log('# by case', JSON.stringify(byCase)); console.log('# kinds', JSON.stringify(kinds)); }
  assert.ok(n >= 150, `${n} near shots to check`);
  // built, not filtered away: every case has its work shot (MED / CLOSE) and its hands insert. (Writing at the dining table:
  // her hands sink into the table top (the stage's desk clip at a higher table): no line to them, no near shot there.)
  // (Reading at the desk: the book in her lap under the desk top; her front is the wall, from her free sides the desk hides it.
  // Sewing / knitting at the sewing table: her big head is right over her lap; a hands insert with her head out of it stands
  // within 0.45 m of her forearm (the lab: the arm filled the picture): their work shot only.)
  const NONE = ['diningTable/life_write', 'desk/life_read']; const NO_INSERT = ['sewing/sew', 'sewing/life_knit'];
  const thin = CASES.map(([s, a]) => `${s}/${a}`).filter((k) => !NONE.includes(k) && !((kinds[k]?.MED || kinds[k]?.CLOSE) && (NO_INSERT.includes(k) || kinds[k]?.INSERT)));
  assert.deepEqual(thin, [], 'a case without its work shot or its hands insert');
  assert.ok(rate >= 0.95, `${(rate * 100).toFixed(1)} % pass: ${JSON.stringify(why)}`);
});
