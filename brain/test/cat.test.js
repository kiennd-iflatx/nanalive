// The cat on night watch: asleep + chat -> a cat line (pet_say, code only, no model call); the morning names who came.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { catReply, CAT_BANK } from '../src/bt/cat.js';

test('the cat bank: short cat-voice lines, never Nana\'s voice', () => {
  const all = Object.values(CAT_BANK).flat();
  assert.ok(all.length >= 25);
  assert.ok(all.every((l) => l.length <= 120 && !/^Nana /.test(l)));
  assert.match(catReply('Nana làm bánh flan đi', { who: 'Bin', isRequest: true }, () => 0).text, /Mèo nhắn|Mèo nhớ|để Mèo nhắn/);
  assert.equal(catReply('mấy giờ rồi', { who: 'Bin', hour: 2.5 }, () => 0).kind, 'time');
});

test('asleep + chat: the cat answers (pet_say, no model, no Nana line); in the morning Nana names them and keeps the request', async () => {
  const start = Date.UTC(2026, 11, 19, 23 - 7, 50) /* (interaction-first) 23:50 Vietnam: asleep 0:00-0:30 */;
  const sim = makeSim({ layer: 'bt', start, cfgOverrides: { bt: { wakeOnChat: false } } /* (the old night: chat never wakes her; the flag keeps it testable) */ });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(90 * 60e3, () => L.asleep() && sim.now() - L.job.startedAt > 3 * 60e3);
  assert.ok(L.asleep());
  const calls0 = sim.brain.cost ? JSON.stringify(sim.brain.cost.snapshot?.() ?? {}) : '';
  const t0 = sim.now();
  sim.chat('Bin', 'Nana làm bánh flan đi'); await sim.advance(12_000);
  sim.chat('Mây', 'chào mèo'); await sim.advance(12_000);
  const c = sim.cmds(t0);
  const pets = c.filter((x) => x.op === 'pet_say');
  assert.ok(pets.length >= 2, `cat lines: ${pets.length}`);
  assert.ok(pets.every((x) => x.who === 'cat' && x.text && x.feeling));
  assert.ok(!c.some((x) => x.op === 'say'), 'Nana says nothing');
  assert.equal(JSON.stringify(sim.brain.cost?.snapshot?.() ?? {}), calls0, 'no AI call');
  assert.ok(L.asleep(), 'still asleep');
  // the morning
  const t1 = sim.now();
  await sim.advance(5 * 3600e3, () => !L.asleep() && sim.cmds(t1).some((x) => x.op === 'say' && /Mèo bảo/.test(x.text)));
  const said = sim.cmds(t1).filter((x) => x.op === 'say').map((x) => x.text);
  const m = said.find((x) => /Mèo bảo/.test(x));
  assert.ok(m, `morning line: ${said.join(' | ')}`);
  assert.match(m, /Bin/); assert.match(m, /Mây/);
});
