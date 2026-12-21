/**
 * The Zoo home's farm animals alive on the live (owner 20/12: "Thú Zoo nó đẹp, mang vào. Nó cũng ngủ như Zoo"): the yard
 * (./zoo-yard.js) spawns homestead.animals with the game's own world.spawnAnimal; what makes them live is the game's main
 * loop (ZooOnline game/app.js frame: step + poseAll + updateSleepBubbles), not copied here, so this does the same with the
 * game's own code: AnimalAI.update (walk, graze, eat, rest, sleep by night/weather: ambience.js sleepChance/adjustBehavior),
 * nav.js separate/pushOut, AnimalAI.pose, the 💤 bubbles (ui/sleep-bubbles.js). Not wired: updateAnimalBatch (a draw-call
 * saving for crowds), updateFlair (people's looks). No spirit (linh) animals: the data has none, the pen is dropped.
 *
 *   const life = startYardAnimals(yard.animals, () => app.player);  life.update(dt, camera)   life.summary()
 */
import './zoo-animals.css';
import * as THREE from 'three';
import { AnimalAI, setAnimalSocial } from '../game-copy/client/src/game/ai.js';
import { pushOut, separate, isFixed } from '../game-copy/client/src/game/nav.js';
import { updateSleepBubbles } from '../game-copy/client/src/ui/sleep-bubbles.js';

export function startYardAnimals(animals, me) {
  const list = (animals || []).filter((a) => a && a.g && !a.def?.isSpirit);
  const spaces = [...new Set(list.map((a) => a.sp))];
  const fake = { animals: list };
  let t = 0; let settled = false; let n = 0;
  // Nana stands in every space as the game's player does (nav.js separate: a fixed agent -- state 'rest' -- is never pushed, the
  // animals make way): they no longer walk through her (owner 20/12)
  let herAgent = null;
  const addHer = () => {
    const p = me(); if (!p || !p.g || herAgent) return;
    herAgent = { g: p.g, r: 0.55, state: 'rest', controlled: true, isNana: true };
    for (const sp of spaces) if (sp.agents && !sp.agents.includes(herAgent)) sp.agents.push(herAgent);
  };
  // (bugs 20/12 evening) the game's own player rules with Nana as the player: an animal does not drop off to sleep within 3.5 m of
  // her and one asleep wakes (and looks at her) when she comes that close (ai.js trySleep / WAKE_RADIUS); never had a player before
  setAnimalSocial({ socialIntent: () => null, playerPosition: () => { const p = me(); return p && p.g ? p.g.position : null; } });
  // one lying (resting, asleep) where she stands or walks gets up and steps out of her way (a fixed agent is never pushed by the
  // game's separate: she stood IN a lying cow); KEEP = her body's room
  const KEEP = 0.45;
  function keepClear() {
    const P = me()?.g?.position; if (!P) return;
    for (const a of list) {
      if (a._held || a.state === 'run') continue;
      const p = a.g.position, dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
      if (d >= a.r + KEEP || !(a.state === 'sleep' || isFixed(a))) continue;
      const k = (a.r + KEEP + 1.4) / (d || 1);
      AnimalAI.runTo(a, P.x + (d ? dx : 1) * k, P.z + (d ? dz : 0) * k, 2.5);
    }
  }
  // her work with one animal (milking the cow, feeding or patting a sheep): the nearest one awake of the kind stops (its AI held,
  // out of the pushing), eats, turns to her (the sheep); where she stands for it; a pail under the cow while she milks
  let pail = null;
  const pailOf = (parent) => {
    if (pail) { if (pail.parent !== parent) parent.add(pail); return pail; }
    pail = new THREE.Group(); pail.name = 'milkPail';
    const tin = new THREE.MeshLambertMaterial({ color: 0xb9c3cc }), rim = new THREE.MeshLambertMaterial({ color: 0x7f8a94 }), milk = new THREE.MeshLambertMaterial({ color: 0xfbf8f0 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.26, 12), tin); body.position.y = 0.13; body.castShadow = true;
    const top = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.015, 6, 16), rim); top.rotation.x = Math.PI / 2; top.position.y = 0.26;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.125, 12), milk); m.rotation.x = -Math.PI / 2; m.position.y = 0.22;
    pail.add(body, top, m); parent.add(pail); return pail;
  };
  function claim(type, from) {
    let best = null; let bd = 30;
    for (const a of list) {
      if (a.type !== type || a._held || a.state === 'sleep') continue;
      const d = Math.hypot(a.g.position.x - from.x, a.g.position.z - from.z); if (d < bd) { bd = d; best = a; }
    }
    if (!best) return null;
    const a = best; const sp = a.sp; const p = a.g.position;
    a._held = true; a.wishHold = true; a.vel = 0; a.amp = 0; a.state = 'eating';
    const i = sp.agents ? sp.agents.indexOf(a) : -1; if (i >= 0) sp.agents.splice(i, 1);
    let x; let z; let pailAt = null;
    if (type === 'cow') { // at her flank, a little behind the middle (the udder), on the side Nana comes from
      const h = a.heading, fx = Math.cos(h), fz = -Math.sin(h), sx = Math.sin(h), sz = Math.cos(h);
      const sg = (from.x - p.x) * sx + (from.z - p.z) * sz >= 0 ? 1 : -1, off = a.r * 0.62 + 0.42;
      x = p.x + sg * sx * off - fx * 0.2; z = p.z + sg * sz * off - fz * 0.2;
      pailAt = { x: p.x + sg * sx * off * 0.5 - fx * 0.2, z: p.z + sg * sz * off * 0.5 - fz * 0.2 };
    } else { // a sheep turns to her, she stands a step before its head
      const dx = from.x - p.x, dz = from.z - p.z, d = Math.hypot(dx, dz) || 1, off = a.r + 0.42;
      a.heading = Math.atan2(-dz, dx); // (the game's heading: 0 = +x)
      x = p.x + (dx / d) * off; z = p.z + (dz / d) * off;
    }
    if (pailAt && a.g.parent) { const b = pailOf(a.g.parent); b.position.set(pailAt.x, p.y, pailAt.z); b.visible = true; }
    const facing = Math.atan2(p.x - x, p.z - z);
    return {
      x, z, facing, animal: a,
      release() {
        if (!a._held) return;
        a._held = false; a.wishHold = false; a.state = 'idle'; a.timer = 2;
        if (sp.agents && !sp.agents.includes(a)) sp.agents.push(a);
        if (pail && pailAt) pail.visible = false;
      },
    };
  }
  // (frame-budget.js) `thin`: an animal out of the picture (with room for its shadow) is posed every 3rd frame only; the frame it
  // comes back in it is posed at once
  const seen = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(); let thin = false;
  function lens(cam) { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); seen.setFromProjectionMatrix(pm); }
  const inPicture = (a) => { ball.center.copy(a.g.position); ball.radius = a.r + 4; return seen.intersectsSphere(ball); };
  return {
    list, claim, get thin() { return thin; }, set thin(on) { thin = !!on; },
    update(dt, camera, phaseReady = true) {
      t += dt;
      // the first frame the sky knows the hour: a pen at midnight is already asleep, at noon not (ai.js resume)
      if (!settled && phaseReady) { settled = true; for (const a of list) AnimalAI.resume(a); }
      addHer();
      for (const a of list) AnimalAI.update(a, dt);
      for (const sp of spaces) separate(sp);
      keepClear();
      n++;
      for (const a of list) if (((n + (a.stride | 0)) & 1) === 0) pushOut(a);
      if (thin && camera) lens(camera);
      list.forEach((a, i) => { if (!thin || !camera || (n + i) % 3 === 0 || inPicture(a)) AnimalAI.pose(a, dt, t); });
      if (camera) updateSleepBubbles(fake, me(), camera);
    },
    summary() {
      const out = {};
      for (const a of list) { const k = out[a.type] || (out[a.type] = { n: 0, asleep: 0 }); k.n++; if (a.state === 'sleep') k.asleep++; }
      return out;
    },
  };
}
