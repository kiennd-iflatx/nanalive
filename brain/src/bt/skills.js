// (brain-decide, docs/BRAIN-DECIDE-DEV.md §1-§2) What Nana can do, for the model that directs her, and the check of
// what it answers. The trees stay the skills: a job (bt-jobs.json, 19+ trees), a "moment" (a short piece made of real
// acts for a viewer: a flower held up to the camera, a candle on a cake, tea poured…), a single act (cfg.acts and the
// home_* ones, each with a short line of what it looks like), a spot of the home (from the page's state.spots), a
// sticker over her head. The model answers a PLAN (structured): steps from those, a line or two, can it be done and why,
// what instead. Code checks every plan (checkPlan): only real skills, acts, spots and stickers, times within limits,
// safe words; a plan that fails the check is not played (the old way runs: the trees, the code's choice).
// planTree() turns a checked plan into a small Behavior3 tree (Activity / Goto / Act / Face / Sticker / Say) that the
// layer plays as a side tree, like a dance a viewer asked for: her job pauses and goes on after it.
import { clip, normalize } from '../util.js';
import { ACT_LABELS } from '../scene/vocab.js';
import { topicIsFit } from '../scene/planner.js';
import { liveThings, THING_ACTS } from './things.js';
import { placeFit, placeLine, whyNot, nowOf, ANIMALS, animalAsleep } from './places.js';
import { performSkills, ITEMS, DANCES, FX } from './perform.js';

// stickers over her head: the game's own feeling bubbles (Sở Thú: ui/feeling-bubbles.js, game/feelings.js SHEETS.nana;
// the page copies them). The first 12 are Nana's own drawings, the rest the game's shared faces. The brain sends
// `sticker {kind}` with these names only.
export const STICKERS = {
  happy: 'vui (chào, được khen, trời đẹp)', loving: 'thương (tim: cảm ơn, quà, an ủi, khen)', laugh: 'cười lớn (sinh nhật, thi đỗ, vui quá)',
  mischievous: 'tinh nghịch (bị trêu, đùa lại)', smug: 'đắc ý (được khen giỏi, đùa)', startled: 'giật mình (bất ngờ, mưa ập tới)',
  scared: 'sợ', holdbreath: 'nín thở (hồi hộp, sắp xong việc khó)', sad: 'buồn (buồn cùng người xem)', cross: 'dỗi (hiếm: bị nói thô)',
  sleepy: 'buồn ngủ', hungry: 'đói (nói tới đồ ăn)',
  worried: 'lo lắng', puzzled: 'thắc mắc (câu hỏi khó, đang nghĩ)', cry: 'khóc (xúc động)', sheepish: 'ngượng (được khen quá)',
  suspicious: 'nghi ngờ (đùa)', breathless: 'hụt hơi (vừa chạy, vừa nhảy)',
};
export const NANA_FEELINGS = ['laugh', 'mischievous', 'startled', 'scared', 'holdbreath', 'smug', 'happy', 'sad', 'cross', 'sleepy', 'hungry', 'loving'];
export const STICKER_KINDS = Object.keys(STICKERS);

// what single acts look like (for the model); ACT_LABELS covers the work acts
const ACT_MORE = {
  life_yawn: 'ngáp', life_sulk: 'phụng phịu', life_hug_pet: 'ôm, vuốt ve con vật nhỏ (mèo, gà, thỏ)', life_dance: 'múa', life_clap: 'vỗ tay',
  life_cover_face: 'che mặt ngại', life_wave: 'vẫy tay', life_cheer: 'reo vui, giơ tay', life_balloon: 'cầm bóng bay', life_shock: 'giật mình',
  life_hum: 'ngân nga một bài', home_nod: 'gật đầu về máy quay', home_look: 'nhìn quanh, ngắm', home_pick: 'cúi nhặt / hái / cầm lên', home_stretch: 'vươn vai',
  home_tea: 'ngồi uống trà', home_water: 'tưới cây', home_stir: 'khuấy nồi', sit_chair: 'ngồi ghế nghỉ', dance: 'múa',
  life_swing: 'đu xích đu (cần xích đu)', life_carousel: 'cưỡi vòng ngựa gỗ (cần vòng ngựa)', life_seesaw: 'chơi bập bênh (cần bập bênh)', life_rock_chair: 'ngồi đung đưa ghế bập bênh (cần ghế bập bênh)',
  sit_window: 'ngồi ghế cửa sổ (cần ghế cửa sổ)', life_telescope: 'ngắm qua kính thiên văn (cần kính)', life_treehouse: 'leo lên nhà cây (cần nhà cây)',
};
export const REACT_ACTS = new Set(['life_wave', 'life_clap', 'life_cheer', 'life_dance', 'life_hum', 'life_hug_pet', 'life_shock', 'life_sulk', 'life_cover_face', 'life_yawn', 'life_balloon', 'home_nod', 'home_look', 'home_pick', 'home_stretch', 'home_tea', 'sit_chair']);

// moments: short pieces of real acts for a viewer (§4 khoảnh khắc). spot: a word the vocab knows (resolved on the
// page's real spots); {who} in a line is the viewer.
export const MOMENTS = {
  flower: { desc: 'hái một bông hoa, giơ lên máy quay tặng người xem', steps: [{ go: 'garden' }, { act: 'home_pick', sec: 4 }, { act: 'life_cheer', sec: 3, face: 'love' }, { sticker: 'loving' }] },
  cake: { desc: 'bưng bánh, thắp nến, vỗ tay hát chúc mừng sinh nhật', steps: [{ go: 'kitchen' }, { act: 'life_carry_tray', sec: 4 }, { sticker: 'laugh' }, { act: 'life_hum', sec: 6, face: 'happy' }, { act: 'life_clap', sec: 3 }] },
  tea: { desc: 'rót tách trà nóng mời người xem, ngồi cạnh lắng nghe', steps: [{ go: 'table' }, { act: 'home_tea', sec: 8, face: 'love' }, { sticker: 'loving' }, { act: 'home_nod', sec: 1.2 }] },
  hum: { desc: 'ngân một bài nhỏ tặng người xem', steps: [{ sticker: 'happy' }, { act: 'life_hum', sec: 8, face: 'happy' }] },
  clap: { desc: 'vỗ tay reo mừng', steps: [{ sticker: 'laugh' }, { act: 'life_clap', sec: 3, face: 'happy' }, { act: 'life_cheer', sec: 3 }] },
  comfort: { desc: 'đặt việc xuống, nhìn về máy quay dịu dàng, ôm mèo cho ấm', steps: [{ act: 'home_pick', sec: 2 }, { sticker: 'loving' }, { act: 'home_nod', sec: 1.2 }, { act: 'life_hug_pet', sec: 6, face: 'sad' }] },
  wave: { desc: 'vẫy tay về máy quay', steps: [{ sticker: 'happy' }, { act: 'life_wave', sec: 3, face: 'happy' }] },
  thanks: { desc: 'cúi chào cảm ơn, tim bay lên', steps: [{ sticker: 'loving' }, { act: 'home_nod', sec: 1.2 }, { act: 'life_cheer', sec: 3, face: 'love' }, { sticker: 'loving' }] },
  hug_hen: { desc: 'ra chuồng gà, ôm một bé gà', steps: [{ go: 'hens' }, { act: 'life_hug_pet', sec: 6, face: 'love' }, { sticker: 'loving' }] },
  pond: { desc: 'ra bờ ao ngắm nước, nhúng tay cho mát', steps: [{ go: 'pond' }, { act: 'home_look', sec: 5 }, { act: 'home_pick', sec: 3 }] },
};

export const PLAN_LIMITS = { steps: 8, says: 2, actSec: [1, 15], totalSec: 60, why: 90, card: 50 };
/** (live check 20/12) the seconds she waits for a called pet to trot over (the page runs it at ~1.8 m/s on the walk grid) */
export const PET_CALL_SEC = 4;

/** The catalog for the model: jobs (with what they are and whether they fit now), moments, acts, spots, stickers, faces. */
export function skillList(layer, { eligible = null } = {}) {
  const ok = eligible ? new Set(eligible) : null;
  const seen = new Set();
  const jobs = [];
  for (const j of layer.jobs) {
    const key = j.tree + (j.variant ? `:${j.variant}` : '');
    if (seen.has(key) || j.urgent || j.live || (j.holiday && !layer.live?.holidayOn(j.holiday)) || /^(sleep|wake)$/.test(j.tree)) continue;
    seen.add(key);
    jobs.push({ id: j.id, title: j.title, topics: (j.topics || []).slice(0, 3), outdoor: !!j.outdoor, fitsNow: ok ? ok.has(j.id) : null });
  }
  const acts = [...new Set([...layer.cfg.acts, ...Object.keys(ACT_LABELS), ...Object.keys(ACT_MORE)])]
    .filter((a) => layer.vocab.actOk(a) || (layer.cfg.postures || []).includes(a))
    .map((a) => ({ name: a, looks: ACT_MORE[a] || (ACT_LABELS[a] || '').replace(/^Nana /, '') || a }));
  const spots = [...layer.vocab.knownSpots()].slice(0, 80).map((s) => ({ id: s, is: spotDesc(s) }));
  // the home's things (the page's state.things): the ONLY furniture, toys and big things there are; acts = what she can
  // do with it there (none: she can look at it, talk about it)
  // (brain-home: places.js) + what it is and when it fits (`when`), and `not` = why not now (only when it does not fit now);
  // the animals: where, what she can do (acts; watch = only look) and when they sleep (no extra model call: the same list)
  const now = nowOf(layer);
  const things = liveThings(layer).map((t) => {
    const not = whyNot(t.kind, now); const w = placeLine(t.kind);
    return { id: t.id, kind: t.kind, is: t.name, spot: t.spot, acts: t.acts, ...(w ? { when: w } : {}), ...(not ? { not } : {}) };
  });
  const animals = Object.entries(ANIMALS).map(([id, a]) => ({ id, is: a.name, n: a.n, at: a.where, acts: a.acts, ...(a.watch ? { watch: true } : {}), ...(a.produce ? { gives: a.produce } : {}), asleep: animalAsleep(now.hour) }));
  const have = new Set(things.flatMap((t) => t.acts));
  return {
    jobs,
    moments: Object.entries(MOMENTS).map(([id, m]) => ({ id, desc: m.desc })),
    acts: acts.filter((a) => !THING_ACTS.has(a.name) || have.has(a.name)), spots, things, animals,
    stickers: Object.entries(STICKERS).map(([id, desc]) => ({ id, desc })),
    faces: layer.cfg.faces,
    // (owner 20/12) her wardrobe (what she wears now), her 10 dances, the page's effects: steps wear / dance / fx
    ...performSkills(layer.wear ? layer.wear.current() : null),
  };
}

const SPOT_WORDS = [[/stove|kitchen|counter|sink|oven/i, 'bếp'], [/tea|table|dining/i, 'bàn'], [/bed(Side)?$|bedroom/i, 'giường'], [/coop|hen|nest/i, 'chuồng gà'],
  [/pond|lake|jetty|boat|bridge/i, 'ao, cầu tàu'], [/well/i, 'giếng'], [/bed[A-Z]|veg|plot|garden|orchard|apple|sunflower|wheat|maize/i, 'vườn, ruộng'],
  [/porch|steps|rocker|swing|bench/i, 'hiên, chỗ ngồi'], [/door/i, 'cửa'], [/hill|telescope|treehouse/i, 'đồi, chỗ ngắm sao'], [/laundry/i, 'dây phơi'],
  [/desk|bookshelf/i, 'bàn viết, kệ sách'], [/window/i, 'cửa sổ'], [/hive|bee/i, 'tổ ong'], [/shed|windmill|compost|pig|hutch|scarecrow|gate/i, 'sân sau, chuồng trại']];
export function spotDesc(id) { const w = SPOT_WORDS.find(([re]) => re.test(id)); return w ? w[1] : 'chỗ trong sân'; }

const str = (v, n) => (typeof v === 'string' && v.trim() ? clip(v.trim(), n) : null);

/**
 * Check a plan from the model. ctx: { layer, eligible (job ids that fit now), who, allowJob }.
 * -> { ok:true, plan:{ can, why, card, steps:[…], job, says, remember, type, instead } } | { ok:false, why }
 * Steps after the check: { go: spot } | { act, sec, face? } | { say: { key } | { text } } | { sticker } | { face, sec }.
 */
export function checkPlan(raw, { layer, eligible = [], who = null, allowJob = true, asked = false } = {}) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'no plan' };
  const L = layer; const safety = L.b.safety;
  const can = raw.can !== false;
  const fill = (s) => (who ? String(s).replace(/\{who\}/g, who) : String(s));
  const safeText = (t, n = 140) => { const s = str(t && fill(t), n); return s && safety.sayIsSafe(s) && topicIsFit(s) && !safety.hasPersonalData(s) && !/https?:|www\./i.test(s) ? s : null; };
  const out = [];
  let says = 0; let secs = 0;
  const steps = Array.isArray(raw.steps) ? raw.steps : [];
  if (steps.length > PLAN_LIMITS.steps * 2) return { ok: false, why: 'too many steps' };
  const add = (s) => { out.push(s); return out.length <= PLAN_LIMITS.steps + 4; };
  for (const s of steps) {
    if (!s || typeof s !== 'object') return { ok: false, why: 'bad step' };
    const kind = s.kind || (s.go ? 'go' : s.act ? 'act' : s.say ? 'say' : s.sticker ? 'sticker' : s.face ? 'face' : s.moment ? 'moment' : 'wear' in s ? 'wear' : s.dance ? 'dance' : s.fx ? 'fx' : s.call ? 'call' : null);
    if (kind === 'moment') {
      const m = MOMENTS[s.moment || s.id || s.name];
      if (!m) return { ok: false, why: `no moment ${s.moment || s.id || s.name}` };
      for (const x of m.steps) {
        const r = stepOf(x);
        if (!r.ok) return r;
        if (r.pre) add(r.pre); if (r.step) { if (r.step.sec) secs += r.step.sec; add(r.step); }
      }
      continue;
    }
    if (kind === 'say') {
      says += 1;
      if (says > PLAN_LIMITS.says) return { ok: false, why: 'too many lines' };
      const key = typeof s.key === 'string' ? s.key : typeof s.say === 'object' && s.say ? s.say.key : null;
      const first = s.first === true ? { first: true } : {}; // (a learned template's opening line: at once)
      if (key) { if (!L.lines(key).length) return { ok: false, why: `no lines ${key}` }; add({ say: { key }, ...first }); continue; }
      const t = safeText(s.text ?? (typeof s.say === 'string' ? s.say : s.say?.text));
      if (!t) return { ok: false, why: 'unsafe or empty line' };
      const tEn = safeText(s.textEn ?? s.en); // (i18n) the English line, same call
      add({ say: { text: t, ...(tEn ? { en: tEn } : {}) }, ...first });
      continue;
    }
    const r = stepOf({ ...s, [kind]: s[kind] ?? s.item ?? s.name ?? s.spot ?? s.id });
    if (!r.ok) return r;
    if (r.pre) add(r.pre); if (r.step) { if (r.step.sec) secs += r.step.sec; add(r.step); }
  }
  if (out.length > PLAN_LIMITS.steps + 4) return { ok: false, why: 'too many steps' };
  if (secs > PLAN_LIMITS.totalSec && !asked) return { ok: false, why: `too long (${secs} s)` };
  for (const k of ['say', 'line']) if (typeof raw[k] === 'string' && raw[k].trim()) { const t = safeText(raw[k]); if (!t) return { ok: false, why: 'unsafe line' }; if (says >= PLAN_LIMITS.says) break; says += 1; const tEn = k === 'say' ? safeText(raw.sayEn) : null; out.unshift({ say: { text: t, ...(tEn ? { en: tEn } : {}) }, first: true }); }
  let job = null;
  if (raw.job) {
    if (!allowJob) return { ok: false, why: 'no job here' };
    if (!eligible.includes(raw.job) && (allowJob === 'strict' || !L.jobs.some((j) => j.id === raw.job && !j.urgent && !j.anchor && L.requestFits(j)))) return { ok: false, why: `job ${raw.job} does not fit now` };
    const fitEn = (t, n) => { const s = str(t, n); return s && safety.sayIsSafe(s) && topicIsFit(s) ? s : null; };
    job = { id: raw.job, topic: str(raw.topic, 40), topicEn: fitEn(raw.topicEn, 60), title: str(raw.title, 50), titleEn: fitEn(raw.titleEn, 100) };
    if ((job.topic && !topicIsFit(job.topic)) || (job.title && (!safety.sayIsSafe(job.title) || !topicIsFit(job.title)))) return { ok: false, why: 'unfit topic' };
  }
  if (!out.length && !job) return { ok: false, why: 'empty plan' };
  const card0 = raw.card ? str(fill(raw.card), PLAN_LIMITS.card) : null;
  const card = card0 && safety.sayIsSafe(card0) && topicIsFit(card0) ? card0 : null;
  const cardEn = card ? safeText(raw.cardEn, 100) : null;
  const remember = (Array.isArray(raw.remember) ? raw.remember : []).slice(0, 2).map((r) => ({ who: str(r?.who, 40), text: str(r?.text, 60) }))
    .filter((r) => r.who && r.text && !safety.hasPersonalData(r.text) && safety.sayIsSafe(r.text) && !/tuổi|lớp \d|địa chỉ|trường|số điện thoại|sđt/i.test(r.text));
  return {
    ok: true,
    plan: {
      can, why: clip(String(raw.why || ''), PLAN_LIMITS.why), card, cardEn,
      steps: out, job, remember, type: str(raw.type, 30) ? normalize(raw.type).replace(/[^a-z0-9à-ỹđ -]/gi, '').slice(0, 30) : null, instead: str(raw.instead, 80),
    },
  };

  function stepOf(x) {
    if (x.go != null) {
      const spot = L.vocab.resolveSpot(String(x.go)).spot;
      if (!spot) return { ok: false, why: `no spot ${x.go}` };
      return { ok: true, step: { go: spot } };
    }
    if (x.act != null) {
      const name = String(x.act);
      if (!(L.vocab.actOk(name) || (L.cfg.postures || []).includes(name))) return { ok: false, why: `no act ${name}` };
      if (/sleep/.test(name) && !L.asleep()) return { ok: false, why: 'sleep is not a plan' };
      // (the home's things) a swing act needs a swing: the thing there, and she goes to it first
      let pre = null;
      if (THING_ACTS.has(name)) {
        const t = liveThings(L).find((x) => x.acts.includes(name));
        if (!t) return { ok: false, why: `no thing for ${name}` };
        // (brain-home) a toy outside is for the day and dry weather (places.js): not at night, in rain or in snow
        if (!asked && placeFit(t.kind, nowOf(L)) === 0) return { ok: false, why: `${name}: ${whyNot(t.kind, nowOf(L))}` };
        const spot = L.vocab.resolveSpot(t.spot).spot || t.spot;
        const lastGo = [...out].reverse().find((y) => y.go)?.go;
        if (lastGo !== spot && !(lastGo == null && L.isAt(spot))) pre = { go: spot };
      }
      const sec = Math.max(PLAN_LIMITS.actSec[0], Math.min(asked ? (L.cfg.bt?.thingStay?.max || PLAN_LIMITS.actSec[1]) : PLAN_LIMITS.actSec[1], Number(x.sec) || 4));
      const face = x.face ? L.vocab.face(String(x.face)) : null;
      return { ok: true, pre, step: { act: name, sec, ...(face ? { face } : {}) } };
    }
    if (x.sticker != null) {
      if (!STICKERS[x.sticker]) return { ok: false, why: `no sticker ${x.sticker}` };
      return { ok: true, step: { sticker: String(x.sticker) } };
    }
    // (owner 20/12) the page's perform ops: an item of her wardrobe ("none" = her own clothes), one of her dances, an effect
    if (x.wear !== undefined) {
      const item = x.wear == null || x.wear === 'none' || x.wear === 'default' ? null : String(x.wear);
      if (item && !ITEMS.has(item)) return { ok: false, why: `no item ${item}` };
      return { ok: true, step: { op: { op: 'wear', item, ...(item ? {} : { plain: true }) }, sec: 1.5 } };
    }
    if (x.dance != null) {
      const id = x.dance === 'random' || x.dance === '' ? null : String(x.dance).replace(/^dance_/, '');
      if (id && !DANCES.has(id)) return { ok: false, why: `no dance ${id}` };
      const sec = Math.max(4, Math.min(15, Number(x.sec) || DANCES.get(id)?.sec || 11));
      return { ok: true, step: { op: { op: 'dance', ...(id ? { id } : {}), sec }, sec } };
    }
    if (x.fx != null) {
      if (!FX.includes(String(x.fx))) return { ok: false, why: `no fx ${x.fx}` };
      return { ok: true, step: { op: { op: 'fx', kind: String(x.fx), sec: Math.max(2, Math.min(10, Number(x.sec) || 4)) }, sec: 0 } };
    }
    // (live check 20/12) a pet called to her side (the page's pet_call): it trots over, she waits for it
    if (x.call != null) {
      if (!['cat', 'dog'].includes(String(x.call))) return { ok: false, why: `no pet ${x.call}` };
      return { ok: true, step: { op: { op: 'pet_call', animal: String(x.call) }, sec: PET_CALL_SEC } };
    }
    if (x.face != null) {
      const f = L.vocab.face(String(x.face));
      if (!f) return { ok: false, why: `no face ${x.face}` };
      return { ok: true, step: { face: f, sec: Math.max(2, Math.min(10, Number(x.sec) || 5)) } };
    }
    return { ok: false, why: 'unknown step' };
  }
}

let seq = 0;
/** A checked plan -> a Behavior3 tree (data). The lines of the plan are said by the tree, as replies. */
export function planTree(plan, { who = null, putDown = false, back = null } = {}) {
  seq += 1;
  let id = 1;
  const node = (name, args = {}, children = []) => ({ id: String((id += 1)), name, desc: '', args, input: [], output: [], children });
  const kids = [];
  // her job paused: what is in her hands goes down first (as a dance a viewer asks for); then the card (so the card
  // names the plan's own act, not the putting down)
  if (putDown && !(plan.steps[0]?.act === 'home_pick')) kids.push(node('Act', { name: 'home_pick', sec: 2 }));
  if (plan.card) kids.push(node('Activity', { text: plan.card, cam: 'MED', mood: 'happy' }));
  for (const s of plan.steps) {
    if (s.go) kids.push(node('Goto', { spot: s.go }));
    else if (s.act) kids.push(node('Act', { name: s.act, sec: s.sec, ...(s.face ? { face: s.face } : {}) }));
    else if (s.op) kids.push(node('PageOp', { ...s.op, hold: s.op.op === 'dance' ? s.sec : s.op.op === 'wear' ? 1.5 : s.op.op === 'pet_call' ? s.sec : 0 }));
    else if (s.sticker) kids.push(node('Sticker', { kind: s.sticker }));
    else if (s.face) kids.push(node('Face', { name: s.face, sec: s.sec }));
    else if (s.say && !s.first) kids.push(node('Say', { ...(s.say.key ? { key: s.say.key } : { text: [s.say.text], ...(s.say.en ? { en: s.say.en } : {}) }), kind: 'reply' }));
  }
  // her job paused somewhere else: back to where she was working (the job goes on there)
  if (back && plan.steps.some((x) => x.go && x.go !== back)) kids.push(node('Goto', { spot: back }));
  if (!kids.length) kids.push(node('Act', { name: 'home_nod', sec: 1.2 }));
  return { name: `plan-${seq}`, tree: { version: '1.0.0', name: `plan-${seq}`, desc: `kế hoạch${who ? ` cho ${who}` : ''}`, root: node('Sequence', {}, kids) } };
}
