// The scene layer's vocabulary: the contract with the game (SCENES-DEV §4). Only things the game really has:
// spots (homestead spots + what the game reports), acts (config acts + home_*), faces, held props, camera shots
// (the live view director's SHOTS ids) and scene moods (music + camera). Anything a plan asks for that the game
// lacks is mapped to the nearest real thing and written as a `wish` (what to add to the game, with a count).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../util.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = JSON.parse(fs.readFileSync(path.join(HERE, 'homestead-spots.json'), 'utf8'));

// Camera shots of client/src/game/live-view/director/shots.js (EST, WIDE, MED, CLOSE, INSERT, OTS, FOLLOW).
export const CAM_IDS = ['EST', 'WIDE', 'MED', 'CLOSE', 'INSERT', 'OTS', 'FOLLOW'];
const CAM_ALIAS = {
  follow: 'FOLLOW', walk: 'FOLLOW', insert: 'INSERT', insert_hands: 'INSERT', hands: 'INSERT', detail: 'INSERT',
  close: 'CLOSE', closeup: 'CLOSE', close_up: 'CLOSE', face: 'CLOSE', medium: 'MED', med: 'MED', mid: 'MED',
  wide: 'WIDE', full: 'WIDE', est: 'EST', establishing: 'EST', establish: 'EST', ots: 'OTS', talk: 'OTS',
};
export function normCam(c) {
  if (c == null || c === '') return null;
  const s = String(c).trim();
  if (CAM_IDS.includes(s.toUpperCase())) return s.toUpperCase();
  return CAM_ALIAS[s.toLowerCase()] || null;
}

// Scene moods ("không khí"): pick the music tag and the director's mood hint (calm | happy | emotional).
export const SCENE_MOODS = {
  calm: { vi: 'êm', director: 'calm', music: 'calm' },
  rain: { vi: 'mưa', director: 'calm', music: 'rain' },
  night: { vi: 'đêm', director: 'calm', music: 'night' },
  bright: { vi: 'sáng vui', director: 'happy', music: 'bright' },
  focus: { vi: 'tập trung', director: 'calm', music: 'focus' },
  warm: { vi: 'ấm', director: 'happy', music: 'focus' },
  tender: { vi: 'xúc động', director: 'emotional', music: 'calm' },
};
const MOOD_ALIAS = { êm: 'calm', mưa: 'rain', đêm: 'night', vui: 'bright', 'sáng vui': 'bright', happy: 'bright', 'tập trung': 'focus', ấm: 'warm', cozy: 'warm', emotional: 'tender' };
export function normMood(m) {
  if (!m) return 'calm';
  const s = normalize(m).trim();
  if (SCENE_MOODS[s]) return s;
  return MOOD_ALIAS[s] || 'calm';
}

// Words a plan may use for a place -> the homestead spot.
const SPOT_ALIAS = {
  kitchen: 'stove', bep: 'stove', 'bếp': 'stove', oven: 'stove', 'lò': 'stove', stove: 'stove', pot: 'stove',
  table: 'teaNorth', 'bàn': 'teaNorth', tea: 'teaNorth', bed: 'bedSide', bedroom: 'bedSide', 'giường': 'bedSide',
  garden: 'vegRows', 'vườn': 'vegRows', pumpkin: 'bedPumpkin', 'bí': 'bedPumpkin', carrot: 'bedCarrot', cabbage: 'bedCabbage', beet: 'bedBeet',
  hens: 'coop', chickens: 'coop', 'gà': 'coop', eggs: 'coopNest', well: 'wellFront', 'giếng': 'wellFront',
  yard: 'spawn', 'sân': 'spawn', hill: 'hillTop', 'đồi': 'hillTop', river: 'jetty', lake: 'pond', 'ao': 'pond',
  door: 'doorInside', inside: 'doorInside', home: 'doorInside', outside: 'doorOutside', field: 'wheat', 'ruộng': 'wheat',
};

export function spotXZ(id) { return HOME.spots[id] || null; }
export function isIndoor(id) {
  const p = spotXZ(id);
  if (!p) return false;
  const [x0, z0, x1, z1] = HOME.cabin;
  return p[0] >= x0 && p[0] <= x1 && p[1] >= z0 && p[1] <= z1;
}
export const HOMESTEAD_SPOTS = Object.keys(HOME.spots);

// The acts the game has; extra acts a plan may name -> the nearest real one (and a wish).
const ACT_NEAREST = [
  // the new jobs' own motions (stage-polish NEW_ACTS)
  [/knit|đan len|đan khăn/, 'life_knit'],
  [/shovel|xúc tuyết|xẻng/, 'life_shovel_snow'],
  [/snowball|snowman|lăn cầu|người tuyết/, 'life_roll_snow'],
  [/honey|mật ong|rót mật/, 'life_pour_honey'],
  [/knead|nhào|nhồi/, 'life_knead'],
  [/reap|sickle|gặt|liềm/, 'life_reap'],
  [/sheaf|bundle|bó lúa/, 'life_bundle_wheat'],
  // the kitchen + chores motions (acts-kitchen NEW_ACTS); the more exact words first
  [/wash(ing)? (the )?dish|rửa (bát|chén|đĩa)|úp bát|úp chén/, 'life_wash_dishes'],
  [/rinse|vo gạo|rửa rau|đãi|vò đồ/, 'life_rinse'],
  [/chop|slice|dice|thái|băm|cắt rau/, 'life_chop'],
  [/peel|gọt/, 'life_peel'],
  [/taste|season|nếm|nêm/, 'life_taste'],
  [/serve|ladle out|múc/, 'life_serve'],
  [/tray|carry|khay|bưng|bê/, 'life_carry_tray'],
  [/wipe|lau bàn|lau/, 'life_wipe'],
  [/dipper|gáo/, 'life_water_dipper'],
  [/sweep (the )?(floor|house|inside|indoors)|quét nhà|chổi nhỏ/, 'life_sweep_in'],
  [/fold|gấp (đồ|quần|áo|chăn|khăn)/, 'life_fold'],
  [/hang|laundry line|phơi/, 'life_hang_laundry'],
  [/blow|thổi lửa|thổi bếp/, 'life_blow_fire'],
  [/stoke|firewood|kindle|light the fire|nhóm (bếp|lửa)|củi/, 'life_stoke'],
  [/whisk|beat|mix|stir|khuấy|đánh|trộn/, 'life_stir'],
  [/bake|cook|fry|boil|roast|nướng|nấu|chiên|xào|luộc|pour|rót/, 'life_cook'],
  [/eat|taste|nếm|ăn|drink|uống|sip|tea|trà/, 'home_tea'],
  [/water|tưới/, 'life_water'],
  [/sweep|clean|wipe|dust|quét|lau|dọn/, 'life_sweep'],
  [/feed|thóc|cám|rắc/, 'life_feed_hens'],
  [/pick|harvest|gather|hái|nhặt|thu/, 'home_pick'],
  [/read|đọc/, 'life_read'],
  [/write|draw|knit|sew|paint|viết|vẽ|đan|may|ghi/, 'life_write'],
  [/dance|sing|múa|nhảy|hát/, 'life_dance'],
  [/hug|pet|cuddle|ôm|vuốt/, 'life_hug_pet'],
  [/wave|vẫy|chào/, 'life_wave'],
  [/cheer|yay|reo/, 'life_cheer'],
  [/clap|vỗ tay/, 'life_clap'],
  [/sleep|nap|ngủ/, 'home_sleep'],
  [/sit|rest|ngồi|nghỉ/, 'life_sit_porch'],
  [/look|watch|ngắm|nhìn|stargaz/, 'home_look'],
  [/stretch|duỗi|vươn/, 'home_stretch'],
];

// What she is doing, as the activity card says it (polish-1): a short natural line for each work act (the kitchen, the
// house, the night, the projects). A job tree's Activity node says it its own way first; these are for an act that
// comes with no card of its own (a scene beat without one, the second act under one card). Reactions (a wave, a
// shock…) and sleep have none: they leave the card as it is.
export const ACT_LABELS = {
  life_cook: 'Nana đứng bếp nấu ăn', life_stir: 'Nana khuấy nồi', home_stir: 'Nana khuấy nồi', life_sweep: 'Nana quét sân', life_sweep_in: 'Nana quét nhà',
  life_water: 'Nana tưới cây', home_water: 'Nana tưới cây', life_feed_hens: 'Nana cho gà ăn', life_write: 'Nana viết nhật ký', life_read: 'Nana đọc sách',
  life_hug_pet: 'Nana vuốt ve mèo', life_sit_porch: 'Nana ngồi hiên nghỉ', home_tea: 'Nana nhâm nhi trà', home_pick: 'Nana hái lượm', home_look: 'Nana ngắm nghía',
  home_stretch: 'Nana vươn vai', home_crank: 'Nana quay tay quay', home_ring: 'Nana rung chuông', home_nod: 'Nana gật đầu',
  life_knit: 'Nana đan len', life_shovel_snow: 'Nana xúc tuyết', life_roll_snow: 'Nana lăn cầu tuyết', life_pour_honey: 'Nana rót mật ong', life_knead: 'Nana nhào bột',
  life_reap: 'Nana gặt lúa', life_bundle_wheat: 'Nana bó lúa',
  life_chop: 'Nana thái rau', life_peel: 'Nana gọt vỏ', life_rinse: 'Nana vo gạo, rửa rau', life_wash_dishes: 'Nana rửa bát', life_taste: 'Nana nếm canh',
  life_serve: 'Nana múc canh ra bát', life_carry_tray: 'Nana bưng khay', life_wipe: 'Nana lau bàn', life_water_dipper: 'Nana múc nước', life_fold: 'Nana gấp đồ',
  life_hang_laundry: 'Nana phơi đồ', life_stoke: 'Nana thêm củi vào bếp', life_blow_fire: 'Nana thổi lửa', life_fish_wait: 'Nana ngồi câu cá', life_fish_bait: 'Nana mắc mồi câu', life_fish_reel: 'Nana kéo cần câu', life_fish_cast: 'Nana quăng cần câu',
  life_swing: 'Nana chơi xích đu', life_carousel: 'Nana cưỡi vòng ngựa gỗ', life_seesaw: 'Nana chơi bập bênh', life_rock_chair: 'Nana đung đưa ghế bập bênh', sit_window: 'Nana ngồi bên cửa sổ', life_telescope: 'Nana ngắm qua kính thiên văn', life_treehouse: 'Nana lên nhà cây',
  life_carry_rod: 'Nana vác cần câu', life_milk_cow: 'Nana vắt sữa bò', life_feed_sheep: 'Nana cho cừu ăn', life_pat_sheep: 'Nana vuốt lông cừu', life_ride_dog: 'Nana cưỡi chó', life_scold_dog: 'Nana mắng yêu bé cún', life_stop_fight: 'Nana can chó mèo',
  home_wake: 'Nana thức dậy', home_curtains_open: 'Nana kéo rèm ra', home_curtains_close: 'Nana kéo rèm lại', sit_chair: 'Nana ngồi nghỉ',
};
export const actLabel = (act) => ACT_LABELS[act] || null;

// What each act puts in her hand (SCENES-DEV §4: props follow the act).
export const ACT_PROPS = {
  life_water: 'watering_can', home_water: 'watering_can', life_sweep: 'broom', life_stir: 'ladle', home_stir: 'ladle',
  life_cook: 'pan', life_read: 'book', life_write: 'diary_pen', life_feed_hens: 'feed_scoop', home_tea: 'teacup',
  life_knit: 'knitting', life_shovel_snow: 'shovel', life_roll_snow: 'snowball', life_pour_honey: 'honey_pot', life_reap: 'sickle', life_bundle_wheat: 'sheaf',
  life_chop: 'knife', life_peel: 'knife', life_wash_dishes: 'plate', life_taste: 'spoon', life_serve: 'ladle', life_carry_tray: 'tray',
  life_wipe: 'rag', life_water_dipper: 'dipper', life_sweep_in: 'small_broom', life_fold: 'cloth', life_hang_laundry: 'cloth', life_stoke: 'firewood', life_fish_wait: 'rod', life_fish_bait: 'rod', life_fish_reel: 'rod', life_fish_cast: 'rod', life_carry_rod: 'rod', life_feed_sheep: 'sheaf',
};
const PROP_ALIAS = { can: 'watering_can', 'bình tưới': 'watering_can', 'chổi': 'broom', 'muôi': 'ladle', spoon: 'ladle', pen: 'diary_pen', diary: 'diary_pen', 'sách': 'book', cup: 'teacup', 'tách': 'teacup' };

// Acts during which she can talk (the mouth is free); sleeping is not.
const SILENT_ACTS = new Set(['home_sleep', 'life_cover_face']);

const FACE_ALIAS = { focus: 'neutral', calm: 'neutral', tired: 'sleepy', excited: 'happy', proud: 'happy', joy: 'happy', worried: 'sad', surprised: 'scared', shock: 'scared', shy: 'love' };

export class Vocab {
  constructor(cfg, { seenSpots = new Set() } = {}) {
    this.cfg = cfg;
    this.seenSpots = seenSpots; // live set from the brain (state.spot / hello)
    this.live = null;           // the game's own yard: { spots: {name:[x,z]}, things: [{id,kind,spot}] } (first state after connect)
  }

  // The first state of a connection carries the real spots and yard things: they replace the copied spots file.
  setWorld(m) {
    if (!m || !m.spots || typeof m.spots !== 'object') return;
    const spots = {};
    for (const [k, v] of Object.entries(m.spots)) if (/^[A-Za-z0-9_]{1,40}$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) spots[k] = v;
    if (!Object.keys(spots).length) return;
    const things = Array.isArray(m.things) ? m.things.filter((t) => t && typeof t.kind === 'string' && spots[t.spot]).slice(0, 80).map((t) => ({ id: String(t.id), kind: t.kind, spot: t.spot, ...(Array.isArray(t.acts) ? { acts: t.acts.filter((a) => typeof a === 'string' && /^[a-z0-9_]{2,40}$/.test(a)).slice(0, 30) } : {}) })) : [];
    this.live = { spots, things };
  }

  // (brain-decide §6) the page's own spots once it sent them (the new map): never the old yard's numbers beside them
  xz(id) { return this.live ? (this.live.spots[id] || null) : spotXZ(id); }

  knownSpots() {
    const s = new Set([...(this.cfg.spots || []), ...this.seenSpots]);
    if (this.live) for (const k of Object.keys(this.live.spots)) s.add(k);
    else if (this.cfg.scenes?.homesteadSpots !== false) for (const k of HOMESTEAD_SPOTS) s.add(k);
    return s;
  }

  actOk(name) {
    return this.cfg.acts.includes(name) || (this.cfg.actPrefixes.some((p) => name.startsWith(p)) && /^[a-z0-9_]{2,40}$/.test(name));
  }

  // -> { act, wish|null }. An unknown act maps to the nearest real one.
  resolveAct(name) {
    if (!name) return { act: null, wish: null };
    const n = String(name).trim();
    if (this.actOk(n)) return { act: n, wish: null };
    const low = normalize(n);
    const hit = ACT_NEAREST.find(([re]) => re.test(low));
    const act = hit && this.actOk(hit[1]) ? hit[1] : (this.actOk('home_look') ? 'home_look' : this.cfg.acts[0]);
    return { act, wish: `động tác: ${n.slice(0, 40)}` };
  }

  // -> { spot, wish|null } or { spot:null }. failed = spots that just failed (skip them).
  resolveSpot(name, failed = new Set()) {
    if (!name) return { spot: null, wish: null };
    const known = this.knownSpots();
    const raw = String(name).trim();
    const ok = (s) => s && known.has(s) && !failed.has(s);
    if (ok(raw)) return { spot: raw, wish: null };
    const alias = SPOT_ALIAS[normalize(raw)] || SPOT_ALIAS[raw.toLowerCase()];
    if (ok(alias)) return { spot: alias, wish: null };
    const target = this.xz(alias || raw) || (failed.size ? this.xz([...failed][0]) : null);
    if (target) {
      const near = this.nearestSpot(target, (s) => ok(s));
      if (near) return { spot: near, wish: this.xz(raw) || alias ? null : `chỗ: ${raw.slice(0, 40)}` };
    }
    return { spot: null, wish: `chỗ: ${raw.slice(0, 40)}` };
  }

  nearestSpot([x, z], pred) {
    let best = null; let bd = Infinity;
    for (const id of this.knownSpots()) {
      const p = this.xz(id);
      if (!p || !pred(id)) continue;
      const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }

  // Another spot close to a spot that failed (goto done ok:false): never the failed ones.
  alternativeSpot(failedSpot, failed) {
    const p = this.xz(failedSpot);
    if (!p) return null;
    return this.nearestSpot(p, (s) => s !== failedSpot && !failed.has(s));
  }

  face(name) {
    if (!name) return null;
    if (this.cfg.faces.includes(name)) return name;
    const a = FACE_ALIAS[normalize(name)];
    return a && this.cfg.faces.includes(a) ? a : null;
  }

  // -> { ok:boolean, wish|null }: is the prop in her hand during this act?
  prop(hold, act) {
    if (!hold) return { ok: true, wish: null };
    const h = PROP_ALIAS[normalize(hold)] || normalize(hold);
    if (act && (ACT_PROPS[act] === h || ACT_PROPS[act] === normalize(hold))) return { ok: true, wish: null }; // 'spoon' is the ladle for stirring, a real spoon for tasting
    return { ok: false, wish: `đồ: ${String(hold).slice(0, 40)}` };
  }

  talkable(act) { return !SILENT_ACTS.has(act); }

  // Short list for the planner prompt.
  promptText() {
    const acts = [...this.cfg.acts, 'home_tea', 'home_sleep', 'home_look', 'home_stretch', 'home_water', 'home_pick', 'home_stir', 'home_crank', 'home_ring'];
    return [
      `spots: ${[...this.knownSpots()].join(', ')} (indoors: ${[...this.knownSpots()].filter(isIndoor).join(', ')})`,
      ...(this.live && this.live.things.length ? [`yard things (kind@spot): ${this.live.things.map((t) => `${t.kind}@${t.spot}`).join(', ')}`] : []),
      `acts: ${[...new Set(acts)].join(', ')}`,
      `faces: ${this.cfg.faces.join(', ')}`,
      `props that come with acts: ${Object.entries(ACT_PROPS).map(([a, p]) => `${a}->${p}`).join(', ')}`,
      `cam: ${CAM_IDS.join(', ')} (INSERT = her hands / the object; CLOSE = a feeling; FOLLOW = walking; MED = a task; WIDE = the room)`,
      `moods: ${Object.entries(SCENE_MOODS).map(([k, v]) => `${k} (${v.vi})`).join(', ')}`,
    ].join('\n');
  }
}
