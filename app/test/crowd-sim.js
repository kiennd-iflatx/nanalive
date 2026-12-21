// A crowd in the real layout with simulated time (docs/VISITORS.md "Areas"): N visitors let in at once, measured as the owner's
// targets say (the gate, a place or a stroll, nobody stuck, nobody inside anybody / a solid). Used by visitors-crowd-*.test.js and
// the plan picture script (test/visitors-plan.mjs). Not a test file itself.
import { createStage } from '../../stage/src/index.js';
import { zooHome } from '../src/zoo-layout.js';
import { createVisitors } from '../src/visitors.js';

export const mulberry = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const flush = () => new Promise((r) => setImmediate(r));
const GATE = { x: -0.4, z: 42.0 };

export async function crowdWorld({ n, max = n, fps = 10, seed = 7, roles = ['wander'], nana = [0, 3.5], night = false } = {}) {
  const stage = await createStage(null, { home: zooHome(), library: false });
  const clock = { t: 0 }; const events = [];
  const vis = createVisitors({ stage, max, now: () => clock.t, emit: (e) => events.push([clock.t, e]), isNight: () => night, rand: mulberry(seed), warn: () => {} });
  stage.nana.position.set(nana[0], 0, nana[1]); stage.nana.heading = 0;
  const dt = 1 / fps; const sim = { stage, vis, clock, events, dt, passed: new Map(), cleared: new Map(), stuck: new Map(), maxStuck: 0, minSep: Infinity, overlapSec: 0, solid: new Set(), outside: new Set(), gateAt: null, fullAt: null };
  const last = new Map();
  sim.sample = () => {
    const t = clock.t / 1000;
    for (const v of vis.list) {
      const p = v.nana.position;
      if (v.phase !== 'queue' && !sim.passed.has(v.id)) sim.passed.set(v.id, t);
      if (v.enteredGateAt != null && !sim.cleared.has(v.id) && p.z < 40.4) sim.cleared.set(v.id, (t - v.enteredGateAt / 1000));
      if (v.phase === 'enter' || v.phase === 'stay' || v.phase === 'leave') {
        const l = last.get(v.id);
        if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 0.4 || !v.nana.walk) last.set(v.id, { x: p.x, z: p.z, t });
        else { const s = t - l.t; if (s > (sim.stuck.get(v.id) || 0)) sim.stuck.set(v.id, s); if (s > sim.maxStuck) { sim.maxStuck = s; sim.stuckWhere = `${v.id} ${v.phase} at ${p.x.toFixed(1)},${p.z.toFixed(1)} t=${t.toFixed(0)}`; } }
      }
    }
    if (sim.gateAt == null && vis.list.length && vis.list.every((v) => v.phase !== 'queue')) sim.gateAt = t;
  };
  /** every 2 s: nobody inside anybody, nobody (standing still) in a solid or outside the fence */
  sim.audit = () => {
    const hp = vis.list.filter((v) => v.inScene && v.phase !== 'queue' && !v.carried).map((v) => ({ v, h: v.nana.hipPoint() }));
    const NH = stage.nana.hipPoint();
    for (let i = 0; i < hp.length; i += 1) {
      for (let j = i + 1; j < hp.length; j += 1) {
        const a = hp[i]; const b = hp[j]; if (Math.abs(a.h.x - b.h.x) > 0.6 || Math.abs(a.h.z - b.h.z) > 0.6) continue;
        const d = Math.hypot(a.h.x - b.h.x, a.h.z - b.h.z);
        if (!a.v.nana.walk && !b.v.nana.walk) { sim.minSep = Math.min(sim.minSep, d); if (d < 0.3) sim.overlapSec += 2; }
      }
      if (!hp[i].v.nana.walk && Math.hypot(hp[i].h.x - NH.x, hp[i].h.z - NH.z) < 0.28) sim.overlapSec += 2;
      const v = hp[i].v; const p = v.nana.position;
      if (v.phase === 'stay' && !v.nana.walk && !v.spot?.seat && !/sit|stand_up|floor/.test(v.nana.motion || '') && stage.nav.blocked(p.x, p.z)) sim.solid.add(`${v.id}@${p.x.toFixed(2)},${p.z.toFixed(2)} ${v.spot ? v.spot.id : v.stroll ? 'stroll' : 'none'} t${(clock.t / 1000).toFixed(0)}`);
      if (v.phase === 'stay' && !v.nana.walk && (p.x < -31.2 || p.x > 36.8 || p.z < -36 || p.z > 42.6)) sim.outside.add(`${v.id}@${p.x.toFixed(1)},${p.z.toFixed(1)} t${(clock.t / 1000).toFixed(0)}`);
    }
  };
  sim.run = async (sec, { every = null } = {}) => {
    const frames = Math.round(sec * fps);
    for (let f = 0; f < frames; f += 1) {
      clock.t += 1000 * dt; stage.update(dt); vis.tick(dt);
      if (f % Math.round(fps / 2) === 0) sim.sample();
      if (f % (2 * fps) === 0) sim.audit();
      if (f % fps === 0) await flush();
      if (every && f % fps === 0) every(clock.t / 1000);
    }
  };
  /** at this moment: visitors standing (not walking) outside the fence or at the gate, as the walkers' final state */
  sim.strandedNow = () => sim.vis.list.filter((v) => v.phase === 'stay' && !v.nana.walk && (v.nana.position.z > 42.6 || v.nana.position.x < -31.2 || v.nana.position.x > 36.8)).map((v) => `${v.id}@${v.nana.position.x.toFixed(1)},${v.nana.position.z.toFixed(1)}`);
  sim.counts = () => {
    const c = { queue: 0, enter: 0, stay: 0, leave: 0, spot: 0, stroll: 0, gate: 0, bare: 0 };
    for (const v of vis.list) {
      c[v.phase] = (c[v.phase] || 0) + 1;
      if (v.phase === 'stay' || v.phase === 'enter') { if (v.spot) c.spot += 1; else if (v.stroll) c.stroll += 1; else if (v.phase === 'stay') c.bare += 1; }
      if (v.phase === 'stay' && Math.abs(v.nana.position.x - GATE.x) < 3 && v.nana.position.z > 37.6 && !v.nana.walk) c.gate += 1;
    }
    return c;
  };
  return sim;
}
export const positions = (sim) => sim.vis.list.map((v) => ({ id: v.id, x: v.nana.position.x, z: v.nana.position.z, phase: v.phase, spot: v.spot ? v.spot.id : null, stroll: !!v.stroll }));
