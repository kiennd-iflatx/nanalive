/**
 * Donations make Nana perform (owner 20/12): the page side of three brain ops.
 *   {op:'fx', kind:'hearts'|'confetti'|'sparkles'|'fireworks', sec?}   an effect round her / in the sky (./donate-fx.js)
 *   {op:'dance', id?, sec?}   one of her dances (stage/src/nana/dances.js; no id or 'random': one not danced last), played as
 *                             her act for sec (default one round), the camera on her whole body while it lasts; the 'pets'
 *                             dance brings the dog and the cat beside her, hopping
 *   {op:'wear', item, slot?}  an item of her wardrobe on (stage/src/nana/wardrobe.js), null / 'default' = all off (slot: that one)
 * The lists the brain reads: stage/data/perform.json (kept equal to the code by app/test/perform-v2.test.js).
 * Lab: ?try=dance:twist | fx:fireworks | wear:raincoat (several with ',', 4 s apart; the first after 3 s).
 */
import { Vector3 } from 'three';
import { DANCES } from '../../stage/src/nana/dances.js';
import { wear, wardrobeTick, wornOf } from '../../stage/src/nana/wardrobe.js';
import { fxPuffs, fxSparks } from '../game-copy/client/src/game/fx.js';
import { createDonateFx } from './donate-fx.js';
import { PERFORM_OPS, parsePerform, wearPuffDue } from './perform-ops.js';

export { PERFORM_OPS, parsePerform };

/** stage, body (body-v2), ctl: () => the director, scene, camera: () => the camera, night: () => bool. */
export function createPerform({ stage, body, ctl, scene, camera, night }) {
  const nana = stage.nana;
  const her = () => { const p = nana.position; return { x: p.x, y: p.y, z: p.z, heading: nana.heading, ground: p.y }; };
  const fx = createDonateFx({ scene, camera, nana: her, night, skyAt: () => skyAt() });
  const S = { dance: null, last: null, frameAt: 0, puffAt: -Infinity };

  /* the director: her whole body (feet to the top of her head) from in front, held while the dance lasts */
  function frameHer(sec, wide, extra = []) {
    const c = ctl(); if (!c) return false;
    const p = nana.position, h = nana.heading, at = { x: p.x, y: p.y + 0.6, z: p.z };
    const pts = [{ x: p.x, y: p.y, z: p.z }, { x: p.x, y: p.y + 1.4, z: p.z }, { x: p.x + 0.45, y: p.y + 0.7, z: p.z }, { x: p.x - 0.45, y: p.y + 0.7, z: p.z }, ...extra];
    S.frameAt = performance.now();
    // (in the house the rooms are small: nearer with a wider lens, the stage cuts the walls before it; outside: the yard's
    // things may not stand between)
    const H = (stage.data || {}).house || {}, inside = p.x > H.x0 && p.x < H.x1 && p.z > H.z0 && p.z < H.z1;
    const fr = inside ? { dist: [1.7, 2.6], fov: 54, free: true, heights: [0.85, 1.2] } : { dist: wide ? [4, 6] : [3, 4.5], fov: 40, heights: [0.9, 1.3] };
    return c.event({ kind: 'world', priority: 3, point: at, frame: { key: 'dance', at, look: at, pts, side: h, sideK: 60, hold: [Math.min(8, sec), Math.max(9, sec)], ...fr } });
  }
  // the fireworks' launch site: 10 m from her on the side away from the house (the open sky), or over the front yard when she
  // is in the house; the camera beyond her from it, low, looking past her up at the sky
  const house = () => (stage.data || {}).house || {};
  const inHouse = (p) => { const H = house(); return p.x > H.x0 && p.x < H.x1 && p.z > H.z0 && p.z < H.z1; };
  function skyAt() {
    const p = nana.position, H = house();
    if (inHouse(p)) return { x: ((H.x0 || 0) + (H.x1 || 0)) / 2, z: (H.z1 || 0) + 14, ground: 0 };
    const cx = ((H.x0 || 0) + (H.x1 || 0)) / 2, cz = ((H.z0 || 0) + (H.z1 || 0)) / 2;
    let dx = p.x - cx, dz = p.z - cz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    return { x: p.x + dx * 10, z: p.z + dz * 10, ground: p.y };
  }
  function frameSky(sec, sky) {
    const c = ctl(); if (!c || !sky) return false;
    const p = inHouse(nana.position) ? { x: sky.x, y: 0, z: sky.z - 9 } : nana.position;
    const top = { x: sky.x, y: (sky.ground || 0) + 8, z: sky.z }, at = { x: p.x, y: p.y + 0.6, z: p.z };
    // (the lens anywhere round her that has her and the bursts in the picture, a little favouring her far side from them: the
    // house may stand there)
    const side = Math.atan2(p.x - sky.x, p.z - sky.z);
    return c.event({ kind: 'world', priority: 3, point: top, frame: { key: 'fireworks', at, look: { x: (p.x + top.x) / 2, y: (p.y + top.y) / 2 + 1, z: (p.z + top.z) / 2 },
      pts: [{ x: p.x, y: p.y, z: p.z }, { x: p.x, y: p.y + 1.3, z: p.z }, top], dist: [6, 10], heights: [1.0, 1.6], fov: 60, free: true, side, sideK: 120, hold: [Math.min(9, sec), Math.max(10, sec)] } });
  }

  /* the pets: to her sides, facing her, hopping while she dances; let go after */
  function petsCome(on) {
    const zoo = stage.animals; if (!zoo) return [];
    const list = [zoo.dog, zoo.cat].filter((a) => a && a.object3d.visible !== false);
    const p = nana.position, h = nana.heading, rx = Math.cos(h), rz = -Math.sin(h); // (her right / left side)
    list.forEach((a, i) => {
      if (!on) { a.hold = false; a.dancing = false; a.onArrive = null; return; }
      const s = i === 0 ? 1 : -1, fx0 = Math.sin(h) * 0.35;
      a.goTo(p.x + rx * s * 1.0 + fx0, p.z + rz * s * 1.0 + Math.cos(h) * 0.35); a.hold = false;
      a.onArrive = () => { a.object3d.rotation.y = Math.atan2(p.x - a.pos.x, p.z - a.pos.z); a.rest(60); a.hold = true; a.dancing = true; };
    });
    return list;
  }
  function petsHop() {
    const zoo = stage.animals; if (!zoo) return;
    for (const a of [zoo.dog, zoo.cat]) {
      if (!a || !a.dancing || a.state === 'jump') continue;
      const p = nana.position, d = new Vector3(p.x - a.pos.x, 0, p.z - a.pos.z).normalize().multiplyScalar(0.02);
      a.jump(a.pos.clone().add(d), a.kind === 'cat' ? 0.36 : 0.42, () => { a.rest(60); a.hold = true; });
    }
  }

  function dance({ id, sec }, done) {
    const pool = DANCES.filter((d) => d.id !== S.last && !d.pets);
    const d = id ? DANCES.find((x) => x.id === id) : pool[Math.floor(Math.random() * pool.length)];
    const s = sec || d.sec;
    if (S.dance && S.dance.pets) petsCome(false);
    S.last = d.id;
    body.run('act', { name: d.clip, sec: s }, (ok, why) => {
      if (!ok) return done(false, why);
      S.dance = { id: d.id, clip: d.clip, until: performance.now() + s * 1000, pets: !!d.pets, sec: s };
      const pets = d.pets ? petsCome(true) : [];
      frameHer(s, d.cam === 'wide', pets.map((a) => ({ x: a.target.x, y: 0.3, z: a.target.z })));
      fxSparks(nana.position.x, nana.position.y + 0.2, nana.position.z, { count: 10, color: 0xffd23f, speed: 2, up: 2, glow: 0.6 });
      done(true);
    });
  }

  function run(raw, done) {
    const c = parsePerform(raw);
    if (!c.ok) return done(false, c.why);
    const a = c.args;
    if (raw.op === 'fx') {
      const r = fx.start(a.kind, a.sec);
      if (r.ok && a.kind === 'fireworks') frameSky(r.sec, r.at);
      return done(r.ok, r.why);
    }
    if (raw.op === 'dance') return dance(a, done);
    // wear: a puff of dust and a few glints hide the change (her clothes repaint at once, a hat pops in); the brain sends a
    // change as 3 ops (outfit, hat, neck): one puff for them all
    const p = nana.position, t = performance.now();
    const worn0 = JSON.stringify(wornOf(nana));
    const r = wear(nana, a.item, { slot: a.slot });
    if (JSON.stringify(wornOf(nana)) !== worn0 && wearPuffDue(S.puffAt, t)) {
      S.puffAt = t;
      fxPuffs(p.x, p.z, { count: 10, y: 0.6, base: p.y + 0.3, spread: 0.7, color: 0xfff4e0, dur: 0.7, rise: 0.8 });
      fxSparks(p.x, p.y + 1.1, p.z, { count: 8, color: 0xfff1a8, speed: 1.6, up: 1.4, glow: 0.6 });
    }
    return done(r.ok, r.why);
  }

  function tick(dt) {
    wardrobeTick(nana, dt);
    fx.tick(dt);
    const d = S.dance;
    if (d) {
      const t = performance.now();
      if (t >= d.until || (body.shown.act !== d.clip && t > d.until - d.sec * 1000 + 1500)) { if (d.pets) petsCome(false); S.dance = null; }
      else {
        if (d.pets) petsHop();
        if (t - S.frameAt > 14000 && d.until - t > 6000) frameHer((d.until - t) / 1000, d.pets); // (a long dance: framed again)
      }
    }
  }

  /** ?try=dance:twist,fx:fireworks,wear:raincoat — each op 4 s after the one before, the first after 3 s. */
  function tryFlag(str) {
    if (!str) return;
    String(str).split(',').forEach((s, i) => {
      const [op, v] = s.split(':');
      const raw = op === 'fx' ? { op, kind: v } : op === 'dance' ? { op, id: v } : op === 'wear' ? { op, item: v === 'none' ? null : v } : null;
      if (raw) setTimeout(() => run(raw, (ok, why) => console.info(`[perform] try ${s}: ${ok ? 'ok' : why}`)), 3000 + i * 4000);
    });
  }

  return { ops: PERFORM_OPS, run, tick, tryFlag, fx, state: () => ({ dance: S.dance && S.dance.id, fx: fx.active(), worn: wornOf(nana) }) };
}
