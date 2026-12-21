// The brain's act names -> Nana's motions: every name the brain can send is mapped, every mapped name exists, and the
// actor plays each act into the right pose (sits down first, gets up first, waves seated with the arm only).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACT_MAP, POSTURE_MAP, checkMap, actEntry, pose } from '../src/act-map.js';
import { createNana } from '../src/nana/nana.js';
import { CLIPS } from '../src/nana/clips.js';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const resident = JSON.parse(fs.readFileSync(path.join(repo, 'app/game-copy/shared/game-data/resident.json'), 'utf8')).resident;

// the acts the brain's own code writes (act: '…'), when the brain is in this checkout
function brainActs() {
  const dir = path.join(repo, 'brain/src');
  if (!fs.existsSync(dir)) return [];
  const out = new Set();
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(f.name) && !f.name.startsWith('i18n')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/\bact:\s*'([a-z_]+)'/g)) out.add(m[1]); } };
  walk(dir);
  return [...out];
}

test('every act and posture of resident.json is mapped', () => {
  assert.deepEqual(resident.acts.filter((a) => !ACT_MAP[a]), []);
  assert.deepEqual(resident.postures.filter((p) => !POSTURE_MAP[p]), []);
  assert.deepEqual(resident.micro.acts.filter((a) => !ACT_MAP[a]), []);
  assert.ok(ACT_MAP[resident.sitFallback]);
});

test('every act the brain\'s code writes is mapped', () => {
  const acts = brainActs();
  assert.deepEqual(acts.filter((a) => !actEntry(a)), []);
});

test('every clip, prop and face the map names exists', () => {
  assert.deepEqual(checkMap(), []);
});

const DT = 1 / 30;
const frames = async (n, k) => { for (let i = 0; i < k; i += 1) { n.update(DT); await new Promise((r) => setImmediate(r)); } };

test('each act ends in its motion, with its thing in hand', async () => {
  for (const name of Object.keys(ACT_MAP)) {
    const n = createNana({ rand: () => 0.9 }); // 0.9: no random variant
    n.actor.act(name);
    const e = ACT_MAP[name];
    await frames(n, 110); // (stage-motion: lying down goes by the floor first: down 1.3 s, then lie down 1.6 s)
    const c = CLIPS[e.clip];
    if (c.loop) assert.equal(n.motion, e.clip, `${name}`);
    else assert.ok([e.clip, 'idle', c.next].includes(n.motion), `${name}: ${n.motion}`); // (a one-shot that goes on: the cast, then waiting)
    if (e.prop && c.loop) assert.equal(n.model.props.held[e.hand || 'Right'], e.prop, `${name} holds ${e.prop}`);
  }
});

test('sitting acts sit down first; a standing act gets up first; lying down and up again', async () => {
  const n = createNana({ rand: () => 0.9 });
  const seen = new Set();
  const watch = async (k) => { for (let i = 0; i < k; i += 1) { await frames(n, 1); seen.add(n.motion); } };
  n.actor.act('life_read'); await watch(90);
  assert.ok(seen.has('sit_down') && n.motion === 'sit_read');
  seen.clear(); n.actor.act('home_tea'); await watch(40);
  assert.ok(!seen.has('sit_down') && n.motion === 'sit_tea', 'already seated: no getting up and down');
  seen.clear(); n.actor.act('life_sweep'); await watch(150); // (stage-motion2: up, one step out, then the act)
  assert.ok(seen.has('stand_up') && n.motion === 'sweep');
  seen.clear(); n.actor.act('home_sleep'); await watch(120);
  assert.ok(seen.has('lie_down') && n.motion === 'sleep');
  seen.clear(); n.actor.act('home_water'); await watch(150);
  assert.ok(seen.has('sit_up_bed') && seen.has('stand_up_floor') && n.motion === 'water');
});

test('a wave while seated moves only the arm; a one-shot act comes back to rest, not to an older act', async () => {
  const n = createNana({ rand: () => 0.9 });
  n.actor.act('life_read'); await frames(n, 90);
  n.actor.act('life_wave'); await frames(n, 10);
  assert.equal(n.motion, 'sit_read');
  assert.ok(n.anim.layers.some((l) => l.clip.name === 'wave'));
  const m = createNana({ rand: () => 0.9 });
  m.actor.act('home_ring'); await frames(m, 30);
  m.actor.act('life_cheer'); await frames(m, 90);
  assert.equal(m.motion, 'idle');
});

test('chat reactions over busy hands: a nod keeps the stirring', async () => {
  const n = createNana({ rand: () => 0.9 });
  n.actor.act('home_stir'); await frames(n, 20);
  n.actor.react('yes'); await frames(n, 5);
  assert.equal(n.motion, 'stir');
  assert.ok(n.anim.layers.some((l) => l.clip.name === 'nod'));
});

test('the poses the actor reasons with', () => {
  assert.equal(pose('sit_read'), 'sit'); assert.equal(pose('sleep'), 'lie'); assert.equal(pose('sit_floor'), 'floor');
  assert.equal(pose('kneel'), 'low'); assert.equal(pose('sweep'), 'stand'); assert.equal(pose('fish'), 'sit');
});
