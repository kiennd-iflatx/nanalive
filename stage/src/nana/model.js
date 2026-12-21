// Builds Nana from data: the skeleton (rig.js), one merged mesh of boxes glued to each bone (look.js), the faces on the
// head (faces.js), the things in her hands (props.js). Lit like the live's characters: the toon material below (or the
// caller's own material).
import * as THREE from 'three';
import { buildSkeleton, restWorld, SCALE } from './rig.js';
import { lookData } from './look.js';
import { FACES, BLINK_EYES, TALK } from './faces.js';
import { SING_MOUTH, SING_EYES, SING_BROW, SING_CHEEK } from './sing-face.js';
import { PROPS, PROP_COLOURS } from './props.js';

const _m = new THREE.Matrix4();
const _hq = new THREE.Quaternion(); const _bq = new THREE.Quaternion(); const _tq = new THREE.Quaternion(); const _ax = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();

// the six sides of a box: normal, u, v (u × v = normal)
const SIDES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

// Boxes -> one geometry with vertex colours. offset: subtracted from every box's position (the bone's rest point, in
// drawing units); the result is scaled to metres. colours: palette key -> hex.
// inflate (drawing units, optional): each box a hair bigger than the one before it (k·inflate on every side), so two
// boxes with a face on the same plane never fight over it (map-zoo 20/12: Nana's hair, cap and collar flickered)
export function bake(list, colours, offset = [0, 0, 0], scale = SCALE, inflate = 0, k0 = 0) {
  let k = k0;
  const pos = []; const nor = []; const col = []; const idx = [];
  const N = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const walk = (entries, M) => {
    for (const e of entries) {
      if (!Array.isArray(e)) {
        _q.setFromEuler(_e.set(...(e.rot || [0, 0, 0])));
        walk(e.boxes, M.clone().multiply(new THREE.Matrix4().compose(_p.set(...e.pos), _q, _s)));
        continue;
      }
      const [w, h, d, key, x, y, z, rot] = e;
      const hex = typeof key === 'number' ? key : colours[key]; // (a number: the colour itself, e.g. a plank's own tone)
      if (hex == null) throw new Error(`no colour "${key}"`);
      _c.setHex(hex);
      _q.setFromEuler(_e.set(...(rot || [0, 0, 0])));
      const B = M.clone().multiply(_m.compose(_p.set(x, y, z), _q, _s));
      N.getNormalMatrix(B);
      const grow = inflate * k; k += 1;
      const half = [w / 2 + grow, h / 2 + grow, d / 2 + grow];
      for (const [n, u, vv] of SIDES) {
        const base = pos.length / 3;
        for (const [a, b] of CORNERS) {
          v.set(n[0] * half[0] + (u[0] * a + vv[0] * b) * half[0], n[1] * half[1] + (u[1] * a + vv[1] * b) * half[1], n[2] * half[2] + (u[2] * a + vv[2] * b) * half[2]);
          v.applyMatrix4(B);
          pos.push((v.x - offset[0]) * scale, (v.y - offset[1]) * scale, (v.z - offset[2]) * scale);
          v.set(...n).applyMatrix3(N).normalize();
          nor.push(v.x, v.y, v.z);
          col.push(_c.r, _c.g, _c.b);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  };
  walk(list, new THREE.Matrix4());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export const countBoxes = (list) => list.reduce((n, e) => n + (Array.isArray(e) ? 1 : countBoxes(e.boxes)), 0);

// The live's character material (app/game-copy/.../engine/kit.js toonMat + vertexColorMat): toon, the sun in three bands
// (0.45 / 0.78 / 1), flat shading, colours in the vertices. The white taming and light roll-off of the live are shader
// patches the live app makes (kit.js); the stage's own pages make the same ones (src/live-look.js).
const TOON_STEPS = [0.45, 0.78, 1];
let gradientMap = null;
export function toonMaterial() {
  if (!gradientMap) {
    gradientMap = new THREE.DataTexture(new Uint8Array(TOON_STEPS.map((v) => Math.round(v * 255))), TOON_STEPS.length, 1, THREE.RedFormat);
    gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter; gradientMap.generateMipmaps = false; gradientMap.needsUpdate = true;
  }
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap });
  m.flatShading = true;
  return m;
}

// -> { group, bones, rest, skeleton, parts: { bone: Mesh }, face: FaceRig, props: PropRig, material, look }
const INFLATE = 0.00005 / SCALE; // (0.05 mm a box)
export function buildModel({ look = 'ranger', hat = true, material = null, data: given = null } = {}) {
  const sk = buildSkeleton();
  const group = new THREE.Group();
  group.name = 'nana';
  group.add(sk.root);
  const data = given || lookData(look, { hat }); // (given: a visitor's own look, visitor-look.js)
  const mat = material || toonMaterial();
  const parts = {};
  let boxes = 0;
  for (const [bone, list] of Object.entries(data.parts)) {
    const mesh = new THREE.Mesh(bake(list, data.palette, restWorld(bone), SCALE, INFLATE), mat);
    mesh.name = `nana:${bone}`;
    mesh.castShadow = true;
    // the head (face, hair, cap) takes no shadow of her own: the cap and the hair laid a dark diagonal over half the
    // face in the live light (round 3 GPU shots); the body still does (arms on the vest)
    mesh.receiveShadow = bone !== 'Head';
    mesh.userData.noSelfShadow = bone === 'Head';
    sk.bones[bone].add(mesh);
    parts[bone] = mesh;
    boxes += countBoxes(list);
  }
  // the hat (stage-night): a mesh of its own on the head bone (nana.hatTo moves it to a hand or puts it down);
  // userData.top: its crown's top, userData.bottom: the middle of its rim (its own frame, metres)
  let hatMesh = null;
  if (data.hat.length) {
    const hat = new THREE.Mesh(bake(data.hat, data.palette, restWorld('Head'), SCALE, INFLATE, countBoxes(data.parts.Head || []) + 1), mat); // (after the head's boxes: the cap over the hair)
    hat.name = 'nana:hat'; hat.castShadow = true; hat.receiveShadow = false; hat.userData.noSelfShadow = true;
    hat.geometry.computeBoundingBox();
    const bb = hat.geometry.boundingBox; const crown = new THREE.Box3();
    // (the crown's middle, not the visor's: the boxes above the rim's top)
    const P = hat.geometry.attributes.position; const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 1) { v.fromBufferAttribute(P, i); if (v.y > bb.min.y + 0.06) crown.expandByPoint(v); }
    const cx = (crown.min.x + crown.max.x) / 2; const cz = (crown.min.z + crown.max.z) / 2;
    hat.userData.top = new THREE.Vector3(cx, bb.max.y, cz);
    hat.userData.bottom = new THREE.Vector3(cx, bb.min.y, cz);
    sk.bones.Head.add(hat);
    boxes += countBoxes(data.hat);
    hatMesh = hat;
  }
  const face = new FaceRig(sk.bones.Head, data, mat);
  const props = new PropRig(sk.bones, mat);
  return { group, ...sk, parts, hat: hatMesh, face, props, material: mat, look: data.name, boxes };
}

// The faces: one mesh per piece set (eyes / mouth / extras of each mood, the blink, the talk frames), made when first
// shown; one mood shows at a time, the blink swaps the eyes, talking swaps the mouth.
export class FaceRig {
  constructor(headBone, data, mat) {
    this.head = headBone;
    this.colours = data.palette;
    this.mat = mat;
    this.offset = [0, restWorld('Head')[1] - data.face.y0, 0]; // face y is from the head's bottom
    this.root = new THREE.Group();
    this.root.name = 'nana:face';
    headBone.add(this.root);
    this.cache = new Map();
    this.name = null;
    this.blinking = false;
    this.talkFrame = -1;
    this.sing = null;
    this.set('neutral');
  }

  mesh(key, list) {
    if (!this.cache.has(key)) {
      const m = new THREE.Mesh(bake(list, this.colours, this.offset), this.mat);
      m.receiveShadow = false; m.userData.noSelfShadow = true; // (the face: no shadow of the cap)
      m.name = `nana:face:${key}`;
      m.visible = false;
      this.root.add(m);
      this.cache.set(key, m);
    }
    return this.cache.get(key);
  }

  set(name) {
    const f = FACES[name] || FACES.neutral;
    this.name = FACES[name] ? name : 'neutral';
    this.face = f;
    this.refresh();
  }

  refresh() {
    for (const m of this.cache.values()) m.visible = false;
    const g = this.sing; // (the song show, sing-face.js: { eyes, brow, mouth, cheek }: her face is the song's until it is null again)
    if (g) {
      this.mesh(`sing:e:${g.eyes}`, SING_EYES[g.eyes]).visible = true; this.mesh(`sing:b:${g.brow}`, SING_BROW[g.brow]).visible = true;
      this.mesh(`sing:m:${g.mouth}`, SING_MOUTH[g.mouth]).visible = true; this.mesh(`sing:c:${g.cheek}`, SING_CHEEK[g.cheek]).visible = true; return;
    }
    const f = this.face;
    const eyes = this.blinking && f.blink ? this.mesh('blink', BLINK_EYES) : this.mesh(`${this.name}:eyes`, f.eyes);
    const mouth = this.talkFrame >= 0 ? this.mesh(`talk${this.talkFrame}`, TALK[this.talkFrame]) : this.mesh(`${this.name}:mouth`, f.mouth);
    eyes.visible = true;
    mouth.visible = true;
    // (asleep: the zZ beside the head go, they rise by themselves: nana.js stepSleep)
    if (this.asleep && f.asleepExtra) { if (f.asleepExtra.length) this.mesh(`${this.name}:extraAsleep`, f.asleepExtra).visible = true; } else if (f.extra.length) this.mesh(`${this.name}:extra`, f.extra).visible = true;
  }

  // what shows now (the tests read it)
  visible() { return [...this.cache.entries()].filter(([, m]) => m.visible).map(([k]) => k); }
}

// Things in her hands: one mesh per thing, glued to a hand bone, made when first held. stage-motion: a change of
// thing is never a pop: the old one shrinks into her hand (OUT s), then the new one grows out of it (IN s); held is
// what she holds or is about to hold, shown what is drawn now (and how big, 0..1); settle() finishes at once (sheets).
const PROP_OUT = 0.22; const PROP_IN = 0.3;
const easeProp = (u) => u * u * (3 - 2 * u);
const NOTHING = Object.freeze({}); const HANDS = ['Right', 'Left'];
export class PropRig {
  constructor(bones, mat) {
    this.bones = bones;
    this.mat = mat;
    this.cache = new Map();
    this.held = { Right: null, Left: null };
    this.shown = { Right: { name: null, s: 0, t: 9 }, Left: { name: null, s: 0, t: 9 } };
  }

  make(name, hand) {
    const def = PROPS[name];
    const key = `${name}:${hand}`;
    if (!this.cache.has(key)) {
      const m = new THREE.Mesh(bake(def.boxes, PROP_COLOURS), this.mat);
      m.name = `nana:prop:${name}`;
      m.castShadow = true;
      m.position.set(def.at[0] * SCALE, def.at[1] * SCALE, def.at[2] * SCALE);
      m.rotation.set(...def.rot);
      m.userData.full = def.scale || 1; // (stage-fix1: small things read on the stream: the knife, the sickle…)
      m.scale.setScalar(m.userData.full);
      m.visible = false;
      this.bones[`${hand}Hand`].add(m);
      this.cache.set(key, m);
    }
    return this.cache.get(key);
  }

  hold(name, hand = 'Right') {
    name = name && PROPS[name] ? name : null;
    if (this.held[hand] === name) return;
    this.held[hand] = name;
    if (name) this.make(name, hand);
    const sh = this.shown[hand];
    if (sh.name !== name) sh.t = 0; // (a change starts: the hand's dip follows it, nana.js)
  }

  /** After the pose of the frame: a thing with `upright` (degrees) keeps its own turn in the world (a pen's nib down), not the hand's. */
  upright(body) {
    for (const hand of HANDS) {
      const sh = this.shown[hand]; const def = sh.name && PROPS[sh.name]; if (!def || def.upright == null) continue;
      const m = this.cache.get(`${sh.name}:${hand}`); if (!m) continue;
      this.bones[`${hand}Hand`].getWorldQuaternion(_hq).invert(); body.getWorldQuaternion(_bq);
      m.quaternion.copy(_hq).multiply(_bq).multiply(_tq.setFromAxisAngle(_ax, def.upright * Math.PI / 180));
    }
  }

  /** The open notebook under the pen's nib, steady while the hand moves over it (body: her object). on: she writes and no paper lies there. */
  pad(body, on, dt) {
    let m = this.padMesh; const pen = this.cache.get('diary_pen:Right');
    if (!m) { if (!on || !pen) return; m = this.padMesh = new THREE.Mesh(bake(PROPS.notebook.boxes, PROP_COLOURS), this.mat); m.name = 'nana:prop:notebook'; m.castShadow = true; m.visible = false; body.add(m); }
    if (!on || !pen) { m.visible = false; return; }
    pen.updateWorldMatrix(true, false); pen.localToWorld(_p.set(0, 0, 0.135 * SCALE)); body.worldToLocal(_p); _p.x += 0.1; _p.y -= 0.03;
    if (!m.visible) { m.visible = true; m.position.copy(_p); } else m.position.lerp(_p, 1 - Math.exp(-dt * 0.8));
    m.scale.setScalar(Math.max(0.001, this.shown.Right.name === 'diary_pen' ? this.shown.Right.s : 0));
  }

  // each frame: the shrinking and growing; -> { hand: 0..1 } how far each changing hand is through its change
  update(dt) {
    let out = NOTHING; // (most frames: no hand changes, nothing made)
    for (const hand of HANDS) {
      const sh = this.shown[hand]; const want = this.held[hand];
      const win = PROP_OUT + PROP_IN;
      if (sh.name === want && (sh.s >= 1 || !want) && sh.t >= win) continue;
      sh.t += dt;
      if (sh.name !== want) {
        if (sh.name && sh.s > 0) sh.s = Math.max(0, sh.s - dt / PROP_OUT);
        if (!sh.name || sh.s <= 0) { if (sh.name) this.cache.get(`${sh.name}:${hand}`).visible = false; sh.name = want; sh.s = 0; }
      } else if (want) sh.s = Math.min(1, sh.s + dt / PROP_IN);
      if (sh.name) { const m = this.cache.get(`${sh.name}:${hand}`); m.visible = sh.s > 0.001; m.scale.setScalar(m.userData.full * Math.max(0.001, easeProp(sh.s))); }
      if (out === NOTHING) out = {};
      out[hand] = Math.min(1, sh.t / win); // (the hand's dip runs its whole course, even when nothing new comes)
      if (sh.name === want && !want) sh.s = 0;
    }
    return out;
  }

  // every change finished at once (contact sheets, a fresh pose)
  settle() {
    for (const hand of ['Right', 'Left']) {
      const sh = this.shown[hand];
      if (sh.name && sh.name !== this.held[hand]) this.cache.get(`${sh.name}:${hand}`).visible = false;
      sh.name = this.held[hand]; sh.s = sh.name ? 1 : 0; sh.t = PROP_OUT + PROP_IN;
      if (sh.name) { const m = this.cache.get(`${sh.name}:${hand}`); m.visible = true; m.scale.setScalar(m.userData.full); }
    }
  }

  // the mesh of what a hand holds or is about to hold (or null); view: what is drawn now { name, s }
  mesh(hand) { const n = this.held[hand]; return n ? this.cache.get(`${n}:${hand}`) : null; }
  view(hand) { const sh = this.shown[hand]; return sh.name && sh.s > 0 ? { name: sh.name, s: easeProp(sh.s) } : null; }
}
