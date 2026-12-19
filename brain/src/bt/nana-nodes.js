// Nana's own nodes (leaves and conditions) for the tree runner in core.js. They talk to the body only through the
// layer (src/bt/layer.js): heavy commands (goto, act) one at a time, waiting for the game's `done`; light commands (say,
// face, activity, music) at once. The editor's view of these nodes: brain/trees/nana-nodes.b3-setting.
import { SUCCESS, FAILURE, RUNNING } from './core.js';

const L = (inst) => inst.ctx.layer;
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const cond = (fn) => ({ type: 'Condition', tick: (node, inst) => (fn(node.args, L(inst), inst) ? SUCCESS : FAILURE) });

// ---------- body (heavy) ----------

// Walks to args.spot. Already there: success at once. A spot that fails: the nearest other spot (twice), then she
// stays where she is (success: a job never breaks on a missing spot; the fix is logged).
const Goto = {
  type: 'Action',
  tick(node, inst, mem) {
    const lay = L(inst);
    const now = lay.now();
    if (!mem.spot) {
      mem.spot = lay.spotOf(node.args.spot);
      mem.tries = 0;
      if (!mem.spot) return SUCCESS;
    }
    if (!mem.id) {
      if (lay.isAt(mem.spot)) { mem.spot = null; return SUCCESS; }
      mem.id = lay.heavy('goto', { spot: mem.spot });
      if (!mem.id) return RUNNING; // no link right now: try again next tick
      mem.sentAt = now;
      return RUNNING;
    }
    const d = lay.doneOf(mem.id);
    if (!d) {
      if (now - mem.sentAt < lay.timeoutMs('goto')) return RUNNING;
      lay.log(`goto ${mem.spot} timed out`);
    } else if (!d.ok) {
      const alt = mem.tries < 2 ? lay.alternativeSpot(mem.spot) : null;
      lay.fix({ spot: mem.spot, alt, why: d.why || null });
      if (alt) { mem.spot = alt; mem.tries += 1; mem.id = null; return RUNNING; }
    }
    mem.id = null; mem.spot = null;
    return SUCCESS;
  },
};

// Plays args.name for args.sec seconds (or a random time up to args.secMax). Waits for both the seconds and the game's
// `done` (or a timeout), so the pace is right even if `done` comes early. args.face: a face with it.
const Act = {
  type: 'Action',
  tick(node, inst, mem) {
    const lay = L(inst);
    const now = lay.now();
    if (!mem.id) {
      const a = num(node.args.sec, lay.cfg.limits.actSecDefault);
      const b = num(node.args.secMax, a);
      const sec = lay.clampSec(a + (b - a) * inst.rand());
      if (node.args.face) lay.light({ op: 'face', name: node.args.face, sec: Math.max(4, Math.round(sec)) });
      mem.id = lay.heavy('act', { name: lay.fill(node.args.name, inst.ctx), sec });
      if (!mem.id) return RUNNING;
      mem.sec = sec; mem.sentAt = now; mem.until = now + sec * 1000;
      return RUNNING;
    }
    const done = lay.doneOf(mem.id);
    if (now >= mem.until && (done || now - mem.sentAt >= lay.timeoutMs('act') + mem.sec * 1000)) {
      mem.id = null;
      return SUCCESS;
    }
    return RUNNING;
  },
};

// ---------- light ----------

const Face = { type: 'Action', tick(node, inst) { L(inst).light({ op: 'face', name: node.args.name, sec: num(node.args.sec, 8) }); return SUCCESS; } };

// Says one of args.text (a list; "{topic}", "{title}", "{who}" are filled), or a line of the layer's table args.key.
// args.chance (default 1): the line is said only sometimes. Never fails.
const Say = {
  type: 'Action',
  tick(node, inst) {
    const lay = L(inst);
    if (inst.rand() >= num(node.args.chance, 1)) return SUCCESS;
    const list = node.args.key ? lay.lines(node.args.key) : [].concat(node.args.text || []);
    if (list.length) lay.say(lay.fill(list[Math.floor(inst.rand() * list.length)], inst.ctx), { reply: !!node.args.reply });
    return SUCCESS;
  },
};

// The activity card (what she does, for the live page) + the camera hint (EST WIDE MED CLOSE INSERT OTS FOLLOW) and
// the scene mood (calm | happy | emotional) for the director.
const Activity = {
  type: 'Action',
  tick(node, inst) {
    const lay = L(inst);
    const text = lay.fill(node.args.text || '{title}', inst.ctx);
    lay.activity(text, node.args.cam || null, node.args.mood || null);
    return SUCCESS;
  },
};

// Music by mood tag (calm, rain, night, bright, focus): the house rule picks the track (src/music.js).
const Music = { type: 'Action', tick(node, inst) { L(inst).music(node.args.mood || 'calm'); return SUCCESS; } };

// ---------- decision nodes (the only places the model is called) ----------

// args.kind = 'next': the next job (success once a decision is in and the job is set; failure while it is being
//   decided: the tree goes on to the background branch, so the body never waits for the model).
// args.kind = 'answer' | 'chatter': starts the reply to the waiting questions / chatter (success; the reply is said
//   when it comes, a short holding line if it is late).
const AskAI = {
  type: 'Action',
  tick(node, inst) {
    const lay = L(inst);
    const k = node.args.kind || 'next';
    if (k === 'next') return lay.takeDecision() ? SUCCESS : FAILURE;
    return lay.startAnswer(k) ? SUCCESS : FAILURE;
  },
};

// ---------- jobs, requests, reactions (run a tree of the set in their own instance) ----------

// The current job: its tree runs in its own instance; when a higher branch takes over (a dance, a visitor), the job is
// suspended and resumes where it was. Success when the job's tree ends.
const RunJob = {
  type: 'Action',
  tick(node, inst) { return L(inst).tickJob(); },
  halt(node, inst) { L(inst).suspendJob(); },
};

// A viewer's short request (dance, wave…) or a reaction (rain on an outdoor job, khịa): its tree, then cleared.
const RunRequest = { type: 'Action', tick(node, inst) { return L(inst).tickSide('request'); }, halt(node, inst) { L(inst).haltSide('request'); } };
const RunReaction = { type: 'Action', tick(node, inst) { return L(inst).tickSide('reaction'); }, halt(node, inst) { L(inst).haltSide('reaction'); } };

// Ends the current job now (args.why), e.g. after sheltering from the rain.
const EndJob = { type: 'Action', tick(node, inst) { L(inst).endJob(node.args.why || 'stopped'); return SUCCESS; } };

// Clears a handled event (args.what = 'visitor').
const Clear = { type: 'Action', tick(node, inst) { L(inst).clear(node.args.what); return SUCCESS; } };

// ---------- conditions ----------

const inHours = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);

export const NANA_NODES = {
  Goto, Act, Face, Say, Activity, Music, AskAI, RunJob, RunRequest, RunReaction, EndJob, Clear,
  // game hour in [from, to) (to < from: across midnight)
  Hour: cond((a, lay) => inHours(lay.hour(), num(a.from, 0), num(a.to, 24))),
  // args.is: 'rain' | 'clear'
  Weather: cond((a, lay) => (a.is === 'rain' ? lay.raining() : !lay.raining())),
  IsNight: cond((a, lay) => lay.night()),
  // args.kind: 'question' (default) | 'chatter' (a batch is ready)
  HasChat: cond((a, lay) => lay.hasChat(a.kind || 'question')),
  HasRequest: cond((a, lay) => lay.hasSide('request')),
  HasReaction: cond((a, lay) => lay.hasSide('reaction')),
  HasVisitor: cond((a, lay) => !!lay.visitor),
  HasJob: cond((a, lay) => !!lay.job),
  // the current job is outdoors and it rains (handled once per job)
  RainOnJob: cond((a, lay) => lay.rainOnJob()),
  Near: cond((a, lay) => lay.isAt(lay.spotOf(a.spot))),
  Crisis: cond((a, lay) => lay.crisis()),
  // the current job's tree name is one of args.is (a list)
  JobIs: cond((a, lay) => !!lay.job && [].concat(a.is || []).includes(lay.job.tree)),
};
