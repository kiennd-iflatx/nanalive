// (owner 20/12) The pets' moments. The dog ride: "nana có thể cưỡi chó chạy vòng vòng … nana mắng nó đồ chó tham ăn" — her own
// 1–2 a live day when she is happy, a viewer's "cưỡi chó đi" / "ride the dog" (as soon as her hands are free), and a poll option
// (bt-live.json polls 'pets'). The cat-and-dog squabble: "cảnh chó mèo lâu lâu cắn nhau" — 2–3 a live day at random hours, never
// while she sleeps or within quietSec of a chat line (she answers chat first). Both are jobs (bt-jobs.json dog-ride / pet-fight,
// urgent: never chosen by score), started through live.launch; the acting is the page's (app body-v2.js). Numbers and words are
// DATA (bt-live.json pets, bt-live-lines.json dogride.* / fight.*). No model call.
import { plain } from '../replies.js';
import { hash01 } from './picks.js';

const pad = (s) => ` ${plain(s).replace(/'/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const inH = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
export const PETS_DEFAULTS = { ride: { ownPerDay: [1, 2], joy: 0.62, hours: [8.5, 18], gapMin: 150, askGapMin: 20, askPerDay: 4, waitMin: 8, ask: [], notIf: [] }, fight: { perDay: [2, 3], hours: [8, 21], quietSec: 60 } };

/** Is this chat line a viewer asking for the dog ride? (plain words, whole words) */
export function asksRide(text, R = PETS_DEFAULTS.ride) {
  if (/cười/i.test(String(text).normalize('NFC')) && !/cưỡi/i.test(String(text).normalize('NFC'))) return false; // ("cười" = laugh: the same plain letters)
  const p = pad(text);
  return R.ask.some((k) => p.includes(` ${plain(k)} `)) && !R.notIf.some((k) => p.includes(` ${plain(k)} `));
}
/** The day's squabble hours: n (perDay) random hours spread over the hours (one per equal part), from a seed (the day). */
export function fightPlan(day, F = PETS_DEFAULTS.fight) {
  const [lo, hi] = F.perDay; const n = lo + Math.floor(hash01(`fights|${day}`) * (hi - lo + 1));
  const [a, b] = F.hours; const part = (b - a) / n;
  return Array.from({ length: n }, (_, i) => a + part * (i + 0.15 + 0.7 * hash01(`fight|${day}|${i}`)));
}
/** May a squabble start now? (awake, not answering chat, its planned hour reached and not done) */
export function fightDue({ hour, asleep, chatAgoSec, plan, done, F = PETS_DEFAULTS.fight }) {
  if (asleep || chatAgoSec < F.quietSec || done >= plan.length) return false;
  return hour >= plan[done] && inH(hour, F.hours);
}
/** May she take the dog for a ride of her own now? */
export function rideDue({ hour, asleep, joy, rides, own, sinceMin, R = PETS_DEFAULTS.ride }) {
  return !asleep && rides < own && joy >= R.joy && inH(hour, R.hours) && sinceMin >= R.gapMin;
}

export class Pets {
  constructor(live) {
    this.live = live; this.L = live.L;
    const d = live.data.pets || {};
    this.R = { ...PETS_DEFAULTS.ride, ...(d.ride || {}) }; this.F = { ...PETS_DEFAULTS.fight, ...(d.fight || {}) };
    this.want = null; this.lastAskAt = -Infinity;
  }
  mem() {
    const m = this.L.b.memory.meta; const day = this.L.gameDay;
    if (!m.livePets || m.livePets.day !== day) m.livePets = { day, rides: 0, asked: 0, fights: 0, lastRideAt: -1e15, own: this.R.ownPerDay[0] + Math.floor(hash01(`rides|${day}`) * (this.R.ownPerDay[1] - this.R.ownPerDay[0] + 1)) };
    return m.livePets;
  }
  // a viewer asks for the dog ride -> true when it was that (answered)
  onAsk(who, text, now) {
    if (!asksRide(text, this.R)) return false;
    return this.request(who, now);
  }
  /** (brain intent) the dog ride asked (the words already understood) -> true (answered) */
  request(who, now) {
    const L = this.L; const M = this.mem();
    const say = (key) => L.say(L.pickLine(key, { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    if (L.job?.id === 'dog-ride' || this.want) { say('dogride.ack'); return true; }
    if (now - this.lastAskAt < this.R.askGapMin * 60e3 || M.asked >= this.R.askPerDay || now - M.lastRideAt < 3 * 60e3 || L.crisis()) { say('dogride.later'); return true; }
    this.lastAskAt = now; this.want = { who, at: now };
    say('dogride.ack');
    L.light({ op: 'face', name: 'happy', sec: 4 });
    L.journal(now, { kind: 'dogride_ask', who });
    this.tryLaunch(now);
    return true;
  }
  tryLaunch(now) {
    const w = this.want; const L = this.L;
    if (now - w.at > this.R.waitMin * 60e3 || L.asleep()) { this.want = null; return; }
    if (this.live.study.active() || this.live.polls.isOn()) return;
    if (this.live.launch('dog-ride', { why: `${w.who} nhờ cưỡi chó` })) { this.want = null; const M = this.mem(); M.asked += 1; M.lastRideAt = now; }
  }
  step(now) {
    const L = this.L; if (!L.jobs.some((j) => j.id === 'dog-ride')) return;
    if (this.want) { this.tryLaunch(now); return; }
    const M = this.mem(); const h = L.hour(); const asleep = L.asleep();
    const chatAgoSec = this.live.lastChatAt == null ? Infinity : (now - this.live.lastChatAt) / 1000;
    if (fightDue({ hour: h, asleep, chatAgoSec, plan: fightPlan(M.day, this.F), done: M.fights, F: this.F }) && !L.raining?.() && !this.live.study.active() && !this.live.polls.isOn()) {
      if (this.live.launch('pet-fight', { why: 'chó mèo cãi nhau' })) { M.fights += 1; if (this.live.on('records')) this.live.records.inc('catDogFights'); L.journal(now, { kind: 'pet_fight', n: M.fights }); }
      return;
    }
    const joy = L.b.mood?.snapshot ? L.b.mood.snapshot().joy : 0;
    if (rideDue({ hour: h, asleep, joy, rides: M.rides, own: M.own, sinceMin: (now - M.lastRideAt) / 60e3, R: this.R }) && chatAgoSec > 20 && !L.raining?.() && !this.live.study.active() && !this.live.polls.isOn()) {
      if (this.live.launch('dog-ride', { why: 'vui, cưỡi cún' })) { M.rides += 1; M.lastRideAt = now; }
    }
  }
}
