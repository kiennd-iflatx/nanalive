/**
 * Holiday decor of the yard and the house, as data (./holidays.json): a decorated tree, string lights, a wreath. Shown only
 * inside an entry's date window (the real date; "MM-DD" .. "MM-DD", inclusive, may wrap the new year). Another holiday is
 * one more JSON entry (no code). The bulbs glow and twinkle at night; by day they are small and quiet.
 * Flag: ?decor=0 never, ?decor=<id> that holiday any day (QA), else by the date.
 *   const decor = createHolidayDecor({ scene, date, flag, night })      -> { id, group, tick(dt, t, night 0..1) } or null
 *   activeHoliday(data, date, flag) / inWindow(from, to, date) (pure, tested)
 * Built from plain three.js primitives (no assets).
 */
import * as THREE from 'three';
import DATA from './holidays.json' with { type: 'json' };

const md = (s) => { const [m, d] = String(s).split('-').map(Number); return m * 100 + d; };
/** Is the date inside "MM-DD".."MM-DD" (inclusive; from > to wraps the new year)? */
export function inWindow(from, to, date = new Date()) {
  const k = (date.getMonth() + 1) * 100 + date.getDate(), a = md(from), b = md(to);
  return a <= b ? k >= a && k <= b : k >= a || k <= b;
}
/** The holiday to show now: by the flag ('0' none, an id: that one), else the first whose window holds the date; or null. */
export function activeHoliday(data = DATA, date = new Date(), flag = null) {
  if (flag != null && /^(0|off|false|no)$/i.test(flag)) return null;
  const list = data.holidays || [];
  if (flag) return list.find((h) => h.id === flag) || null;
  return list.find((h) => inWindow(h.from, h.to, date)) || null;
}

let glowTex = null;
function glowTexture() {
  if (glowTex || typeof document === 'undefined') return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export function createHolidayDecor({ scene, date = new Date(), flag = null, data = DATA } = {}) {
  const h = activeHoliday(data, date, flag);
  if (!h || !scene) return null;
  const group = new THREE.Group(); group.name = `holiday:${h.id}`;
  const solids = []; // (the tree's foot: main-v2.js makes it an obstacle for Nana and the animals only while shown)
  const palette = (h.palette && h.palette.length ? h.palette : ['#ffd23f']).map((c) => new THREE.Color(c));
  // one bulb material and one glow material per colour: the twinkle changes four materials, not hundreds of meshes
  const bulbMats = palette.map((c) => new THREE.MeshBasicMaterial({ color: c.clone() }));
  const glowMats = palette.map((c) => new THREE.SpriteMaterial({ map: glowTexture(), color: c.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const wireMat = new THREE.MeshLambertMaterial({ color: 0x1d2a1d });
  let nb = 0;
  const bulb = (parent, x, y, z, size = 0.3) => {
    const k = nb++ % palette.length;
    const m = new THREE.Mesh(bulbGeo, bulbMats[k]); m.position.set(x, y, z); parent.add(m);
    const s = new THREE.Sprite(glowMats[k]); s.scale.setScalar(size); s.position.set(x, y, z); s.layers.mask = 1; parent.add(s);
  };
  const lamp = new THREE.PointLight(0xffc27a, 0, 9, 1.6); // (warm pool round the tree at night)

  for (const it of h.items || []) {
    if (it.kind === 'tree') {
      const [x, z] = it.at, H = it.h || 2.8, g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'xmasTree';
      const green = [0x1f6a38, 0x287a42, 0x318a4c];
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.4, 8), new THREE.MeshLambertMaterial({ color: 0x6b4423 })); trunk.position.y = 0.2; g.add(trunk);
      for (let i = 0; i < 3; i++) { // three tiers of a fir
        const r = (1.05 - i * 0.3) * H / 2.8, th = H * 0.42, cone = new THREE.Mesh(new THREE.ConeGeometry(r, th, 12), new THREE.MeshLambertMaterial({ color: green[i] }));
        cone.position.y = 0.4 + H * 0.2 + i * H * 0.25; cone.castShadow = true; g.add(cone);
        // the string of lights round the tier
        const n = Math.round(9 - i * 2);
        for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2 + i, rr = r * 0.62; bulb(g, Math.cos(a) * rr, cone.position.y - th * 0.12, Math.sin(a) * rr, 0.26); }
      }
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0xffe066 })); star.position.y = 0.4 + H * 0.2 + 2 * H * 0.25 + H * 0.3; g.add(star);
      const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); sg.scale.setScalar(0.9); sg.position.copy(star.position); g.add(sg);
      glowMats.push(sg.material); // (tree-top glow follows the night too; not twinkling: palette index out of range is skipped in tick)
      for (let i = 0; i < (it.gifts || 0); i++) { // gift boxes round the foot
        const a = (i / it.gifts) * Math.PI * 2 + 0.6, s = 0.22 + (i % 2) * 0.1;
        const b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.85, s), new THREE.MeshLambertMaterial({ color: palette[i % palette.length] }));
        b.position.set(Math.cos(a) * 0.95, s * 0.43, Math.sin(a) * 0.95); b.rotation.y = a; g.add(b);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 0.12, s * 0.2), new THREE.MeshLambertMaterial({ color: 0xfff3d0 })); rib.position.copy(b.position); rib.position.y += s * 0.2; rib.rotation.y = a; g.add(rib);
      }
      lamp.position.set(x, 1.6, z + 0.8); group.add(g);
      solids.push({ id: `holiday:${h.id}:tree${(h.items || []).indexOf(it)}`, x, z, r: 0.75 });
    } else if (it.kind === 'lights') {
      const P = (it.pts || []).map((p) => new THREE.Vector3(...p)); if (P.length < 2) continue;
      const g = new THREE.Group();
      for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1], len = a.distanceTo(b), n = Math.max(2, Math.round(len / (it.every || 0.35)));
        const sagAt = (u) => -(it.sag || 0) * 4 * u * (1 - u);
        let prev = a.clone();
        for (let j = 1; j <= n; j++) {
          const u = j / n, p = a.clone().lerp(b, u); p.y += sagAt(u);
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, prev.distanceTo(p), 4), wireMat);
          seg.position.copy(prev).lerp(p, 0.5); seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(prev).normalize()); g.add(seg);
          if (j < n) bulb(g, p.x, p.y - 0.04, p.z, 0.3);
          prev = p;
        }
      }
      group.add(g);
    } else if (it.kind === 'wreath') {
      const [x, y, z] = it.at, r = it.r || 0.25, g = new THREE.Group(); g.position.set(x, y, z); g.name = 'wreath';
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.28, 8, 20), new THREE.MeshLambertMaterial({ color: 0x3aa04f, emissive: 0x0f3a1a })); g.add(ring);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.12, 6, 5), new THREE.MeshLambertMaterial({ color: 0xd8332a })); b.position.set(Math.cos(a) * r, Math.sin(a) * r, r * 0.18); g.add(b); }
      const bow = new THREE.Mesh(new THREE.BoxGeometry(r * 0.7, r * 0.3, r * 0.15), new THREE.MeshLambertMaterial({ color: 0xd8332a })); bow.position.set(0, -r * 1.05, r * 0.15); g.add(bow);
      group.add(g);
    }
  }
  group.add(lamp);
  scene.add(group);
  return {
    id: h.id, group, solids,
    /** every frame: t seconds, night 0..1 (the glow and the tree's lamp grow with the dark; the colours take turns) */
    tick(dt, t, night = 0) {
      const n = Math.max(0, Math.min(1, night));
      for (let i = 0; i < palette.length; i++) {
        const tw = 0.72 + 0.28 * Math.sin(t * 2.2 + i * 1.7);
        glowMats[i].opacity = n * tw; bulbMats[i].color.copy(palette[i]).multiplyScalar(0.55 + 0.45 * Math.max(n, 0.2) * tw);
      }
      for (let i = palette.length; i < glowMats.length; i++) glowMats[i].opacity = n * 0.8;
      lamp.intensity = n * 1.6;
    },
  };
}
