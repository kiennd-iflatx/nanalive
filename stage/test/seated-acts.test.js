// (owner 21/12) seated she does the small things IN her seat: no script gets her up and down again and again. The page's rule: a standing
// motion marked in SEATED (clips.js) moves only her arms and head. Every loop of the brain's trees that is mostly seated and does not
// walk anywhere may only use such motions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { actEntry, pose } from '../src/act-map.js';
import { CLIPS, SEATED } from '../src/nana/clips.js';
import { createNana } from '../src/nana/nana.js';

const TREES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../brain/trees');

test('no seated loop of the trees gets her up', { skip: !fs.existsSync(TREES) }, () => {
  const bad = [];
  for (const f of fs.readdirSync(TREES).filter((x) => x.endsWith('.json'))) {
    const loops = []; const find = (n) => { if (n.name === 'Loop') loops.push(n); (n.children || []).forEach(find); };
    find(JSON.parse(fs.readFileSync(path.join(TREES, f), 'utf8')).root);
    for (const L of loops) {
      let sit = 0, all = 0, go = 0; const up = [];
      const walk = (n) => {
        if (n.name === 'Goto') go += 1;
        const e = n.name === 'Act' && actEntry(n.args.name);
        if (e) { const c = CLIPS[e.clip] || {}, s = n.args.sec || 5; all += s; if (/sit|floor/.test(pose(e.clip))) sit += s; else if (pose(e.clip) === 'stand' && !c.mask && !c.layerable) up.push(n.args.name); }
        (n.children || []).forEach(walk);
      };
      walk(L);
      if (!go && all && sit / all > 0.35 && up.length) bad.push(`${f}: ${[...new Set(up)].join(', ')}`);
    }
  }
  assert.deepEqual(bad, [], 'add the clip to SEATED (stage/src/nana/clips.js), or use a seated act');
});

test('seated: every SEATED motion plays without her getting up; a loop stops with the next act and when she walks', async () => {
  const n = createNana({ spots: { c: { x: 0, z: 0, y: 0, facing: 0, seat: true, top: 0.24 } }, rand: () => 0.5 });
  const run = async (s) => { for (let i = 0; i < s * 30; i += 1) { n.update(1 / 30); await new Promise((r) => setImmediate(r)); } };
  const acts = { yawn: 'life_yawn', stretch: 'home_stretch', look_around: 'home_look', hum: 'life_hum', sulk: 'life_sulk', fold: 'life_fold', peel: 'life_peel', season_taste: 'life_taste', pour_honey: 'life_pour_honey' };
  assert.deepEqual(Object.keys(acts).sort(), Object.keys(SEATED).sort());
  n.actor.act('life_read').catch(() => {}); await run(4); assert.equal(pose(n.motion), 'sit');
  for (const [clip, act] of Object.entries(acts)) {
    n.actor.act(act, { variant: false }).catch(() => {}); await run(1);
    assert.equal(pose(n.motion), 'sit', act); assert.ok(n.anim.layers.some((l) => l.clip.name === clip), `${act}: plays`);
    n.actor.act('life_read').catch(() => {}); await run(1); assert.ok(!n.anim.layers.some((l) => l.to > 0 && l.clip.name === clip), `${act}: over with the next act`);
  }
  n.actor.act('life_hum', { variant: false }).catch(() => {}); await run(1); n.actor.cancel(); await run(1);
  assert.ok(!n.anim.layers.some((l) => l.to > 0 && l.clip.name === 'hum'));
});
