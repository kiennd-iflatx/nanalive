// Generates stage/data/visitor-spots.json (docs/VISITORS.md "Areas"): the real layout (app/src/zoo-layout.js + the stage's walk grid)
// decides which candidate places are valid (walkable, apart, clear of paths, the gate, the bridge, Nana's own spots, pens).
//   node scripts/gen-visitor-spots.mjs   (input: scripts/visitor-spots-base.json, the hand-placed places) writes the file and prints what was dropped
// The old hand-placed places (porch, garden, table, jetty, campfire) are kept as they are (their ids are the brain's).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createStage } = await import(`${ROOT}/stage/src/index.js`);
const { zooHome, YARD_DATA, toStage } = await import(`${ROOT}/app/src/zoo-layout.js`);
const OLD = JSON.parse(fs.readFileSync(`${ROOT}/scripts/visitor-spots-base.json`, 'utf8'));
const stage = await createStage(null, { home: zooHome(), library: false });
const nav = stage.nav; const NS = Object.entries(stage.spots).map(([k, s]) => ({ k, x: s.x, z: s.z }));

// ── what must stay free ──
const R2 = (a) => a.map((n) => +n.toFixed(2));
const rectOf = ([a, b, c, d]) => { const p = toStage(a, b), q = toStage(c, d); return [Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z)]; };
const clear = [];
for (const r of YARD_DATA.paths) { const [x0, z0, x1, z1] = rectOf(r); const m = 0.5; if (x1 - x0 > 2 * m + 0.3 && z1 - z0 > 2 * m + 0.3) clear.push({ id: 'path', rect: R2([x0 + m, z0 + m, x1 - m, z1 - m]) }); }
clear.push({ id: 'bridge', rect: [-2.3, 10.6, 1.9, 19.2] });           // the bridge and both ends
clear.push({ id: 'gate', circle: [-0.4, 40.0, 3.6] });                 // the gate, the lanes in and out
clear.push({ id: 'door', circle: [0, 0.8, 1.6] });                     // the house door
clear.push({ id: 'campfire', circle: [11.0, 6.5, 3.4] });              // the fire (its ring seats are the campfire place)
const fenceBox = (id) => { const p = YARD_DATA.pieces.find((q) => q.id === id); const pts = p.segs.flatMap((s) => [toStage(s[0], s[1]), toStage(s[2], s[3])]); return [Math.min(...pts.map((a) => a.x)), Math.min(...pts.map((a) => a.z)), Math.max(...pts.map((a) => a.x)), Math.max(...pts.map((a) => a.z))]; };
const pens = ['coop_fence', 'pig_pen', 'paddock_fence'].map((id) => ({ id, rect: R2(fenceBox(id)) }));
const inRect = (x, z, [a, b, c, d], m = 0) => x > a - m && x < c + m && z > b - m && z < d + m;
const inClear = (x, z) => clear.some((c) => (c.rect ? inRect(x, z, c.rect) : Math.hypot(x - c.circle[0], z - c.circle[1]) < c.circle[2]));
const inPen = (x, z) => pens.some((p) => inRect(x, z, p.rect, 0.1));
const inYard = (x, z) => x > -30.8 && x < 36.3 && z > -35.5 && z < 41.4;
const nearNana = (x, z, d = 1.3) => NS.some((s) => Math.hypot(s.x - x, s.z - z) < d);
const gx = (x, z) => nav.clear(x, z, x, z) && [[.4, 0], [-.4, 0], [0, .4], [0, -.4]].every(([a, b]) => !nav.blocked(x + a, z + b)); // (a little room round it)

// ── the places ──
const places = {}; const placed = []; const dropped = [];
const keep = JSON.parse(JSON.stringify(OLD.places));
for (const k of ['porch', 'garden', 'table', 'jetty', 'campfire']) { places[k] = keep[k]; if (k !== 'campfire') for (const s of keep[k].spots) placed.push({ x: s.x ?? stage.spots[s.ref].x, z: s.z ?? stage.spots[s.ref].z }); }
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const face = (x, z, f) => +norm(Math.atan2(f[0] - x, f[1] - z)).toFixed(4);
let cur = null; let gcount = 0;
function place(name, at, near = [], extra = {}) { cur = places[name] = { at, near, wander: true, ...extra, spots: [] }; return cur; }
function put(id, x, z, facing, pose = 'stand', extra = {}) { cur.spots.push({ id, x: +x.toFixed(2), z: +z.toFixed(2), facing, pose, ...extra }); placed.push({ x, z }); }
const sepOk = (x, z, sep = 0.85) => placed.every((p) => Math.hypot(p.x - x, p.z - z) >= sep);
const valid = (x, z, o = {}) => inYard(x, z) && gx(x, z) && !inClear(x, z) && !inPen(x, z) && sepOk(x, z, o.sep) && !nearNana(x, z, o.nana ?? 1.3);
let nid = {};
let sd = 12345; const rnd = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = sd; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const jit = (x, z, o) => { for (let k = 0; k < 6; k += 1) { const jx = x + (rnd() - 0.5) * 1.3; const jz = z + (rnd() - 0.5) * 1.3; if (valid(jx, jz, o)) return [jx, jz]; } return [x, z]; };
const idOf = (n) => `${n}_${(nid[n] = (nid[n] || 0) + 1)}`;
/** n spots round a focus (angles deg, 0 = +z, 90 = +x), pushed outward from r0 to r1 until valid; facing the focus. */
function around(F, n, [r0, r1], [a0 = 0, a1 = 360] = [], o = {}) {
  const id = o.id || cur.name || 'x'; const span = a1 - a0; let got = 0;
  for (let i = 0; i < n; i += 1) {
    const base = a0 + (span * (i + 0.5)) / n; let ok = false;
    for (const da of [0, 14, -14, 28, -28, 45, -45]) {
      const a = ((base + da) * Math.PI) / 180;
      for (let r = r0; r <= r1 + 1e-6; r += 0.3) { const x = F[0] + Math.sin(a) * r; const z = F[1] + Math.cos(a) * r; if (valid(x, z, o)) { put(idOf(id), x, z, face(x, z, F), o.pose || 'stand', o.extra); ok = true; got += 1; break; } }
      if (ok) break;
    }
    if (!ok) dropped.push(`${id} slot ${i} round ${F}`);
  }
  return got;
}
/** a small group of k round a centre, facing each other (a chat), in one `grp`. */
function group(C0, k, r = 0.62, rot = 20, o = {}) {
  const offs = [[0, 0]]; for (const d of [0.8, 1.6, 2.4, 3.2]) for (let q = 0; q < 8; q += 1) offs.push([Math.sin((q * Math.PI) / 4) * d, Math.cos((q * Math.PI) / 4) * d]);
  for (const [ox, oz] of offs) {
    const C = [C0[0] + ox, C0[1] + oz]; const pts = [];
    for (let i = 0; i < k; i += 1) { const a = ((rot + (360 * i) / k) * Math.PI) / 180; pts.push([C[0] + Math.sin(a) * r, C[1] + Math.cos(a) * r]); }
    if (!pts.every(([x, z], i) => valid(x, z, { sep: 0.7, ...o }) && pts.every(([x2, z2], j) => j <= i || Math.hypot(x - x2, z - z2) >= 0.7))) continue;
    const gid = `g${++gcount}`; for (const [x, z] of pts) put(idOf(cur.name), x, z, face(x, z, C), 'stand', { grp: gid }); return k;
  }
  dropped.push(`${cur.name} group of ${k} at ${C0}`); return 0;
}
/** n spots along a fence side from t0..t1 (0..1), `off` m outside it, facing in. side: N (z min) S (z max) W (x min) E (x max). */
function fence(id, side, n, [t0, t1] = [0.15, 0.85], off = 0.95, o = {}) {
  const [x0, z0, x1, z1] = fenceBox(id); const nm = cur.name;
  for (let i = 0; i < n; i += 1) {
    const t = t0 + ((t1 - t0) * (i + 0.5)) / n; let x; let z; let f;
    if (side === 'N') { x = x0 + (x1 - x0) * t; z = z0 - off; f = 0; } if (side === 'S') { x = x0 + (x1 - x0) * t; z = z1 + off; f = Math.PI; }
    if (side === 'W') { x = x0 - off; z = z0 + (z1 - z0) * t; f = Math.PI / 2; } if (side === 'E') { x = x1 + off; z = z0 + (z1 - z0) * t; f = -Math.PI / 2; }
    let ok = false;
    for (const [dx, dz] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.9, 0.9], [-0.9, -0.9]]) { if (valid(x + dx, z + dz, { nana: 1.1, ...o })) { put(idOf(nm), x + dx, z + dz, +f.toFixed(4), 'stand'); ok = true; break; } }
    if (!ok) dropped.push(`${nm} fence ${id} ${side} ${i}`);
  }
}
const one = (x0, z0, f, o = {}) => { if (!valid(x0, z0, o)) { dropped.push(`${cur.name} one ${x0},${z0}`); return; } const [x, z] = jit(x0, z0, o); const ff = typeof f === 'number' ? f + (rnd() - 0.5) * 0.3 : face(x, z, f); put(o.id || idOf(cur.name), x, z, +ff.toFixed(4), o.pose || 'stand', o.extra); };
const nm = (n) => { cur.name = n; };

// near lists are Nana's own spot names (a place the chat uses when she is at one of them)
place('front', [0, 8], ['spawn', 'yard', 'lampPost', 'lamp', 'snowman', 'path']); nm('front');
group([-5.2, 8.5], 3); group([4.6, 9.0], 3, 0.62, 60); group([-6.5, 5.5], 2, 0.6); around([-4.2, 10.9], 2, [1.2, 2.2]);
place('porchlawn', [0, 6], ['doorOutside', 'steps']); nm('porchlawn'); group([-4.8, 4.4], 2, 0.6); group([3.8, 5.0], 3); group([7.0, 5.0], 2, 0.6);
place('eastlawn', [16, 4], ['plot', 'plotLogs', 'bed_6']); nm('eastlawn'); group([17.5, 5.0], 3); group([9.5, 2.0], 2, 0.6); group([21, 9.5], 3); around([20.4, 2.8], 3, [1.4, 2.4]); group([15.5, -5.2], 2);
place('backyard', [-1, -14], ['laundryLine', 'laundry', 'laundryA', 'laundryB', 'compost']); nm('backyard'); group([-3.6, -14.2], 3); around([0.8, -10.2], 3, [2.1, 3.1]); group([3, -20.5], 2, 0.6); group([-6.8, -19], 2, 0.6);
place('garden_out', [12.6, -9.7], ['bedCarrot', 'bedCabbage', 'bedPumpkin', 'bedBeet', 'gardenGate', 'bed_1', 'bed_2', 'bed_3', 'bed_4']); nm('garden_out');
fence('garden_fence', 'E', 3, [0.2, 0.8]); fence('garden_fence', 'N', 3, [0.2, 0.8], 1.0); fence('garden_fence', 'W', 1, [0.2, 0.3]);
place('shed', [14.4, -19.4], ['shed', 'shedDoor', 'compost']); nm('shed'); around([14.4, -19.4], 4, [2.2, 3.4], [30, 330]);
place('orchard', [12, -29], ['orchard', 'appleTree', 'appleTree2', 'orchardBench']); nm('orchard'); group([15.5, -30], 3); group([6.5, -31.5], 3, 0.62, 80); around([0.3, -18.5], 2, [1.6, 2.6]); group([20, -26], 2, 0.6);
cur.spots.push(); // (the orchard's two bench seats and the yard_orchard stand are added below)
place('meadow', [-8, -30], ['meadow']); nm('meadow'); group([-8, -29.5], 3); group([-17, -30], 2, 0.6); around([-9.9, -25.5], 3, [2, 3.2]); group([-20, -36], 2, 0.6);
place('windmill', [-13.2, -20], ['windmill', 'windmillDoor']); nm('windmill'); around([-13.2, -20], 6, [3.6, 5], [0, 360]);
place('coop', [-13.4, 0], ['coop', 'coopGate', 'coopDoor', 'coopNest', 'feedBin', 'hay']); nm('coop'); fence('coop_fence', 'E', 3, [0.15, 0.7], 0.9); fence('coop_fence', 'W', 2, [0.3, 0.7], 0.9); fence('coop_fence', 'S', 2, [0.3, 0.7], 1.0);
place('pigs', [-12.8, 25.5], ['pigPen']); nm('pigs'); fence('pig_pen', 'W', 2, [0.3, 0.7]); fence('pig_pen', 'N', 2, [0.3, 0.7]); fence('pig_pen', 'S', 2, [0.3, 0.7]); fence('pig_pen', 'E', 1, [0.2, 0.3]);
place('hutch', [-14.4, 36.6], ['hutch']); nm('hutch'); fence('paddock_fence', 'N', 2, [0.3, 0.7]); fence('paddock_fence', 'E', 2, [0.3, 0.7], 0.95); fence('paddock_fence', 'S', 1, [0.4, 0.6], 0.9); fence('paddock_fence', 'W', 1, [0.4, 0.6]);
place('well', [-8.4, 20.8], ['well', 'wellFront']); nm('well'); around([-8.4, 20.8], 4, [1.9, 3.2]);
place('beehive', [-17.4, 20.6], ['beehive', 'beehiveView']); nm('beehive'); around([-17.4, 20.6], 3, [2, 3.2]);
place('vegrows', [-24.2, 29.4], ['vegRows', 'bed_5']); nm('vegrows'); around([-24.2, 29.4], 5, [3.4, 5.2]);
place('wheat', [-24, -10], ['wheatField', 'wheat', 'wheatB', 'scarecrow']); nm('wheat'); around([-25.2, -7], 4, [3.2, 4.6]); around([-25.2, -10], 3, [1.8, 2.8]); around([-23.2, -24], 3, [5.2, 6.4]);
place('maize', [-25.2, 1], ['maize']); nm('maize'); one(-22.4, -1.8, -Math.PI / 2); group([-22.6, 2.2], 2, 0.5, 0);
place('sunflower', [-25.2, 9], ['sunflowers', 'flowers']); nm('sunflower'); one(-22.4, 6.6, -Math.PI / 2); one(-22.6, 10.8, -Math.PI / 2); one(-27.5, 10.9, Math.PI / 2); one(-23.8, 12.7, Math.PI);
place('banks', [-2, 15], ['stones', 'path']); nm('banks');
group([-25, 11.4], 2, 0.5, 90); one(-14.5, 11.5, 0); group([-8.5, 11.5], 2, 0.5, 90); one(6.5, 11.6, 0); group([13.5, 11.5], 2, 0.5, 90); one(19.5, 11.5, 0.2);
group([-24, 18.2], 2, 0.5, 90); one(-17.5, 18.1, Math.PI); one(-4.5, 18.3, Math.PI); group([6.5, 18.4], 2, 0.5, 90); one(12, 18.4, Math.PI); one(19, 18.9, Math.PI);
place('bridge', [-0.2, 14.4], ['bridge']); nm('bridge'); one(-3.0, 11.3, 0.7); one(2.6, 11.3, -0.7); one(-3.0, 18.3, 2.4); one(2.6, 18.3, -2.4);
place('pondbank', [27, 25], ['pond', 'boat', 'jetty']); nm('pondbank'); group([24.6, 21.3], 2, 0.5, 0); one(24.7, 25, Math.PI / 2); one(24.5, 33, Math.PI / 2); group([24.4, 35], 2, 0.5, 0); group([25.5, 11.6], 2, 0.5, 90); one(32, 11.5, 0); one(28.5, 11.7, 0); one(26.5, 37.5, Math.PI); group([31.5, 37.6], 2, 0.5, 90);
place('playground', [9, 29], ['swing', 'seesaw', 'carousel']); nm('playground'); around([9.4, 25.8], 4, [1.8, 3.4], [20, 380]); around([6.6, 32.4], 4, [2.6, 3.8]); around([12, 32.4], 6, [3.0, 4.0]); group([13.5, 28.2], 3, 0.62, 40);
place('treehouse', [32, -1], ['treehouse', 'hillTop', 'telescope']); nm('treehouse'); around([34.4, -1], 4, [2.4, 5], [160, 380]); around([34.6, 1.9], 2, [1.5, 2.6]); group([27, -5.5], 2, 0.6); group([22.4, -1.8], 2, 0.6, 90);
place('gatefront', [3, 36], ['gate', 'gateSign', 'mailbox', 'gateBell']); nm('gatefront'); group([9, 37.2], 3); group([-5.5, 36], 3, 0.62, 70); group([6.4, 30.5], 2, 0.6); group([-3.5, 30], 2, 0.6); around([-18.4, 25.5], 1, [1, 2]);
// the old yard places: same ids (the brain knows them), moved to the area they belong to, off Nana's own spots
const oldYard = { yard_coop: ['coop', -8.8, 5.6, 'coopGate'], yard_pigs: ['pigs', -9.0, 23.4, 'pigPen'], yard_pond: ['pondbank', 24.7, 18.6, 'pond'], yard_well: ['well', -9.8, 19.3, 'well'], yard_bees: ['beehive', -16.0, 18.7, 'beehive'], yard_stones: ['banks', -12.0, 18.1, 'stones'], yard_orchard: ['orchard', 8.0, -21.7, 'orchardBench'], yard_swing: ['playground', 7.9, 27.4, null], yard_lamp: ['front', -3.2, 8.6, null], yard_snowman: ['front', 4.6, 8.1, null] };
for (const [id, [pl, x, z, f]] of Object.entries(oldYard)) { cur = places[pl]; const o = { id, sep: 0.7, nana: 0.9 }; let got = null; for (let r = 0; r <= 2.4 && !got; r += 0.3) for (let q = 0; q < 12 && !got; q += 1) { const xx = x + Math.sin((q * Math.PI) / 6) * r; const zz = z + Math.cos((q * Math.PI) / 6) * r; if (valid(xx, zz, o)) got = [xx, zz]; } if (got) put(id, got[0], got[1], f ? face(got[0], got[1], [stage.spots[f].x, stage.spots[f].z]) : OLD.places.yard.spots.find((s) => s.id === id).facing, 'stand'); else dropped.push(`old ${id}`); }
// benches (seats: sit, seatTop 0.45): the yard's benches face the view
const benches = [['playground', 'bench_east', [5.4, 26.2], 1.5708, 'sit_e'], ['orchard', 'bench_orchard', [9.3, -23.5], -1.5708, 'sit_o'], ['gatefront', 'bench_gate', [6.2, 41.6], 3.1416, 'sit_g']];
for (const [pl, , [bx, bz], f, key] of benches) { cur = places[pl]; for (const dz of [-0.5, 0.5]) { const x = bx; const z = bz + dz; if (!nearNana(x, z, 0.7) && sepOk(x, z, 0.6)) put(`${key}_${dz < 0 ? 1 : 2}`, x, z, f, 'sit', { seatTop: 0.45, grp: `b${key}` }); else dropped.push(`bench ${key}`); } }
// the old hand-placed places keep their ids: the campfire ring is data (resolved in the page)
for (const P of Object.values(places)) { delete P.name; for (const s of P.spots) if (s.pose === 'sit' && !s.seatTop && !s.item && !s.ref) s.seatTop = 0.45; }
const G0 = OLD.gate.inside; let unreach = 0;
for (const P of Object.values(places)) P.spots = P.spots.filter((sp) => { if (sp.ref || OLD.places[sp.id.split('_')[0]] || nav.path(G0[0], G0[1], sp.x, sp.z)) return true; unreach += 1; dropped.push(`unreachable ${sp.id} ${sp.x},${sp.z}`); return false; });
const out = { _doc: OLD._doc.replace(/\.$/, '') + '. Areas (docs/VISITORS.md): generated by scripts/gen-visitor-spots.mjs from the real layout; grp = a small group that faces each other (the crowd fills a group before it opens another), keepClear = what must stay free (path middles, the bridge, the gate, the door, the fire), pens = fenced interiors (no stroll point inside).', gate: OLD.gate, keepClear: clear, pens, places };
fs.writeFileSync(`${ROOT}/stage/data/visitor-spots.json`, `${JSON.stringify(out, null, 1).replace(/\{\n\s+"id": ([^}]*?)\n\s+\}/g, (m) => m.replace(/\n\s+/g, ' '))}\n`);
const tot = Object.values(places).reduce((a, P) => a + P.spots.length + (P.ring ? P.ring.n - 1 : 0), 0);
console.log(Object.entries(places).map(([k, P]) => `${k}:${P.spots.length + (P.ring ? P.ring.n - 1 : 0)}`).join(' '), '\nTOTAL', tot, '\nDROPPED', dropped.length, dropped.join('\n  '));
