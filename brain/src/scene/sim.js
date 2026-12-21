// A fast-forward body for the scene layer (tests and scripts/scene-sim.js): a virtual clock, a fake game that answers
// every command like the real one (goto takes a few seconds, an act its seconds, a missing spot fails), state every
// 2 s with the hour from the clock. No network, no key. Also a "costed" mind: behaves like the mock but reports
// the token usage a real call of that kind would have, so the cost meter gives a fair estimate of a real day.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../config.js';
import { Brain } from '../brain.js';
import { MockMind } from '../mind/mock.js';
import { gameHourAt, vnHourAt } from '../bt/clock.js';
import { mkTmp } from '../util.js';

// Rough sizes of real calls (Sonnet 5.5), pessimistic: the cache is written again on every plan (5 min TTL).
export const EST_USAGE = {
  plan: { input_tokens: 1800, output_tokens: 2500, cache_creation_input_tokens: 4300, cache_read_input_tokens: 0 },
  answer: { input_tokens: 900, output_tokens: 400, cache_creation_input_tokens: 0, cache_read_input_tokens: 4300 },
  // brain v2 decision node (src/bt/): the next job, a short JSON answer
  decide: { input_tokens: 1500, output_tokens: 250, cache_creation_input_tokens: 0, cache_read_input_tokens: 4300 },
  // (brain-decide) the director's plan: the scene + every skill (~3k fresh tokens), the cached persona + memory
  direct: { input_tokens: 3200, output_tokens: 350, cache_creation_input_tokens: 0, cache_read_input_tokens: 4300 },
  research: { input_tokens: 12000, output_tokens: 1500, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, server_tool_use: { web_search_requests: 2 } },
};

export class CostedMind {
  constructor(cfg, { seed = 7 } = {}) {
    this.kind = 'claude';
    this.mock = new MockMind(cfg, { seed });
    this.model = cfg.models.plan || cfg.models.reply;
    this.decideModel = cfg.models.decide || cfg.models.reply;
  }

  async think(input) { const r = await this.mock.think(input); return { ...r, usage: EST_USAGE.answer, model: input.model || this.model }; }

  // the plan's content comes from the built-in planner (data null), its cost is a real call's
  async plan() { return { error: 'sim: built-in plan', data: null, usage: EST_USAGE.plan, model: this.model, ms: 1 }; }

  // brain v2: the pick is the mock's (the code's best candidate), the cost is a real call's
  async decide(input) { const r = await this.mock.decide(input); return { ...r, usage: EST_USAGE.decide, model: this.decideModel }; }

  async diary(input) { const r = await this.mock.diary(input); return { ...r, usage: EST_USAGE.decide, model: this.decideModel }; }

  async research() { return { error: 'sim: no web', data: null, usage: EST_USAGE.research, model: this.model, ms: 1 }; }

  async reflect(x) { return this.mock.reflect(x); }

  // (brain-decide) the director: the mock's script, the cost of a real call (Haiku, or Sonnet for a moment)
  async direct(input) { const r = await this.mock.direct(input); return { ...r, usage: EST_USAGE.direct, model: input.model || this.decideModel }; }
}

// The app's game clock (src/bt/clock.js): one game day = 90 real minutes; the live clock: real Vietnam time.
export { gameHourAt, vnHourAt };

export function makeSim({ layer = 'scenes', gameClock = false, cfgOverrides = {}, mind = null, seed = 7, start = new Date(2026, 11, 19, 9, 0, 0).getTime(), badSpots = new Set(), gotoMs = 6000, stepMs = 250, weather = 'clear', season = null, unknownOps = [] } = {}) {
  const data = mkTmp('nana-scene-');
  const cfg = loadConfig(undefined, { dataDir: data, knowledgeDir: path.join(data, 'knowledge'), clock: gameClock ? 'game' : 'real', bt: { enabled: layer === 'bt' }, live: { enabled: false }, visitors: { enabled: false }, intent: { mode: 'off' }, ...cfgOverrides }); // (live content off in the sims unless a test asks: cfgOverrides.live)
  let t = start;
  const now = () => t;
  const brain = new Brain({ cfg, mind: mind ? mind(cfg) : null, now, durable: false, seed });
  const out = [];
  const pending = [];
  const sim = { brain, cfg, out, data, weather, season, spot: 'porch', now };
  brain.attach((cmd) => {
    out.push({ at: t, cmd });
    let at = t + 200;
    let ok = true;
    let why = null;
    if (unknownOps.includes(cmd.op)) { ok = false; why = 'unknown op'; } // an older body: it does not know this command
    else if (cmd.op === 'goto') {
      if (badSpots.has(cmd.spot)) { ok = false; why = 'no such spot'; at = t + 500; } else { at = t + gotoMs; sim.spot = cmd.spot; }
    } else if (cmd.op === 'act') at = t + (cmd.sec || 5) * 1000;
    pending.push({ at, id: cmd.id, ok, why });
  });
  // gameClock: the hour comes from the app's 90-minute game day (starting at 6:00 game time at `start`), else the live
  // clock: real Vietnam time (app/src/live-clock.js), whatever the machine's own time zone
  const hourAt = (ms) => (gameClock ? gameHourAt(ms - start) : vnHourAt(ms));
  sim.hour = () => hourAt(t);
  const state = () => { const h = hourAt(t); return { t: 'state', place: 'home', hour: Math.round(h * 100) / 100, weather: sim.weather, night: h >= 20 || h < 6, spot: sim.spot, people: [], ...(sim.season ? { season: sim.season } : {}), ...(sim.cover != null ? { cover: sim.cover } : {}) }; };
  let nextState = t;
  sim.send = (m) => brain.onMessage(m);
  sim.chat = (from, text) => brain.onMessage({ t: 'event', kind: 'chat', from, text, src: 'dev' });
  sim.advance = async (ms, until = null) => {
    const end = t + ms;
    while (t < end) {
      t = Math.min(end, t + stepMs);
      for (let i = pending.length - 1; i >= 0; i -= 1) {
        if (pending[i].at <= t) { const p = pending.splice(i, 1)[0]; brain.onMessage({ t: 'event', kind: 'done', id: p.id, ok: p.ok, why: p.why }); }
      }
      if (t >= nextState) { brain.onMessage(state()); nextState = t + 2000; }
      await brain.step();
      if (until && until()) return true;
    }
    return false;
  };
  sim.start = async () => { brain.onMessage({ t: 'hello', who: 'nana' }); brain.onMessage(state()); nextState = t + 2000; await brain.step(); };
  sim.cmds = (from = 0) => out.filter((o) => o.at >= from).map((o) => ({ ...o.cmd, at: o.at }));
  // longest stretch with no goto/act running (the body standing still), in ms
  sim.maxIdle = (from = start, to = t) => {
    const iv = out.filter((o) => o.cmd.op === 'act' || o.cmd.op === 'goto')
      .map((o) => [o.at, o.at + (o.cmd.op === 'act' ? o.cmd.sec * 1000 : (badSpots.has(o.cmd.spot) ? 500 : gotoMs))]).sort((a, b) => a[0] - b[0]);
    let worst = 0; let end = from; let at = from;
    for (const [a, b] of iv) { if (a > end) { if (a - end > worst) { worst = a - end; at = end; } } end = Math.max(end, b); }
    if (to - end > worst) { worst = to - end; at = end; }
    return { ms: worst, at };
  };
  return sim;
}
