// Indoor seats (owner 20/12: "ngồi bàn ghế ... chưa chính xác"): each chair / stool is tucked to its table (the seat front ~0.06 m
// under the table edge), her spot is on the seat's middle and her hips sit 0.1–0.2 m from the table's edge (hands on the top,
// knees under, belly not in it); the seat heights are the real tops of the cushions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../src/index.js';
import { CLIPS } from '../src/nana/clips.js';

const home = JSON.parse(fs.readFileSync(new URL('../data/home.json', import.meta.url), 'utf8'));
const stageP = createStage(null, { library: false });
const item = (id) => home.items.find((i) => i.id === id);
// [chair item, its spot, the table item, the table's half depth (m), the seat's depth offset sit z (m)]
const PAIRS = [['deskChair', 'desk', 'desk', 0.3, 0.04], ['diningChairN', 'table', 'diningTable', 0.4, 0.04], ['diningChairS', 'diningTableS', 'diningTable', 0.4, 0.04], ['sewingStool', 'sewing', 'sewingTable', 0.275, 0]];

for (const [cid, spot, tid, half, sitZ] of PAIRS) {
  test(`${cid}: tucked to the table, her spot on the seat, hips close to the table edge`, () => {
    const c = item(cid); const t = item(tid); const sp = home.spots[spot];
    assert.ok(sp && sp.seat && sp.item === tid, `${spot} is a seat spot of ${tid}`);
    const fz = Math.cos(sp.facing); // her facing (+z or -z)
    const seatZ = c.at[1] + Math.cos(c.rot || 0) * sitZ; // the seat's middle
    assert.ok(Math.abs(seatZ - (sp.z - fz * 0.02)) < 0.03, `her hips (spot - 0.02 back) are on the seat middle: seat ${seatZ.toFixed(2)} spot ${sp.z}`);
    const edge = t.at[1] - fz * half; // the table's near edge (the side her chair is on)
    const hipGap = Math.abs((sp.z - fz * 0.02) - edge);
    assert.ok(hipGap >= 0.1 && hipGap <= 0.2, `hips ${hipGap.toFixed(2)} m from the edge`);
    assert.equal(Math.sign(edge - sp.z), Math.sign(fz), 'the table is in front of her');
    assert.ok(Math.abs(c.at[0] - sp.x) < 0.01 && Math.abs(c.at[0] - t.at[0]) < 0.8, 'the chair is in line with her and the table');
  });
}

test('the seat heights are the real tops (she does not sink into a cushion)', async () => {
  const s = await stageP;
  const top = { armchair: 0.28, rocker: 0.33, bench: 0.29, windowSeat: 0.36 };
  for (const [k, y] of Object.entries(top)) {
    const it = Object.values(s.home.items).find((i) => i.kind === k);
    assert.ok(it, k); assert.equal(it.def.sit[1], y, `${k} sit height`);
  }
  assert.ok(Math.abs(s.spots.window.y - 0.12) < 0.005, `window seat spot y ${s.spots.window.y}`);
});

test('the desk and the sewing table have the marks her hands reach (clip reach, only when she is at the table)', async () => {
  const s = await stageP;
  for (const h of ['desk.paper', 'desk.deskLeft', 'sewingTable.sewLeft', 'sewingTable.sewRight']) assert.ok(s.hooks[h], h);
  assert.deepEqual(CLIPS.sit_write.reach.map((r) => r.target), ['paper', 'deskLeft']);
  assert.deepEqual(CLIPS.knit.reach.map((r) => r.target), ['sewLeft', 'sewRight']);
  // the marks lie within an arm's reach of her hips (0.4 m at most: measured on the page, the hand arrives)
  for (const [spot, hooks] of [['desk', ['desk.paper', 'desk.deskLeft']], ['sewing', ['sewingTable.sewLeft', 'sewingTable.sewRight']]]) {
    const sp = s.spots[spot];
    for (const h of hooks) { const o = s.hooks[h]; const p = o.getWorldPosition ? o.getWorldPosition(new (s.nana.position.constructor)()) : o; assert.ok(Math.hypot(p.x - sp.x, p.z - sp.z) <= 0.42, `${h} ${Math.hypot(p.x - sp.x, p.z - sp.z).toFixed(2)} m`); }
  }
});
