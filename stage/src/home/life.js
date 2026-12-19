// The small life of the home: smoke from the chimney while she cooks (stage.setState('steam', 1)), fireflies at night
// over the garden and the pond, butterflies by day round the flowers and the beds. Each comes and goes softly with the
// hour and the weather (none in the rain; fewer in the wind).
//   const life = createLife({ scene, data, rand });   life.update(dt, { hour, cooking, rain, snow, wind })   life.state
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function createLife({ scene, data, rand = Math.random }) {
  const h = data.house;
  const group = new THREE.Group(); group.name = 'life'; scene.add(group);
  const now = { smoke: 0, night: 0, day: 0, t: 0 };

  // chimney smoke: grey puffs rising from the chimney's top, widening, leaning with the wind, fading
  const top = h.chimney ? new THREE.Vector3(h.chimney[0], h.ridge + 0.85, h.chimney[1]) : null;
  const puffs = [];
  if (top) for (let i = 0; i < 16; i += 1) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), new THREE.MeshToonMaterial({ color: 0xd9d6d2, transparent: true, opacity: 0, depthWrite: false }));
    m.name = 'smoke'; m.userData.age = i / 16; m.userData.spin = rand() * 6; group.add(m); puffs.push(m);
  }
  // fireflies: tiny lights (unlit colour: they glow) over the garden beds, the flowers and the pond
  const spots = [...data.items.filter((it) => /vegBed|flowerBed|pond|fruitTree|bigTree/.test(it.kind)).map((it) => it.at)];
  const flyMat = new THREE.MeshBasicMaterial({ color: 0xe8ff8a, transparent: true, opacity: 0 });
  const flies = [];
  for (let i = 0; i < 36; i += 1) {
    const at = spots[i % spots.length] || [0, 5];
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), flyMat); m.name = 'firefly';
    m.userData = { cx: at[0] + (rand() - 0.5) * 3, cz: at[1] + (rand() - 0.5) * 3, cy: 0.4 + rand() * 1.1, ph: rand() * 10, sp: 0.3 + rand() * 0.4, blink: 1.5 + rand() * 2.5 };
    group.add(m); flies.push(m);
  }
  // stage-night: a few more outside the bedroom window (the window marked moon), close to the glass, so they are seen
  // from inside behind her pillow; their wander is smaller (they stay outside)
  const mw = (h.windows || []).find((w) => w.moon);
  if (mw) {
    const N = { right: [1, 0], left: [-1, 0], front: [0, 1], back: [0, -1] }[mw.wall];
    const wx = mw.wall === 'right' ? h.x1 : mw.wall === 'left' ? h.x0 : mw.at; const wz = mw.wall === 'front' ? h.z1 : mw.wall === 'back' ? h.z0 : mw.at;
    for (let i = 0; i < 9; i += 1) {
      const out = 0.9 + rand() * 1.6; const side = (rand() - 0.5) * 2.6;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), flyMat); m.name = 'firefly';
      m.userData = { cx: wx + N[0] * out + N[1] * side, cz: wz + N[1] * out + N[0] * side, cy: 0.9 + rand() * 1.2, ph: rand() * 10, sp: 0.25 + rand() * 0.3, blink: 1.5 + rand() * 2.5, r: 0.5 };
      group.add(m); flies.push(m);
    }
  }
  // butterflies: two wing plates flapping, flitting between the flowers and the beds by day
  const bflyAt = data.items.filter((it) => /flowerBed|vegBed/.test(it.kind)).map((it) => it.at);
  const butterflies = [];
  const wingCols = [0xf6c64a, 0xffffff, 0xf2a0c4, 0x9ec6f2, 0xf6c64a, 0xffffff, 0xf2a0c4, 0xf6c64a, 0x9ec6f2, 0xffffff, 0xf6c64a, 0xf2a0c4, 0xffffff, 0x9ec6f2];
  for (let i = 0; i < 14; i += 1) { // (6 most of the year; the summer's many, stage-season: butterflies in update)
    const g = new THREE.Group(); g.name = 'butterfly';
    const mat = new THREE.MeshToonMaterial({ color: wingCols[i], side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); const w = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.005, 0.06), mat); w.position.x = s * 0.035; pivot.add(w); pivot.userData.s = s; g.add(pivot);
    }
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.06), new THREE.MeshToonMaterial({ color: 0x3a3030 })));
    const at = bflyAt[i % bflyAt.length] || [0, 4];
    g.position.set(at[0], 0.6, at[1]);
    g.userData = { to: null, from: g.position.clone(), u: 1, ph: rand() * 10, rest: 0 };
    group.add(g); butterflies.push(g);
  }

  let flying = 6;
  const state = { get smoke() { return now.smoke; }, get fireflies() { return now.night; }, get butterflies() { return now.day; }, get butterflyCount() { return now.day > 0.05 ? flying : 0; } };

  function update(dt, { hour = 12, cooking = false, rain = 0, snow = 0, wind = 0, butterflies: nB = 6 } = {}) {
    flying = Math.max(0, Math.min(butterflies.length, Math.round(nB)));
    now.t += dt;
    const k = 1 - Math.exp(-dt / 3);
    now.smoke += ((cooking ? 1 : 0) - now.smoke) * k;
    const dark = hour >= 12 ? smooth(19.4, 20.6, hour) : 1 - smooth(4.4, 5.6, hour);
    const sunny = smooth(7.5, 8.5, hour) * (1 - smooth(17, 18, hour));
    const dry = clamp01(1 - (rain + snow) * 3);
    now.night += (dark * dry * (1 - wind * 0.6) - now.night) * k;
    now.day += (sunny * dry * (1 - wind * 0.7) - now.day) * k;
    // smoke
    for (const m of puffs) {
      const u = m.userData; u.age += dt / 6;
      if (u.age >= 1) u.age -= 1;
      const a = u.age;
      m.visible = now.smoke > 0.02;
      if (!m.visible) continue;
      m.position.set(top.x + a * a * 2.2 * (0.3 + wind) + Math.sin(a * 6 + u.spin) * 0.08, top.y + a * 2.6, top.z + a * a * 0.8 * (0.3 + wind));
      m.scale.setScalar(0.5 + a * 2.2);
      m.rotation.set(u.spin + a, u.spin * 0.5 + a * 0.7, 0);
      m.material.opacity = now.smoke * 0.55 * Math.sin(Math.PI * Math.min(1, a * 1.15));
    }
    // fireflies: a slow wander and a soft blink
    flyMat.opacity = now.night;
    for (const m of flies) {
      const u = m.userData; const t = now.t * u.sp + u.ph;
      m.visible = now.night > 0.02;
      if (!m.visible) continue;
      const r = u.r ?? 1.1;
      m.position.set(u.cx + Math.sin(t) * r + Math.sin(t * 2.3) * r * 0.27, u.cy + Math.sin(t * 1.7) * 0.25, u.cz + Math.cos(t * 0.9) * r);
      const b = Math.max(0, Math.sin(now.t * 6.28 / u.blink + u.ph));
      m.scale.setScalar(0.4 + 1.1 * b * b);
    }
    // butterflies: hop from flower to flower, flapping; rest (wings up) a moment on arrival
    for (const [bi, g] of butterflies.entries()) {
      const u = g.userData;
      g.visible = now.day > 0.05 && bi < flying;
      if (!g.visible) continue;
      const flap = u.rest > 0 ? 0.2 + Math.sin(now.t * 3 + u.ph) * 0.15 : Math.sin(now.t * 22 + u.ph) * 0.9;
      for (const p of g.children) if (p.userData.s) p.rotation.z = p.userData.s * flap;
      if (u.rest > 0) { u.rest -= dt; continue; }
      if (!u.to || u.u >= 1) {
        const at = bflyAt[Math.floor(rand() * bflyAt.length)] || [0, 4];
        u.from = g.position.clone(); u.to = new THREE.Vector3(at[0] + (rand() - 0.5) * 1.6, 0.35 + rand() * 0.3, at[1] + (rand() - 0.5) * 1.2); u.u = 0;
        u.len = Math.max(0.5, u.from.distanceTo(u.to));
      }
      u.u = Math.min(1, u.u + dt * 0.9 / u.len);
      const p = u.from.clone().lerp(u.to, u.u);
      p.y += Math.sin(u.u * Math.PI) * 0.6 + Math.sin(now.t * 9 + u.ph) * 0.05;
      p.x += wind * Math.sin(now.t * 2 + u.ph) * 0.2;
      g.lookAt(p.x + (u.to.x - u.from.x), g.position.y, p.z + (u.to.z - u.from.z));
      g.position.copy(p);
      if (u.u >= 1) u.rest = 1.5 + rand() * 3;
    }
  }
  return { group, update, state };
}
