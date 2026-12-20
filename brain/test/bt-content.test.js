// Brain content (docs/BRAIN-CONTENT-DEV task): the projects P3–P5 of docs/NANA-SCRIPT.md §4, the seasons of §2.4,
// snow jobs and the run to bring the washing in when rain starts, the season / weather lines, the diary command.
// Offline: virtual clock + fake body (src/scene/sim.js, layer 'bt').
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { makeCmd, parseTabMessage, CMD_OPS, OPTIONAL_OPS } from '../src/protocol.js';
import { validateDiary, DIARY_MAX } from '../src/commands.js';
import { checkTrees } from '../src/bt/check.js';

const MORNING = new Date(2026, 11, 19, 9, 0, 0).getTime();
const GAME6 = new Date(2026, 11, 19, 6, 0, 0).getTime(); // game 6:00 on the game clock
const says = (sim, from) => sim.cmds(from).filter((c) => c.op === 'say');

async function onJob(id, { start = MORNING, after = 20_000, ...over } = {}) {
  const sim = makeSim({ layer: 'bt', start, ...over });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id, score: 1 }], null);
  await sim.advance(90_000, () => L.job?.id === id && sim.now() - L.job.startedAt > after);
  assert.equal(L.job?.id, id, `on ${id}`);
  return sim;
}

// the steps of each project over some game days of one season (state.season from the body)
async function projectRun(season, days) {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: GAME6, stepMs: 500, season });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(days * 90 * 60e3);
  const steps = L.history.rows.filter((r) => r.project).map((r) => ({ p: r.project, day: r.gameDay, tree: r.tree }));
  return { sim, L, steps, P: sim.brain.memory.meta.btProjects };
}

function checkSteps(L, steps, id, min) {
  const mine = steps.filter((x) => x.p.startsWith(`${id}:`));
  assert.ok(mine.length >= min, `${id}: ${mine.length} steps (${JSON.stringify(steps)})`);
  assert.equal(new Set(mine.map((x) => x.day)).size, mine.length, `${id}: one step a game day`);
  const def = L.projectDefs.projects.find((p) => p.id === id);
  for (const x of mine) assert.equal(x.tree, def.days[Number(x.p.split(':')[1]) - 1].job, `${x.p} in ${x.tree}`);
}

test('P3–P5 trees: Behavior3 format, every act / spot / face real, no act over 15 s; each day of each project has its branch', () => {
  const sim = makeSim({ layer: 'bt' });
  const L = sim.brain.bt;
  assert.deepEqual(L.problems, []);
  for (const id of ['lua-banh', 'khan-len', 'mat-ong']) {
    const def = L.projectDefs.projects.find((p) => p.id === id);
    assert.ok(def && def.result && def.seasons?.length, id);
    const tree = L.data.get(`project-${id}`);
    assert.ok(tree, `tree project-${id}`);
    const days = new Set();
    const walk = (n) => { for (const c of n.conditions || []) if (c.root?.name === 'ProjectDay') days.add(c.root.args.day); (n.children || []).forEach(walk); };
    walk(tree.root);
    assert.deepEqual([...days].sort(), def.days.map((_, i) => i + 1), `${id}: a branch per day`);
    for (const d of def.days) assert.ok(L.jobs.some((j) => j.tree === d.job), `${id}: job ${d.job}`);
  }
  // every job tree that carries a step plays it (RunProject)
  const carriers = new Set(L.projectDefs.projects.flatMap((p) => p.days.map((d) => d.job)));
  for (const t of carriers) assert.ok(JSON.stringify(L.data.get(t)).includes('"RunProject"'), `${t} plays RunProject`);
  assert.deepEqual(checkTrees(L.data, { cfg: sim.cfg, vocab: L.vocab, jobs: L.jobs, root: 'nana', defs: L.ctx.nodeDefs }), []);
});

test('§2.4 the season: 7 game days a season from the game day (spring first); state.season from the body wins', () => {
  const sim = makeSim({ layer: 'bt' });
  const L = sim.brain.bt;
  const at = (d) => { L.gameDay = d; return L.season(); };
  assert.deepEqual([0, 6, 7, 13, 14, 21, 27, 28].map(at), ['spring', 'spring', 'summer', 'summer', 'autumn', 'winter', 'winter', 'spring']);
  L.gameDay = 0;
  for (const [v, s] of [['winter', 'winter'], ['đông', 'winter'], ['mùa thu', 'autumn'], ['hè', 'summer'], ['Xuân', 'spring'], ['banana', 'spring']]) {
    sim.brain.state.season = v;
    assert.equal(L.season(), s, v);
  }
  // the body's season comes through the protocol
  const m = parseTabMessage(JSON.stringify({ t: 'state', place: 'home', hour: 9, weather: 'clear', season: 'winter', people: [] }));
  assert.equal(m.msg.season, 'winter');
});

test('§2.4 the season changes the jobs: weights by tree, the dishes and drinks of the season', () => {
  const sim = makeSim({ layer: 'bt', season: 'winter' });
  const L = sim.brain.bt;
  sim.brain.state.season = 'winter';
  assert.equal(L.seasonWeight('garden'), 0.4);
  assert.equal(L.seasonWeight('tea'), 1.4);
  const lunch = L.jobs.find((j) => j.id === 'cook-lunch');
  const winter = L.seasons.seasons.winter.topics['cook-lunch'];
  const got = Array.from({ length: 40 }, () => L.cand(lunch, 1, 0).topic);
  assert.ok(got.filter((t) => winter.includes(t)).length >= 20, `winter dishes most of the time: ${got.join(', ')}`);
  sim.brain.state.season = 'summer';
  const tea = L.jobs.find((j) => j.id === 'tea' || j.tree === 'tea');
  const summer = L.seasons.seasons.summer.topics.tea;
  assert.ok(Array.from({ length: 40 }, () => L.cand(tea, 1, 0).topic).some((t) => summer.includes(t)), 'a summer drink');
});

test('§2.4 a new season: one line the first awake moment, not again; on the very first run no line', async () => {
  const sim = await onJob('tea', { season: 'spring' });
  const L = sim.brain.bt;
  assert.equal(sim.brain.memory.meta.btSeason, 'spring');
  const t0 = sim.now();
  sim.season = 'summer';
  await sim.advance(120_000, () => sim.brain.memory.meta.btSeason === 'summer');
  await sim.advance(120_000);
  const change = L.seasons.seasons.summer.change;
  const lines = says(sim, t0).filter((c) => change.includes(c.text));
  assert.equal(lines.length, 1, says(sim, t0).map((c) => c.text).join(' | '));
  assert.equal(sim.brain.memory.meta.btSeason, 'summer');
});

test('§4 P4 khăn len in winter: one step a game day inside "write" / "walk", finished, the scarf stays in the house', async () => {
  const { sim, L, steps, P } = await projectRun('winter', 6);
  checkSteps(L, steps, 'khan-len', 4);
  assert.ok(P['khan-len'].finished != null || P['khan-len'].round > 1, JSON.stringify(P)); // finished (a new round may have started)
  assert.ok(!steps.some((x) => /^(luong-hoa|lua-banh|mat-ong):/.test(x.p)), `no project of another season starts: ${JSON.stringify(steps)}`);
  assert.ok(sim.cmds().some((c) => c.op === 'activity' && /Khăn len · Ngày 2\/4/.test(c.text)), 'the card shows the day');
  assert.ok(sim.brain.memory.home.some((h) => /Khăn len đỏ/.test(h)), 'the scarf stays');
});

test('§4 P5 mật ong in summer (before the flower bed of spring and summer), P3 lúa → bánh in autumn', async () => {
  const s = await projectRun('summer', 4);
  checkSteps(s.L, s.steps, 'mat-ong', 3);
  assert.ok(s.P['mat-ong'].finished != null || s.P['mat-ong'].round > 1, JSON.stringify(s.P));
  assert.ok(s.sim.brain.memory.home.some((h) => /Hũ mật ong/.test(h)), 'the honey jar stays');
  const a = await projectRun('autumn', 7);
  checkSteps(a.L, a.steps, 'lua-banh', 4);
  assert.ok(a.sim.cmds().some((c) => c.op === 'activity' && /Lúa thành bánh · Ngày 1\/5/.test(c.text)), 'the card shows the day');
});

test('§4 a project already started goes on after its season ends', () => {
  const sim = makeSim({ layer: 'bt' });
  const L = sim.brain.bt;
  sim.brain.state.season = 'spring';
  Object.assign(L.projectState('khan-len'), { done: 2, lastDay: null });
  const p = L.projectFor('write', 0);
  assert.equal(p?.id, 'khan-len', 'the scarf is finished in spring');
  assert.equal(p.day, 3);
});

test('snow: shovelling and a small snowman only while it snows, a line when the snow starts (≤ 1 a change)', async () => {
  const sim = makeSim({ layer: 'bt', start: MORNING, weather: 'snow', season: 'winter' });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60_000, () => L.job);
  const ids = L.candidates(sim.now()).map((c) => c.id);
  assert.ok(ids.includes('snow-shovel') || ids.includes('snowman') || L.job?.tree === 'snow', `snow jobs: ${ids}`);
  sim.weather = 'clear';
  await sim.advance(5000);
  L.endJob('test');
  assert.ok(!L.candidates(sim.now()).some((c) => c.tree === 'snow'), 'no snow job without snow');
  // the snow job plays: real spots and acts, beats ≤ 15 s
  for (const id of ['snow-shovel', 'snowman']) {
    const s = await onJob(id, { weather: 'snow', after: 30_000 });
    const acts = s.cmds().filter((c) => c.op === 'act');
    assert.ok(acts.length >= 3 && acts.every((c) => c.sec <= 15), `${id}: ${acts.map((c) => c.name)}`);
  }
  // the lines: snow starts -> one line; it stops a minute later -> none (≥ 2 min apart)
  const s2 = await onJob('tea');
  const t0 = s2.now();
  s2.weather = 'snow';
  await s2.advance(30_000);
  s2.weather = 'clear';
  await s2.advance(30_000);
  const lines = says(s2, t0).filter((c) => /tuyết/i.test(c.text));
  assert.equal(lines.length, 1, says(s2, t0).map((c) => c.text).join(' | '));
});

test('rain while the washing is out: a line, her job wraps up, she runs to bring it in; no "collect" later that day', async () => {
  const sim = await onJob('tea');
  const L = sim.brain.bt;
  L.history.add({ at: sim.now() - 60e3, end: sim.now() - 30e3, gameDay: L.gameDay, id: 'laundry', tree: 'laundry', title: 'Giặt và phơi đồ', result: 'done' });
  assert.ok(L.laundryOut());
  const t0 = sim.now();
  sim.weather = 'rain';
  await sim.advance(120_000, () => L.job?.id === 'laundry-rain');
  assert.equal(L.job?.id, 'laundry-rain', `now: ${L.job?.id}`);
  assert.ok(says(sim, t0).some((c) => /đồ phơi|thu đồ/i.test(c.text)), says(sim, t0).map((c) => c.text).join(' | '));
  assert.equal(L.history.rows.at(-1).id, 'tea', 'the tea wrapped up first');
  await sim.advance(180_000, () => !L.job || L.job.id !== 'laundry-rain');
  assert.ok(L.doneToday('laundry-rain'));
  assert.ok(!L.laundryOut());
  sim.weather = 'clear';
  await sim.advance(5000);
  assert.ok(!L.candidates(sim.now()).some((c) => c.id === 'laundry-collect' || c.id === 'laundry-rain'), 'nothing left to bring in');
  // with no washing out, rain is just rain
  const s2 = await onJob('tea');
  s2.weather = 'rain';
  await s2.advance(30_000);
  assert.equal(s2.brain.bt.urgent, null);
  assert.equal(s2.brain.bt.job?.id, 'tea');
});

test('diary {text}: its own command, checked (one line ≤ 160, safe); an older body that answers "unknown op" is no failure', async () => {
  assert.ok(CMD_OPS.includes('diary') && OPTIONAL_OPS.includes('diary'));
  assert.deepEqual(makeCmd('diary', { text: 'Hôm nay Nana tưới hoa.' }, 'x1'), { t: 'cmd', id: 'x1', op: 'diary', text: 'Hôm nay Nana tưới hoa.' });
  assert.equal(validateDiary('  một\ndòng  '), 'một dòng');
  assert.equal(validateDiary(''), null);
  assert.equal(validateDiary(42), null);
  assert.ok(validateDiary('a'.repeat(400)).length <= DIARY_MAX);
  const sim = await onJob('tea', { unknownOps: ['diary'] });
  const L = sim.brain.bt;
  let failed = 0;
  const apply = sim.brain.mood.apply.bind(sim.brain.mood);
  sim.brain.mood.apply = (k, now) => { if (k === 'act_failed') failed += 1; return apply(k, now); };
  const t0 = sim.now();
  L.diary();
  await sim.advance(5000);
  const d = sim.cmds(t0).filter((c) => c.op === 'diary');
  assert.equal(d.length, 1);
  assert.ok(d[0].text.length > 5 && d[0].text.length <= DIARY_MAX, d[0].text);
  assert.equal(failed, 0, 'no act_failed for the unknown diary');
  assert.equal(L.job?.id, 'tea', 'the job goes on');
  L.diary();
  await sim.advance(2000);
  assert.equal(sim.cmds(t0).filter((c) => c.op === 'diary').length, 1, 'once a game day');
});

test('the washing never stays out for the night: still on the line late afternoon -> the code brings it in', () => {
  const sim = makeSim({ layer: 'bt' });
  const L = sim.brain.bt;
  L.history.add({ at: 0, end: 1, gameDay: L.gameDay, id: 'laundry', tree: 'laundry', title: 'Giặt và phơi đồ', result: 'done' });
  L.history.add({ at: 1, end: 2, gameDay: L.gameDay, id: 'tea', tree: 'tea', title: 'Pha trà nghỉ tay', result: 'done' });
  sim.brain.state = { t: 'state', hour: 15.2, weather: 'clear' };
  assert.ok(L.candidates(0).length > 1, 'early afternoon: a normal choice');
  sim.brain.state = { t: 'state', hour: 16.5, weather: 'clear' };
  assert.deepEqual(L.candidates(0).map((c) => c.id), ['laundry-collect']);
  L.history.add({ at: 2, end: 3, gameDay: L.gameDay, id: 'laundry-collect', tree: 'laundry', title: 'Thu đồ phơi', result: 'done' });
  L.history.add({ at: 3, end: 4, gameDay: L.gameDay, id: 'tea', tree: 'tea', title: 'Pha trà nghỉ tay', result: 'done' });
  assert.ok(!L.candidates(0).some((c) => c.tree === 'laundry'), 'brought in: nothing more');
});

test('the new jobs use the stage\'s own motions (stage-polish NEW_ACTS): allowed acts, in the trees, the words map to them', async () => {
  const NEW = ['life_knit', 'life_shovel_snow', 'life_roll_snow', 'life_pour_honey', 'life_knead', 'life_reap', 'life_bundle_wheat'];
  const sim = makeSim({ layer: 'bt' });
  const L = sim.brain.bt;
  for (const a of NEW) assert.ok(L.vocab.actOk(a), `${a} allowed`);
  const used = new Set();
  const walk = (n) => { if (n.name === 'Act') used.add(n.args.name); (n.children || []).forEach(walk); for (const c of n.conditions || []) walk(c.root); };
  for (const t of ['snow', 'project-lua-banh', 'project-khan-len', 'project-mat-ong']) walk(L.data.get(t).root);
  for (const a of NEW) assert.ok(used.has(a), `${a} used in a tree`);
  const { Vocab } = await import('../src/scene/vocab.js');
  const v = new Vocab(sim.cfg);
  for (const [w, a] of [['đan len', 'life_knit'], ['xúc tuyết', 'life_shovel_snow'], ['nhào bột', 'life_knead'], ['gặt lúa', 'life_reap'], ['bó lúa', 'life_bundle_wheat'], ['rót mật ong', 'life_pour_honey']]) assert.equal(v.resolveAct(w).act, a, w);
  // the stage's list, when that file in this checkout has it
  const fs = await import('node:fs');
  const f = new URL('../../stage/src/act-map.js', import.meta.url);
  const src = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const m = src.match(/export const NEW_ACTS = \[([^\]]*)\]/);
  if (m) assert.deepEqual([...m[1].matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]).slice(0, NEW.length), NEW);
});

test('kitchen + chores motions (acts-kitchen NEW_ACTS): allowed, they replace the stand-ins in the daily jobs, the words map to them, the stage has them all', async () => {
  const NEW = ['life_chop', 'life_peel', 'life_rinse', 'life_wash_dishes', 'life_taste', 'life_serve', 'life_carry_tray', 'life_wipe', 'life_water_dipper',
    'life_sweep_in', 'life_fold', 'life_hang_laundry', 'life_stoke', 'life_blow_fire'];
  const sim = makeSim({ layer: 'bt' });
  const L = sim.brain.bt;
  for (const a of NEW) assert.ok(L.vocab.actOk(a), `${a} allowed`);
  // which beat now plays which act (the text of the Activity just before it)
  const beats = {};
  const walk = (tree, n, last) => {
    if (n.name === 'Activity') last.t = n.args.text;
    if (n.name === 'Act') (beats[tree] ||= []).push([last.t, n.args.name]);
    (n.children || []).forEach((c) => walk(tree, c, last));
    for (const c of n.conditions || []) walk(tree, c.root, last);
  };
  for (const t of ['cook', 'bake', 'tea', 'laundry', 'sweep', 'water', 'wake', 'idle-house']) walk(t, L.data.get(t).root, {});
  const actOf = (tree, text) => (beats[tree].find(([t]) => t === text) || [])[1];
  for (const [tree, text, act] of [
    ['cook', 'Rửa rau trong chậu', 'life_rinse'], ['cook', 'Gọt vỏ', 'life_peel'], ['cook', 'Thái miếng trên thớt', 'life_chop'],
    ['cook', 'Nhóm lửa bếp', 'life_stoke'], ['cook', 'Thổi lửa cho bén', 'life_blow_fire'], ['cook', 'Lau bàn', 'life_wipe'],
    ['cook', 'Nếm bằng muỗng, gật gù', 'life_taste'], ['cook', 'Múc ra bát', 'life_serve'],
    ['bake', 'Chấm ngón tay nếm thử', 'life_taste'], ['bake', 'Rửa bát', 'life_wash_dishes'], ['bake', 'Lau bàn', 'life_wipe'], ['bake', 'Mang đĩa bánh ra hiên', 'life_carry_tray'],
    ['tea', 'Thêm củi, đặt ấm lên bếp', 'life_stoke'], ['tea', 'Rửa chén, úp lên giá', 'life_wash_dishes'],
    ['laundry', 'Vò đồ trong chậu', 'life_rinse'], ['laundry', 'Phơi lên dây', 'life_hang_laundry'], ['laundry', 'Phơi chiếc khăn', 'life_hang_laundry'],
    ['laundry', 'Gấp đồ vào giỏ', 'life_fold'], ['sweep', 'Quét hiên bằng chổi nhỏ', 'life_sweep_in'], ['water', 'Múc gáo tưới luống bắp cải', 'life_water_dipper'],
    ['wake', 'Gấp chăn', 'life_fold'], ['idle-house', 'Quét nhà bằng chổi nhỏ', 'life_sweep_in'],
  ]) assert.equal(actOf(tree, text), act, `${tree}: ${text}`);
  const used = new Set(Object.values(beats).flat().map(([, a]) => a));
  for (const a of NEW) assert.ok(used.has(a), `${a} used in a daily job`);
  // every motion stays short (awake ≤ 15 s)
  for (const n of [].concat(...['cook', 'bake', 'tea', 'laundry'].map((t) => { const out = []; const w = (x) => { if (x.name === 'Act') out.push(x); (x.children || []).forEach(w); }; w(L.data.get(t).root); return out; }))) {
    assert.ok((n.args.secMax || n.args.sec) <= 15, `${n.args.name} ${n.args.sec}s`);
  }
  const { Vocab, ACT_PROPS } = await import('../src/scene/vocab.js');
  const v = new Vocab(sim.cfg);
  for (const [w, a] of [['thái rau', 'life_chop'], ['gọt vỏ khoai', 'life_peel'], ['vo gạo', 'life_rinse'], ['rửa bát', 'life_wash_dishes'], ['nếm canh', 'life_taste'],
    ['múc canh ra bát', 'life_serve'], ['bưng khay', 'life_carry_tray'], ['lau bàn', 'life_wipe'], ['tưới bằng gáo', 'life_water_dipper'], ['quét nhà', 'life_sweep_in'],
    ['gấp quần áo', 'life_fold'], ['phơi đồ', 'life_hang_laundry'], ['nhóm bếp', 'life_stoke'], ['thổi lửa', 'life_blow_fire'], ['quét sân', 'life_sweep'], ['khuấy nồi', 'life_stir']]) {
    assert.equal(v.resolveAct(w).act, a, w);
  }
  assert.equal(v.prop('spoon', 'life_taste').ok, true, 'a real spoon when tasting');
  assert.equal(v.prop('spoon', 'life_stir').ok, true, 'spoon still means the ladle when stirring');
  for (const a of NEW.filter((x) => !['life_rinse', 'life_blow_fire'].includes(x))) assert.ok(ACT_PROPS[a], `${a} has a prop`);
  // the stage's list (multi-line), when that file in this checkout has it: every stage motion is an allowed act
  const fs = await import('node:fs');
  const f = new URL('../../stage/src/act-map.js', import.meta.url);
  const src = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const m = src.match(/export const NEW_ACTS = \[([^\]]*)\]/);
  if (m) {
    const stage = [...m[1].matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]);
    for (const a of NEW) assert.ok(stage.includes(a), `${a} on the stage`);
    for (const a of stage) assert.ok(sim.cfg.acts.includes(a), `stage ${a} in config acts`);
  }
});
