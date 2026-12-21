/**
 * The song show on the page (docs/SONG-SHOW.md): she sings one part of a song (45-60 s) like a singer. One op, driven by the brain or the lab:
 *   {op:'song', action:'prepare', url (the song folder), show {seed, part (v1 | v2 | chorus | full), style, opening, place, palette, outfit, company, mood?}, for?, forId?, why? {en, sub}, title?}
 *        loads the song, plans the show, she walks to the place, who is near comes; done ok when she stands there
 *   {op:'song', action:'start'}   the card, the song, the bow; done at once; the page says {kind:'song', action:'started' | 'ended', why}
 *   {op:'song', action:'soon', sec, for?}   the countdown on the info strip ("Nana sings in 1:30"); sec 0 or none: off
 *   {op:'song', action:'react', level 0..3, items: [{ kind: heart|clap|fire|tear, vid?, name? }]}   the chat's hearts: light sticks, floating hearts, lanterns; the level
 *        warms the whole stage; 3 is the big moment, once a show, on the next bar
 *   {op:'song', action:'stop', why?}   ends it cleanly now
 * The one clock is the song's own sound (audio.currentTime); before its first note and after its last the page's. Everything is a function of that time
 * (stage/src/song/): a slow frame loses nothing. Whatever happens (a stalled sound, an error, a time-out) end() runs once: the camera, the music, her body, the
 * visitors, the lights and the scene are as before.
 */
import { Box3, Color, Quaternion, Vector3 } from 'three';
import { CLIPS } from '../../../stage/src/nana/clips.js';
import { GESTURE } from '../../../stage/src/nana/sing-clips.js';
import { singMouth } from '../../../stage/src/nana/sing-face.js';
import { wear, wornOf } from '../../../stage/src/nana/wardrobe.js';
import { createPerformer } from '../../../stage/src/song/performer.js';
import { planShow, faceAt } from '../../../stage/src/song/plan.js';
import { chooseShow, byId, DATA } from '../../../stage/src/song/choose.js';
import { readScore, feelOf, clamp, smooth } from '../../../stage/src/song/score.js';
import { shotAt, lensOf, clearShots, hatRoom, WHO } from '../../../stage/src/song/camera.js';
import TUFTS from '../../../stage/data/song-tufts.json' with { type: 'json' };
import { createSongFx, KIND } from './fx.js';
import { createSongUi } from './ui.js';
import { createAudience } from './audience.js';
import { createActs } from './acts.js';
import { afterLens } from './after.js';
import { lensScale } from '../lens-scale.js';

export const SONG = { cardSec: 3.6, outroSec: 4.2, stallMs: 5000, walkMs: 120000, walkSpeed: 1.6, waitMs: 60000, mouthLeadMs: 35, displayMs: 35, volume: 1, stickSec: 7, bigSec: 4.6 };
const SPARK = { heart: 'heart', clap: 'clap', fire: 'flame', tear: 'tear' };
const WARM = new Color(1, 0.93, 0.84); const HOT = new Color(1, 0.45, 0.15); const DEW = new Color(0.55, 0.8, 1); const V2 = new Vector3(); const UP = new Vector3(); const Q2 = new Quaternion(); const D = Math.PI / 180; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** deps: stage, body, ctl(), scene, camera(), root (the picture's element), visitors, sight() (the lens test), emit(ev), hour(), night01(), duck(on) (the music and the
 *  place's sound), offline (the page's clock is stepped: no sound), clean (no card, no bars: a clip). */
export function createSong({ stage, sun = null, body, ctl, scene, camera, root, visitors = null, yard = null, pathTop = () => 0, sight = () => null, emit = () => {}, hour = () => 18, night01 = () => 0, weather = () => 'clear', duck = () => {}, offline = false, clean = false, lyrics = true, hearts = null, now = () => performance.now(), makeAudio = () => new Audio(), log = (s) => console.info(`[song] ${s}`) }) {
  const nana = stage.nana; const cfg = { ...SONG }; let R = null; let tok = 0; let soon = null; let undress = null; // R: the show running now
  const audience = createAudience({ stage, visitors, now }); const cache = new Map();
  const fill = scene.getObjectByName ? scene.getObjectByName('nana-fill') : null;
  const V = Array.from({ length: 4 }, () => new Vector3()); const head = new Vector3(); const mid = new Vector3(); const face = {}; const M = {}; const lens = { pos: {}, target: {}, fov: 40 }; const light = new Float32Array(4); const gaze = { yaw: 0, pitch: 0 }; const L0 = new Vector3(); const L1 = new Vector3();
  const say = (action, extra = {}) => emit({ t: 'event', kind: 'song', action, ...extra });

  async function load(url) {
    if (cache.has(url)) return cache.get(url);
    const get = async (f) => { const r = await fetch(`${url}/${f}`); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };
    const [info, score] = await Promise.all([get('info.json'), get('score.json')]); const o = { info, score: readScore(score) }; if (cache.size > 6) cache.delete(cache.keys().next().value); cache.set(url, o); return o;
  }
  const groundAt = (x, z) => { const y = stage.home?.heightAt ? stage.home.heightAt(x, z) : 0; return Number.isFinite(y) ? y : 0; };
  const aspect = () => camera().aspect || 16 / 9;

  /* ── prepare ── */
  async function prepare(raw, done) {
    if (R) end('replaced'); if (undress) undress(); const my = ++tok; R = { phase: 'load', tok: my, at: now(), raw }; const r = R; const alive = () => R === r;
    try {
      const got = await load(raw.url); if (!alive()) return done(false, 'stopped'); const { score } = got; const info = raw.show?.mood ? { ...got.info, mood: String(raw.show.mood) } : got.info;
      const part = score.parts[raw.show?.part] ? raw.show.part : 'chorus'; const feel = feelOf(info, score, score.parts[part]);
      const want = raw.show || {}; const seed = Number(want.seed) || 1;
      r.show = { ...chooseShow({ seed, feel, hour: hour(), weather: weather(), want, themes: info.themes }), part }; r.plan = planShow({ info, score, show: r.show, guest: true }); r.info = info; if (r.plan.script) { log(`script: ${r.plan.script.acts.length} acts`); for (const m of r.plan.script.notes) log(`script, left out: ${m}`); }
      r.plan.gazeOf = (c) => GESTURE[c.g].gaze; r.plan.firm = (t) => { const c = r.perf && r.perf.cueAt(t); return !!c && c.g === 'fist' && t > c.t - 0.2; }; r.forId = raw.forId ? String(raw.forId) : null;
      const p = r.plan.place; r.place = { x: p.x, z: p.z, front: p.front };
      r.audio = offline ? null : makeAudio(); if (r.audio) { r.audio.preload = 'auto'; r.audio.src = `${raw.url}/song.m4a`; r.audio.currentTime = r.plan.part.t0; }
      r.phase = 'walk';
      // (how near the crowd stands: a lens that travels, or a tall picture, needs the ground before her)
      const r0 = p.indoor ? 2.2 : aspect() < 1 ? 2.9 : 2.5; const side = (seed * 7) % 2 ? 1 : -1;
      const arrived = (ok, why) => { if (!alive()) return done(false, 'stopped'); if (!ok) { end('walk'); return done(false, why || 'walk'); } r.phase = 'ready'; r.at = now(); hold(true); setup(r); done(true); };
      if (raw.now && !offline) { nana.actor?.cancel?.(); body.run('place', { x: p.x, z: p.z, facing: p.front, speed: 1 }, () => {}); body.state.token += 1; } // (out of a seat, off the dog: as for a walk, then she is there)
      if (offline || raw.now) { body.state.walk = null; nana.stopWalk(); nana.play('idle', { fade: 0 }).catch(() => {}); nana.position.set(p.x, groundAt(p.x, p.z), p.z); nana.heading = p.front; nana.atSpot = null; audience.gather({ ...r.place }, { forId: r.forId, max: p.crowd, settle: true, pets: r.show.company === 'pets', r0, side }); arrived(true); }
      else { audience.gather({ ...r.place }, { forId: r.forId, max: p.crowd, pets: r.show.company === 'pets', r0, side }); body.run('place', { x: p.x, z: p.z, facing: p.front, speed: cfg.walkSpeed }, arrived); }
    } catch (e) { if (alive()) end('load'); done(false, e.message); }
  }
  // her body is the show's: no micro act, no idle loop, no act of its own (body-v2.js hold) until end()
  function hold(on) { const s = body.state; if (on) { nana.hold(null, 'Right'); nana.hold(null, 'Left'); /* (nothing in her hands while she sings) */ s.hold = { until: Infinity, act: 'sing_show', posture: null }; s.step = null; s.micro = null; body.show?.('sing_show', null); } else if (s.hold && s.hold.act === 'sing_show') { s.hold = null; body.show?.(null, null); s.lastCmdAt = 0; } }
  function setup(r) {
    const P = r.plan; r.perf = createPerformer({ score: P.score, part: P.part, acting: P.acting, seed: r.show.seed }); r.t = P.part.t0 - cfg.cardSec; r.warm = 0;
    // (the mouth's trim: the brain's number (bt-show.json mouthLeadMs: what the live's capture needs) over ours; the live's picture reaches the screen a frame or two after it is worked out)
    r.lead = ((Number.isFinite(r.raw.leadMs) ? r.raw.leadMs : cfg.mouthLeadMs) + (offline ? 0 : cfg.displayMs)) / 1000;
    r.fx = createSongFx({ scene, palette: P.palette, night01: night01(), set: P.set, texts: P.script ? P.script.texts : [], font: typeof getComputedStyle === 'function' ? getComputedStyle(root).fontFamily : 'sans-serif' }); r.acts = P.script ? createActs({ plan: P, perf: r.perf, fx: r.fx, nana, audience, yard, groundAt, markAt: (x, z) => groundAt(x, z) + pathTop(x, z), place: r.place, camera, sun, log }) : null; r.ui = createSongUi({ root, bars: !clean, front: P.style.front ? (P.place.indoor ? 'curtain' : P.style.front) : null, tone: P.palette.a });
    r.worn = wornOf(nana); if (r.show.outfit) { try { wear(nana, r.show.outfit); r.dressed = wornOf(nana); } catch { /* (her own clothes) */ } }
    { nana.object3d.updateMatrixWorld(true); const B = new Box3().setFromObject(nana.model.bones.Head); hatRoom(B.max.y - nana.model.bones.Head.getWorldPosition(head).y - 0.62); }
    const raw = r.raw; const T = DATA.text; const name = raw.for ? String(raw.for).slice(0, 24) : ''; const sub = raw.sub || {}; const put = (s, q) => s.replace('{name}', q);
    r.card = { over: '🎤 Nana Live', big: name ? put(T.singsFor.en, raw.forFlag ? `${name} ${raw.forFlag}` : name) : `${T.sings.en}: ${r.info.title || 'a song'}`, why: raw.why?.en || (name ? `“${r.info.title || ''}”` : ''), sub: sub.card || (name ? put(T.singsFor.vi, name) + (raw.why?.sub ? ` ${raw.why.sub}` : '') : T.sings.vi) };
    r.ui.card(r.card); r.ui.hint(T.hint.en, sub.hint || T.hint.vi);
    clearLens(r);
  }
  function clearLens(r) {
    const s = sight(); const P = r.plan; const at = { x: r.place.x, z: r.place.z, y: groundAt(r.place.x, r.place.z), front: r.place.front, head: { x: r.place.x, y: groundAt(r.place.x, r.place.z) + 1.03, z: r.place.z } }; at.hands = { x: at.x + Math.sin(at.front) * 0.25, y: at.y + 0.75, z: at.z + Math.cos(at.front) * 0.25 };
    at.who = r.acts ? r.acts.who() : {}; const g = audience.guest(r.forId); if (g && g.song) { const q = g.song.slot; at.guest = { x: q.x, z: q.z, y: groundAt(q.x, q.z), front: q.facing }; }
    r.guest = g; const people = [...audience.list.map((v) => v.song.slot), ...audience.pets.map((q) => ({ ...q, low: true }))]; const tufts = TUFTS[P.place.id] || []; const asp = aspect(); const H = (stage.data || {}).house || {}; const indoor = at.x > H.x0 && at.x < H.x1 && at.z > H.z0 && at.z < H.z1;
    const why = {}; const bad = (p, look, f) => { const w = refuse(p, look, f); if (w) why[w] = (why[w] || 0) + 1; return w; };
    const refuse = (p, look, f) => {
      const pet = at.who[f.on]; if (pet) return s && (s.near(p, 0.2) || s(p, { x: pet.x, y: pet.y + pet.h, z: pet.z })) ? 'seen' : people.some((q) => Math.hypot(q.x - pet.x, q.z - pet.z) > 0.3 && Math.hypot(q.x - p.x, q.z - p.z) < 0.7) ? 'person' : Math.hypot(at.x - p.x, at.z - p.z) < 0.7 ? 'nana' : null;
      const on = f.on === 'guest' && at.guest ? at.guest : at; const chest = { x: on.x, y: on.y + 0.95, z: on.z }; if (on !== at) { const near = Math.hypot(on.x - p.x, on.z - p.z); if (near < 1.35 || p.y > on.y + 0.75 + near * 0.55) return 'guest'; const X = chest.x - p.x; const Z = chest.z - p.z; const u = clamp(((at.x - p.x) * X + (at.z - p.z) * Z) / (X * X + Z * Z || 1)); if (Math.hypot(p.x + X * u - at.x, p.z + Z * u - at.z) < 1.0) return 'nana'; }
      if (people.some((q) => q !== (g && g.song && g.song.slot) && Math.hypot(q.x - p.x, q.z - p.z) < (q.low ? 1.15 : 0.95) && p.y < groundAt(q.x, q.z) + (q.low ? 1.35 : 1.7))) return 'person';
      // (a head right before the lens over her)
      const dx = chest.x - p.x; const dz = chest.z - p.z; const L = Math.hypot(dx, dz) || 1; for (const q of people) { if (g && g.song && q === g.song.slot && f.on === 'guest') continue; const u = ((q.x - p.x) * dx + (q.z - p.z) * dz) / (L * L); if (u > 0.02 && u < 0.9) { const off = Math.hypot(p.x + dx * u - q.x, p.z + dz * u - q.z); if (off < 0.5 && p.y + (chest.y - p.y) * u < groundAt(q.x, q.z) + (q.low ? 0.85 : 1.38)) return 'head'; } }
      // (the tall grass and the flowers: not in the director's sight)
      for (const q of tufts) { const top = q[2] + 0.12; if (Math.abs(q[0] - p.x) < 0.55 && Math.abs(q[1] - p.z) < 0.55 && p.y < top + 0.1) return 'grass'; const u = ((q[0] - p.x) * dx + (q[1] - p.z) * dz) / (L * L); if (u > 0.01 && u < 0.88 && p.y + (chest.y - 0.25 - p.y) * u < top && Math.hypot(p.x + dx * u - q[0], p.z + dz * u - q[1]) < 0.34) return 'grass'; }
      // (a scripted shot: nothing over her whole body, down to her boots)
      if (f.own && f.on !== 'head') for (const q of tufts) { const u = ((q[0] - p.x) * dx + (q[1] - p.z) * dz) / (L * L); if (u > 0.05 && u < 0.92 && p.y + (at.y + 0.1 - p.y) * u < q[2] + 0.05 && Math.hypot(p.x + dx * u - q[0], p.z + dz * u - q[1]) < 0.4 + 0.25 * u) return 'tuft'; }
      // (the crowd before the lens: a frame for her, at the edges, at most an eighth of the picture; nobody in the middle)
      if (on === at && look && !f.pan) { let fx = look.x - p.x; let fz = look.z - p.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; const th = Math.tan((f.fov * D) / 2); const pitch = (look.y - p.y) / fl; let sum = 0;
        for (const q of people) { const vx = q.x - p.x; const vz = q.z - p.z; const dep = vx * fx + vz * fz; if (dep < 0.25 || dep > L - 0.3) continue; const lat = (vx * fz - vz * fx) / (dep * th * asp); const w = (q.low ? 0.22 : 0.3) / (dep * th * asp); const gy = groundAt(q.x, q.z); const top = ((gy + (q.low ? 0.6 : 1.38) - p.y) / dep - pitch) / th; const bot = ((gy - p.y) / dep - pitch) / th; const X = Math.min(1, lat + w) - Math.max(-1, lat - w); const Y = Math.min(1, top) - Math.max(-1, bot); if (X <= 0 || Y <= 0) continue; if (Math.abs(lat) - w < 0.3 && top > -0.55) return 'middle'; sum += (X * Y) / 4; }
        if (sum > 0.12) return 'crowd'; }
      if (!s) return null; if (indoor && !(p.x > H.x0 + 0.2 && p.x < H.x1 - 0.2 && p.z > H.z0 + 0.2 && p.z < H.z1 - 0.2)) return 'wall';
      if (s.near(p, 0.28)) return 'near'; for (const [side, up] of [[0, 0.95], [0, 1.2], [0.24, 0.8], [-0.24, 0.8], [0.3, 1.1], [-0.3, 1.1]]) if (s(p, { x: on.x + (dz / L) * side, y: on.y + up, z: on.z - (dx / L) * side })) return 'seen'; return null;
    };
    P.shots = clearShots(P.shots.filter((x) => !WHO.includes(x.a.on) || at.who[x.a.on]), at, asp, bad, { ground: groundAt, log: (m) => log(`shot ${m}`), side: -(audience.side || 0) }); if (R === r) log(`lens refusals: ${JSON.stringify(why)}`); if (!at.guest) P.shots = P.shots.filter((x) => x.move !== 'guest');
    P.shots[0].t0 = P.part.t0; for (let i = 0; i < P.shots.length - 1; i += 1) P.shots[i].t1 = P.shots[i + 1].t0;
  }

  /* ── start ── */
  function start(done) {
    const r = R; if (!r || r.phase !== 'ready') return done(false, 'not ready');
    soon = null; r.phase = 'sing'; r.at = now(); r.begun = false; r.over = false; r.lastT = r.t; r.moved = now(); r.shot = null;
    CLIPS.song_live = { name: 'song_live', dur: 4, loop: true, group: 'song', keys: [[0, {}]], live: (out) => { try { return r.perf.pose(r.t, out); } catch (e) { broke(r, e); return out; } } }; // (an error here would stop the whole page's picture)
    nana.play('song_live', { fade: 0.9 }).catch(() => {}); r.glance = nana.glanceIn; nana.glance = null; nana.lookAt(null); nana.talk(false); duck(true);
    const c = ctl(); if (c && c.script) c.script({ name: 'song', until: now() + (r.plan.part.t1 - r.plan.part.t0 + cfg.cardSec + cfg.outroSec + 14) * 1000, pose: (dt) => film(r, dt), recut: () => recut(r), onEnd: (why) => { if (R === r && !r.over && why === 'time') end('time'); } });
    say('started', { show: r.show, sec: Math.round(r.plan.part.t1 - r.plan.part.t0) }); done(true);
  }
  const xyz = (p) => ({ x: p.x, y: p.y, z: p.z });
  const broke = (r, e) => { if (!r.broken) { r.broken = true; log(`error: ${e.message}`); } };
  const guarded = (f) => (dt) => { const r = R; if (!r) return; if (r.broken) { end('error'); return; } try { f(dt); } catch (e) { broke(r, e); end('error'); } };
  // the clock: the song's sound; before its first note and after its last, the page's own time
  function clock(r, dt) {
    const p = r.plan.part; const a = r.audio; const step = Math.min(dt, 0.1);
    if (r.t < p.t0 - 0.02 && !r.begun) { r.t += step; if (r.t >= p.t0 - 0.3 && a && !r.asked) { r.asked = true; r.askedAt = now(); a.currentTime = p.t0; a.volume = 0; a.play().catch((e) => { log(`sound: ${e.message}`); r.fail = true; }); } if (r.t < p.t0 - 0.02) return; }
    if (!a) { r.t += step; r.begun = true; return; }
    if (r.t >= p.t1) { r.t += step; if (!a.paused) a.pause(); return; }
    if (!r.begun) { if (a.currentTime > p.t0 + 0.01 && !a.paused) { r.begun = true; r.moved = now(); } else { r.t = p.t0 - 0.02; if (r.fail || now() - r.askedAt > cfg.stallMs) end('sound'); return; } }
    const ct = a.currentTime; const guess = r.t + step; const e = ct - guess; // (currentTime comes in small steps: followed softly, a jump at once)
    if (ct !== r.lastCt) { r.lastCt = ct; r.moved = now(); } else if (now() - r.moved > cfg.stallMs) { end('stall'); return; }
    r.t = Math.abs(e) > 0.12 ? ct : Math.max(r.t, guess + e * 0.12);
    const inn = clamp((r.t - p.t0) / (p.fadeIn || 0.3)); const out = clamp((p.t1 - r.t) / (p.fadeOut || 1.4)); a.volume = clamp(cfg.volume * (r.raw.volume ?? 1) * inn * out);
  }
  /** At the frame's start (before her body is posed). */
  function pre(dt) {
    const r = R; if (!r) return;
    if (r.phase !== 'sing') { const lim = r.phase === 'load' ? 20000 : r.phase === 'walk' ? cfg.walkMs : cfg.waitMs; if (now() - r.at > lim) end(`${r.phase} time-out`); return; }
    clock(r, dt); if (R !== r) return; const P = r.plan; nana.glanceIn = 9; nana.glance = null;
    // her eyes' way: to the lens on her lines (when she sings to them), to where the gesture goes otherwise; her head follows softly
    const c = r.perf.cueAt(r.t); const z = c ? GESTURE[c.g].gaze : 'lens'; const b = r.perf.body(r.t); let y = 0; let p = 0; let k = 0;
    if (r.lensAt && (z === 'lens' || !c)) { const dx = r.lensAt.x - nana.position.x; const dz = r.lensAt.z - nana.position.z; y = wrap(Math.atan2(dx, dz) - nana.heading - b.yaw) / D; p = -Math.atan2(r.lensAt.y - nana.position.y - 1.05, Math.hypot(dx, dz)) / D; k = Math.abs(y) < 75 ? 0.62 : 0; y = clamp(y, -58, 58); p = clamp(p, -16, 12); } else if (z === 'hand') { k = 0.15; }
    if (r.smileUntil > r.t) k = Math.max(k, 0.6); // (she felt it: a glance and a smile to the lens)
    if (r.shot && (r.shot.move === 'guest' && r.guest || WHO.includes(r.shot.a?.on))) k = 0.2; if (c && GESTURE[c.g].act) k *= 0.7; const s = 1 - Math.exp(-dt * 3.2); gaze.yaw += (y * k - gaze.yaw) * s; gaze.pitch += (p * k - gaze.pitch) * s; r.perf.setGaze(gaze);
    faceAt(P, r.t, r.lead,  face, singMouth, M); if (r.smileUntil > r.t && face.eyes !== 'closed') { face.eyes = r.wink && r.t - r.wink < 0.7 ? 'wink' : 'smile'; face.brow = 'up'; } const F = nana.model.face; const g = F.sing; if (!g || g.eyes !== face.eyes || g.mouth !== face.mouth || g.brow !== face.brow || g.cheek !== face.cheek) { F.sing = { ...face }; F.refresh(); }
  }
  /* ── the film ── */
  function recut(r) { const s = r.shot; if (!s) return false; log(`flat picture on ${s.move}: a plain shot`); r.banned = s; return true; }
  function film(r, dt) {
    if (R !== r || r.phase !== 'sing') return null; const P = r.plan; const t = r.t; const asp = aspect(); const S = P.shots;
    let s = S[0]; for (const x of S) if (t >= x.t0) s = x; if (r.banned === s || (r.acts && !r.acts.ready(s.a.on))) s = { ...s, move: 'plain', way: null, a: { size: 'chest', az: 8, el: 3 }, b: { size: 'close', az: 4, el: 2 }, ease: 'inout' };
    if (r.big && r.answer && t >= r.big && t < r.big + cfg.bigSec) s = { ...r.answer, t0: r.big, t1: r.big + cfg.bigSec };
    const cut = !r.shot || r.shot.t0 !== s.t0 || r.shot.move !== s.move; r.shot = s;
    nana.object3d.updateMatrixWorld(true); const B = nana.model.bones; B.Head.getWorldPosition(head); head.y += 0.22; B.LeftHand.getWorldPosition(V[0]); B.RightHand.getWorldPosition(V[1]); mid.copy(V[0]).add(V[1]).multiplyScalar(0.5);
    if (r.acts) { B.LeftToeBase.getWorldPosition(V[2]); B.RightToeBase.getWorldPosition(V[3]); }
    // what the lens follows, softly (a body in motion inside a steady picture, not a picture shaken by her)
    const A = (r.follow ||= { x: head.x, y: head.y, z: head.z, hx: mid.x, hy: mid.y, hz: mid.z, X: nana.position.x, Z: nana.position.z }); const q = cut ? 1 : 1 - Math.exp(-dt * 3.4); const qh = cut ? 1 : 1 - Math.exp(-dt * 5);
    const top = Math.min(head.y, nana.position.y + 1.12); A.x += (head.x - A.x) * q; A.y += (top - A.y) * q; A.z += (head.z - A.z) * q; A.hx += (mid.x - A.hx) * qh; A.hy += (mid.y - A.hy) * qh; A.hz += (mid.z - A.hz) * qh;
    const at = { x: r.place.x, z: r.place.z, y: nana.position.y, front: r.place.front, head: A, hands: { x: A.hx, y: A.hy, z: A.hz } };
    if (r.acts) { at.who = r.acts.who(); const b = r.boots ||= { x: 0, z: 0 }; const kb = cut ? 1 : 1 - Math.exp(-dt * 6); b.x += ((V[2].x + V[3].x) / 2 - b.x) * kb; b.z += ((V[2].z + V[3].z) / 2 - b.z) * kb; at.boots = b; if (s.a.on === 'boots') at.head = null; }
    if (r.guest && r.guest.song) { const n = r.guest.nana; at.guest = { x: n.position.x, y: n.position.y, z: n.position.z, front: n.heading }; }
    let f = shotAt(s, Math.max(t, s.t0 - (s === S[0] ? cfg.cardSec : 0)), asp); if (t < P.part.t0 && s === S[0]) { const u = smooth((P.part.t0 - t) / cfg.cardSec); f = { ...f, d: f.d * (1 + 0.5 * u), az: f.az - 10 * u * (s.side || 1), h: f.h * (1 + 0.5 * u) }; }
    if (t > P.part.t1) { const u = smooth((t - P.part.t1) / (cfg.outroSec + 1)); f = { ...f, d: f.d * (1 + 0.25 * u), el: f.el + 3 * u, h: f.h * (1 + 0.25 * u) }; }
    r.panned = f.pan || 0; lensOf(f, at, t, asp, lens, groundAt);
    // (somebody at the lens all the same: a visitor on their way, a pet: the lens goes up over them, never through)
    let near = 9; for (const v of visitors ? visitors.list : []) { const q = v.nana.position; near = Math.min(near, Math.hypot(q.x - lens.pos.x, q.z - lens.pos.z)); } for (const a of stage.animals && !WHO.includes(s.a?.on) ? [stage.animals.dog, stage.animals.cat] : []) { const q = a.object3d.position; near = Math.min(near, Math.hypot(q.x - lens.pos.x, q.z - lens.pos.z) + 0.1); }
    const up = Math.max(0, nana.position.y + 1.72 - lens.pos.y) * smooth((1.05 - near) / 0.45); r.up = cut ? up : (r.up || 0) + (up - (r.up || 0)) * (1 - Math.exp(-dt * 7)); lens.pos.y += r.up;
    r.lensAt = L0.set(lens.pos.x, lens.pos.y, lens.pos.z); return lens;
  }
  /** After her body, the world and the camera of this frame. */
  function tick(dt) {
    const r = R; if (!r) return; const P = r.plan;
    if (r.phase !== 'sing') { if (audience.on) audience.tick(dt, {}); return; }
    const t = r.t; const p = P.part; const score = P.score; const beat = score.beat(t); const bump = Math.max(0, 1 - (beat % 1) * 2.4); const e = score.energy(t); const singing = t >= p.t0 && t <= p.t1; const k = smooth((t - p.t0 + 2.2) / 1.8) * (1 - smooth((t - p.t1 - 1.4) / 2.4));
    const B = nana.model.bones; B.LeftHandIndex1.getWorldPosition(V[0]); B.RightHandIndex1.getWorldPosition(V[1]); B.LeftToeBase.getWorldPosition(V[2]); B.RightToeBase.getWorldPosition(V[3]); const h = r.perf.hands(t); light[0] = h.L * k; light[1] = h.R * k; light[2] = light[3] = h.F * k * 0.8;
    const lively = clamp(P.feel + (e - p.energy) * 0.7); const cam = camera(); r.her ||= {}; Object.assign(r.her, { x: nana.position.x, y: nana.position.y, z: nana.position.z, front: r.place.front, lens: Math.atan2(cam.position.x - nana.position.x, cam.position.z - nana.position.z), head: B.Head.getWorldPosition(head).setY(head.y + 0.2) });
    if (hearts != null && t > p.t0 + 1.5) r.level = Math.min(hearts, Math.floor((t - p.t0) / 4) + 1);
    { const want = (r.level || 0) / 3; r.warm += (want - r.warm) * (1 - Math.exp(-dt * (want > r.warm ? 1.6 : 0.25))); } // (up quickly, down slowly)
    if (r.level > (r.felt || 0) && singing) { r.felt = r.level; r.smileUntil = t + 1.3; } else if (r.level < (r.felt || 0)) r.felt = r.level;
    if (r.level >= 3 && !r.big && singing && t < p.t1 - cfg.bigSec - 3) { const b = score.downbeats.find((x) => x > t + 0.3); if (b && Math.abs(b - P.acting.wow) > 5) { r.big = b; } }
    cues(r, t, e, lively); if (r.acts) r.acts.tick(t);
    r.fx.tick(t, dt, { her: r.her, hands: V, light, camera: cam, energy: e, beat: bump, k, warm: r.warm, lively, fireflies: night01() > 0.5 });
    crowdLights(r, t);
    // her key light: the stage's own soft fill, warmer, on her from beside the lens, breathing with the song (the stage sets it anew every frame: nothing to put back but its colour)
    if (fill) { r.fillWas ||= { c: fill.color.getHex(), d: fill.distance }; const n = night01(); const dark = P.opening && P.opening.dark ? 1 - smooth((t - p.t0 - 1.5) / 1.4) * 0.999 : 0; fill.color.setStyle(P.set.key || P.palette.key).lerp(WARM, 0.7);
      // (over her head from beside the lens and short: it falls on her, not on the grass; on the one she sings for while the lens is on them)
      const g = r.guest && r.guest.song && r.shot && (r.shot.move === 'guest' || r.panned > 0.5) ? r.guest.nana.position : r.shot && r.acts && r.acts.who()[r.shot.a?.on] || null; const X = g ? g.x : r.her.x; const Y = g ? g.y : r.her.y; const Z = g ? g.z : r.her.z; const a = g ? Math.atan2(cam.position.x - X, cam.position.z - Z) + 0.35 : r.her.lens + 0.5;
      /* (white wool and a white cow near a lamp: less of it by night) */ const far = g && g.animal ? 2.4 : 1; fill.position.set(X + Math.sin(a) * far, Y + 1.72, Z + Math.cos(a) * far); fill.distance = far > 1 ? 7 : 2.1; const base = fill.intensity * (1 - k); fill.intensity = (0.22 + 1.15 * n) * (far > 1 ? 5 - 3.7 * n : g ? 1.25 : 1) * (0.85 + 0.25 * e + 0.1 * bump + 0.25 * r.warm) * (1 - 0.82 * dark) * k + base; }
    // (the low sun paints skin and hair one orange: its tint taken back a little while she is filmed; the game sets it anew every frame)
    if (sun) sun.color.lerp(WARM, 0.4 * k);
    const s0 = P.style.front ? r.shot : null; let ln = null; for (const l of score.lines) if (t >= l.t0 - 0.15 && t < l.t1 + 0.25) ln = l; const c0 = p.t0 - cfg.cardSec;
    r.ui.tick({ k: singing || t < p.t0 ? smooth((t - c0) / 1.4) : 1 - smooth((t - p.t1 - 1.6) / 1.6), card: clean ? 0 : Math.min((t - c0 - 0.2) / 0.7, (p.t0 + 0.1 - t) / 0.7), line: lyrics ? ln : null, t, front: s0 && /^spy|behind/.test(s0.move) ? 1 : 0, shift: r.her.lens - r.place.front, night: night01(), dt, lineK: ln ? Math.min((t - ln.t0 + 0.15) / 0.2, (ln.t1 + 0.25 - t) / 0.3) : 0, hint: clean ? 0 : Math.min((t - p.t0 - 1) / 0.6, (p.t0 + 7 - t) / 0.6), veil: P.opening && P.opening.dark ? 0.35 * (1 - smooth((t - p.t0 - 0.9) / 1.6)) * smooth((t - c0) / 1) : 0.4 * (1 - smooth((t - c0) / 1.2)) * (clean ? 0 : 1) });
    audience.tick(dt, { beat, lively, singing, clap: t > p.t1 + 0.4, t, all: (r.level || 0) >= 1 });
    if (t > p.t1 + cfg.outroSec) end('done');
  }
  // the show's marks, once each: the wow, the hits, petals on held notes, butterflies, lanterns at night
  function cues(r, t, e, lively) {
    const P = r.plan; const p = P.part; const m = (r.marks ||= { wow: false, hit: 0, lead: false, chorus: false }); const n = nana.position; const night = night01(); const set = P.set; const throwAll = (o) => { for (const [kind, k] of Object.entries(o)) r.fx.burst(kind, her, k, t); }; const her = { x: n.x, y: n.y + 0.9, z: n.z };
    if (!m.lead && P.opening && P.opening.lead) { m.lead = true; if (P.opening.lead === 'butterfly') r.fx.butterflies(0.5 * set.butterflies); else if (set.lanterns) lanterns(r, 10, t); }
    if (!m.wow && t >= P.acting.wow - 0.05 && t < P.acting.wow + 2) { m.wow = true; throwAll(set.wow); if (set.butterflies) { r.fx.butterflies(set.butterflies); m.fly = t; } if (night > 0.35 && set.lanterns) lanterns(r, 12, t); }
    if (m.fly && t > m.fly + 14) { m.fly = 0; r.fx.butterflies(P.opening && P.opening.lead === 'butterfly' ? 0.4 * set.butterflies : 0); }
    while (m.hit < P.score.accents.length && P.score.accents[m.hit][0] < t) { const a = P.score.accents[m.hit++]; if (a[0] < p.t0 || t - a[0] > 0.2 || lively < 0.55 || !set.hits) continue; for (const i of [0, 1]) if (light[i] > 0.25) r.fx.burst('stars', V[i], Math.round((5 + 7 * e) * set.hits), t); }
    if (t > p.t1 && !m.bow) { m.bow = true; if (!P.script || P.script.bow) throwAll(set.bow); }
  }
  /* the crowd's sticks, the big moment, the names on the lanterns */
  function crowdLights(r, t) {
    let n = 0; const cam = camera();
    for (const v of audience.list) { if (!v.song || !(v.song.lit > 0.03) || v.phase !== 'stay') continue; const b = v.nana.model.bones; const hand = n % 3 === 2 ? b.LeftHand : b.RightHand; hand.getWorldPosition(V2); hand.getWorldQuaternion(Q2); UP.set(0, -1, 0.35).applyQuaternion(Q2).normalize(); if (UP.y < 0.2) { UP.y = 0.6; UP.normalize(); } r.fx.stick(n, V2, UP, v.song.lit, (n % 5) / 4); n += 1; }
    r.fx.sticks(n);
    if (r.big && t >= r.big && !r.bigDone) {
      const set = r.plan.set; r.bigDone = true; r.smileUntil = t + 2.2; r.wink = t; const N = nana.position; r.fx.flowers(N, t); r.fx.burst('hearts', { x: N.x, y: N.y + 0.7, z: N.z }, 26, t); r.fx.burst(set.id === 'sad' ? 'dots' : 'stars', { x: N.x, y: N.y + 0.9, z: N.z }, 30, t);
      const who = [...new Set(r.givers || [])].slice(-12); const k = Math.max(9, who.length); const f = r.place.front; r.named = [];
      for (let i = 0; i < k; i += 1) { const a = f + (115 + 130 * ((i + 0.5) / k)) * D; const d = 3.6 + ((i * 7) % 5) * 0.75; const id = r.fx.lantern(N.x + Math.sin(a) * d, N.y + 0.5 + ((i * 3) % 4) * 0.42, N.z + Math.cos(a) * d, who[i] ? 1.6 : 1.1, t - 1.2); if (who[i]) r.named.push({ id, name: who[i], x: 0, y: 0, k: 0 }); }
    }
    if (r.named && r.named.length) { for (const q of r.named) { q.k = r.fx.lanternAt(q.id, t, V2); V2.y -= 0.3; q.s = lensScale(cam, L1.copy(V2).distanceTo(cam.position), { min: 0.8, max: 2 }); q.x = 0; V2.project(cam); q.x = (V2.x + 1) / 2; q.y = (1 - V2.y) / 2; if (V2.z > 1 || q.x < 0.02 || q.x > 0.98 || q.y > 0.7) q.k = 0; } r.ui.names(r.named); }
  }
  /** The chat's hearts (already read, filtered and grouped by the brain). */
  function react(raw, done) {
    const r = R; if (!r || r.phase !== 'sing' || r.over) return done(false, 'not singing'); if (Number.isFinite(raw.level)) r.level = clamp(Math.round(raw.level), 0, 3); const t = r.t; r.givers ||= []; r.lastFx ||= new Map();
    for (const it of (Array.isArray(raw.items) ? raw.items : []).slice(0, 12)) {
      const kind = SPARK[it.kind] || 'heart'; const key = String(it.vid || it.name || ''); if (key && t - (r.lastFx.get(key) ?? -9) < 3) continue; if (key) r.lastFx.set(key, t); if (it.name) r.givers.push(String(it.name).slice(0, 16));
      const v = it.vid ? audience.list.find((q) => q.id === String(it.vid)) : null; const c = kind === 'flame' ? HOT : kind === 'tear' ? DEW : kind === 'heart' ? r.fx.C.b : r.fx.C.a;
      if (v) { audience.lift(v, cfg.stickSec, t); const q = v.nana.position; r.fx.spawn(KIND[kind], q.x, q.y + 1.45, q.z, 0, 0.35, 0, 2.6, 0.12, c, 0.12, t); for (let i = 0; i < 3; i += 1) r.fx.spawn(KIND[kind], q.x + (Math.random() - 0.5) * 0.3, q.y + 1.3, q.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4, 1.7, 0.055, c, 0.12, t); } else { const f = r.place.front; const s = Math.random() < 0.5 ? 1 : -1; const a = f + s * (75 + Math.random() * 70) * D; const d = 4.2 + Math.random() * 2.6; const N = nana.position; r.fx.lantern(N.x + Math.sin(a) * d, N.y + 0.1, N.z + Math.cos(a) * d, 0.75, t); r.fx.spawn(KIND[kind], N.x + Math.sin(a) * d, N.y + 0.7, N.z + Math.cos(a) * d, 0, 0.4, 0, 2.6, 0.1, c, 0.1, t); }
    }
    return done(true);
  }
  function lanterns(r, n, t) { // (they rise behind her and to her sides, from beyond the light: never before the lens)
    const f = r.place.front; const y = nana.position.y; for (let i = 0; i < n; i += 1) { const a = f + (95 + 170 * ((i + 0.5) / n) + (Math.random() - 0.5) * 12) * D; const d = 3.4 + Math.random() * 5.5; r.fx.lantern(nana.position.x + Math.sin(a) * d, y + 0.1 + Math.random() * 1.3, nana.position.z + Math.cos(a) * d, 0.8 + Math.random() * 0.7, t - Math.random() * 3); }
  }
  /** The song is over, she is still there: the same lens stays on her while she thanks them and turns after her as she goes (after.js); her
   * own cap is back on in the cut that follows, not before their eyes. */
  function leave(c) {
    const p = nana.position; const go = afterLens({ pos: { ...xyz(lens.pos) }, target: { ...xyz(lens.target) }, fov: lens.fov }, xyz(p)); c.script({ name: 'song-after', until: now() + 20000, pose: (dt) => go(dt, xyz(nana.position)), onEnd: () => { if (undress) undress(); } });
  }
  /** The one way out, whatever happened; runs once. */
  function end(why) {
    const r = R; if (!r || r.over) return; r.over = true; R = null; soon = null; const sang = r.phase === 'sing'; let staying = false;
    const safe = (f) => { try { f(); } catch (e) { log(`end: ${e.message}`); } };
    safe(() => { const a = r.audio; if (a) { a.pause(); a.removeAttribute('src'); a.load?.(); } }); safe(() => { const c = ctl(); if (!sang || !c || c.scripted !== 'song') return; if (why === 'done' && r.lensAt) { leave(c); staying = true; } else c.script(null); });
    safe(() => { const F = nana.model.face; F.sing = null; F.refresh(); }); safe(() => { if (!r.dressed) return; const on = r.dressed; undress = () => { undress = null; const cur = wornOf(nana); for (const k of ['outfit', 'hat', 'neck']) if (cur[k] === on[k] && on[k] !== (r.worn || {})[k]) wear(nana, (r.worn || {})[k] || null, { slot: k }); }; if (!staying) undress(); });
    safe(() => { if (nana.motion === 'song_live') nana.play('idle', { fade: 0.9 }).catch(() => {}); nana.glanceIn = 3; }); safe(() => { if (r.fillWas && fill) { fill.color.setHex(r.fillWas.c); fill.distance = r.fillWas.d; } });
    safe(() => r.acts && r.acts.end()); safe(() => audience.end()); safe(() => r.ui && r.ui.dispose()); safe(() => r.fx && r.fx.dispose()); safe(() => hold(false)); safe(() => { if (sang) duck(false); }); say('ended', { why, sang }); log(`over: ${why}`);
  }
  function run(raw, done) {
    if (raw.action === 'prepare') { if (typeof raw.url !== 'string' || !raw.url) return done(false, 'url'); prepare(raw, done); return undefined; }
    if (raw.action === 'react') return react(raw, done);
    if (raw.action === 'soon') { const sec = Number(raw.sec) || 0; soon = sec > 0 ? { until: now() + sec * 1000, for: raw.for ? String(raw.for).slice(0, 20) : '', sub: raw.sub || {} } : null; return done(true); }
    if (raw.action === 'start') return start(done); if (raw.action === 'stop') { end(String(raw.why || 'stopped').slice(0, 40)); return done(true); }
    return done(false, 'song action: soon|prepare|start|react|stop');
  }
  return {
    ops: ['song'], run, pre: guarded(pre), tick: guarded(tick), end, audience, cfg, get running() { return R; }, get active() { return !!R; }, get singing() { return !!R && R.phase === 'sing'; },
    /** The info strip's line while she sings (main-v2.js): { en, vi } or null. */
    strip() {
      if (soon) { const left = Math.ceil((soon.until - now()) / 1000); if (left < -3) soon = null; else { const t = `${Math.floor(Math.max(0, left) / 60)}:${String(Math.max(0, left) % 60).padStart(2, '0')}`; const T = DATA.text; const f = (o) => (soon.for ? o.soonFor : o.soon); const fill_ = (x) => x.replace('{t}', t).replace('{name}', soon.for); return { en: `🎤 ${fill_(f(T).en)}`, vi: fill_(soon.sub.soon || f(T).vi) }; } }
      const r = R; if (!r || r.phase !== 'sing' || r.t < r.plan.part.t0 + 0.4) return null; const n = r.raw.for ? String(r.raw.for).slice(0, 20) : ''; const why = r.raw.why || {}; return { en: `🎤 ${r.info.title || 'a song'}${n ? ` · for ${n}` : ''}${why.en ? ` — ${why.en}` : ''}`, vi: n ? `Hát tặng ${n}${why.sub ? ` ${why.sub}` : ''}` : 'Nana đang hát' }; },
    state: () => (R ? { phase: R.phase, t: R.t == null ? null : Math.round(R.t * 100) / 100, show: R.show, shot: R.shot && R.shot.move, gesture: R.perf && R.t != null ? (R.perf.cueAt(R.t) || {}).g : null } : { phase: 'off' }),
  };
}
