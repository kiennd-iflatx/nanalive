// The chat side knows the whole home: the prompt carries a short summary, keyed lore pulls the details, and code answers
// "do you have a dog / what pets" without denying anything (owner 20/12: "nhà Nana có chó không" was answered "không có chó").
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { loadCatalog } from '../src/music.js';
import { fixedSystem } from '../src/mind/prompt.js';
import { loadLore, matchLore } from '../src/lore.js';
import { homeLore, homeSummary } from '../src/bt/home-facts.js';
import { understand, quickReply } from '../src/bt/replies.js';
import { BRAIN_DIR } from '../src/config.js';

const lore = [...loadLore(path.join(BRAIN_DIR, 'persona', 'lore')), ...homeLore()];
const loreText = (q) => matchLore(lore, q).map((e) => e.content).join(' ');

test('the fixed prompt carries the home summary (short) and no stale cabin text', () => {
  const cfg = loadConfig();
  const sys = fixedSystem(cfg, loadCatalog(cfg.paths.music));
  assert.ok(sys.includes(homeSummary()));
  assert.ok(homeSummary().length <= 600, `summary ${homeSummary().length} chars`);
  assert.match(sys, /chó/); assert.match(sys, /mèo/);
  assert.ok(!/small wooden cabin|game world of/.test(sys));
});

test('keyed lore: the questions pull the right facts', () => {
  assert.match(loreText('nhà Nana có chó không'), /dog/);
  assert.match(loreText('thú cưng của Nana là gì'), /dog[\s\S]*cat|cat[\s\S]*dog/);
  const all = loreText('nhà Nana có những con gì');
  assert.match(all, /spotted|bò|cow|sheep|cừu/i); assert.match(all, /dog/);
  assert.match(loreText('giếng ở đâu'), /giếng/);
  assert.match(loreText('xích đu đâu rồi'), /xích đu/);
  assert.match(loreText('con bò đâu'), /bò/);
  assert.match(loreText('chó'), /HAS/);
});

test('code replies: the dog is not denied; pets and animals are listed', () => {
  const ask = (q) => { const u = understand(q); assert.equal(u?.what, 'pets', q); return quickReply(u, { who: 'Bin', lang: 'vi' }, () => 0).line; };
  assert.match(ask('nhà Nana có chó không'), /^Có chứ.*chó/);
  assert.ok(!/không có chó/i.test(ask('nhà Nana có chó không')));
  assert.match(ask('thú cưng của Nana là gì'), /mèo.*chó|chó.*mèo/);
  assert.match(ask('nhà Nana có những con gì'), /bò.*cừu.*heo/);
  assert.match(ask('Nana có mèo không'), /mèo cam/);
});
