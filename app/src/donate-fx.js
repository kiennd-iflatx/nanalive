/**
 * The donation effects (op {op:'fx', kind, sec}): hearts floating up from her, a confetti burst over her, sparkles going
 * round her, fireworks in the sky behind her (night: more and brighter). Built on the game's particle library
 * (game-copy game/gpu-particles.js: stateless GPU particles, one draw call per shape for everything on screen, nothing
 * made or freed per effect): confetti = 'chip' boxes swaying down, sparkles = 'swirl' boxes + glowing 'sparkGlow' glints,
 * fireworks = 'streak' rockets + 'sparkGlow' bursts. The hearts are the one mesh of our own: a pixel heart (the game's
 * sticker style) in ONE InstancedMesh of 40, unlit (reads by night), turned to the camera, moved on the CPU (40 matrices).
 *
 *   const fx = createDonateFx({ scene, camera: () => cam, nana: () => ({ x, y, z, heading }), night: () => bool })
 *   fx.start(kind, sec) -> { ok, why? }      fx.tick(dt)      fx.active() -> [kinds]      fx.stop()
 */
import * as THREE from 'three';
import { spawnParticle } from '../game-copy/client/src/game/gpu-particles.js';
import { fxSparks, fxRing } from '../game-copy/client/src/game/fx.js';

import { FX_KINDS, fxSec } from './perform-ops.js';

const CONFETTI = [0xff5c7a, 0xffd23f, 0x4fc3f7, 0x7ed957, 0xb48ee0, 0xff9440, 0xffffff];
const SPARKLE = [0xfff1a8, 0xffd23f, 0xffffff, 0xffc2e0];
const FIREWORK = [[0xff4f6d, 0xffd0d8], [0xffd23f, 0xfff4c0], [0x4fc3f7, 0xd8f4ff], [0x7ed957, 0xe4ffd0], [0xc58cff, 0xf0e0ff], [0xff9440, 0xffe0c0]];
const col = new THREE.Color();
const rgb = (hex) => { col.setHex(hex); return { r: col.r, g: col.g, b: col.b }; };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/* A pixel heart: 7 x 6 cells (one lighter cell for the shine), unit cells, centred, merged into one geometry. */
const HEART = ['.XX.XX.', 'XHXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
function heartGeometry() {
  const pos = [], colr = [], idx = [], base = new THREE.BoxGeometry(1, 1, 0.6).toNonIndexed();
  const P = base.attributes.position; const main = new THREE.Color(0xff5c8a), hi = new THREE.Color(0xffc2d4), dark = new THREE.Color(0xd93a6a);
  HEART.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) + c - 3, y = -(r - 2.5) + P.getY(i), z = P.getZ(i);
      pos.push(x, y, z);
      const k = ch === 'H' ? hi : z < 0 ? dark : main; colr.push(k.r, k.g, k.b);
    }
  }));
  for (let i = 0; i < pos.length / 3; i++) idx.push(i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.computeBoundingSphere();
  return g;
}

export function createDonateFx({ scene, camera, nana, night = () => false, skyAt = null }) {
  const runs = []; // { kind, until, next, t }
  /* ── hearts: our one instanced mesh ── */
  const HN = 40, CELL = 0.034; // (a heart ~0.24 m wide)
  const hearts = new THREE.InstancedMesh(heartGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), HN);
  hearts.name = 'donate:hearts'; hearts.frustumCulled = false; hearts.count = 0; hearts.visible = false;
  scene.add(hearts);
  const hs = []; // live hearts { x, y, z, vy, sway, ph, age, dur, s }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
  function heart(p) {
    if (hs.length >= HN) hs.shift();
    const a = rnd(0, Math.PI * 2), r = rnd(0.15, 0.55);
    hs.push({ x: p.x + Math.cos(a) * r, y: p.y + rnd(0.7, 1.1), z: p.z + Math.sin(a) * r, vy: rnd(0.45, 0.75), sway: rnd(0.08, 0.18), ph: rnd(0, 6), age: 0, dur: rnd(2.4, 3.4), s: rnd(0.8, 1.25) });
  }
  function tickHearts(dt) {
    const cam = camera();
    for (let i = hs.length - 1; i >= 0; i--) { const h = hs[i]; h.age += dt; if (h.age >= h.dur) hs.splice(i, 1); }
    hearts.count = hs.length; hearts.visible = hs.length > 0;
    if (!hs.length) return;
    Q.copy(cam.quaternion);
    hs.forEach((h, i) => {
      const u = h.age / h.dur, pop = u < 0.12 ? u / 0.12 * 1.15 : u < 0.2 ? 1.15 - (u - 0.12) / 0.08 * 0.15 : u > 0.8 ? Math.max(0.001, 1 - (u - 0.8) / 0.2) : 1;
      V.set(h.x + Math.sin(h.age * 2.2 + h.ph) * h.sway, h.y + h.vy * h.age, h.z + Math.cos(h.age * 1.7 + h.ph) * h.sway * 0.5);
      S.setScalar(CELL * h.s * pop);
      hearts.setMatrixAt(i, M.compose(V, Q, S));
    });
    hearts.instanceMatrix.needsUpdate = true;
  }

  /* ── confetti: a burst of 'chip' boxes over her head, floating down swaying ── */
  function confetti(p, n = 70) {
    for (let i = 0; i < n; i++) {
      // (a low pop: the top of the burst stays in a full-body picture of her, ~2.4 m; then a slow swaying fall)
      const a = rnd(0, Math.PI * 2), sp = rnd(0.5, 1.6), c = rgb(pick(CONFETTI));
      spawnParticle('chip', { x: p.x + Math.cos(a) * 0.2, y: p.y + 1.45, z: p.z + Math.sin(a) * 0.2, vx: Math.cos(a) * sp, vy: rnd(1.2, 2.4), vz: Math.sin(a) * sp, dur: rnd(3, 4.5), ...c, a: 1,
        d: [rnd(0.045, 0.075), rnd(4, 9), rnd(0, 3), rnd(0, 3)], e: [rnd(1.5, 2.1), rnd(0.8, 1.6), rnd(0, 6), rnd(0, 3)] });
    }
  }
  /* ── sparkles: boxes going round her rising, glints popping ── */
  function sparkles(p) {
    for (let i = 0; i < 10; i++) {
      const c = rgb(pick(SPARKLE));
      spawnParticle('swirl', { x: p.x, y: p.y + rnd(0.1, 0.9), z: p.z, vx: 0, vy: rnd(0.25, 0.5), vz: 0, dur: rnd(1.4, 2.2), ...c, a: 1,
        d: [rnd(0.04, 0.07), rnd(0.45, 0.6), rnd(0.65, 0.85), rnd(2.5, 4) * (Math.random() < 0.5 ? -1 : 1)], e: [rnd(0, 6.3), rnd(3, 8)] });
    }
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(0.35, 0.7);
      fxSparks(p.x + Math.cos(a) * r, p.y + rnd(0.3, 1.5), p.z + Math.sin(a) * r, { count: 4, color: pick(SPARKLE), speed: 0.6, up: 0.8, dur: 0.6, size: 0.45, glow: 1, min: 3 });
    }
  }
  /* ── fireworks: a rocket's trail up, then a round burst of glowing sparks and a ring of the second colour ── */
  // (the launch site is fixed for the whole show (skyAt() when it starts: away from the house, the open sky), the rockets
  // go up within 5 m of it)
  function rocket(at, big) {
    const x = at.x + rnd(-5, 5), z = at.z + rnd(-3, 3);
    const y0 = (at.ground || 0) + 0.5, top = y0 + rnd(14, 20), up = rnd(12, 15), tUp = (top - y0) / up;
    const [c1, c2] = pick(FIREWORK), a = rgb(c2);
    spawnParticle('streak', { x, y: y0, z, vx: 0, vy: up, vz: 0, dur: tUp, ...a, a: 1, d: [0.05, 0.5, 0, 0], e: [0, -100, 1, 0] }); // (mode 1: slowing to its top)
    // (mode 1 reaches A + B·dur/2: the top is half the straight-line way; the burst goes where the trail ends)
    const by = y0 + up * tUp / 2, n = big ? 64 : 44, glow = night() ? 1 : 0.7;
    setTimeout(() => {
      fxSparks(x, by, z, { count: n, color: c1, speed: big ? 7.5 : 6, up: 2.2, dur: 1.25, size: big ? 1.9 : 1.5, glow, min: n });
      fxSparks(x, by, z, { count: Math.round(n / 2), color: c2, speed: big ? 3.6 : 2.8, up: 1.6, dur: 1.1, size: 0.9, glow, min: Math.round(n / 2) });
    }, tUp * 1000);
  }

  const RATE = { hearts: 0.18, sparkles: 0.45, confetti: 1.4, fireworks: 0.9 }; // seconds between spawns (fireworks: by day)
  function spawn(kind, p, first, r) {
    if (kind === 'hearts') { heart(p); if (first) { heart(p); heart(p); } }
    else if (kind === 'confetti') { confetti(p, first ? 90 : 40); if (first) fxRing(p.x, p.z, { color: 0xffd23f, from: 0.3, to: 1.8, dur: 0.6 }); }
    else if (kind === 'sparkles') sparkles(p);
    else if (kind === 'fireworks') { const at = r.at; rocket(at, first || Math.random() < 0.3); if (night() && Math.random() < 0.5) rocket(at, false); }
  }

  return {
    start(kind, sec) {
      if (!FX_KINDS.includes(kind)) return { ok: false, why: `no fx "${kind}"` };
      const s = fxSec(kind, sec), now = performance.now() / 1000;
      const r = runs.find((x) => x.kind === kind);
      if (r) r.until = Math.max(r.until, now + s); // (asked again while it runs: it lasts longer)
      else runs.push({ kind, until: now + s, next: now, at: kind === 'fireworks' ? (skyAt ? skyAt() : { ...nana(), ground: nana().y }) : null });
      return { ok: true, sec: s, at: (r || runs.at(-1)).at };
    },
    tick(dt) {
      const now = performance.now() / 1000, p = nana();
      for (let i = runs.length - 1; i >= 0; i--) {
        const r = runs[i];
        if (now >= r.until) { runs.splice(i, 1); continue; }
        if (now >= r.next) { spawn(r.kind, p, !r.started, r); r.started = true; r.next = now + RATE[r.kind] * (r.kind === 'fireworks' && night() ? 0.7 : 1) * rnd(0.8, 1.2); }
      }
      tickHearts(dt);
    },
    active: () => runs.map((r) => r.kind),
    stop() { runs.length = 0; hs.length = 0; },
    hearts,
  };
}
