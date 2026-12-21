import fs from 'node:fs';
// Bridge protocol v1 (game side: shared/resident-bridge.ts): parse game -> brain messages,
// build brain -> game commands. Everything from the game is untrusted data.

// The game server's v1 (shared/resident-bridge.ts, namespace /resident) -> the brain's own tab messages.
// hello -> { t:'hello' }; a `done` carries `err` where the brain reads `why`; 'replaced' (another brain took over) and
// anything unknown is dropped (null). state / visitor / left / chat pass through (parseTabMessage cleans them).
export function fromGame(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (msg.t === 'state') return msg;
  if (msg.t !== 'event') return null;
  if (msg.kind === 'hello') return { t: 'hello', who: 'nana', build: `game-v${msg.v ?? 1}`, lang: 'vi' };
  if (msg.kind === 'done') return { t: 'event', kind: 'done', id: msg.id, ok: !!msg.ok, why: msg.err ?? msg.why ?? null };
  if (EVENT_KINDS.includes(msg.kind)) return msg;
  return null;
}

export const TAB_TYPES = ['hello', 'state', 'event'];
export const EVENT_KINDS = ['chat', 'near', 'visitor', 'left', 'done', 'weather', 'khia', 'donate', 'song']; // (brain-decide: donate {from, amount?, text?}: prepared, YouTube not joined yet)
export const CMD_OPS = ['say', 'act', 'goto', 'face', 'activity', 'music', 'body', 'chatEcho', 'diary', 'world', 'board', 'sticker', 'pet_say', 'study', 'poll', 'names', 'wear', 'feed_react', 'fx', 'dance', 'pet_slap', 'incident', 'pet_call', 'visitor', 'duo', 'song'];
// Commands an older body may not know: it answers done ok:false 'unknown op', and the brain does not count that as a
// failure (no mood change, the job goes on). diary {text}: the evening diary line, shown faintly on a paper page.
// world {season?, project?: {id, day, step}, state?: {key: value}}: the season, a project's step, the things a job
// changes (bt/world.js), for the page (app v2) to show.
// board {show, genre, title, titleEn?, forName?, forNameEn?, materials:[{name, qty?, nameEn?, qtyEn?}], steps:[{text, en?}], current, done} | {show:false}
// (interact, docs/CRAFT-DEV.md): the recipe / project card at the left edge of the video (app/src/board-v2.js).
// sticker {kind} (brain-decide): the game's feeling bubble over her head, 1.5–3 s; kind = a game feeling name
// (laugh mischievous startled scared holdbreath smug happy sad cross sleepy hungry loving; worried puzzled cry sheepish
// suspicious breathless: the game's shared faces)
// (live content 20/12; src/bt/live/) study {phase:'focus'|'break'|'off', endsAt (ms), round, rounds}: the pomodoro timer;
// poll {question, options:[label], endsAt, votes:{label: n}} | {off:true}: the chat vote; names {animalId: name}: the names
// the viewers gave (cat dog cow …), always the whole table. Old bodies answer 'unknown op': harmless.
// (lively-1 + owner 20/12) wear {item, slot}: the page's own form (PERFORM-OPS.md): an item of its wardrobe on, item null = that
// slot off; bt/perform.js Wear sends the three slots (outfit, hat, neck) when what she wears changes (the weather, the season, a
// holiday, a job in the rain with the raincoat, a viewers' vote, a viewer's ask) and again on hello. feed_react {animal, kind}: a
// hint for the page, about 1 feed in 4: the fed animals jostle (push each other to the food) or snap (one leaps and
// snaps the food from the air; app/game-copy feed-react.js); animal = hen | duck | pig | rabbit | sheep | cow | capybara | dog | cat.
// (donate, docs/DONATE-NOP.md) fx {kind, sec}: a page effect over the picture (FX_KINDS); dance {id, sec, with?}: a dance of the
// page's own list (bt-donate.json dances: the page fills in the real clips; with = ['dog', 'cat'] dance along), she holds no other
// body command for sec; pet_slap {target: 'nana', by: ['cat', 'dog']}: the cat and the dog run to her and slap her (the "forgot
// to thank" gag, Cà khịa style).
// (live check 20/12: she hugged air on the porch) pet_call {animal: 'cat'|'dog'}: the pet walks (trots) over the walk grid to her side
// and stays there a while, before she pets it (bt/perform.js: the pet asks).
export const OPTIONAL_OPS = ['diary', 'world', 'board', 'sticker', 'pet_say', 'study', 'poll', 'names', 'wear', 'feed_react', 'fx', 'dance', 'pet_slap', 'incident', 'pet_call', 'visitor', 'duo', 'song'];
// (visitors wave 1, docs/VISITORS.md) viewers as visitors in Nana's home (brain/src/bt/live/visitors.js):
// visitor {action, vid, name?, platform?, look?, flag?, spot?, role?, text?, emote?, soft?}: enter (walks in at the gate: name tag with the
// platform mark and the viewer's country flag (flag = ISO code, e.g. "JP"; a second enter of someone inside updates name / flag), look = a fixed look index from their id), leave (waves, walks out), goto (a visitor spot of
// stage/data/visitor-spots.json), role (helper | chat | wander), say (a short bubble over the head, filtered; soft = at night,
// tiptoe and whisper), emote (wave hug highfive cheer bow dance). duo {kind, vid, sec}: Nana and one visitor together (holdhands:
// she leads them round the yard; piggyback), the body is the page's for sec. say {to}: the visitor id her line answers (her
// bubble shows "@name"). page -> brain: event visitor {action: arrived | left | near, id}. In visitor / duo the visitor id is
// `vid` (the command's own `id` stays the command id, so its done matches; the page reads vid ?? id).
// (the song show) song {action}: soon {sec, for?} the countdown on the strip; prepare {url, show, for?, forId?, why?} she walks to the place (done ok there); start; react {level, items} the chat's
// hearts; stop {why}. page -> brain: event song {action: started | ended, why}.
export const SONG_ACTIONS = ['soon', 'prepare', 'start', 'react', 'stop'];
export const VISITOR_ACTIONS = ['enter', 'leave', 'goto', 'role', 'say', 'emote'];
export const VISITOR_ROLES = ['helper', 'chat', 'wander'];
export const VISITOR_EMOTES = ['wave', 'hug', 'highfive', 'cheer', 'bow', 'dance'];
export const VISITOR_PLATFORMS = ['yt', 'tw', 'kick', 'dev'];
export const VISITOR_EVENTS = ['arrived', 'left', 'near'];
export const DUO_KINDS = ['holdhands', 'piggyback'];
const VID = /^[A-Za-z0-9_-]{1,40}$/;
const vid = (v) => (v != null && VID.test(String(v)) ? String(v) : null);
export const FX_KINDS = ['hearts', 'confetti', 'sparkles', 'fireworks'];
export const PETS = ['cat', 'dog'];
// (incidents, docs/INCIDENTS-NOP.md) incident {kind, phase, n?, i?, step?, size?, spot?, sec?, what?}: the page shows the surprise
export const INCIDENT_KINDS = ['hens_escape', 'duck_parade', 'cow_kick', 'cat_roof', 'dog_butterfly', 'snowman', 'fish_catch'];
export const INCIDENT_PHASES = ['start', 'step', 'end'];
export const INCIDENT_WHAT = ['ladder', 'knock', 'release', 'keep'];
export const FISH_SIZES = ['tiny', 'small', 'big'];
export const DONATE_SRC = ['dev', 'qr-vn', 'kofi', 'youtube', 'twitch', 'kick'];
export const CHAT_SRC = ['dev', 'youtube', 'twitch', 'kick']; // (the owner's :7790 box, the platforms' chats)
export const WEAR_HATS = ['none', 'straw', 'wool', 'holiday']; // (the weather outfit's words: live/outfit.js maps them to items, bt/perform.js itemsOf)
// (owner 20/12) wear {item, slot}: the page's wardrobe (stage/data/perform.json), item null = that slot off (no slot: all off)
export const WEAR_ITEMS = (() => { try { return JSON.parse(fs.readFileSync(new URL('../../stage/data/perform.json', import.meta.url), 'utf8')).wardrobe.map((w) => w.id); } catch { return []; } })();
export const WEAR_SLOTS = ['hat', 'neck', 'outfit'];
export const WEAR_COLOURS = ['red', 'yellow', 'blue', 'green', 'white', 'pink', 'brown'];
export const WEAR_COATS = ['none', 'raincoat'];
export const FEED_ANIMALS = ['hen', 'duck', 'pig', 'rabbit', 'sheep', 'cow', 'capybara', 'dog', 'cat'];
export const FEED_KINDS = ['jostle', 'snap'];
export const STUDY_PHASES = ['focus', 'break', 'off'];
// pet_say {who: 'cat', text, feeling} (night cat): the cat answers a viewer while Nana sleeps: head up, a game feeling bubble,
// the line as "Mèo: ..." in the subtitle, the camera cuts to it.
export const BOARD_GENRES = ['recipe', 'garden', 'blueprint', 'pattern'];
const MAX_TEXT = 500;

const str = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function who(v) {
  if (!v || typeof v !== 'object') return null;
  const id = v.id == null ? null : String(v.id).slice(0, 64);
  const name = str(v.name, 40) || (id ? `#${id}` : null);
  if (!id && !name) return null;
  return { id: id || name, name, bot: !!v.bot };
}

// Returns { ok:true, msg } with a cleaned copy, or { ok:false, why }.
export function parseTabMessage(raw) {
  let m;
  try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return { ok: false, why: 'bad json' }; }
  if (!m || typeof m !== 'object' || !TAB_TYPES.includes(m.t)) return { ok: false, why: 'unknown t' };
  if (m.t === 'hello') {
    return { ok: true, msg: { t: 'hello', who: str(m.who, 20), build: str(m.build, 40), lang: str(m.lang, 8) || 'vi' } };
  }
  if (m.t === 'state') {
    const people = Array.isArray(m.people) ? m.people.slice(0, 30).map((p) => {
      const w = who(p);
      return w ? { ...w, dist: num(p.dist) } : null;
    }).filter(Boolean) : [];
    let spots = null; let things = [];
    if (m.spots && typeof m.spots === 'object' && !Array.isArray(m.spots)) {
      spots = {};
      for (const [k, v] of Object.entries(m.spots).slice(0, 200)) if (/^[A-Za-z0-9_]{1,40}$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) spots[k] = [v[0], v[1]];
      if (!Object.keys(spots).length) spots = null;
      else if (Array.isArray(m.things)) things = m.things.slice(0, 80).filter((t) => t && typeof t === 'object').map((t) => ({ id: str(String(t.id ?? ''), 40), kind: str(t.kind, 40), spot: str(t.spot, 40), ...(Array.isArray(t.acts) ? { acts: t.acts.filter((a) => typeof a === 'string' && /^[a-z0-9_]{2,40}$/.test(a)).slice(0, 30) } : {}) })).filter((t) => t.kind && spots[t.spot]);
    }
    return {
      ok: true,
      msg: {
        t: 'state', at: num(m.at), place: ['home', 'zoo', 'other'].includes(m.place) ? m.place : 'other',
        spot: str(m.spot, 40), x: num(m.x), z: num(m.z), act: str(m.act, 40), moving: !!m.moving, riding: !!m.riding,
        weather: str(m.weather, 30), cover: Math.max(0, Math.min(1, num(m.cover) || 0)), wet: Math.max(0, Math.min(1, num(m.wet) || 0)), hour: num(m.hour), night: !!m.night, people,
        season: str(m.season, 20), // §2.4 (optional): spring | summer | autumn | winter (or xuân / hạ / thu / đông)
        khia: m.khia && typeof m.khia === 'object' ? { in: !!m.khia.in, side: str(m.khia.side, 20) } : null,
        // (brain-decide §6) the page's own map on the first state of a connection: {name: [x, z]} and the home's things
        // [{id, kind, spot, acts}] (docs/HOME-THINGS.md)
        ...(spots ? { spots, things } : {}),
      },
    };
  }
  // event
  const kind = m.kind;
  if (!EVENT_KINDS.includes(kind)) return { ok: false, why: 'unknown event kind' };
  if (kind === 'chat') {
    const text = str(m.text);
    if (!text || !text.trim()) return { ok: false, why: 'empty chat' };
    const msg = { t: 'event', kind, from: str(m.from, 40) || 'ai đó', text: text.trim(), src: CHAT_SRC.includes(m.src) ? m.src : 'dev' };
    if (msg.src !== 'dev') { // (youtube-chat, twitch-chat) the viewer's stable id (hashed), the guessed language, who they are in the chat
      if (typeof m.uid === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(m.uid)) msg.uid = m.uid;
      const lang = str(m.lang, 8); if (lang && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(lang)) msg.lang = lang;
      if (m.isOwner) msg.isOwner = true; if (m.isModerator) msg.isModerator = true;
    }
    return { ok: true, msg };
  }
  if (kind === 'visitor' && m.action != null) { // (visitors wave 1) the page: a visitor arrived / left / came near Nana
    const id = vid(m.id);
    if (!VISITOR_EVENTS.includes(m.action) || !id) return { ok: false, why: 'bad visitor event' };
    return { ok: true, msg: { t: 'event', kind, action: m.action, id } };
  }
  if (kind === 'song') { // (the song show) the page: her song began / is over (why: done, sound, stall, …)
    if (!['started', 'ended'].includes(m.action)) return { ok: false, why: 'bad song event' };
    return { ok: true, msg: { t: 'event', kind, action: m.action, why: str(m.why, 60) || '' } };
  }
  if (kind === 'near' || kind === 'visitor' || kind === 'left') {
    const w = who(m.who);
    if (!w) return { ok: false, why: 'no who' };
    return { ok: true, msg: { t: 'event', kind, who: w } };
  }
  if (kind === 'done') {
    return { ok: true, msg: { t: 'event', kind, id: str(m.id, 40), ok: !!m.ok, why: str(m.why, 120) } };
  }
  if (kind === 'weather') {
    return { ok: true, msg: { t: 'event', kind, from: str(m.from, 30), to: str(m.to, 30) } };
  }
  if (kind === 'donate') { // (donate) amount: a number (or a string such as "20.000đ", read by live/donate.js); currency: 3 letters
    const amount = num(m.amount) ?? str(m.amount, 20);
    const currency = typeof m.currency === 'string' && /^[A-Za-z]{3}$/.test(m.currency.trim()) ? m.currency.trim().toUpperCase() : null;
    return { ok: true, msg: { t: 'event', kind, from: str(m.from, 40) || 'ai đó', amount, currency, text: str(m.text, 140), src: DONATE_SRC.includes(m.src) ? m.src : 'dev', lang: str(m.lang, 8) } };
  }
  // khia
  if (!['targeted', 'start', 'won', 'lost'].includes(m.what)) return { ok: false, why: 'bad khia what' };
  return { ok: true, msg: { t: 'event', kind, what: m.what, by: str(m.by, 40) } };
}

let seq = 0;
export function nextCmdId() { seq += 1; return `b${Date.now().toString(36)}${seq}`; }

// Builds one brain -> tab command. Fields are assumed already validated (commands.js).
export function makeCmd(op, fields = {}, id = nextCmdId()) {
  if (!CMD_OPS.includes(op)) throw new Error(`unknown op ${op}`);
  const c = { t: 'cmd', id, op };
  switch (op) {
    case 'say': c.text = String(fields.text); if (fields.reply) { c.reply = true; if (fields.lang) c.lang = String(fields.lang).slice(0, 8); } else if (fields.en) c.en = String(fields.en).slice(0, 300); if (fields.subLang) { c.subLang = String(fields.subLang).slice(0, 8); if (fields.sub) c.sub = String(fields.sub).slice(0, 400); } { const to = vid(fields.to); if (to) c.to = to; } break;
    case 'act': c.name = String(fields.name); c.sec = fields.sec; if (fields.beat) c.beat = String(fields.beat).slice(0, 16); break;
    case 'goto': c.spot = String(fields.spot); break;
    case 'face': c.name = String(fields.name); if (fields.sec != null) c.sec = fields.sec; break;
    case 'activity': c.text = String(fields.text); if (fields.job) c.job = String(fields.job).slice(0, 80); if (fields.jobEn) c.jobEn = String(fields.jobEn).slice(0, 100); if (fields.en) c.en = String(fields.en).slice(0, 100); if (fields.cam) c.cam = String(fields.cam); if (fields.mood) c.mood = String(fields.mood); break;
    case 'music': c.url = fields.url ?? null; c.title = fields.title ?? null; c.volume = fields.volume ?? null; if (fields.fade != null) c.fade = fields.fade; break;
    case 'body': c.on = !!fields.on; break;
    case 'chatEcho': c.name = String(fields.name); c.text = String(fields.text); break;
    case 'diary': c.text = String(fields.text); if (fields.en) c.en = String(fields.en).slice(0, 200); break;
    case 'world':
      if (fields.season) c.season = String(fields.season);
      if (fields.project) c.project = { id: String(fields.project.id), day: fields.project.day, step: String(fields.project.step) };
      if (fields.state) c.state = { ...fields.state };
      break;
    case 'sticker': c.kind = String(fields.kind || '').replace(/[^a-z]/g, '').slice(0, 20); break;
    case 'pet_say': c.who = 'cat'; c.text = String(fields.text || '').slice(0, 200); if (fields.en) c.en = String(fields.en).slice(0, 300); if (fields.lang) c.lang = String(fields.lang).slice(0, 8); c.feeling = String(fields.feeling || 'happy').replace(/[^a-z]/g, '').slice(0, 20); break;
    case 'study': {
      c.phase = STUDY_PHASES.includes(fields.phase) ? fields.phase : 'off';
      if (c.phase !== 'off') { c.endsAt = num(fields.endsAt) ?? 0; c.round = Math.max(1, Math.round(num(fields.round) ?? 1)); c.rounds = Math.max(c.round, Math.round(num(fields.rounds) ?? c.round)); }
      break;
    }
    case 'poll':
      if (fields.off) { c.off = true; break; }
      c.question = String(fields.question || '').slice(0, 140);
      c.options = (Array.isArray(fields.options) ? fields.options : []).slice(0, 4).map((o) => String(o).slice(0, 30));
      c.endsAt = num(fields.endsAt) ?? 0;
      c.votes = Object.fromEntries(c.options.map((o) => [o, Math.max(0, Math.round(num(fields.votes?.[o]) ?? 0))]));
      if (fields.questionEn) c.questionEn = String(fields.questionEn).slice(0, 200);
      if (Array.isArray(fields.optionsEn)) c.optionsEn = fields.optionsEn.slice(0, 4).map((o) => String(o || '').slice(0, 60));
      break;
    case 'wear': // (the page's form, PERFORM-OPS.md: an item of stage/data/perform.json, or null = that slot off / all off)
      c.item = typeof fields.item === 'string' && WEAR_ITEMS.includes(fields.item) ? fields.item : null;
      if (WEAR_SLOTS.includes(fields.slot)) c.slot = fields.slot;
      break;
    case 'feed_react':
      c.animal = FEED_ANIMALS.includes(fields.animal) ? fields.animal : 'hen';
      c.kind = FEED_KINDS.includes(fields.kind) ? fields.kind : 'jostle';
      break;
    case 'fx': c.kind = FX_KINDS.includes(fields.kind) ? fields.kind : 'hearts'; c.sec = Math.max(1, Math.min(10, num(fields.sec) ?? 3)); break;
    case 'dance':
      { const id = String(fields.id || '').replace(/[^a-z0-9_-]/g, '').slice(0, 24); if (id && id !== 'random') c.dance = id; } // (none: the page picks one of hers; NOT c.id: that is the command's own id, done answers it)
      c.sec = Math.max(3, Math.min(15, num(fields.sec) ?? 12));
      if (Array.isArray(fields.with)) { const w = fields.with.filter((x) => PETS.includes(x)); if (w.length) c.with = w; }
      break;
    case 'incident': {
      if (!INCIDENT_KINDS.includes(fields.kind)) throw new Error(`unknown incident ${fields.kind}`);
      c.kind = fields.kind; c.phase = INCIDENT_PHASES.includes(fields.phase) ? fields.phase : 'start';
      const int = (v, a, b) => { const x = num(v); return x == null ? null : Math.max(a, Math.min(b, Math.round(x))); };
      const n = fields.n != null ? int(fields.n, 1, 5) : null; if (n != null) c.n = n;
      const i = fields.i != null ? int(fields.i, 0, 5) : null; if (i != null) c.i = i;
      const st = fields.step != null ? int(fields.step, 0, 3) : null; if (st != null) c.step = st;
      const sec = fields.sec != null ? int(fields.sec, 1, 30) : null; if (sec != null) c.sec = sec;
      if (FISH_SIZES.includes(fields.size)) c.size = fields.size;
      if (INCIDENT_WHAT.includes(fields.what)) c.what = fields.what;
      if (fields.spot != null) { const sp = String(fields.spot).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24); if (sp) c.spot = sp; }
      break;
    }
    case 'visitor': {
      if (!VISITOR_ACTIONS.includes(fields.action)) throw new Error(`unknown visitor action ${fields.action}`);
      const id = vid(fields.vid ?? fields.id); if (!id) throw new Error('visitor without vid');
      c.action = fields.action; c.vid = id;
      if (c.action === 'enter') {
        c.name = String(fields.name || 'Guest').replace(/[<>]/g, '').slice(0, 24) || 'Guest';
        c.platform = VISITOR_PLATFORMS.includes(fields.platform) ? fields.platform : 'dev';
        c.look = Math.max(0, Math.min(999, Math.round(num(fields.look) ?? 0)));
        if (VISITOR_ROLES.includes(fields.role)) c.role = fields.role;
        if (/^[A-Z]{2}$/.test(String(fields.flag ?? ''))) c.flag = fields.flag; // (the country flag of the viewer, ISO 3166-1 alpha-2: the page draws the emoji; an old page ignores it)
      }
      if (c.action === 'goto') { const sp = String(fields.spot ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40); if (!sp) throw new Error('visitor goto without spot'); c.spot = sp; }
      if (c.action === 'role') c.role = VISITOR_ROLES.includes(fields.role) ? fields.role : 'wander';
      if (c.action === 'say') { c.text = String(fields.text || '').replace(/[<>]/g, '').slice(0, 80); if (!c.text.trim()) throw new Error('visitor say without text'); }
      if (c.action === 'emote') c.emote = VISITOR_EMOTES.includes(fields.emote) ? fields.emote : 'wave';
      if (fields.soft && (c.action === 'say' || c.action === 'enter' || c.action === 'emote')) c.soft = true;
      break;
    }
    case 'duo': {
      if (!DUO_KINDS.includes(fields.kind)) throw new Error(`unknown duo ${fields.kind}`);
      const id = vid(fields.vid ?? fields.id); if (!id) throw new Error('duo without vid');
      c.kind = fields.kind; c.vid = id; c.sec = Math.max(3, Math.min(30, Math.round(num(fields.sec) ?? 10)));
      break;
    }
    case 'song': { // (the song show, docs/SONG-SHOW.md; the page: app/src/song/show.js)
      if (!SONG_ACTIONS.includes(fields.action)) throw new Error(`unknown song action ${fields.action}`);
      Object.assign(c, JSON.parse(JSON.stringify({ ...fields, op: undefined, t: undefined, id: undefined }))); if (c.url) c.url = String(c.url).slice(0, 200); for (const k of ['for', 'forFlag', 'title']) if (c[k] != null) c[k] = String(c[k]).slice(0, 60); if (Array.isArray(c.items)) c.items = c.items.slice(0, 12);
      break;
    }
    case 'pet_call': c.animal = PETS.includes(fields.animal) ? fields.animal : 'cat'; break;
    case 'pet_slap': c.target = 'nana'; c.by = (Array.isArray(fields.by) ? fields.by : PETS).filter((x) => PETS.includes(x)); if (!c.by.length) c.by = [...PETS]; break;
    case 'names':
      c.names = Object.fromEntries(Object.entries(fields.names || {}).slice(0, 20).filter(([k, v]) => /^[a-z_]{2,20}$/.test(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim().slice(0, 20)]));
      break;
    case 'board':
      c.show = !!fields.show;
      if (c.show) {
        c.genre = BOARD_GENRES.includes(fields.genre) ? fields.genre : 'recipe';
        c.title = String(fields.title || '').slice(0, 40);
        // (i18n) the English lines (the page shows each under its Vietnamese one): titleEn, forNameEn, materials[].nameEn/qtyEn, steps[].en
        if (fields.titleEn) c.titleEn = String(fields.titleEn).slice(0, 60);
        if (fields.forName) c.forName = String(fields.forName).slice(0, 40);
        if (fields.forName && fields.forNameEn) c.forNameEn = String(fields.forNameEn).slice(0, 40);
        c.materials = (Array.isArray(fields.materials) ? fields.materials : []).slice(0, 10).map((m) => ({ name: String(m?.name || '').slice(0, 40), ...(m?.qty ? { qty: String(m.qty).slice(0, 20) } : {}), ...(m?.nameEn ? { nameEn: String(m.nameEn).slice(0, 50) } : {}), ...(m?.nameEn && m?.qtyEn ? { qtyEn: String(m.qtyEn).slice(0, 24) } : {}) })).filter((m) => m.name);
        c.steps = (Array.isArray(fields.steps) ? fields.steps : []).slice(0, 10).map((x) => ({ text: String(x?.text || '').slice(0, 90), ...(x?.en ? { en: String(x.en).slice(0, 110) } : {}) })).filter((x) => x.text);
        c.current = Math.max(0, Math.min(c.steps.length, Math.round(num(fields.current) ?? 0)));
        c.done = !!fields.done;
      }
      break;
    default: break;
  }
  return c;
}
