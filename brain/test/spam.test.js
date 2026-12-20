// spam filter (spam.json): promo / "buy viewers" bots are dropped in the shared chat path; normal chat passes
import test from 'node:test';
import assert from 'node:assert/strict';
import { Safety } from '../src/safety.js';
import { loadConfig } from '../src/config.js';
import { makeSim } from '../src/scene/sim.js';

const safety = () => new Safety(loadConfig());

test('spam lines are spam', () => {
  const s = safety();
  const g = 'creepycrowda3itlmg3knio';
  assert.ok(s.isSpam(g, 'Best viewers with streamboo .com'));
  assert.ok(s.isSpam('Bob', 'Cheap viewers on streamviewers dot com'));
  assert.ok(s.isSpam('Bob', 'Wanna become famous? Buy followers, primes and viewers on bigfollows .com'));
  assert.ok(s.isSpam('Bob', 'Remove the space: dogehype. com'));
  assert.ok(s.isSpam(g, 'visit xk2.shop promo'), 'gibberish name + domain + promo word');
});

test('normal chat is not spam', () => {
  const s = safety();
  for (const t of ['hi nana!', 'what are you doing right now?', 'ride the dog please', "I'm from vietnam.com lol", 'check out my cat', 'A đi', 'kể chuyện đi']) {
    assert.equal(s.isSpam('Bin', t), false, t);
  }
  assert.equal(s.isSpam('creepycrowda3itlmg3knio', 'hello nana'), false, 'a gibberish name alone is never spam');
  assert.equal(s.isSpam('creepycrowda3itlmg3knio', "I'm from vietnam.com lol"), true, 'gibberish name + a bare domain: spam');
  assert.equal(s.isSpam('Bin', 'I get free time to watch'), false);
});

test('the brain drops spam: no feed, no reply, counted', async () => {
  const sim = makeSim({ layer: 'bt', start: new Date(2026, 11, 19, 14, 0, 0).getTime() });
  await sim.start();
  await sim.advance(60_000);
  const before = sim.brain.feed.seq;
  sim.chat('creepycrowda3itlmg3knio', 'Best viewers with streamboo .com');
  await sim.advance(8000);
  assert.equal(sim.brain.feed.since(before).items.length, 0);
  assert.equal(sim.brain.spamDropped, 1);
});
