// (brain intent, docs/BRAIN-INTENT.md) ONE action registry: what a viewer can ask Nana to do, generated from the data
// (never written twice): the wardrobe and the dances (stage/data/perform.json), the jobs (bt-jobs.json, its trees), the fun
// picks (bt-picks.json), the visitors' commands (bt-visitors.json), the pets and the dog ride (live/pets.js, bt-perform.json
// farm), the dishes and what she knows (knowledge/), the stories, the polls, the names of the animals, the home's things.
// Each action: a name, its args with the allowed values, and available(state): can it be done NOW (night: the animals
// sleep; already wearing X: only the other items; rain; who is visiting; a dance a moment ago…).
// staticText(): the whole list, fixed while the brain runs (the cached part of the prompt). availText(state): the short
// delta of this moment (what is not possible now and why, what she wears, who visits).
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../../config.js';
import { PAGE, ASKS, ITEMS } from '../perform.js';
import { THING_INFO } from '../things.js';
import { MOMENT_KINDS } from '../moments.js';
import { DATA as SHOW } from '../../../../stage/src/song/choose.js'; // (the song show's themes)
import { animalAsleep, GO_PLACES, goOutside, goSpot } from '../places.js';

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
export const SLOTS = ['hat', 'neck', 'outfit'];
// jobs a viewer never asks by id: the day's own anchors and urgent / live / fallback ones (they have their own action)
const SONG_THEMES = SHOW.themes;
const NOT_ASKED = /^(wake|wake-night|bedtime|sleep|idle-house|laundry-rain|dog-ride|pet-fight|study|diary|story|story-fun)$/;
// the farm animals (bt-jobs.json farm-*) and how a viewer names them
export const FARM = { cow: 'farm-cow', sheep: 'farm-sheep', pig: 'farm-pigs', duck: 'farm-ducks', rabbit: 'farm-rabbits', capybara: 'farm-capy' };

/** Everything the registry is made of, read from the data (the layer gives its live parts; tests may pass their own). */
export function registryData(L = null) {
  const base = L?.cfg?.paths?.brain || BRAIN_DIR;
  const jobs = L?.jobs || readJson(path.join(base, 'bt-jobs.json'), { jobs: [] }).jobs.filter((j) => !j.off);
  const picks = readJson(path.join(base, 'bt-picks.json'), { picks: [] }).picks || [];
  const vis = readJson(path.join(base, 'bt-visitors.json'), { commands: {} });
  const live = readJson(path.join(base, 'bt-live.json'), {});
  const know = L?.talk?.know || null;
  const titles = (kind) => {
    if (know) return know.slugs(kind).map((s) => know.get(kind, s)?.title || s);
    try { return fs.readdirSync(path.join(base, 'knowledge', kind)).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(base, 'knowledge', kind, f), {}).title || f.slice(0, -5)); } catch { return []; }
  };
  return {
    wardrobe: PAGE.wardrobe, dances: PAGE.dances,
    jobs: jobGroups(jobs),
    recipes: titles('recipes'), garden: titles('garden'), crafts: titles('crafts'),
    picks: picks.map((p) => ({ id: p.id, title: p.title || p.id })),
    visitorCmds: Object.keys(vis.commands || {}).filter((k) => !/^(leave|help)$/.test(k)),
    nameable: live.names?.nameable || [],
    things: THING_INFO.filter((t) => t.words).map((t) => ({ kind: t.kinds[0], kinds: t.kinds, name: t.name })),
    moments: Object.keys(MOMENT_KINDS).filter((k) => MOMENT_KINDS[k].re),
    places: Object.entries(GO_PLACES).map(([id, g]) => ({ id, vi: g.vi, en: g.en })),
    farm: Object.keys(FARM),
    songThemes: L?.live?.show?.on('request') ? SONG_THEMES : null, // (the song show on: a real song, about something)
    patFarm: (ASKS.farm || []).filter((f) => f.act).map((f) => f.animal),
  };
}

/** one job a kind (bt-jobs.json's tree, a viewer says "câu cá", not "fish-night"): its first plain entry names it, every
 *  entry of the kind is kept (`ids`): the code picks the one that fits the hour when it is asked */
export function jobGroups(jobs) {
  const ok = jobs.filter((j) => !NOT_ASKED.test(j.id) && !/^farm-/.test(j.id) && !j.urgent && !j.fallback && !j.live);
  const by = new Map();
  for (const j of ok) {
    const k = j.holiday ? j.id : j.tree === 'craft' || j.tree === 'errand' || j.tree === 'water' ? j.id : j.tree; // (a few trees hold different jobs)
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(j);
  }
  return [...by.values()].map((g) => {
    const j = g.find((x) => !x.variant && !x.night) || g[0];
    const all = (k) => g.every((x) => !!x[k]);
    return { id: j.id, title: j.title.replace(/ (sáng|buổi chiều|buổi chiều tối|trước khi ngủ)$/i, ''), tree: j.tree, ids: g.map((x) => x.id), outdoor: all('outdoor'), noRain: all('noRain'), rainGear: all('rainGear'), rainOnly: all('rainOnly'), snowOnly: all('snowOnly'), clearOnly: all('clearOnly'), holiday: j.holiday || null };
  });
}

/** The registry (pure): actions by name, each { name, desc, args: {arg: {values?, text?, desc}}, available(st) -> null | why } */
export function buildRegistry(d) {
  const A = [];
  const add = (name, desc, args, available = () => null, extra = {}) => A.push({ name, desc, args, available, ...extra });
  const items = d.wardrobe.map((w) => w.id);
  add('chat', 'talk only (questions, greetings, small talk)', {});
  add('wear', 'change clothes on camera',
    { item: { values: [...items, ...SLOTS.map((s) => `other_${s}`), 'off_hat', 'off_neck', 'own'] } },
    (st) => (st.asleep ? 'asleep' : null), { slotOf: (args) => wearSlot(args.item, d) });
  add('dance', 'a dance', { dance: { values: [...d.dances.map((x) => x.id), 'any'] } },
    (st) => (st.calm ? 'calm after a sad line, no dancing now' : st.danceAgoMin != null && st.danceAgoMin < st.danceGapMin ? `danced ${Math.round(st.danceAgoMin)} min ago (≤ 1 per ${st.danceGapMin} min)` : null));
  if (d.songThemes) add('sing', 'sing THEM a real song of her own (<songs> = all she has; never a famous one). do=sing: a song in <songs> fits the theme, language or title they asked, or they named none and she asks what about, or it is their answer to that. do=offer: none fits (another theme, genre, language, title, someone else\'s song; no wish but no song in their language): NOTHING is sung; say (one line, ≤ 140 characters) = honest and charming: she is still practising, how many songs she knows so far, the closest title exactly as written, do they want to hear it? Also when she proposes one herself, and when they only ASK whether she can ("can you sing in Korean?", "do you know a song about…?"): the true answer, then that song offered. do=yes / no: their answer to you_offered_this_viewer (no: gracious, no pushing). Questions about her songs or languages: answer only from <songs>', { do: { values: ['sing', 'offer', 'yes', 'no'] }, theme: { values: d.songThemes.map((t) => t.id), desc: 'omit if theirs is not here' }, lang: { text: true, desc: 'code, only if they asked for a song in that language' }, song: { text: true, desc: 'the title from <songs> she sings or offers' }, for: { text: true, desc: 'a name, only if for someone else' }, because: { text: true, desc: 'the reason they gave, gentle, 2-6 words in English ("for his birthday"); omit if none' }, because_sub: { text: true, desc: 'the same in their language' } },
    (st) => (st.calm ? 'calm' : null));
  else add('sing', 'hum a little song', {}, (st) => (st.calm ? 'calm' : st.songAgoMin != null && st.songAgoMin < st.danceGapMin ? 'sang a moment ago' : null));
  add('job', 'a longer job, done next', { job: { values: d.jobs.map((j) => j.id) }, topic: { text: true, desc: 'optional' }, topic_en: { text: true, desc: 'the topic in English' } },
    (st, args) => jobWhy(d.jobs.find((j) => j.id === args?.job), st), { valueWhy: (st, v) => jobWhy(d.jobs.find((j) => j.id === v), st), conflict: 'job' });
  add('cook', 'cook or bake a dish (next)', { dish: { text: true, desc: `known: ${d.recipes.join(', ') || '-'}; others she looks up` }, dish_en: { text: true, desc: 'the dish in English' } },
    (st) => (st.bedTime ? 'bedtime' : null), { conflict: 'job' });
  add('know', 'tell what she knows: a recipe (board), growing, making, nature; unknown: she looks it up', { kind: { values: ['recipes', 'garden', 'crafts', 'facts'] }, topic: { text: true, desc: `garden known: ${d.garden.join(', ') || '-'}` }, topic_en: { text: true, desc: 'the topic in English' } });
  add('pet', 'cuddle or play with the cat / dog', { animal: { values: ['cat', 'dog'] }, how: { values: ['pet', 'play'] } }, (st) => (st.asleep ? 'asleep' : null));
  add('farm', 'job: milk the cow, feed sheep/pigs/ducks/rabbits, bathe the capybara; pat: pat it', { animal: { values: d.farm }, how: { values: ['job', 'pat'] } },
    (st) => (st.animalsAsleep ? 'night: the animals are asleep' : null));
  add('ride_dog', 'ride the big dog around the yard', {}, (st) => (st.raining ? 'rain' : null));
  add('thing', 'go to / use a thing of the home', { thing: { values: d.things.map((t) => t.kind) } }, () => null,
    { valueWhy: (st, v) => (st.things && !st.things.includes(v) ? 'not in the home now' : null) });
  add('go', 'go to a place and stay a while ("ra vườn", "vào nhà", "go to the pond"); in the rain her raincoat goes on', { place: { values: d.places.map((p) => p.id) } }, (st) => (st.asleep ? 'asleep' : null),
    { valueWhy: goWhy });
  add('story', 'a funny story', {}, (st) => (st.bedTime ? 'bedtime' : null));
  add('study', 'study session with viewers ("học cùng Nana")', {}, (st) => (st.bedTime || st.hour >= 21 ? 'late' : null));
  add('poll', 'a 1-min chat poll', { options: { list: true, desc: '2-4 short labels, | between' }, options_en: { list: true, desc: 'the same labels in English, same order' } }, (st) => (st.pollOn ? 'a poll is running' : null));
  add('pick', 'a fun pick acted out', { pick: { values: d.picks.map((p) => p.id) } });
  add('name_animal', 'name a farm animal', { animal: { values: d.nameable }, name: { text: true, desc: '' } });
  add('visitor', 'a touch with a viewer visiting her yard', { cmd: { values: d.visitorCmds }, target: { text: true, desc: 'a name in visitors; omit = the viewer' } },
    (st) => (!st.visitorsOn ? 'nobody visits the yard' : null));
  add('flag', "their OWN country flag, only when THEY clearly say where THEY are from / live ('I'm from Brazil', 'mình ở Nhật'); never 'I love Japan', trips, news, others",
    { country: { text: true, desc: '' } });
  add('moment', 'the viewer\'s moment: birthday today, exam passed, sad day, big thanks', { kind: { values: d.moments } });
  add('cancel', 'cancel what this viewer asked', {});
  add('cannot', 'she cannot (fly, swim, leave the farm, unsafe): cute no + what she can instead in say', { wish: { text: true, desc: 'a harmless skill for her wish list, optional' } });
  return new Map(A.map((a) => [a.name, a]));
}

/** "other_hat" -> hat; an item id -> its slot; own -> all */
export function wearSlot(item, d = { wardrobe: PAGE.wardrobe }) {
  if (!item) return null;
  const m = /^(?:other|off)_(hat|neck|outfit)$/.exec(item);
  if (m) return m[1];
  if (item === 'own') return 'all';
  return d.wardrobe.find((w) => w.id === item)?.slot || null;
}

/** a place she can go to now: any hour she is awake, in the rain too (the raincoat); never in the open in a thunderstorm */
function goWhy(st, id) {
  if (st.places && !st.places.includes(id)) return 'no such place at home';
  if (st.storm && goOutside(id)) return 'thunderstorm outside';
  return null;
}

function jobWhy(j, st) {
  if (!j) return null;
  if (st.bedTime) return 'bedtime';
  if (j.rainOnly && !st.raining) return 'only in the rain';
  if (j.snowOnly && !st.snow) return 'only with snow';
  if ((j.noRain || (j.outdoor && !j.rainGear)) && st.raining) return 'raining (outdoor)';
  if (j.clearOnly && !st.clear) return 'needs a clear sky';
  if (j.holiday && !(st.holidays || []).includes(j.holiday)) return 'not the holiday';
  if (st.fits && (j.ids || [j.id]).every((id) => st.fits[id] === false)) return 'not at this hour';
  return null;
}

/** The moment, read from the layer: what the availability depends on. Pure fields only (tests build their own). */
export function stateOf(L, now = L.now(), who = null) {
  const h = L.hour();
  const vOn = !!L.live?.visitorsOn?.() && L.live.visitors.count() > 0;
  const things = (L.vocab?.live?.things || []).length ? [...new Set((L.vocab.live.things || []).map((t) => String(t.kind).toLowerCase().replace(/[^a-z0-9]/g, '')))].map((k) => THING_INFO.find((x) => x.kinds.includes(k))?.kinds[0]).filter(Boolean) : null;
  const fits = {}; for (const j of L.jobs || []) { try { fits[j.id] = L.requestFits(j); } catch { /* */ } }
  return {
    hour: Math.round(h * 10) / 10, night: L.night(), asleep: L.asleep(), bedTime: L.bedTime(), raining: L.raining(), storm: L.weatherIs('storm'), snow: /snow|tuyết/i.test(L.b.state.weather || ''),
    clear: !L.raining() && !/snow|cloud|fog/i.test(L.b.state.weather || ''), weather: L.b.state.weather || null,
    animalsAsleep: animalAsleep(h), calm: L.calm(), crisis: L.crisis(),
    danceAgoMin: Number.isFinite(L.lastDanceAt) ? (now - L.lastDanceAt) / 60e3 : null, songAgoMin: Number.isFinite(L.lastHumAt) ? (now - L.lastHumAt) / 60e3 : null, danceGapMin: L.S.danceGapMin,
    wearing: L.wear ? L.wear.current(now) : { hat: null, neck: null, outfit: null },
    seated: /^sit_|rock|swing/.test(L.curAct?.name || ''), handsBusy: !L.canCut(),
    doing: L.job ? { job: L.job.id, title: L.job.title } : null,
    visitorsOn: vOn, visitors: vOn ? L.live.visitors.list().map((v) => v.name) : [], viewerVisits: vOn && !!who && !!L.live.visitors.idOf(who),
    pollOn: !!L.live?.polls?.isOn?.(), holidays: ['christmas'].filter((x) => L.live?.holidayOn?.(x)), things, fits,
    places: Object.keys(GO_PLACES).filter((id) => goSpot(L, id)),
  };
}

/** The values of an arg allowed now (wear: not what she wears, the off_ ones only when something is on). */
export function allowedNow(reg, name, arg, st) {
  const a = reg.get(name); const spec = a?.args?.[arg];
  if (!spec?.values) return null;
  let vals = spec.values;
  if (name === 'wear' && arg === 'item') {
    const w = st.wearing || {};
    vals = vals.filter((v) => !(ITEMS.has(v) && w[ITEMS.get(v).slot] === v) && !(v === 'off_hat' && !w.hat) && !(v === 'off_neck' && !w.neck));
  }
  if (a.valueWhy) vals = vals.filter((v) => !a.valueWhy(st, v));
  return vals;
}

/** The static part of the prompt: every action, its args and values (fixed while the brain runs: cached). Compact. */
export function staticText(reg, d) {
  const by = (slot) => d.wardrobe.filter((w) => w.slot === slot).map((w) => `${w.id} ${w.vi}`).join(', ');
  const vals = {
    item: `other_hat|other_neck|other_outfit (any other of that slot) | off_hat|off_neck | own (her own clothes) | hats: ${by('hat')} | neck: ${by('neck')} | outfits: ${by('outfit')}`,
    dance: `any | ${d.dances.map((x) => `${x.id} ${x.vi}`).join(', ')}`,
    job: d.jobs.map((j) => `${j.id} ${j.title}`).join(', '),
    thing: d.things.map((t) => `${t.kind} ${t.name}`).join(', '),
    pick: d.picks.map((p) => `${p.id} ${p.title}`).join(', '),
    place: d.places.map((p) => `${p.id} ${p.vi}`).join(', '),
  };
  const lines = ['<actions note="the ONLY things Nana does on a viewer\'s ask: intent {args}: what. args values only from the lists">'];
  for (const a of reg.values()) {
    const args = Object.entries(a.args).map(([k, sp]) => (vals[k] ? k : sp.values ? `${k}=${sp.values.join('|')}` : sp.list ? `${k}=a|b|c` : `${k}=<text>`) + (sp.desc ? ` (${sp.desc})` : '')).join(', ');
    lines.push(`${a.name}${args ? ` {${args}}` : ''}: ${a.desc}`);
  }
  for (const [k, v] of Object.entries(vals)) lines.push(`${k}: ${v}`);
  lines.push('</actions>');
  return lines.join('\n');
}

/** The delta of this moment: what is NOT possible now and why, what she wears, who visits (short). */
export function availText(reg, st) {
  const no = [];
  for (const a of reg.values()) { const why = a.available(st, {}); if (why && a.name !== 'job') no.push(`${a.name}: ${why}`); }
  const badJobs = (reg.get('job').args.job.values || []).filter((v) => reg.get('job').valueWhy(st, v));
  const badPlaces = reg.get('go').args.place.values.filter((v) => reg.get('go').valueWhy(st, v));
  const w = st.wearing || {};
  const out = {
    hour: st.hour, weather: st.weather, night: st.night, asleep: st.asleep || undefined, doing: st.doing?.title || null, handsBusy: st.handsBusy || undefined, seated: st.seated || undefined,
    wearing: { hat: w.hat || 'none', neck: w.neck || 'none', outfit: w.outfit || 'own clothes' },
    notNow: no, jobsNotNow: badJobs.length > 25 ? `all but: ${(reg.get('job').args.job.values || []).filter((v) => !badJobs.includes(v)).join(', ')}` : badJobs,
    ...(badPlaces.length ? { placesNotNow: badPlaces } : {}),
    visitors: st.visitorsOn ? st.visitors : [], ...(st.things ? { thingsHere: st.things } : {}),
  };
  return JSON.stringify(out);
}
