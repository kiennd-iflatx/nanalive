/**
 * The campfire in the yard (docs/VISITORS.md: at night the visitors sit round it, the only circle): a ring of stones, crossed
 * logs, short log stools round it (stage/data/visitor-spots.json places.campfire: its place, the stools' circle), and at night
 * the fire itself (flickering blocky flames, a few rising sparks, a warm light on the faces round it). Blocky like the yard.
 *
 *   const fire = createCampfire({ parent, at: { x, z }, ring: { r, n, seatTop }, groundAt, THREE })
 *   fire.update(dt, night01)   (night01: 0 day … 1 night; the fire burns from dusk)
 */
import * as THREE from 'three';

export function createCampfire({ parent, at, ring, groundAt = () => 0 }) {
  const g = new THREE.Group(); g.name = 'campfire';
  const y0 = groundAt(at.x, at.z) || 0;
  g.position.set(at.x, y0, at.z);
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const stoneM = [lam(0x8c8a84), lam(0x77756f), lam(0x9b978e)]; const logM = lam(0x7a4e2c); const barkM = lam(0x5b3a20); const endM = lam(0xc49a62);
  const box = (w, h, d, m, x, y, z, ry = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.rotation.z = rz; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // the stones round the fire
  for (let i = 0; i < 10; i += 1) { const a = (i / 10) * Math.PI * 2; box(0.22, 0.14 + (i % 3) * 0.03, 0.2, stoneM[i % 3], Math.sin(a) * 0.55, 0.07, Math.cos(a) * 0.55, a); }
  // the logs, crossed (a little tent)
  for (let i = 0; i < 3; i += 1) { const a = (i / 3) * Math.PI * 2; const l = box(0.62, 0.11, 0.11, i % 2 ? logM : barkM, Math.sin(a) * 0.12, 0.12, Math.cos(a) * 0.12, a + Math.PI / 2, 0.35); l.rotation.order = 'YZX'; }
  box(0.36, 0.04, 0.36, lam(0x2a2421), 0, 0.02, 0); // (the ashes)
  // the stools: short log rounds, their tops at seatTop
  const stools = [];
  for (let i = 0; i < ring.n; i += 1) {
    const a = (i / ring.n) * 2 * Math.PI + 0.2; const x = Math.sin(a) * ring.r; const z = Math.cos(a) * ring.r;
    const gy = (groundAt(at.x + x, at.z + z) || 0) - y0; const h = ring.seatTop + gy;
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = a;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, h - 0.03, 0.34), barkM); body.position.y = (h - 0.03) / 2; body.castShadow = body.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.3), endM); top.position.y = h - 0.015; top.receiveShadow = true;
    s.add(body, top); g.add(s); stools.push(s);
  }
  // the fire: blocky flames (unlit, glowing colours), a few sparks, a warm light
  const flameM = [new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95 }), new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.9 }), new THREE.MeshBasicMaterial({ color: 0xd8483c, transparent: true, opacity: 0.85 })];
  const fire = new THREE.Group(); fire.position.y = 0.16; g.add(fire);
  const flames = [];
  for (let i = 0; i < 7; i += 1) {
    const m = flameM[i % 3]; const s = i < 3 ? 0.16 : 0.1;
    const f = new THREE.Mesh(new THREE.BoxGeometry(s, s * 2.2, s), m);
    const a = i * 2.1; const r = i < 3 ? 0.05 : 0.14;
    f.userData = { x: Math.sin(a) * r, z: Math.cos(a) * r, ph: i * 1.7, h: s * 2.2, k: i < 3 ? 1 : 0.7 };
    f.position.set(f.userData.x, f.userData.h / 2, f.userData.z); f.rotation.y = a;
    fire.add(f); flames.push(f);
  }
  const sparks = [];
  for (let i = 0; i < 6; i += 1) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), flameM[0]); s.userData.t = i / 6; fire.add(s); sparks.push(s); }
  const light = new THREE.PointLight(0xff8a3a, 0, 5.5, 2); light.position.set(0, 0.7, 0); g.add(light);
  parent.add(g);
  let t = 0;
  return {
    group: g, stools,
    update(dt, night01 = 0) {
      t += dt;
      const on = night01 > 0.25;
      fire.visible = on;
      if (!on) { light.intensity = 0; return; }
      const k = Math.min(1, (night01 - 0.25) / 0.35);
      for (const f of flames) {
        const u = f.userData; const s = 1 + 0.22 * Math.sin(t * 9 + u.ph) + 0.12 * Math.sin(t * 15.3 + u.ph * 2);
        f.scale.set(1, s * u.k, 1); f.position.y = (u.h * s * u.k) / 2; f.rotation.y += dt * 0.8;
      }
      for (const s of sparks) { s.userData.t = (s.userData.t + dt * 0.5) % 1; const u = s.userData.t; s.position.set(Math.sin(u * 9 + s.id) * 0.12, 0.2 + u * 1.2, Math.cos(u * 7 + s.id) * 0.12); s.visible = u < 0.85; }
      light.intensity = k * (0.9 + 0.15 * Math.sin(t * 11) + 0.1 * Math.sin(t * 23)); // (a warm glow on the faces round it, not a lit stage)
    },
  };
}
