// (donations, owner 20/12: "làm thêm điệu múa vào", "kho tủ đồ") The page's fx / dance / wear ops: every dance is a real clip
// of 10–15 s with no T-pose arms, every wardrobe item puts something on her (a piece on her head or neck, or her clothes
// repainted) and comes off again, the ops' arguments are checked, and the brain's list (stage/data/perform.json) is the code's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { CLIPS } from '../../stage/src/nana/clips.js';
import { actEntry } from '../../stage/src/act-map.js';
import { createNana } from '../../stage/src/nana/nana.js';
import { DANCES } from '../../stage/src/nana/dances.js';
import { WARDROBE, wear, wardrobeTick, wornOf } from '../../stage/src/nana/wardrobe.js';
import { parsePerform, performList, FX_KINDS, wearPuffDue, WEAR_PUFF_GAP_MS } from '../src/perform-ops.js';

test('the dances: at least 8, each one hand-made body clip of 10-15 s that loops, an act name the body can play', () => {
  assert.ok(DANCES.length >= 8, `${DANCES.length} dances`);
  assert.equal(new Set(DANCES.map((d) => d.id)).size, DANCES.length);
  for (const d of DANCES) {
    const c = CLIPS[d.clip];
    assert.ok(c && !c.mask && c.loop, `${d.id}: ${d.clip}`);
    assert.ok(c.dur >= 10 && c.dur <= 15, `${d.id}: ${c.dur} s`);
    assert.equal(d.sec, c.dur);
    assert.equal(actEntry(d.clip).clip, d.clip);
    assert.ok(d.vi && d.en && ['full', 'wide'].includes(d.cam));
  }
  assert.ok(DANCES.some((d) => d.pets), 'a dance with the pets');
});

test('no dance holds both arms straight out level (a T) for more than 10 % of it, and she keeps her feet near the ground', () => {
  const n = createNana({ rand: () => 0.5 }); n.useLibrary = false;
  const v = new THREE.Vector3(); const w = new THREE.Vector3(); const q = new THREE.Quaternion();
  const bad = [];
  for (const d of DANCES) {
    const c = CLIPS[d.clip]; n.play(d.clip, { fade: 0 }); let tee = 0; const N = 60; let low = Infinity; let high = -Infinity;
    for (let i = 0; i <= N; i++) {
      n.anim.base.at(-1).t = (c.dur * i) / N; n.anim.update(0); n.object3d.updateMatrixWorld(true);
      q.copy(n.model.bones.Spine2.getWorldQuaternion(q)).invert();
      if (['Left', 'Right'].every((s) => { n.model.bones[`${s}Arm`].getWorldPosition(v); n.model.bones[`${s}Hand`].getWorldPosition(w); const e = w.sub(v).applyQuaternion(q); return Math.abs(e.x) / e.length() > 0.8 && Math.abs(e.y) / e.length() < 0.45; })) tee++;
      const f = Math.min(n.model.bones.LeftToeBase.getWorldPosition(v).y, n.model.bones.RightToeBase.getWorldPosition(w).y);
      low = Math.min(low, f); high = Math.max(high, f);
    }
    if (tee / (N + 1) > 0.1) bad.push(`${d.id}: T ${tee}/${N + 1}`);
    if (low < -0.06 || high > 0.25) bad.push(`${d.id}: feet ${low.toFixed(2)}..${high.toFixed(2)} m`);
  }
  assert.deepEqual(bad, []);
});

test('every wardrobe item puts something on her, an outfit brings its hat, and "default" takes everything off', () => {
  assert.ok(WARDROBE.length >= 12);
  for (const need of ['straw_hat', 'wool_hat', 'rain_hat', 'raincoat', 'holiday_red', 'scarf_red', 'santa_hat']) assert.ok(WARDROBE.some((w) => w.id === need), need);
  const n = createNana({ rand: () => 0.5 }); n.useLibrary = false;
  const bare = n.model.parts.Spine2.geometry;
  for (const it of WARDROBE) {
    const r = wear(n, it.id); wardrobeTick(n, 1);
    assert.ok(r.ok, it.id);
    if (it.slot === 'outfit') {
      assert.notEqual(n.model.parts.Spine2.geometry, bare, `${it.id}: her clothes repainted`);
      for (const x of it.with || []) assert.ok(Object.values(wornOf(n)).includes(x), `${it.id} brings ${x}`);
    } else {
      const m = n.model.bones[it.slot === 'hat' ? 'Head' : 'Spine2'].children.find((o) => o.name === `nana:wear:${it.id}`);
      assert.ok(m && m.geometry.attributes.position.count >= 24, `${it.id}: a piece on her`);
      if (it.slot === 'hat') assert.equal(n.model.hat.visible, false, `${it.id}: her cap hides under it`);
    }
    wear(n, 'default'); wardrobeTick(n, 1);
    assert.deepEqual(wornOf(n), { hat: null, neck: null, outfit: null });
    assert.equal(n.model.parts.Spine2.geometry, bare);
    assert.equal(n.model.hat.visible, true);
    assert.equal(n.model.bones.Head.children.some((o) => /^nana:wear:/.test(o.name)), false, `${it.id}: off again`);
  }
  assert.equal(wear(n, 'no_such_hat').ok, false);
  // a new model (setLook / setHat build one): what she wears comes back on it
  wear(n, 'santa_hat'); n.setHat(true); wardrobeTick(n, 0.016);
  assert.ok(n.model.bones.Head.children.some((o) => o.name === 'nana:wear:santa_hat'));
});

test('the ops: fx kinds, dance ids, wear items are checked; seconds clamped', () => {
  for (const k of FX_KINDS) assert.equal(parsePerform({ op: 'fx', kind: k }).ok, true);
  assert.equal(parsePerform({ op: 'fx', kind: 'lasers' }).ok, false);
  assert.equal(parsePerform({ op: 'fx', kind: 'fireworks', sec: 999 }).args.sec, 30);
  assert.equal(parsePerform({ op: 'fx', kind: 'hearts', sec: 'x' }).args.sec, 6);
  assert.deepEqual(parsePerform({ op: 'dance', id: 'twist', sec: 20 }).args, { id: 'twist', sec: 20 });
  assert.deepEqual(parsePerform({ op: 'dance', id: 'dance_twist' }).args, { id: 'twist', sec: null });
  assert.deepEqual(parsePerform({ op: 'dance' }).args, { id: null, sec: null });
  assert.equal(parsePerform({ op: 'dance', id: 'random', sec: 1 }).args.sec, 4);
  assert.equal(parsePerform({ op: 'dance', id: 'moonwalk' }).ok, false);
  assert.deepEqual(parsePerform({ op: 'wear', item: 'raincoat' }).args, { item: 'raincoat', slot: null });
  assert.deepEqual(parsePerform({ op: 'wear', item: null, slot: 'hat' }).args, { item: null, slot: 'hat' });
  assert.equal(parsePerform({ op: 'wear', item: 'default' }).ok, true);
  assert.equal(parsePerform({ op: 'wear', item: 'tuxedo' }).ok, false);
  assert.equal(parsePerform({ op: 'say' }).ok, false);
});

test("the brain's list stage/data/perform.json is the code's (write it again: node app/scripts/perform-list.mjs)", () => {
  const file = JSON.parse(fs.readFileSync(new URL('../../stage/data/perform.json', import.meta.url), 'utf8'));
  assert.deepEqual(file, JSON.parse(JSON.stringify(performList())));
});

test('one outfit change (the brain sends 3 wear ops, outfit / hat / neck) makes ONE puff; the next change later its own', () => {
  let at = -Infinity; let puffs = 0;
  const op = (t) => { if (wearPuffDue(at, t)) { at = t; puffs += 1; } };
  [1000, 1004, 1009].forEach(op);
  assert.equal(puffs, 1, 'three ops of one change: one puff');
  op(1000 + WEAR_PUFF_GAP_MS + 500);
  assert.equal(puffs, 2, 'a change 2 s later: a puff of its own');
});

test('a scarf for every colour the polls / donations / weather name (protocol WEAR_COLOURS): 1:1, in the brain\'s list', () => {
  const file = JSON.parse(fs.readFileSync(new URL('../../stage/data/perform.json', import.meta.url), 'utf8'));
  const necks = file.wardrobe.filter((w) => w.slot === 'neck').map((w) => w.id);
  for (const c of ['red', 'yellow', 'blue', 'green', 'white', 'pink', 'brown']) assert.ok(necks.includes(`scarf_${c}`), `scarf_${c}`);
  assert.equal(necks.length, 7);
});
