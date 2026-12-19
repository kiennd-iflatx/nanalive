// The living world on the page (app v2, stage): the brain is the source of the season, the projects' steps and the
// things that change with a job (steam over the pot, the washing on the line, eggs in the nest, the snowman…). It tells
// the page with one optional command, world {season?, project?: {id, day, step: 'start'|'end'}, state?: {key: value}}
// (an older body answers 'unknown op', which the brain does not count as a failure, like `diary`).

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
// the page's states the brain may set (stage setState): numbers in a small range, or 0/1
export const WORLD_STATES = {
  steam: [0, 1], laundry: [0, 1], eggs: [0, 4], deskLamp: [0, 1],
  snowman: [0, 3], knit: [0, 1], honey: [0, 3], wheat: [0, 4], flour: [0, 2], bread: [0, 4],
};
export const PROJECT_IDS = ['luong-hoa', 'bi-do', 'lua-banh', 'khan-len', 'mat-ong'];
const PROJECT_RE = /^[a-z][a-z0-9-]{1,29}$/;

// What a job changes on the page when it starts and when it ends (by bt-jobs id). The project steps are the page's
// own table (stage/src/home/projects.js PROJECT_STEPS), sent as {project}; the snowman as the stage's JOB_STATES.
export const JOB_WORLD = {
  'cook-lunch': { start: { steam: 1 }, end: { steam: 0 } },
  'cook-dinner': { start: { steam: 1 }, end: { steam: 0 } },
  bake: { start: { steam: 1 }, end: { steam: 0 } },
  tea: { start: { steam: 1 }, end: { steam: 0 } },
  laundry: { end: { laundry: 1 } },          // washed and hung on the line
  'laundry-collect': { end: { laundry: 0 } }, // brought in
  'laundry-rain': { end: { laundry: 0 } },
  eggs: { start: { eggs: 3 }, end: { eggs: 0 } }, // the day's eggs in the nest, then in her basket
  // (the body ball, then the head on it at the beat of that name, then the face: stage-fix2)
  snowman: { start: { snowman: 1 }, mid: { at: 'Đặt đầu lên thân', state: { snowman: 2 } }, end: { snowman: 3 } },
  write: { start: { deskLamp: 1 }, end: { deskLamp: 0 } },
};

// Checks a world command's fields (from the brain's own code, but checked like any command). -> cleaned or null.
export function validateWorld(f) {
  if (!f || typeof f !== 'object') return null;
  const out = {};
  if (f.season != null) { if (!SEASONS.includes(f.season)) return null; out.season = f.season; }
  if (f.project != null) {
    const p = f.project;
    if (!p || !PROJECT_RE.test(p.id) || !Number.isInteger(p.day) || p.day < 1 || p.day > 20 || !['start', 'end'].includes(p.step)) return null;
    out.project = { id: p.id, day: p.day, step: p.step };
  }
  if (f.state != null) {
    if (typeof f.state !== 'object' || Array.isArray(f.state)) return null;
    const st = {};
    for (const [k, v] of Object.entries(f.state).slice(0, 12)) {
      const r = WORLD_STATES[k];
      const n = typeof v === 'boolean' ? Number(v) : v;
      if (!r || typeof n !== 'number' || !Number.isFinite(n) || n < r[0] || n > r[1]) return null;
      st[k] = n;
    }
    if (Object.keys(st).length) out.state = st;
  }
  return Object.keys(out).length ? out : null;
}

// The world as it stands now (after the page started again): the season, each project's last finished step, the washing.
// projects: [{ id, done }] (done = finished steps). -> a list of world commands' fields.
export function worldResync({ season, projects = [], laundryOut = false }) {
  const out = [];
  if (season) out.push({ season });
  for (const p of projects) if (p.done > 0) out.push({ project: { id: p.id, day: p.done, step: 'end' } });
  if (laundryOut) out.push({ state: { laundry: 1 } });
  return out;
}
