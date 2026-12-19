// The UAL library (assets/ual/UAL1_Standard.glb, CC0) on Nana: loads, its clips are sound on her skeleton, and with it
// loaded the acts, walking and talking use it where act-map.js prefers it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { loadUAL, UAL_PICK } from '../src/nana/ual.js';
import { CLIPS } from '../src/nana/clips.js';
import { createNana } from '../src/nana/nana.js';
import { ACT_MAP, checkMap } from '../src/act-map.js';

const buf = fs.readFileSync(new URL('../assets/ual/UAL1_Standard.glb', import.meta.url));
const names = await loadUAL(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const DT = 1 / 30;
const frames = async (n, k) => { for (let i = 0; i < k; i += 1) { n.update(DT); await new Promise((r) => setImmediate(r)); } };

test('all picked UAL clips load onto Nana', () => {
  assert.deepEqual(names.sort(), Object.values(UAL_PICK).map((v) => v.name).sort());
  assert.deepEqual(checkMap(), []);
});

test('UAL clips on her skeleton: feet stay above the ground, loops close', () => {
  for (const name of names) {
    const c = CLIPS[name];
    const n = createNana({ rand: () => 0.5 });
    n.useLibrary = false;
    n.play(name, { fade: 0 });
    let low = Infinity;
    const at = (t) => { n.anim.base.at(-1).t = t; n.anim.update(0); n.object3d.updateMatrixWorld(true); };
    for (let i = 0; i <= 40; i += 1) {
      at((c.dur * i) / 40);
      for (const s of ['Left', 'Right']) low = Math.min(low, n.model.bones[`${s}Foot`].getWorldPosition(new THREE.Vector3()).y);
    }
    assert.ok(low > 0.0, `${name}: a foot goes ${low.toFixed(3)} m into the ground`);
    if (c.loop) {
      at(0); const a = Object.fromEntries(Object.entries(n.model.bones).map(([k, b]) => [k, b.quaternion.clone()]));
      at(c.dur); let worst = 0;
      for (const [k, b] of Object.entries(n.model.bones)) worst = Math.max(worst, 2 * Math.acos(Math.min(1, Math.abs(b.quaternion.dot(a[k])))) * 180 / Math.PI);
      assert.ok(worst < 6, `${name}: loop seam ${worst.toFixed(1)}°`);
    }
  }
});

test('with the library: walking uses it, idle and sitting stay hand-made (round 2), talking only from UAL\'s stance; acts still land', async () => {
  const n = createNana({ rand: () => 0.9 });
  n.play('idle', { fade: 0 }); assert.equal(n.motion, 'idle');
  n.walkTo({ x: 0, z: 2 }, { speed: 0.5 }); await frames(n, 3); assert.equal(n.walk.clip, 'ual_walk');
  const m = createNana({ rand: () => 0.9 }); m.walkTo({ x: 0, z: 2 }, { speed: 1.0 }); assert.equal(m.walk.clip, 'walk', 'too fast for the UAL walk: the hand-made one');
  await frames(n, 300); assert.equal(n.motion, 'idle');
  n.play('ual_idle', { fade: 0 }); n.talk(true); await frames(n, 2); assert.equal(n.motion, 'ual_idle_talk');
  n.talk(false); await frames(n, 2); assert.equal(n.motion, 'ual_idle');
  n.actor.act('life_read'); await frames(n, 90); assert.equal(n.motion, 'sit_read');
  n.actor.act('home_water'); await frames(n, 150); assert.equal(n.motion, 'water'); // (stage-motion2: up, one step out, then the act)
  for (const name of Object.keys(ACT_MAP)) { n.actor.act(name); await frames(n, 75); assert.ok(CLIPS[n.motion], `${name}: ${n.motion}`); }
  n.useLibrary = false; n.walkTo({ x: 1, z: 1 }, { speed: 0.5 }); assert.equal(n.walk.clip, 'walk_slow');
});
