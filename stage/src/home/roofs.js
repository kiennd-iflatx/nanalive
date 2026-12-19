// Roofs before the lens (stage-fix3, from the camera operator): the house roof, the porch roof and the little roofs of
// the coop, the shed and the well lay right in front of the lens on high angles. Like the walls (cutaway.js), a roof
// that stands between the camera and her, or fills the frame a step from the lens, goes see-through: the nearer the
// lens, the more. It never moves or changes shape; only its look, and its shadow stays (the light does not change).
//   const fade = createRoofFade(built.roofs); fade.update(cameraPoint, target, camera?) -> { name: opacity }
import * as THREE from 'three';

export const ROOF_FADE = {
  far: 8,        // a roof further than this from the lens is left alone
  frameRange: 3, // a roof hit by the frame's rays nearer than this (and than her) fades (0.4 m: almost gone, 3 m: as it is)
  near: 0.4,
  min: 0.12,     // below this the roof is simply not drawn
  block: 0.4,    // a roof between the lens and her: at most this (closer: down to min)
  step: 0.12,    // per frame, while the camera glides (a cut: at once)
};

// where the frame's rays go (NDC): the top corners and edge, the sides, the middle: what a roof right at the lens covers
const FRAME = [[-0.85, 0.85], [0, 0.85], [0.85, 0.85], [-0.85, 0], [0.85, 0], [0, 0], [-0.6, -0.6], [0.6, -0.6]];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createRoofFade(roofs = [], opt = {}) {
  const O = { ...ROOF_FADE, ...opt };
  const state = new Map(); // name -> { alpha, box, mats: Map(mesh -> { orig, faded }) }
  const last = new THREE.Vector3(Infinity, 0, 0);
  const ray = new THREE.Raycaster();
  const v = new THREE.Vector3(); const d = new THREE.Vector3();

  const meshesOf = (o) => { const out = []; o.traverse((m) => { if (m.isMesh) out.push(m); }); return out; };
  const boxOf = (r) => { const s = state.get(r.name); if (!s.box) { r.object.updateMatrixWorld(true); s.box = new THREE.Box3().setFromObject(r.object); } return s.box; };

  // the opacity this roof wants for a camera at C looking at T (cam: a THREE camera, for the frame's rays)
  function want(r, C, T, cam) {
    if (!r.object.visible) return 1; // (cut away already: cutaway.js)
    const box = boxOf(r);
    if (box.distanceToPoint(C) > O.far) return 1;
    const list = meshesOf(r.object).filter((m) => m.name !== 'snowRoof' || m.visible);
    let a = 1;
    // between the lens and her (her head, her chest, her hands' height)
    for (const dy of [0, -0.35, -0.6]) {
      const to = v.set(T.x, T.y + dy, T.z); const dist = C.distanceTo(to);
      if (dist < 1e-3) continue;
      ray.set(C, d.copy(to).sub(C).normalize()); ray.near = 0.02; ray.far = dist - 0.1;
      const hit = ray.intersectObjects(list, false)[0];
      if (hit) a = Math.min(a, O.min + (O.block - O.min) * smooth(O.near, 6, hit.distance));
    }
    // right in front of the lens, anywhere in the frame (nearer than her: a roof behind her is the background)
    const before = Math.min(O.frameRange, C.distanceTo(T) - 0.3);
    if (cam?.isPerspectiveCamera && before > O.near) {
      cam.updateMatrixWorld(true);
      for (const [x, y] of FRAME) {
        d.set(x, y, 0.5).unproject(cam).sub(C).normalize();
        ray.set(C, d); ray.near = 0.02; ray.far = before;
        const hit = ray.intersectObjects(list, false)[0];
        if (hit) a = Math.min(a, O.min + (1 - O.min) * smooth(O.near, O.frameRange, hit.distance));
      }
    }
    return a;
  }

  // a faded copy of each material (materials are shared with the rest of the home): opacity = alpha, 0 below min
  // (the mesh stays, so its shadow stays)
  function apply(r, s, alpha) {
    for (const m of meshesOf(r.object)) {
      if (!s.mats.has(m)) s.mats.set(m, { orig: m.material, faded: null });
      const e = s.mats.get(m);
      if (alpha >= 0.999) { m.material = e.orig; continue; }
      if (!e.faded) { e.faded = e.orig.clone(); e.faded.transparent = true; e.faded.depthWrite = false; }
      e.faded.opacity = alpha <= O.min + 1e-3 ? 0 : (e.orig.opacity ?? 1) * alpha;
      m.material = e.faded;
    }
  }

  return {
    roofs,
    enabled: true, // (false: every roof as it is, for a before / after look)
    // C: camera point; T: what it looks at (her head); cam: the camera (frame rays). -> { name: opacity }
    update(C, T, cam = null) {
      const cut = C.distanceTo(last) > 0.6; last.copy(C);
      const out = {};
      for (const r of roofs) {
        if (!state.has(r.name)) state.set(r.name, { alpha: 1, box: null, mats: new Map() });
        const s = state.get(r.name);
        const w = this.enabled ? want(r, C, T, cam) : 1;
        s.alpha = cut || !this.enabled ? w : s.alpha + Math.max(-O.step, Math.min(O.step, w - s.alpha));
        apply(r, s, s.alpha);
        out[r.name] = Math.round(s.alpha * 100) / 100;
      }
      return out;
    },
    alpha(name) { return state.get(name)?.alpha ?? 1; },
  };
}
