// The yard's animals (NANA-V2-DEV §3): 5 hens in their pen (they walk about, peck, and run to the grain when she
// scatters it: stage.feedHens()), a cat and a dog about the house. Blocky like Nana; simple legs and a bob.
import * as THREE from 'three';
import { bake, toonMaterial } from '../nana/model.js';
import { HOME_COLOURS } from './kinds.js';

const B = (w, h, d, c, x, y, z) => [w, h, d, c, x, y, z];
const LOOKS = {
  hen: (c) => ({ body: [B(0.26, 0.2, 0.34, c, 0, 0.24, 0), B(0.14, 0.14, 0.1, c, 0, 0.3, -0.2), B(0.04, 0.05, 0.08, 'comb', 0, 0.42, 0.11)],
    head: [B(0.14, 0.14, 0.14, c, 0, 0, 0), B(0.05, 0.06, 0.04, 'comb', 0, 0.1, 0), B(0.05, 0.03, 0.06, 'yellow', 0, -0.01, 0.1), B(0.03, 0.05, 0.02, 'comb', 0, -0.07, 0.07), B(0.02, 0.02, 0.02, 'ink', 0.07, 0.02, 0.03), B(0.02, 0.02, 0.02, 'ink', -0.07, 0.02, 0.03)],
    headAt: [0, 0.38, 0.16], legs: { h: 0.14, w: 0.03, c: 'yellow', xs: [-0.06, 0.06], zs: [0] } }),
  cat: () => ({ body: [B(0.2, 0.18, 0.44, 'orange', 0, 0.24, 0), B(0.05, 0.05, 0.3, 'orange', 0, 0.36, -0.32), B(0.12, 0.03, 0.2, 'white', 0, 0.16, 0.05)],
    head: [B(0.2, 0.18, 0.18, 'orange', 0, 0, 0), B(0.05, 0.07, 0.04, 'orange', 0.06, 0.12, -0.02), B(0.05, 0.07, 0.04, 'orange', -0.06, 0.12, -0.02), B(0.1, 0.06, 0.03, 'white', 0, -0.04, 0.09), B(0.03, 0.03, 0.02, 'ink', 0.05, 0.02, 0.09), B(0.03, 0.03, 0.02, 'ink', -0.05, 0.02, 0.09)],
    headAt: [0, 0.38, 0.26], legs: { h: 0.16, w: 0.05, c: 'orange', xs: [-0.06, 0.06], zs: [-0.14, 0.14] } }),
  dog: () => ({ body: [B(0.28, 0.24, 0.56, 'woodLight', 0, 0.36, 0), B(0.06, 0.06, 0.24, 'woodLight', 0, 0.5, -0.36), B(0.18, 0.04, 0.3, 'cream', 0, 0.24, 0.05)],
    head: [B(0.24, 0.22, 0.24, 'woodLight', 0, 0, 0), B(0.12, 0.1, 0.12, 'cream', 0, -0.04, 0.16), B(0.05, 0.04, 0.03, 'ink', 0, 0, 0.23), B(0.05, 0.14, 0.08, 'woodDark', 0.13, 0.02, -0.02), B(0.05, 0.14, 0.08, 'woodDark', -0.13, 0.02, -0.02), B(0.03, 0.03, 0.02, 'ink', 0.06, 0.05, 0.12), B(0.03, 0.03, 0.02, 'ink', -0.06, 0.05, 0.12)],
    headAt: [0, 0.56, 0.34], legs: { h: 0.24, w: 0.07, c: 'woodLight', xs: [-0.09, 0.09], zs: [-0.18, 0.18] } }),
};

class Animal {
  constructor(kind, look, mat, area, rand, nav) {
    this.kind = kind; this.area = area; this.rand = rand; this.nav = nav;
    this.object3d = new THREE.Group(); this.object3d.name = `animal:${kind}`;
    const m = (boxes) => { const ms = new THREE.Mesh(bake(boxes, HOME_COLOURS, [0, 0, 0], 1), mat); ms.castShadow = true; return ms; };
    this.body = m(look.body); this.object3d.add(this.body);
    this.head = new THREE.Group(); this.head.position.set(...look.headAt); this.head.add(m(look.head)); this.object3d.add(this.head);
    this.legs = [];
    for (const z of look.legs.zs) for (const x of look.legs.xs) {
      const g = new THREE.Group(); g.position.set(x, look.legs.h, z);
      const leg = m([B(look.legs.w, look.legs.h, look.legs.w, look.legs.c, 0, -look.legs.h / 2, 0)]); g.add(leg); this.object3d.add(g); this.legs.push(g);
    }
    this.speed = kind === 'hen' ? 0.45 : kind === 'cat' ? 0.5 : 0.8;
    this.pickTarget(); this.object3d.position.set(this.target.x, 0, this.target.z); this.pickTarget();
    this.t = rand() * 10; this.state = 'walk'; this.wait = 0;
  }
  pickTarget(near = null) {
    const a = this.area;
    for (let k = 0; k < 12; k += 1) {
      const x = near ? near.x + (this.rand() - 0.5) * 0.9 : a.x0 + this.rand() * (a.x1 - a.x0);
      const z = near ? near.z + (this.rand() - 0.5) * 0.9 : a.z0 + this.rand() * (a.z1 - a.z0);
      const cx = Math.min(a.x1, Math.max(a.x0, x)); const cz = Math.min(a.z1, Math.max(a.z0, z));
      const p = this.object3d.position;
      if (!this.nav || (!this.nav.blocked(cx, cz) && (!p.lengthSq() || this.nav.clear(p.x, p.z, cx, cz)))) { this.target = { x: cx, z: cz }; return; }
    }
    this.target = { x: this.object3d.position.x, z: this.object3d.position.z };
  }
  feed(point) { this.target = { x: point.x + (this.rand() - 0.5) * 0.7, z: point.z + (this.rand() - 0.5) * 0.7 }; this.state = 'run'; this.peckFor = 4 + this.rand() * 4; }
  update(dt) {
    this.t += dt;
    const o = this.object3d; const p = o.position;
    if (this.state === 'walk' || this.state === 'run') {
      const dx = this.target.x - p.x; const dz = this.target.z - p.z; const d = Math.hypot(dx, dz);
      const v = this.speed * (this.state === 'run' ? 2.2 : 1);
      if (d < 0.05) {
        this.state = this.kind === 'hen' ? 'peck' : 'rest';
        this.wait = this.state === 'peck' ? this.peckFor || 1 + this.rand() * 2.5 : 2 + this.rand() * 6; this.peckFor = 0;
      } else {
        const want = Math.atan2(dx, dz); let dh = want - o.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        o.rotation.y += Math.sign(dh) * Math.min(Math.abs(dh), dt * 6);
        const step = Math.min(d, v * dt) * Math.max(0.2, Math.cos(dh));
        p.x += Math.sin(o.rotation.y) * step; p.z += Math.cos(o.rotation.y) * step;
      }
      const ph = this.t * (this.kind === 'hen' ? 14 : 9) * (this.state === 'run' ? 1.5 : 1);
      this.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i % 2) * Math.PI + (i > 1 ? Math.PI : 0)) * 0.6; });
      this.body.position.y = Math.abs(Math.sin(ph)) * 0.02;
      this.head.rotation.x = this.kind === 'hen' ? Math.sin(ph * 0.5) * 0.25 : 0;
    } else {
      this.wait -= dt;
      this.legs.forEach((l) => { l.rotation.x *= 0.8; });
      if (this.state === 'peck') this.head.rotation.x = 0.9 * Math.max(0, Math.sin(this.t * 9)); // peck, peck
      else { this.head.rotation.y = Math.sin(this.t * 0.7) * 0.5; this.body.position.y = Math.sin(this.t * 2) * 0.006; }
      if (this.wait <= 0) { this.head.rotation.set(0, 0, 0); this.pickTarget(); this.state = 'walk'; }
    }
  }
}

// pen: { x0, z0, x1, z1 } (the hens' yard); yard: where the cat and the dog go
export function createAnimals({ pen, yard, nav = null, rand = Math.random, hens = 5 }) {
  const mat = toonMaterial();
  const group = new THREE.Group(); group.name = 'animals';
  const list = [];
  const henArea = { x0: pen.x0 + 0.4, x1: pen.x1 - 0.4, z0: pen.z0 + 0.4, z1: pen.z1 - 0.4 };
  ['hen', 'feather', 'hen', 'hen', 'cream'].slice(0, hens).forEach((c) => { const a = new Animal('hen', LOOKS.hen(c), mat, henArea, rand, null); list.push(a); group.add(a.object3d); });
  for (const k of ['cat', 'dog']) { const a = new Animal(k, LOOKS[k](), mat, yard, rand, nav); list.push(a); group.add(a.object3d); }
  return {
    group, list,
    hens: list.filter((a) => a.kind === 'hen'),
    feedHens(point) { for (const h of list.filter((a) => a.kind === 'hen')) h.feed({ x: Math.min(henArea.x1, Math.max(henArea.x0, point.x)), z: Math.min(henArea.z1, Math.max(henArea.z0, point.z)) }); },
    update(dt) { for (const a of list) a.update(dt); },
  };
}
