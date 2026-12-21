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
  1: { edge: -0.3, top: 0.64, fold: 0.05 }, // (to her shoulders, her head on the pillow (head centre at -0.55 in the bed frame, neck -0.32); -0.52 / 0.72 (76d3d18) buried her head: live 12:3x)
};
const SIDE_LIFT = 0.1; // (lying on her side her shoulder is higher: the blanket over it)

export function createNight({ scene, built, data }) {
  const group = new THREE.Group(); group.name = 'night'; scene.add(group);
  const state = { blanket: 'made', curtains: 0, moon: 0 };
  const h = data.house;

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
    // (polish-1: less of a box: round rolls along its long edges, its foot and its turned-down edge, and the soft mound
    // of her body under it when it is over her)
    const rollGeo = new THREE.CylinderGeometry(1, 1, 1, 12); rollGeo.rotateX(Math.PI / 2);
    const roll = (m, name) => { const o = new THREE.Mesh(rollGeo, m); o.name = `blanket:${name}`; o.castShadow = true; o.receiveShadow = true; return o; };
    const rollL = roll(mat, 'roll'); const rollR = roll(mat, 'roll'); const rollFoot = roll(mat, 'roll'); rollFoot.rotation.y = Math.PI / 2; const rollFold = roll(matIn, 'roll'); rollFold.rotation.y = Math.PI / 2;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), mat); mound.name = 'blanket:mound'; mound.castShadow = true; mound.receiveShadow = true;
    g.add(top, sideL, sideR, foot, fold, rollL, rollR, rollFoot, rollFold, mound);
    bedIt.group.add(g);
    const now = { ...SHAPES.made };
    const lay = () => {
      const L = b.foot - now.edge; const zc = (now.edge + b.foot) / 2; const W = b.x1 - b.x0; const hh = Math.max(0.03, now.top - b.base);
      top.scale.set(W - 0.06, 0.06, L); top.position.set(0, now.top - 0.03, zc);
      for (const [m, x] of [[sideL, b.x0 + 0.01], [sideR, b.x1 - 0.01]]) { m.scale.set(0.05, hh + 0.04, L); m.position.set(x, b.base - 0.04 + (hh + 0.04) / 2, zc); }
      foot.scale.set(W + 0.03, hh + 0.12, 0.05); foot.position.set(0, b.base - 0.12 + (hh + 0.12) / 2, b.foot);
      fold.scale.set(W - 0.02, now.fold, 0.16); fold.position.set(0, now.top + now.fold / 2 - 0.01, now.edge + 0.09);
      const r = 0.045; // (the rolls: the top's long edges, its foot, the turned-down edge's front)
      for (const [m, x] of [[rollL, b.x0 + 0.02], [rollR, b.x1 - 0.02]]) { m.scale.set(r, r, L - 0.02); m.position.set(x, now.top - r + 0.006, zc); }
      rollFoot.scale.set(r, r, W - 0.02); rollFoot.position.set(0, now.top - r + 0.006, b.foot - 0.01);
      const rf = Math.max(0.02, now.fold * 0.55); rollFold.scale.set(rf, rf, W - 0.04); rollFold.position.set(0, now.top + now.fold * 0.5 - 0.01, now.edge + 0.005);
      const over = Math.max(0, Math.min(1, (now.top - SHAPES.made.top - 0.04) / 0.12)); // (0 made or folded back .. 1 over her)
      mound.visible = over > 0.02;
      mound.scale.set((W - 0.18) / 2, 0.02 + 0.07 * over, Math.max(0.05, (L - 0.2) / 2)); mound.position.set(0, now.top - 0.01, zc + 0.02);
    };
    lay();
    blanket = { group: g, now, lay, item: bedIt };
  }

  // ---------- the curtains ----------
  const curtains = built.curtains || [];
  let drawn = 0;
  const hangCurtains = () => {
    for (const c of curtains) {
      const w = c.fixed === 'open' ? c.open : c.open + (c.closed - c.open) * drawn;
      for (const p of c.panels) { p.scale.x = w; p.scale.z = 1 + 1.6 * (1 - (w - c.open) / (c.closed - c.open)); } // (bunched: deeper folds)
    }
  };
  // (polish-1) the night behind a drawn curtain: the cloth faintly lit from behind (its own material, a cool glow), the
  // light coming through the gap between the panels (a pale plane behind them, seen only through the gap and round
  // their edges) and its thin streak on the floor; the more drawn and the brighter the night, the more
  const radial = radialTexture();
  const behind = [];
  for (const c of curtains) {
    if (c.fixed === 'open' || c.w == null) continue;
    for (const p of c.panels) { p.material = p.material.clone(); p.material.emissive = new THREE.Color(0x8da2d6); p.material.emissiveIntensity = 0; }
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(c.w - 0.04, c.y1 - c.y0 - 0.04), new THREE.MeshBasicMaterial({ color: 0xc8d6ff, transparent: true, opacity: 0, depthWrite: false }));
    gap.name = 'curtains:gap'; gap.position.set(0, (c.y0 + c.y1) / 2, 0.035); gap.rotation.y = Math.PI; gap.visible = false; // (between the glass and the panels; facing the room)
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 1.3), new THREE.MeshBasicMaterial({ color: 0xb9c8f2, map: radial, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    streak.name = 'curtains:streak'; streak.rotation.x = -Math.PI / 2; streak.position.set(0, 0.012, -0.75); streak.visible = false;
    c.group.add(gap, streak);
    behind.push({ c, gap, streak });
  }
  const nightBehind = (m) => {
    for (const { c, gap, streak } of behind) {
      const k = Math.max(0, (drawn - 0.6) / 0.4) * m; // (only once drawn: open, the window shows the night itself)
      for (const p of c.panels) p.material.emissiveIntensity = 0.32 * Math.max(0, drawn) * m;
      gap.visible = k > 0.01; gap.material.opacity = 0.85 * k;
      streak.visible = k > 0.01; streak.material.opacity = 0.35 * k;
    }
  };

  // ---------- the bed lamp's glow (polish-1) ----------
  // a lamp with a state (the bed lamp): its shade lit warm from inside, a soft halo round it, a pool of light on the
  // nightstand under it and a warm patch on the wall behind; all with the lamp's own light (on, off, how bright)
  const glows = [];
  for (const l of built.lights || []) {
    const it = built.items[l.item]; const sh = it?.def?.shade;
    if (!l.state || !sh) continue;
    const g = new THREE.Group(); g.name = `lampGlow:${l.item}`;
    const shade = new THREE.Mesh(new THREE.BoxGeometry(sh.w + 0.006, sh.h + 0.004, sh.w + 0.006), new THREE.MeshBasicMaterial({ color: 0xffe3a8, transparent: true, opacity: 0 }));
    shade.name = 'lampGlow:shade'; shade.position.set(0, sh.y, 0);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffc977, map: radial, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const halo = new THREE.Group(); halo.name = 'lampGlow:halo';
    for (let i = 0; i < 3; i += 1) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), haloMat); q.rotation.y = (i * Math.PI) / 3; halo.add(q); }
    halo.position.set(0, sh.y, 0);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0xffc070, map: radial, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.name = 'lampGlow:pool'; pool.rotation.x = -Math.PI / 2; pool.position.set(0, sh.y - sh.h / 2 - 0.235, 0);
    g.add(shade, halo, pool);
    // the wall behind: the nearest wall of the house within 0.8 m
    let wall = null;
    if (h) {
      const x = it.at[0]; const z = it.at[1]; const t = h.wallT / 2 + 0.004;
      const c = [[x - h.x0, 'left'], [h.x1 - x, 'right'], [z - h.z0, 'back'], [h.z1 - z, 'front']].sort((a, b2) => a[0] - b2[0])[0];
      if (c[0] < 0.8) {
        wall = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), new THREE.MeshBasicMaterial({ color: 0xffb860, map: radial, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        wall.name = 'lampGlow:wall';
        const wy = sh.y + 0.25;
        if (c[1] === 'right') { wall.position.set(h.x1 - t - x, wy, 0); wall.rotation.y = -Math.PI / 2; }
        if (c[1] === 'left') { wall.position.set(h.x0 + t - x, wy, 0); wall.rotation.y = Math.PI / 2; }
        if (c[1] === 'back') { wall.position.set(0, wy, h.z0 + t - z); }
        if (c[1] === 'front') { wall.position.set(0, wy, h.z1 - t - z); wall.rotation.y = Math.PI; }
        wall.rotation.y -= it.rot || 0; // (the lamp's group is turned with the item)
        g.add(wall);
      }
    }
    for (const o of [shade, halo, pool, wall]) if (o) o.visible = false;
    it.group.add(g);
    glows.push({ l, shade, halo, haloMat, pool, wall, k: 0 });
  }
  const lampGlow = (dt, night) => {
    for (const q of glows) {
      const on = q.l.light.intensity > 0 ? Math.min(1, q.l.light.intensity / q.l.power) : 0;
      q.k += (on - q.k) * (dt > 0 ? 1 - Math.exp(-dt * 8) : 1);
      const k = q.k; const dark = 0.35 + 0.65 * night; // (by day the glow hardly shows)
      q.shade.visible = k > 0.01; q.shade.material.opacity = Math.min(0.92, 0.55 + 0.4 * k) * (k > 0.01 ? 1 : 0);
      q.halo.visible = k > 0.01; q.haloMat.opacity = 0.45 * k * dark;
      q.pool.visible = k > 0.01; q.pool.material.opacity = 0.45 * k * dark;
      if (q.wall) { q.wall.visible = k > 0.01; q.wall.material.opacity = 0.42 * k * dark; }
    }
  };

  // ---------- the moon ----------
  // the window it comes through: the house's window marked moon (the bedroom's, over the bed's head)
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
    for (const q of glows) q.k = q.l.light.intensity > 0 ? 1 : 0;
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
    if (moon.light) { moon.light.intensity = 0.75 * m; moon.light.visible = m > 0.01; moon.shaft.visible = false; moon.shaft.material.opacity = 0; } /* no shaft in the air: the Zoo game has none */
    disc.visible = m > 0.01; face.material.opacity = Math.min(1, m * 1.2); halo.material.opacity = 0.18 * m;
    nightBehind(Math.max(0, night) * (1 - 0.6 * clouds));
    lampGlow(dt, Math.max(0, night));
  }
  return { group, state, set, settle, update, moon, blanket, curtains, glows, behind };
}

// a soft round spot (white in the middle, nothing at the edge), for the glows (made here: no file)
let RADIAL = null;
function radialTexture() {
  if (RADIAL) return RADIAL;
  const n = 64; const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const r = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2; const a = Math.max(0, 1 - r); const v = Math.round(255 * a * a * (3 - 2 * a));
    const i = (y * n + x) * 4; d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = v;
  }
  RADIAL = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); RADIAL.needsUpdate = true; RADIAL.colorSpace = THREE.SRGBColorSpace;
  return RADIAL;
}
