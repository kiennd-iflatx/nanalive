// The night in the house (stage-night): the bed's blanket (made by day, folded back at bedtime, pulled up over her,
// pushed down when she wakes), the curtains (drawn or open), the moon through the bedroom window (a light falling
// through the glass onto the bed and her pillow, its faint shaft in the air, the moon itself in the sky).
//   const night = createNight({ scene, built, data });
//   night.set('blanket', 'made' | 0 | 1)   night.set('curtains', 0..1)   night.update(dt, { night: 0..1, clouds, side })
//   night.state: { blanket, curtains, moon }   night.moon: { light, shaft, disc }
import * as THREE from 'three';
import { HOME_COLOURS } from './kinds.js';
import { SUN_DIR } from '../live-light.js';

// the blanket's shapes, in the bed's own frame (z along the bed, its head at -z, the foot at +z; y up from the floor):
// edge = where its top edge is (z), top = how high its top is (over her body when pulled up), fold = the turned-down
// edge's thickness. made: flat up to under the pillow; 0: folded back to the foot; 1: up to her chest, over her
const SHAPES = {
  made: { edge: -0.22, top: 0.42, fold: 0.04 },
  0: { edge: 0.52, top: 0.5, fold: 0.11 },
  1: { edge: -0.3, top: 0.63, fold: 0.05 },
};
const SIDE_LIFT = 0.1; // (lying on her side her shoulder is higher: the blanket over it)

export function createNight({ scene, built, data }) {
  const group = new THREE.Group(); group.name = 'night'; scene.add(group);
  const state = { blanket: 'made', curtains: 0, moon: 0 };

  // ---------- the blanket ----------
  const bedIt = Object.values(built.items).find((it) => it.kind === 'bed' && it.def.blanket);
  let blanket = null;
  if (bedIt) {
    const b = bedIt.def.blanket;
    const mat = new THREE.MeshToonMaterial({ color: HOME_COLOURS.fabric });
    const matIn = new THREE.MeshToonMaterial({ color: HOME_COLOURS.fabricCream });
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const part = (m, name) => { const o = new THREE.Mesh(unit, m); o.name = `blanket:${name}`; o.castShadow = true; o.receiveShadow = true; return o; };
    const g = new THREE.Group(); g.name = 'blanket';
    const top = part(mat, 'top'); const sideL = part(mat, 'side'); const sideR = part(mat, 'side'); const foot = part(mat, 'foot'); const fold = part(matIn, 'fold');
    g.add(top, sideL, sideR, foot, fold);
    bedIt.group.add(g);
    const now = { ...SHAPES.made };
    const lay = () => {
      const L = b.foot - now.edge; const zc = (now.edge + b.foot) / 2; const W = b.x1 - b.x0; const hh = Math.max(0.03, now.top - b.base);
      top.scale.set(W - 0.06, 0.06, L); top.position.set(0, now.top - 0.03, zc);
      for (const [m, x] of [[sideL, b.x0 + 0.01], [sideR, b.x1 - 0.01]]) { m.scale.set(0.05, hh + 0.04, L); m.position.set(x, b.base - 0.04 + (hh + 0.04) / 2, zc); }
      foot.scale.set(W + 0.02, hh + 0.12, 0.05); foot.position.set(0, b.base - 0.12 + (hh + 0.12) / 2, b.foot);
      fold.scale.set(W - 0.02, now.fold, 0.16); fold.position.set(0, now.top + now.fold / 2 - 0.01, now.edge + 0.08);
    };
    lay();
    blanket = { group: g, now, lay, item: bedIt };
  }

  // ---------- the curtains ----------
  const curtains = built.curtains || [];
  let drawn = 0;
  const hangCurtains = () => {
    for (const c of curtains) { const w = c.fixed === 'open' ? c.open : c.open + (c.closed - c.open) * drawn; for (const p of c.panels) p.scale.x = w; }
  };

  // ---------- the moon ----------
  // the window it comes through: the house's window marked moon (the bedroom's, over the bed's head)
  const h = data.house;
  const mw = (h.windows || []).find((w) => w.moon);
  const moon = { light: null, shaft: null, disc: null, window: null };
  if (mw) {
    const y0 = mw.sill ?? 0; const y1 = y0 + mw.h;
    // the window's four corners (world), inside face of the glass
    const corners = [[-1, y0], [1, y0], [1, y1], [-1, y1]].map(([s, y]) => {
      const u = mw.at + s * (mw.w / 2 - 0.06);
      if (mw.wall === 'right') return new THREE.Vector3(h.x1 - h.wallT / 2, y, u);
      if (mw.wall === 'left') return new THREE.Vector3(h.x0 + h.wallT / 2, y, u);
      if (mw.wall === 'front') return new THREE.Vector3(u, y, h.z1 - h.wallT / 2);
      return new THREE.Vector3(u, y, h.z0 + h.wallT / 2);
    });
    const mid = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(0.25);
    moon.window = { mid, corners };
    const down = SUN_DIR.clone().negate(); // (the way the moonlight goes)
    // the light: a spot outside the window along the moon's direction, just wide enough for the window; it casts
    // shadows (the frame's bars, the headboard, her), so the patch on the bed is the window's shape
    const light = new THREE.SpotLight(0xc9d6ff, 0, 0, 0.2, 0.55, 0);
    light.name = 'moonlight';
    light.position.copy(mid).addScaledVector(SUN_DIR, 4.5);
    light.target.position.copy(mid).addScaledVector(down, 2);
    const half = Math.hypot(mw.w, mw.h) / 2 + 0.25;
    light.angle = Math.atan(half / 4.5);
    light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.camera.near = 2.5; light.shadow.camera.far = 9; light.shadow.bias = -0.0008; light.shadow.normalBias = 0.02;
    group.add(light, light.target);
    moon.light = light;
    // the shaft: the window's shape carried down along the light to the bed's top (or the floor), very faint
    const floorY = 0.45;
    const ends = corners.map((c) => c.clone().addScaledVector(down, (c.y - floorY) / -down.y));
    const P = []; const quad = (a, b, c, d) => P.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray());
    for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; quad(corners[i], corners[j], ends[j], ends[i]); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.computeVertexNormals();
    const shaft = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    shaft.name = 'moonshaft'; shaft.renderOrder = 2; shaft.visible = false;
    group.add(shaft); moon.shaft = shaft;
  }
  // the moon in the sky, far along the light's way (a pale disc and a faint ring round it), facing the home
  const disc = new THREE.Group(); disc.name = 'moon';
  const face = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ color: 0xf7f2dc, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  const halo = new THREE.Mesh(new THREE.CircleGeometry(7.5, 40), new THREE.MeshBasicMaterial({ color: 0x9fb2e8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.z = -0.5; disc.add(halo, face);
  disc.position.copy(SUN_DIR).multiplyScalar(150).add(new THREE.Vector3(0, 0, -3));
  disc.lookAt(0, 0, -3); disc.visible = false;
  group.add(disc); moon.disc = disc;

  function set(name, v) {
    if (name === 'blanket') state.blanket = v === 'made' ? 'made' : Math.max(0, Math.min(1, Number(v) || 0));
    if (name === 'curtains') state.curtains = Math.max(0, Math.min(1, Number(v) || 0));
  }
  // instant: the blanket and the curtains where they are going (the sheets)
  function settle() {
    if (blanket) { Object.assign(blanket.now, target()); blanket.lay(); }
    drawn = state.curtains; hangCurtains();
  }
  const target = (side = 0) => {
    const s = state.blanket;
    const T = s === 'made' ? SHAPES.made : { edge: SHAPES[0].edge + (SHAPES[1].edge - SHAPES[0].edge) * s, top: SHAPES[0].top + (SHAPES[1].top - SHAPES[0].top) * s, fold: SHAPES[0].fold + (SHAPES[1].fold - SHAPES[0].fold) * s };
    return { ...T, top: T.top + (s === 'made' ? 0 : side * SIDE_LIFT * Math.min(1, s * 2)) };
  };
  // ctx: night 0..1 (how deep in the night), clouds 0..1, side 0..1 (she lies on her side)
  function update(dt, { night = 0, clouds = 0, side = 0 } = {}) {
    if (blanket) {
      const T = target(side); const k = 1 - Math.exp(-dt * 2.6); let moved = false;
      for (const key of ['edge', 'top', 'fold']) { const d = T[key] - blanket.now[key]; if (Math.abs(d) > 1e-4) { blanket.now[key] += d * k; moved = true; } }
      if (moved) blanket.lay();
    }
    if (Math.abs(state.curtains - drawn) > 1e-4) { drawn += Math.sign(state.curtains - drawn) * Math.min(Math.abs(state.curtains - drawn), dt / 1.4); hangCurtains(); }
    const m = Math.max(0, night) * (1 - 0.8 * clouds); state.moon = m;
    if (moon.light) { moon.light.intensity = 0.75 * m; moon.light.visible = m > 0.01; moon.shaft.visible = m > 0.01; moon.shaft.material.opacity = 0.07 * m; }
    disc.visible = m > 0.01; face.material.opacity = Math.min(1, m * 1.2); halo.material.opacity = 0.18 * m;
  }
  return { group, state, set, settle, update, moon, blanket, curtains };
}
