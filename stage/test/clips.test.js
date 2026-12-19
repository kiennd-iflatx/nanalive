// The motion library: every motion the brief asks for exists and is well formed (NANA-V2-DEV §2.3, NANA-SCRIPT §6.1,
// the task's extra list).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLIPS, CLIP_NAMES } from '../src/nana/clips.js';
import { FACES, FACE_ALIAS } from '../src/nana/faces.js';
import { PROPS } from '../src/nana/props.js';
import { BONE_NAMES, MASKS } from '../src/nana/rig.js';
import * as THREE from 'three';
import { sample } from '../src/nana/animator.js';

// brief wording -> our clip names (all must exist)
export const REQUIRED = {
  // §2.3 base
  'đứng chờ (2-3 kiểu)': ['idle', 'idle_look', 'idle_shift'], 'đi': ['walk'], 'đi chậm': ['walk_slow'], 'chạy nhẹ': ['jog'], 'quay người': ['turn'],
  'ngồi ghế': ['sit_chair', 'sit_down'], 'ngồi bệt': ['sit_floor'], 'đứng lên': ['stand_up', 'stand_up_floor'], 'nằm ngủ': ['sleep', 'lie_down'],
  // §2.3 chores
  'nấu (đảo, khuấy)': ['cook_toss', 'stir'], 'rửa': ['wash'], 'lau bàn': ['wipe'], 'quét': ['sweep'], 'tưới cây': ['water'], 'nhổ cỏ': ['pull_weeds'],
  'trồng': ['plant'], 'hái quả': ['pick_fruit'], 'cho gà ăn': ['feed_hens'], 'ôm thú': ['hug_pet'], 'bê đồ': ['carry'], 'đặt xuống': ['put_down'], 'mở cửa': ['open_door'],
  // §2.3 sitting work
  'đọc sách': ['read', 'sit_read'], 'lật trang': ['turn_page'], 'viết': ['write', 'sit_write'], 'may': ['sew'], 'đan len': ['knit'], 'uống trà': ['drink_tea', 'sit_tea'],
  // §2.3 body
  'vẫy tay': ['wave'], 'vỗ tay': ['clap'], 'cười': ['laugh'], 'nghĩ (tay chống cằm)': ['think'], 'vươn vai': ['stretch'], 'ngáp': ['yawn'],
  'nhìn quanh': ['look_around'], 'giơ đồ khoe': ['show_off'], 'múa (2 kiểu)': ['dance', 'dance_2'],
  // NANA-SCRIPT §6.1 top 10
  'đi mang đồ': ['walk_carry'], 'gật đầu / lắc đầu': ['nod', 'shake_head'], 'rót / đổ': ['pour'], 'quỳ / ngồi xổm': ['kneel', 'squat'],
  'mở / đóng cửa': ['open_door', 'close_door'], 'ngồi bệt / ngồi mép': ['sit_floor', 'sit_edge'], 'đung đưa khi chờ': ['sway'], 'ngửi': ['sniff'],
  // the task's extra list
  'ngồi viết / đọc / uống trà': ['sit_write', 'sit_read', 'sit_tea'], 'trở mình khi ngủ': ['sleep_turn'], 'thái rau': ['chop'], 'nhào bột': ['knead'],
  'kéo nước giếng': ['well_crank'], 'khâu / đan': ['sew', 'knit'],
};

test('every required motion exists', () => {
  const missing = Object.entries(REQUIRED).flatMap(([what, names]) => names.filter((n) => !CLIPS[n]).map((n) => `${what}: ${n}`));
  assert.deepEqual(missing, []);
  assert.ok(CLIP_NAMES.length >= 80, `library has ${CLIP_NAMES.length} motions`);
});

test('clips are well formed: bones, times, faces, props, next', () => {
  for (const name of CLIP_NAMES) {
    const c = CLIPS[name];
    assert.equal(c.name, name);
    assert.ok(c.dur > 0, `${name} dur`);
    assert.ok(c.vi && typeof c.vi === 'string', `${name} has a Vietnamese label`);
    let last = -1;
    for (const [t, pose] of c.keys) {
      assert.ok(t >= last && t <= c.dur + 1e-9, `${name}: key time ${t}`);
      last = t;
      for (const b of Object.keys(pose)) assert.ok(BONE_NAMES.includes(b), `${name}: unknown bone ${b}`);
      for (const v of Object.values(pose)) assert.ok(v.length === 3 && v.every(Number.isFinite), `${name}: bad angle`);
    }
    if (c.face) assert.ok(FACES[c.face], `${name}: face ${c.face}`);
    if (c.prop) assert.ok(PROPS[c.prop.name], `${name}: prop ${c.prop.name}`);
    if (c.next) assert.ok(CLIPS[c.next], `${name}: next ${c.next}`);
    if (c.mask) for (const b of c.mask) assert.ok(BONE_NAMES.includes(b), `${name}: mask bone ${b}`);
  }
});

test('loops close: the last moment matches the first (no hitch at the seam)', () => {
  for (const name of CLIP_NAMES) {
    const c = CLIPS[name];
    if (!c.loop) continue;
    const a = sample(c, 0, { q: {}, root: new THREE.Vector3() });
    const qa = Object.fromEntries(Object.entries(a.q).map(([k, q]) => [k, q.clone()]));
    const b = sample(c, c.dur - 1e-6, { q: {}, root: new THREE.Vector3() });
    for (const [bone, q] of Object.entries(b.q)) {
      const ang = 2 * Math.acos(Math.min(1, Math.abs(q.dot(qa[bone])))) * 180 / Math.PI;
      assert.ok(ang < 2, `${name}: ${bone} jumps ${ang.toFixed(1)}° at the loop seam`);
    }
  }
});

test('at least 10 faces, the brief\'s ten among them, with blink and talk', () => {
  assert.ok(Object.keys(FACES).length >= 10);
  for (const vi of ['vui', 'cười tươi', 'mỉm cười', 'nghĩ', 'ngạc nhiên', 'buồn', 'ngủ', 'tập trung', 'nháy mắt', 'nói']) assert.ok(FACES[FACE_ALIAS[vi]], `face "${vi}"`);
  for (const [n, f] of Object.entries(FACES)) assert.ok(f.eyes && f.mouth, `${n} has eyes and mouth`);
});

test('the brief\'s ten props in hand exist', () => {
  for (const p of ['watering_can', 'broom', 'ladle', 'bowl', 'book', 'diary_pen', 'needle', 'teacup', 'basket', 'shovel']) assert.ok(PROPS[p], p);
});

test('bones carry Mixamo names; masks name real bones', () => {
  for (const b of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightUpLeg', 'RightLeg', 'RightFoot']) assert.ok(BONE_NAMES.includes(b));
  for (const list of Object.values(MASKS)) for (const b of list) assert.ok(BONE_NAMES.includes(b));
});
