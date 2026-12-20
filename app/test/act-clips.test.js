// (bugs 20/12 evening) Every act the brain can send resolves to motions that exist (no bind pose, no frozen half act), an unknown
// name falls back to standing at rest, and no body motion holds both arms straight out level at the shoulders (the "T-pose" the
// owner saw at 12:28 was the old dance / spin / cheer keys passing through it for a third of their time).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { ACT_MAP, POSTURE_MAP, actEntry, actRefs, ACT_SPOT } from '../../stage/src/act-map.js';
import { CLIPS } from '../../stage/src/nana/clips.js';
import { createNana } from '../../stage/src/nana/nana.js';
import { KIND_ACTS, ANIMAL_THINGS, STAND_INSTEAD } from '../src/body-v2.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const cfg = read('../../brain/config.json');
const resident = read('../game-copy/shared/game-data/resident.json').resident || read('../game-copy/shared/game-data/resident.json');
function treeActs() {
  const out = new Set(); const dir = new URL('../../brain/trees/', import.meta.url);
  const walk = (n) => { if (n && n.name === 'Act' && typeof n.args?.name === 'string' && !n.args.name.includes('{')) out.add(n.args.name); for (const c of n?.children || []) walk(c); };
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) walk(read(`../../brain/trees/${f}`).root);
  return out;
}

test('every act name the brain, its trees and the page use resolves to hand-made clips that exist', () => {
  const names = new Set([...cfg.acts, ...cfg.postures, ...resident.acts, ...resident.postures, ...resident.micro.acts, ...treeActs(),
    ...Object.keys(ACT_SPOT), ...Object.values(KIND_ACTS).flat(), ...ANIMAL_THINGS.flatMap((t) => t.acts), ...Object.values(STAND_INSTEAD)]);
  for (const l of resident.loop || []) { if (l.act) names.add(l.act); if (l.posture) names.add(l.posture); }
  const bad = [];
  for (const n of names) {
    const e = actEntry(n); if (!e) { bad.push(`${n}: no entry`); continue; }
    if (!CLIPS[e.clip]) bad.push(`${n}: clip ${e.clip} is not hand-made`); // (library clips load late or not at all: never the act's own)
    for (const c of actRefs(e).clips) if (!CLIPS[c] && !/^ual_/.test(c)) bad.push(`${n}: ${c}`);
  }
  assert.deepEqual(bad, []);
  assert.ok(names.size > 60, `${names.size} names`);
});

test('an unknown act or motion: she stands at rest (idle), never the bind pose', async () => {
  const n = createNana({ rand: () => 0.5 });
  await Promise.race([n.actor.act('life_no_such_thing'), new Promise((r) => setTimeout(r, 50))]);
  for (let i = 0; i < 20; i++) n.update(1 / 30);
  assert.equal(n.motion, 'idle');
  n.play('no_such_clip'); for (let i = 0; i < 20; i++) n.update(1 / 30);
  assert.equal(n.motion, 'idle');
});

test('no body motion holds both arms straight out level (a T) for more than a passing 10 % of it', () => {
  const n = createNana({ rand: () => 0.5 }); n.useLibrary = false;
  const v = new THREE.Vector3(); const w = new THREE.Vector3(); const q = new THREE.Quaternion();
  const bad = [];
  for (const [name, c] of Object.entries(CLIPS)) {
    if (c.mask || /^ual_/.test(name)) continue;
    n.play(name, { fade: 0 }); let tee = 0; const N = 40;
    for (let i = 0; i <= N; i++) {
      n.anim.base.at(-1).t = (c.dur * i) / N; n.anim.update(0); n.object3d.updateMatrixWorld(true);
      q.copy(n.model.bones.Spine2.getWorldQuaternion(q)).invert();
      const level = ['Left', 'Right'].every((s) => { n.model.bones[`${s}Arm`].getWorldPosition(v); n.model.bones[`${s}Hand`].getWorldPosition(w); const d = w.sub(v).applyQuaternion(q); return Math.abs(d.x) / d.length() > 0.8 && Math.abs(d.y) / d.length() < 0.45; });
      if (level) tee++;
    }
    if (tee / (N + 1) > 0.1) bad.push(`${name}: ${tee}/${N + 1}`);
  }
  assert.deepEqual(bad, []);
});

test('the fishing acts: waiting casts again every 10-15 s; "quăng cần" is the cast; the rod rides on her shoulder walking', () => {
  assert.deepEqual(ACT_MAP.life_fish_wait.sprinkle, { clips: ['fish_cast'], everySec: [10, 15], body: true });
  assert.equal(ACT_MAP.life_fish_cast.clip, 'fish_cast');
  assert.equal(ACT_MAP.life_carry_rod.prop, 'rod'); assert.equal(ACT_MAP.life_carry_rod.layer, 'carry_rod');
  assert.ok(CLIPS.carry_rod.mask && CLIPS.milk_cow && CLIPS.feed_sheep);
  assert.equal(ACT_MAP.life_milk_cow.animal, 'cow'); assert.equal(ACT_MAP.life_feed_sheep.animal, 'sheep');
  assert.ok(POSTURE_MAP.sit_chair);
});
