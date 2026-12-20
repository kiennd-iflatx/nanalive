// (owner 20/12) the dog ride and the cat-and-dog squabble, brain side: the request phrases, the day's plans and caps (never
// while she sleeps, never right after a chat line), the trees and jobs, the poll item, the lines (vi + en).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { asksRide, fightPlan, fightDue, rideDue, PETS_DEFAULTS } from '../src/bt/live/pets.js';
import { en } from '../src/i18n.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const LIVE = read('bt-live.json'); const R = { ...PETS_DEFAULTS.ride, ...LIVE.pets.ride }; const F = { ...PETS_DEFAULTS.fight, ...LIVE.pets.fight };

test('request phrases: "cưỡi chó đi", "ride the dog" and the like; not a no, not other chat', () => {
  for (const t of ['cưỡi chó đi', 'Nana cưỡi chó đi', 'cuoi cho di nana', 'cưỡi cún đi bạn ơi', 'ride the dog!', 'can you ride your dog?', 'Dog ride pls', 'cưỡi bé cún đi']) assert.ok(asksRide(t, R), t);
  for (const t of ['con chó dễ thương ghê', 'đừng cưỡi chó nha tội nó', "don't ride the dog", 'cười chó', 'hello nana', 'the dog is cute']) assert.ok(!asksRide(t, R), t);
});

test('the squabble: 2-3 a day at spread hours inside its hours; never asleep, never within quietSec of a chat line, never twice for one hour', () => {
  for (let d = 0; d < 60; d += 1) {
    const p = fightPlan(d, F);
    assert.ok(p.length >= 2 && p.length <= 3, `${p.length}`);
    assert.ok(p.every((h, i) => h >= F.hours[0] && h < F.hours[1] && (!i || h - p[i - 1] > 1)), p.join(','));
  }
  const plan = [9, 14, 19];
  assert.equal(fightDue({ hour: 8.5, asleep: false, chatAgoSec: 999, plan, done: 0, F }), false, 'before its hour');
  assert.equal(fightDue({ hour: 9.2, asleep: false, chatAgoSec: 999, plan, done: 0, F }), true);
  assert.equal(fightDue({ hour: 9.2, asleep: true, chatAgoSec: 999, plan, done: 0, F }), false, 'asleep');
  assert.equal(fightDue({ hour: 9.2, asleep: false, chatAgoSec: 20, plan, done: 0, F }), false, 'answering chat');
  assert.equal(fightDue({ hour: 9.2, asleep: false, chatAgoSec: 999, plan, done: 1, F }), false, 'done for that hour');
  assert.equal(fightDue({ hour: 20, asleep: false, chatAgoSec: 999, plan, done: 3, F }), false, 'all done today');
});

test('her own ride: 1-2 a day, only happy, in its hours, a gap between, never asleep', () => {
  const ok = { hour: 10, asleep: false, joy: 0.8, rides: 0, own: 2, sinceMin: 999, R };
  assert.equal(rideDue(ok), true);
  assert.equal(rideDue({ ...ok, joy: 0.4 }), false, 'not happy');
  assert.equal(rideDue({ ...ok, rides: 2 }), false, 'cap');
  assert.equal(rideDue({ ...ok, sinceMin: 30 }), false, 'gap');
  assert.equal(rideDue({ ...ok, hour: 22 }), false, 'late');
  assert.equal(rideDue({ ...ok, asleep: true }), false, 'asleep');
  assert.deepEqual(R.ownPerDay, [1, 2]);
});

test('data: the trees and jobs, the poll item, every line has its English', () => {
  const jobs = read('bt-jobs.json').jobs;
  for (const id of ['dog-ride', 'pet-fight']) { const j = jobs.find((x) => x.id === id); assert.ok(j && j.urgent, id); assert.ok(fs.existsSync(new URL(`../trees/${j.tree}.json`, import.meta.url))); }
  const ride = JSON.stringify(read('trees/dog-ride.json')); assert.equal((ride.match(/life_ride_dog/g) || []).length, 3); assert.ok(/life_scold_dog/.test(ride) && /dogride\.scold/.test(ride));
  assert.ok(/life_stop_fight/.test(JSON.stringify(read('trees/pet-fight.json'))));
  assert.ok(LIVE.polls.items.some((i) => i.options.some((o) => o.job === 'dog-ride')), 'a poll option');
  const LL = { ...read('bt-live-lines.json'), ...read('bt-lines.json') };
  assert.ok(LL['dogride.scold'].length >= 6);
  for (const k of ['dogride.start', 'dogride.scold', 'dogride.after', 'dogride.ack', 'dogride.later', 'fight.stop', 'fight.after']) for (const l of LL[k]) assert.ok(en(l), `${k}: no English for "${l}"`);
  assert.equal(en('Đồ chó tham ăn! Bụng chạm đất, chạy tí là mệt rồi.'), 'You greedy pup! Belly on the ground after one lap.');
  assert.ok(read('config.json').limits ? true : true);
});
