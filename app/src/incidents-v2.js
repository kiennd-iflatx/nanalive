/**
 * The brain's surprises on the page (docs/INCIDENTS-NOP.md; the op checked in ./incident-ops.js):
 *   hens_escape    n hens hop the pen's fence and run loose round its gate; while she picks (home_pick) the next one runs to
 *                  her feet; step i: it hops back into the pen; end: every one back
 *   duck_parade    the yard's ducks and three ducklings waddle out of the pond in a line, along the bank and back in
 *   cow_kick       the cow (the one she milks) kicks: the pail tips, milk splashes and spreads; end: mopped up, pail upright
 *   cat_roof       the cat up on the house roof meowing; step ladder: a ladder against the porch roof; end: it hops down
 *   dog_butterfly  a butterfly loops over the front yard, the dog zooms after it; step knock: it tips a flower pot; end: the
 *                  butterfly flies off, the dog comes to her (the hug)
 *   snowman        the yard's snowman (stage item 'snowman', spot 'snowman' at stage (2.65, 9.0), the snowman 0.8 m NE of it)
 *                  grows in 3 steps and stays (the stage's own melt held off) until end
 *   fish_catch     a fish of its size dangles on the rod's line (her hand when no rod); end release: a leap back into the
 *                  water; keep: shown to the camera, then into the basket
 * Each gets a world beat of the director that holds the action (and her when she is there), the lens's line clear.
 *   const inc = createIncidents({ stage, yardLife, scene, ctl, Sound, feel, agentOf, body, perkCat });
 *   inc.ops, inc.run(raw, done), inc.tick(dt)  (after the world's update: it sets what it moves last)
 */
import * as THREE from 'three';
import { fxPuffs, fxSparks, fxRing } from '../game-copy/client/src/game/fx.js';
import { Registry } from '../game-copy/client/src/engine/registry.js';
import { mergeAnimalParts } from '../game-copy/client/src/game/part-merge.js';
import { rigidSkin } from '../game-copy/client/src/game/rigid-skin.js';
import { SCALE } from '../../stage/src/nana/rig.js';
import { INCIDENT_OPS, parseIncident, routeAt, routeLength, paradeS, FISH } from './incident-ops.js';

export { INCIDENT_OPS };
const ease = (u) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; return b; };

export function createIncidents({ stage, yardLife, scene, ctl, Sound, feel, agentOf, body, read = null, perkCat = () => {} }) {
  const nana = stage.nana; const nav = stage.nav;
  const zoo = () => stage.animals;
  const ground = (x, z) => (stage.home && stage.home.heightAt ? stage.home.heightAt(x, z) : 0);
  const free = (x, z) => !nav || !nav.blocked(x, z);
  const her = () => ({ x: nana.position.x, y: nana.position.y, z: nana.position.z, h: nana.heading });
  const S = { hens: null, ducks: null, cow: null, cat: null, dog: null, snow: 0, fish: null, t: 0, extras: [] };
  const sound = (k) => { try { Sound && Sound.animal(k); } catch { /* (no sound yet) */ } };
  const bubble = (a, f, ms = 1600) => { try { if (a && feel && agentOf) feel(agentOf(a), f, ms); } catch { /* (no bubble) */ } };
  const add = (o) => { scene.add(o); return o; };
  const drop = (o) => { if (!o) return; o.parent && o.parent.remove(o); o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); } }); };

  /** the director: a world beat on the action (pts: what must be in the picture), now */
  function beat(key, at, pts, o = {}) {
    const c = ctl(); if (!c) return false;
    const base = { key, at, look: o.look || at, pts, dist: o.dist || [5, 8], heights: o.heights || [1.4, 2.2], fov: o.fov || 46, free: !!o.free, hold: o.hold || [8, 12], ...(o.side != null ? { side: o.side, sideK: o.sideK || 60, ...(o.sideMax ? { sideMax: o.sideMax } : {}) } : {}) };
    // the picture the director can make (director/core.js frameShot: every point in the frame, the lens's line to each clear,
    // no thing before the lens): as asked; without her (she is behind something); a step further and wider; the action only
    const her0 = o.her || 0; const act = pts.slice(0, pts.length - her0);
    const tries = [base, ...(her0 ? [{ ...base, pts: act }] : []), { ...base, pts: act, dist: [base.dist[0] + 1.5, base.dist[1] + 3], fov: base.fov + 6 }, { ...base, pts: act.length > 2 ? [act[0], act[act.length - 1], at] : act, dist: [base.dist[0], base.dist[1] + 3], fov: base.fov + 6, sideMax: undefined }];
    let k = 0;
    if (read && c.director && typeof c.director.frame === 'function') {
      try { const st = read(); k = Math.max(0, tries.findIndex((f) => c.director.frame(f, st).ok)); } catch { /* (the first) */ }
    }
    // pinned while it lasts (the squabble's way: a step of hers behind a rail does not cut the action away); checked again a
    // moment later: the director may find no lens when it cuts (she moved, the bar came late): the next, looser picture
    const until = performance.now() + (base.hold[1] || 12) * 1000;
    // (a beat with her in it: pinned only while she stays where she was; she walks off: the director's own rules again)
    const h0 = her(); const stay = () => !her0 || Math.hypot(nana.position.x - h0.x, nana.position.z - h0.z) < 0.8;
    const pin = () => performance.now() < until && S.beat && S.beat.key === key && !S.beat.off && stay();
    S.beat = { key, at, tries, k, t: S.t, sent: 1, until, stay };
    const frame = { ...tries[k], pin };
    S.lastBeat = frame; // (QA: __nana.director.director.frame(__nana.incidents.lastBeat(), __nana.read()))
    return c.event({ kind: 'world', priority: 3, now: true, point: at, frame });
  }
  function beatTick() {
    const B = S.beat; const c = ctl(); if (!B || !c || B.off) return;
    if (performance.now() > B.until) { S.beat = null; return; }
    const cur = c.director && c.director.current;
    if (cur && cur.world === B.key) { B.ok = true; return; }
    if (B.ok || S.t - B.t < 1.6 || B.sent >= 3) return;
    B.k = Math.min(B.tries.length - 1, B.k + 1); B.t = S.t; B.sent += 1;
    const pin = () => performance.now() < B.until && S.beat === B && !B.off && B.stay();
    const frame = { ...B.tries[B.k], pin }; S.lastBeat = frame;
    c.event({ kind: 'world', priority: 3, now: true, point: B.at, frame });
  }
  function beatOff(key) { if (S.beat && S.beat.key === key) S.beat.off = true; }
  const herPts = () => { const p = her(); return [{ x: p.x, y: p.y + 0.1, z: p.z }, { x: p.x, y: p.y + 1.4, z: p.z }]; }; // (last in a beat's points: o.her = 2)
  const near = (p, d = 14) => Math.hypot(p.x - nana.position.x, p.z - nana.position.z) < d;

  /* ── hens_escape ── */
  function hensStart(n) {
    const z = zoo(); const pen = stage.data && stage.data.pen; if (!z || !pen) return;
    hensEnd(true);
    const gate = (stage.spots && stage.spots.coopGate) || { x: pen.x1, z: (pen.z0 + pen.z1) / 2 };
    // out: from the pen's middle through the gate (the nearest edge's normal)
    const dx = [gate.x - pen.x0, pen.x1 - gate.x, gate.z - pen.z0, pen.z1 - gate.z];
    const k = dx.indexOf(Math.min(...dx)); const out = [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: 0, z: 1 }][k];
    const lat = { x: -out.z, z: out.x };
    const at = (a, b) => ({ x: gate.x + out.x * a + lat.x * b, z: gate.z + out.z * a + lat.z * b });
    const c1 = at(0.8, -3), c2 = at(4.5, 3);
    const area = { x0: Math.min(c1.x, c2.x), x1: Math.max(c1.x, c2.x), z0: Math.min(c1.z, c2.z), z1: Math.max(c1.z, c2.z) };
    const hens = z.hens.filter((h) => h.object3d.visible !== false && !h.roost).slice(0, n);
    S.hens = { list: [], gate, out, at, area, t: 0, sound: 0 };
    hens.forEach((h, i) => {
      const H = { h, i, area0: h.area, caught: false, loose: false, coming: false };
      S.hens.list.push(H);
      const b = (i - (hens.length - 1) / 2) * 0.7; const inside = at(-0.7, b); const outside = at(1.0, b * 1.4);
      h.hold = false; h.goingHome = false; h.onArrive = null;
      h.points = [inside]; h.state = 'run'; h.runK = 2.6;
      h.onArrive = () => hop(h, outside, 0.6, () => { H.loose = true; h.area = area; h.nav = nav; h.state = 'rest'; h.wait = 0.1; h.cluck = 1.5; });
    });
    sound('chicken');
    const p0 = at(2, 0);
    beat('hensEscape', { x: p0.x, y: 0.3, z: p0.z }, [at(0.8, -2), at(0.8, 2), at(3.5, -2), at(3.5, 2)].map((q) => ({ x: q.x, y: 0.25, z: q.z })).concat(near(p0) ? herPts() : []), { her: near(p0) ? 2 : 0, dist: [4.2, 6.5], heights: [1.3, 1.9], hold: [12, 16], side: Math.atan2(lat.x, lat.z) + (lat.z < 0 ? Math.PI : 0), sideK: 30, sideMax: 70 }); // (from the open side along the fence, toward the yard's front: the lamp post and the house off the line)
  }
  /** a hop over the fence: the stage's jump, its arc lifted (a hen flutters over a 1 m fence) */
  function hop(a, to, dur, f) { a.hopLift = 0.75; a.jump(new THREE.Vector3(to.x, ground(to.x, to.z), to.z), dur, () => { a.hopLift = 0; if (f) f(); }); fxPuffs(a.pos.x, a.pos.z, { count: 5, y: 0.2, base: a.pos.y + 0.1, spread: 0.3, color: 0xf4efe2, dur: 0.6, rise: 0.5 }); }
  function henHome(H, then) {
    const E = S.hens; if (!E || H.caught) return;
    H.caught = true; H.loose = false;
    const h = H.h; const b = (H.i - 1) * 0.7; const inside = E.at(-1.2, b); const outside = E.at(0.9, b);
    sound('chicken');
    const back = () => hop(h, inside, 0.75, () => { h.area = H.area0; h.nav = null; h.hold = false; h.runK = null; h.state = 'rest'; h.wait = 1.5; if (then) then(); });
    if (Math.hypot(h.pos.x - outside.x, h.pos.z - outside.z) < 2.2) back();
    else { h.hold = false; h.points = [outside]; h.state = 'run'; h.runK = 2.8; h.onArrive = back; }
  }
  function hensStep(i) {
    const E = S.hens; if (!E) return;
    const H = E.list.find((x) => x.coming && !x.caught) || E.list.find((x) => x.i === i && !x.caught) || E.list.find((x) => !x.caught);
    if (!H) return;
    fxPuffs(H.h.pos.x, H.h.pos.z, { count: 7, y: 0.25, base: H.h.pos.y + 0.15, spread: 0.35, color: 0xfffaf0, dur: 0.7, rise: 0.7 }); // (feathers: caught)
    henHome(H);
  }
  function hensEnd(now = false) {
    const E = S.hens; if (!E) return;
    for (const H of E.list) if (!H.caught) { if (now) { const p = E.at(-1.2, 0); H.h.object3d.position.set(p.x, ground(p.x, p.z), p.z); H.caught = true; H.h.area = H.area0; H.h.nav = null; H.h.hold = false; H.h.runK = null; H.h.hopLift = 0; H.h.pickTarget(); } else henHome(H); }
    if (now) { S.hens = null; beatOff('hensEscape'); } else E.ending = 6; // (the last ones hop in; then all as it was)
  }
  function hensTick(dt) {
    const E = S.hens; if (!E) return;
    E.t += dt; E.sound -= dt;
    for (const H of E.list) {
      const h = H.h;
      if (h.state === 'jump' && h.hop) { const u = Math.min(1, h.hop.t / h.hop.dur); h.object3d.position.y += Math.sin(Math.PI * u) * (h.hopLift || 0); }
      if (!H.loose || H.caught) continue;
      if (H.coming) { if (h.state === 'walk') h.state = 'run'; continue; }
      if (h.state === 'walk') { h.state = 'run'; h.runK = 2.6; } // (frantic: running, short pecks)
      if (h.state === 'peck' && h.wait > 0.8) h.wait = 0.3 + Math.random() * 0.5;
    }
    if (E.sound <= 0 && E.list.some((H) => H.loose)) { E.sound = 1.6 + Math.random() * 1.6; sound('chicken'); }
    // she bends to pick (home_pick): the next loose one runs to her feet (the brain's step i then puts it back)
    if (body && body.shown && body.shown.act === 'home_pick' && !E.list.some((x) => x.coming && !x.caught)) {
      const H = E.list.find((x) => x.loose && !x.caught && !x.coming);
      if (H) {
        const p = her(); const to = { x: p.x + Math.sin(p.h) * 0.5, z: p.z + Math.cos(p.h) * 0.5 };
        H.coming = true; H.h.points = [free(to.x, to.z) ? to : { x: p.x, z: p.z }]; H.h.state = 'run'; H.h.runK = 3;
        H.h.onArrive = () => { H.h.rest(30); H.h.hold = true; };
      }
    }
    if (E.ending != null && (E.ending -= dt) <= 0) hensEnd(true);
  }

  /* ── duck_parade ── */
  function ducksStart(sec = 18) {
    ducksEnd(true);
    const ducks = (yardLife ? yardLife.list : []).filter((a) => a.type === 'duck' && a.g && a.g.visible !== false);
    const sp = stage.spots && stage.spots.pond; if (!ducks.length || !sp) return;
    const f = { x: Math.sin(sp.facing || 0), z: Math.cos(sp.facing || 0) }; const s = { x: f.z, z: -f.x }; // (toward the water; along the bank)
    const land = (a, b) => { // a point a metres toward the water, b along the bank, moved inland until free
      for (let k = 0; k < 8; k += 1) { const x = sp.x + f.x * (a - k * 0.4) + s.x * b, z = sp.z + f.z * (a - k * 0.4) + s.z * b; if (free(x, z)) return { x, z }; }
      return { x: sp.x + s.x * b, z: sp.z + s.z * b };
    };
    const path = [land(0.6, -4), land(-1.0, -1.6), land(-1.2, 1.6), land(0.6, 4)];
    const homeOf = (a) => ({ x: a.g.position.x, z: a.g.position.z });
    const list = ducks.map((a, k) => { const sp0 = a.sp; const i = sp0.agents ? sp0.agents.indexOf(a) : -1; if (i >= 0) sp0.agents.splice(i, 1); a.wishHold = true; return { a, k, home: homeOf(a), route: [homeOf(a), ...path, homeOf(a)] }; });
    // three ducklings (the game's duckling) behind the mother, out of the water for the parade only
    const def = Registry.animals.get('duckling'); const lead = list[0];
    const kids = def ? [0, 1, 2].map((j) => {
      const m = def.model(1); m.g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); mergeAnimalParts(m); rigidSkin(m); add(m.g); // (one draw call each, as the game's spawnAnimal)
      return { m, k: list.length + j, route: lead.route, ph: j * 1.7 };
    }) : [];
    const L = routeLength(lead.route); const gap = 0.75;
    const v = (L + (list.length + kids.length) * gap) / Math.max(6, sec - 2);
    S.ducks = { list, kids, t: 0, v, gap, sec, L, path, quack: 1 };
    const mid = { x: (path[1].x + path[2].x) / 2, y: 0.3, z: (path[1].z + path[2].z) / 2 };
    beat('duckParade', mid, path.map((q) => ({ x: q.x, y: 0.3, z: q.z })).concat(near(mid) ? herPts() : []), { her: near(mid) ? 2 : 0, dist: [3.6, 5.6], heights: [1.0, 1.6], hold: [Math.min(14, sec), Math.max(15, sec)], side: Math.atan2(-f.x, -f.z), sideK: 50, fov: 44 });
  }
  function ducksTick(dt) {
    const D = S.ducks; if (!D) return;
    D.t += dt; D.quack -= dt;
    const place = (g, route, s, y0) => {
      const r = routeAt(route, s); if (!r) return r;
      g.position.x = r.x; g.position.z = r.z; g.position.y = Math.max(ground(r.x, r.z), y0);
      return r;
    };
    for (const d of D.list) {
      const s = paradeS(D.t, d.k, D.v, D.gap); const a = d.a;
      const bob = a.g.position.y - a.sp.y; // (the game's step bob over its own water level)
      const r = place(a.g, d.route, s, a.sp.y);
      if (!r) continue;
      a.g.position.y += Math.max(0, bob);
      const moving = s > 0 && !r.done; a.vel = moving ? D.v : 0;
      if (moving) { a.heading = Math.atan2(-Math.cos(r.heading), Math.sin(r.heading)); a.g.rotation.y = a.heading; } // (the game's heading: 0 = +x)
    }
    for (const kd of D.kids) {
      const s = paradeS(D.t, kd.k, D.v, D.gap * 0.7); const g = kd.m.g;
      const r = place(g, kd.route, Math.max(0, s), D.list[0].a.sp.y);
      const moving = s > 0 && !r.done;
      g.visible = s > -0.3 && !(r.done && s > routeLength(kd.route) + 0.5);
      g.rotation.y = Math.atan2(-Math.cos(r.heading), Math.sin(r.heading)); // (the game's models face +x)
      g.rotation.x = moving ? Math.sin(D.t * 11 + kd.ph) * 0.12 : 0; // (the game's waddle)
      if (kd.m.legs) kd.m.legs.forEach((l, i) => { l.rotation.z = moving ? Math.sin(D.t * 16 + kd.ph + i * Math.PI) * 0.6 : 0; });
    }
    if (D.quack <= 0) { D.quack = 2 + Math.random() * 2; sound('duck'); }
    if (D.t > D.sec + 6) ducksEnd(true);
  }
  function ducksEnd(now = false) {
    const D = S.ducks; if (!D) return;
    if (!now) { D.sec = Math.min(D.sec, D.t); return; } // (they finish the walk back into the water)
    for (const d of D.list) { const a = d.a; a.g.position.x = d.home.x; a.g.position.z = d.home.z; a.wishHold = false; a.vel = 0; a.state = 'idle'; a.timer = 1; if (a.sp.agents && !a.sp.agents.includes(a)) a.sp.agents.push(a); }
    for (const kd of D.kids) drop(kd.m.g);
    S.ducks = null; beatOff('duckParade');
  }

  /* ── cow_kick ── */
  function pailMesh() {
    const g = new THREE.Group(); g.name = 'incidentPail';
    const tin = lam(0xb9c3cc), rim = lam(0x7f8a94), milk = lam(0xfbf8f0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.26, 12), tin); b.position.y = 0.13; b.castShadow = true;
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.015, 6, 16), rim); t.rotation.x = Math.PI / 2; t.position.y = 0.26;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.125, 12), milk); m.rotation.x = -Math.PI / 2; m.position.y = 0.22; m.name = 'milk';
    g.add(b, t, m); return g;
  }
  function cowStart() {
    cowEnd(true);
    const cows = (yardLife ? yardLife.list : []).filter((a) => a.type === 'cow' && a.g);
    const p = her();
    const cow = cows.find((a) => a._held) || cows.sort((a, b) => Math.hypot(a.g.position.x - p.x, a.g.position.z - p.z) - Math.hypot(b.g.position.x - p.x, b.g.position.z - p.z))[0];
    if (!cow) return;
    let pail = scene.getObjectByName('milkPail'); let own = false;
    if (!pail || !pail.visible || Math.hypot(pail.position.x - cow.g.position.x, pail.position.z - cow.g.position.z) > 2.5) {
      pail = add(pailMesh()); own = true;
      const c = cow.g.position; const x = c.x * 0.55 + p.x * 0.45, z = c.z * 0.55 + p.z * 0.45; pail.position.set(x, ground(x, z), z);
    }
    const was = { pos: pail.position.clone(), rot: pail.rotation.clone(), parentPos: pail.parent ? pail.parent.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3() };
    const wp = pail.getWorldPosition(new THREE.Vector3());
    const away = new THREE.Vector3(wp.x - cow.g.position.x, 0, wp.z - cow.g.position.z).normalize();
    const puddle = add(new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), lam(0xfdfbf4, { transparent: true, opacity: 0.95, emissive: 0x2a2a26 })));
    puddle.rotation.x = -Math.PI / 2; puddle.receiveShadow = true;
    const pc = { x: wp.x + away.x * 0.42, z: wp.z + away.z * 0.42 }; puddle.position.set(pc.x, ground(pc.x, pc.z) + 0.015, pc.z); puddle.scale.setScalar(0.05);
    S.cow = { cow, pail, own, was, away, puddle, t: 0, end: null };
    sound('cow');
    const c = cow.g.position; const at = { x: (c.x + wp.x + p.x) / 3, y: 0.7, z: (c.z + wp.z + p.z) / 3 };
    // (the lens on her side of the cow, toward its head: her face, the cow's flank and head, the pail and the puddle)
    const fwd = { x: Math.cos(cow.heading || 0), z: -Math.sin(cow.heading || 0) }; const toHer = { x: p.x - c.x, z: p.z - c.z }; const tl = Math.hypot(toHer.x, toHer.z) || 1;
    beat('cowKick', at, [{ x: c.x + fwd.x * 1.0, y: 1.3, z: c.z + fwd.z * 1.0 }, { x: c.x - fwd.x * 1.0, y: 1.0, z: c.z - fwd.z * 1.0 }, { x: wp.x, y: 0.2, z: wp.z }, { x: pc.x, y: 0.05, z: pc.z }, ...herPts()], { her: 2, dist: [3.4, 5.2], heights: [1.3, 1.8], fov: 46, hold: [12, 16], side: Math.atan2(toHer.x / tl * 0.6 + fwd.x, toHer.z / tl * 0.6 + fwd.z), sideK: 40 });
  }
  function cowTick(dt) {
    const C = S.cow; if (!C) return;
    C.t += dt; const t = C.t; const a = C.cow;
    // the kick: rear up, a hind leg out (after the game's pose of this frame)
    const k = t < 0.9 ? Math.sin(Math.PI * Math.min(1, t / 0.9)) : 0;
    a.g.rotation.z = -0.14 * k;
    if (a.legs && a.legs[3]) a.legs[3].rotation.z += -1.3 * k;
    if (t > 0.35 && !C.tipped) { // the pail goes over, the milk splashes
      C.tipped = true;
      const wp = C.pail.getWorldPosition(new THREE.Vector3());
      fxSparks(wp.x, wp.y + 0.25, wp.z, { count: 16, color: 0xffffff, speed: 2.2, up: 2.4, glow: 0.2 });
      fxPuffs(wp.x, wp.z, { count: 8, y: 0.15, base: wp.y + 0.1, spread: 0.4, color: 0xfbf8f0, dur: 0.6, rise: 0.4 });
      sound('cow');
    }
    if (C.tipped && !C.end) {
      const u = ease((t - 0.35) / 0.35);
      C.pail.rotation.set(C.was.rot.x + C.away.z * 1.5 * u, C.was.rot.y, C.was.rot.z - C.away.x * 1.5 * u);
      C.pail.position.set(C.was.pos.x + C.away.x * 0.15 * u, C.was.pos.y, C.was.pos.z + C.away.z * 0.15 * u);
      C.puddle.scale.setScalar(0.05 + 0.95 * ease((t - 0.45) / 1.4));
    }
    if (C.end != null) { // mopped up, the pail upright
      C.end += dt; const u = ease(C.end / 1.2);
      C.puddle.scale.setScalar(Math.max(0.01, 1 - u)); C.pail.rotation.copy(C.was.rot); C.pail.position.copy(C.was.pos);
      if (u >= 1) cowEnd(true);
    }
  }
  function cowEnd(now = false) {
    const C = S.cow; if (!C) return;
    if (!now) { C.end = 0; C.cow.g.rotation.z = 0; return; }
    C.cow.g.rotation.z = 0; drop(C.puddle);
    if (C.own) drop(C.pail); else { C.pail.rotation.copy(C.was.rot); C.pail.position.copy(C.was.pos); }
    S.cow = null; beatOff('cowKick');
  }

  /* ── cat_roof ── */
  const ray = new THREE.Raycaster();
  function roofAt(x, z, obj) { // the top of a roof at (x, z), or null
    if (!obj) return null;
    obj.updateWorldMatrix(true, true);
    ray.set(new THREE.Vector3(x, 12, z), new THREE.Vector3(0, -1, 0)); ray.far = 14;
    const h = ray.intersectObject(obj, true).find((q) => q.object.isMesh);
    return h ? h.point.y : null;
  }
  function ladderMesh(len) {
    const g = new THREE.Group(); g.name = 'incidentLadder'; const w = lam(0xa8783f), d = lam(0x7a5228);
    for (const x of [-0.22, 0.22]) g.add(box(0.06, len, 0.06, w, x, len / 2, 0));
    for (let y = 0.3; y < len - 0.1; y += 0.32) g.add(box(0.46, 0.05, 0.05, d, 0, y, 0));
    return g;
  }
  function catStart() {
    catEnd(true);
    const z = zoo(); const H = stage.data && stage.data.house; if (!z || !H || !stage.home) return;
    const cat = z.cat; const porch = H.porch || { x0: -4.6, x1: 4.6, z1: 2.3 };
    const X = Math.min(porch.x1 - 1.2, 3.2); const Zr = H.z1 - 1.3;
    const yR = roofAt(X, Zr, stage.home.roof); const yP = roofAt(X, porch.z1 - 0.35, stage.home.porchRoof);
    if (yR == null) return;
    S.cat = { cat, roof: { x: X, y: yR + 0.02, z: Zr }, porch: { x: X, y: (yP == null ? H.wallH || 2.6 : yP) + 0.02, z: porch.z1 - 0.35 }, landing: { x: X + 0.35, z: porch.z1 + 1.1 }, t: 0, meow: 0.3, phase: 'roof', ladder: null, porchZ: porch.z1 };
    cat.hold = true; cat.state = 'rest'; cat.points = []; cat.onArrive = null;
    const r = S.cat.roof;
    beat('catRoof', { x: r.x, y: r.y - 0.8, z: r.z + 1.5 }, [{ x: r.x, y: r.y + 0.4, z: r.z }, { x: r.x, y: r.y - 0.1, z: r.z - 0.6 }, { x: r.x, y: 0.1, z: porch.z1 + 1.2 }, ...herPts()], { her: 2, dist: [6, 9], heights: [1.6, 2.4], fov: 46, hold: [14, 18], side: 0, sideK: 25, sideMax: 55, free: true }); // (free: the cat sits on the roof's own box)
  }
  function catTick(dt) {
    const C = S.cat; if (!C) return;
    C.t += dt; const cat = C.cat;
    if (C.phase === 'roof') {
      const o = cat.object3d; o.position.set(C.roof.x, C.roof.y, C.roof.z); o.rotation.y = Math.sin(C.t * 0.7) * 0.5; // (looking about, down at the yard)
      cat.state = 'rest'; cat.wait = 1e9; cat.hold = true; cat.points = []; cat.lying = false; cat.lie = 0; cat.decideAt = cat.t + 1e6;
      if ((C.meow -= dt) <= 0) { C.meow = 2.4 + Math.random() * 1.8; sound('cat'); perkCat(2); }
    }
    if (C.ladder) { const u = ease((C.t - C.ladderAt) / 0.5); C.ladder.scale.setScalar(Math.max(0.01, u)); }
    if (C.phase === 'gone' && C.ladder && C.t > C.goneAt + 2.5) { const l = C.ladder; fxPuffs(l.position.x, l.position.z, { count: 8, y: 0.8, base: 0.2, spread: 0.5, color: 0xd9c3a0 }); drop(l); C.ladder = null; S.cat = null; beatOff('catDown'); }
  }
  function catLadder() {
    const C = S.cat; if (!C || C.ladder) return;
    const len = C.porch.y + 0.45; const x = C.porch.x - 0.9, z = C.porchZ + 0.45;
    const l = add(ladderMesh(len)); l.position.set(x, ground(x, z), z); l.rotation.x = -0.17; // (leant onto the porch roof's front edge)
    C.ladder = l; C.ladderAt = C.t;
    fxPuffs(x, z, { count: 8, y: 0.5, base: 0.1, spread: 0.5, color: 0xd9c3a0 });
  }
  function catDown() {
    const C = S.cat; if (!C || C.phase !== 'roof') return;
    const cat = C.cat; C.phase = 'jump';
    cat.jump(new THREE.Vector3(C.porch.x, C.porch.y, C.porch.z), 0.5, () => {
      fxRing(C.porch.x, C.porch.z, { color: 0xffffff, y: C.porch.y + 0.05 });
      cat.jump(new THREE.Vector3(C.landing.x, ground(C.landing.x, C.landing.z), C.landing.z), 0.55, () => {
        fxRing(C.landing.x, C.landing.z, { color: 0x7ed957 }); fxSparks(C.landing.x, 0.3, C.landing.z, { count: 10, color: 0xffd23f, speed: 2, up: 2 });
        cat.hold = false; cat.rest(4); cat.decideAt = cat.t + 4; C.phase = 'gone'; C.goneAt = C.t;
      });
    });
    beat('catDown', { x: C.porch.x, y: 1.4, z: C.porch.z + 0.6 }, [{ x: C.roof.x, y: C.roof.y + 0.3, z: C.roof.z }, { x: C.landing.x, y: 0.1, z: C.landing.z }, ...herPts()], { her: 2, dist: [5.5, 8], heights: [1.6, 2.2], hold: [5, 7], side: 0, sideK: 25, sideMax: 55, free: true });
  }
  function catEnd(now = false) {
    const C = S.cat; if (!C) return;
    if (!now) { if (!C.ladder) catLadder(); catDown(); return; }
    if (C.ladder) drop(C.ladder);
    if (C.phase === 'roof') { const p = C.landing; C.cat.object3d.position.set(p.x, ground(p.x, p.z), p.z); C.cat.hold = false; C.cat.decideAt = C.cat.t; }
    S.cat = null;
  }

  /* ── dog_butterfly ── */
  function butterflyMesh() {
    const g = new THREE.Group(); g.name = 'incidentButterfly';
    const wm = new THREE.MeshLambertMaterial({ color: 0xffa21a, side: THREE.DoubleSide, emissive: 0x7a3a00 });
    g.add(box(0.03, 0.03, 0.12, lam(0x3a2a1a)));
    const wings = [-1, 1].map((s) => { const p = new THREE.Group(); const w = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.11), wm); w.rotation.x = -Math.PI / 2; w.position.x = s * 0.07; const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.08), wm); w2.rotation.x = -Math.PI / 2; w2.position.set(s * 0.055, 0, -0.08); p.add(w, w2); g.add(p); return { p, s }; });
    g.userData.wings = wings; g.scale.setScalar(2.8); // (big enough to read on the video)
    return g;
  }
  function potMesh() {
    const g = new THREE.Group(); g.name = 'incidentPot';
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.22, 10), lam(0xc0643a)); pot.position.y = 0.11; pot.castShadow = true;
    g.add(pot, box(0.05, 0.22, 0.05, lam(0x4f8a3a), 0, 0.3, 0), box(0.14, 0.12, 0.05, lam(0xf27fa0), 0, 0.44, 0), box(0.05, 0.05, 0.06, lam(0xffd23f), 0, 0.44, 0.02));
    return g;
  }
  function dogStart(sec = 12) {
    dogEnd(true);
    const z = zoo(); if (!z) return;
    const Y = (stage.data && stage.data.animalYard) || { x0: -5.5, x1: 4.5, z0: 3.4, z1: 10.5 };
    const p = her(); const out = p.z > 2.2; // (she is out front: the chase before her eyes; else in the front yard's middle)
    let C = out ? { x: p.x + Math.sin(p.h) * 3, z: p.z + Math.cos(p.h) * 3 } : { x: (Y.x0 + Y.x1) / 2, z: (Y.z0 + Y.z1) / 2 + 0.5 };
    C = { x: Math.max(Y.x0 + 2.4, Math.min(Y.x1 - 2.4, C.x)), z: Math.max(Y.z0 + 1.8, Math.min(Y.z1 - 1.8, C.z)) };
    const fly = add(butterflyMesh());
    const potAt = { x: C.x + 2.0, z: C.z + 0.25 };
    const pot = add(potMesh()); pot.position.set(potAt.x, ground(potAt.x, potAt.z), potAt.z);
    S.dog = { dog: z.dog, C, fly, pot, potAt, t: 0, sec, phase: 'chase', bark: 1, knock: null, flyAway: null };
    const dog = z.dog; dog.hold = false; dog.called = false; dog.onArrive = null; dog.decideAt = dog.t + 1e6;
    beat('dogButterfly', { x: C.x, y: 0.6, z: C.z }, [{ x: C.x - 2.6, y: 0.2, z: C.z - 1.8 }, { x: C.x + 2.6, y: 1.4, z: C.z + 1.8 }, { x: potAt.x, y: 0.3, z: potAt.z }, ...(near(C, 9) ? herPts() : [])], { her: near(C, 9) ? 2 : 0, dist: [6, 9], heights: [1.6, 2.4], hold: [Math.min(12, sec + 2), Math.max(14, sec + 3)], side: Math.atan2(p.x - C.x, p.z - C.z), sideK: 80 });
  }
  const flyAt = (C, t) => ({ x: C.x + Math.sin(t * 0.85) * 2.3, y: 0.75 + Math.sin(t * 2.6) * 0.3 + Math.sin(t * 7) * 0.06, z: C.z + Math.sin(t * 1.7) * 1.5 });
  function dogTick(dt) {
    const D = S.dog; if (!D) return;
    D.t += dt; const dog = D.dog; const f = D.fly;
    let q;
    if (!D.flyAway) q = flyAt(D.C, D.t);
    else { D.flyAway.t += dt; const u = D.flyAway.t; const a = D.flyAway.from; q = { x: a.x + u * 1.2, y: a.y + u * 1.4, z: a.z - u * 0.8 }; if (u > 3.5) { drop(f); D.fly = null; } }
    if (D.fly) {
      const prev = f.position.clone(); f.position.set(q.x, ground(q.x, q.z) + q.y, q.z);
      const dx = f.position.x - prev.x, dz = f.position.z - prev.z; if (Math.hypot(dx, dz) > 1e-4) f.rotation.y = Math.atan2(dx, dz);
      for (const w of f.userData.wings) w.p.rotation.z = w.s * Math.sin(D.t * 24) * 1.1;
    }
    if (D.phase === 'chase') { // zooming after it, a step behind
      const b = flyAt(D.C, D.t - 0.45);
      dog.points = [{ x: b.x, z: b.z }]; dog.state = 'run'; dog.runK = 2.7; dog.hold = false; dog.wag = 2; dog.decideAt = dog.t + 1e6; dog.lying = false; dog.chase = D.fly ? f.position : null; // (its eyes on it)
      if ((D.bark -= dt) <= 0) { D.bark = 2.5 + Math.random() * 2; sound('dog'); }
    }
    if (D.knock) { // the pot over, a puff of soil
      D.knock.t += dt; const u = ease(D.knock.t / 0.35);
      D.pot.rotation.set(0, 0, 0); D.pot.rotateOnWorldAxis(D.knock.axis, 1.45 * u);
      D.pot.position.set(D.potAt.x + D.knock.dir.x * 0.18 * u, ground(D.potAt.x, D.potAt.z), D.potAt.z + D.knock.dir.z * 0.18 * u);
    }
    if (D.phase === 'home' && !D.fly && D.t > D.endAt + 4) { if (D.pot) { fxPuffs(D.pot.position.x, D.pot.position.z, { count: 6, y: 0.2, color: 0xd9c3a0 }); drop(D.pot); } S.dog = null; }
  }
  function dogKnock() {
    const D = S.dog; if (!D || D.knock) return;
    // the dog runs into it now
    const dog = D.dog; const dir = new THREE.Vector3(D.potAt.x - dog.pos.x, 0, D.potAt.z - dog.pos.z).normalize();
    if (!Number.isFinite(dir.x)) dir.set(1, 0, 0);
    dog.object3d.position.set(D.potAt.x - dir.x * 0.5, dog.object3d.position.y, D.potAt.z - dir.z * 0.5);
    D.knock = { t: 0, dir, axis: new THREE.Vector3(dir.z, 0, -dir.x) };
    fxPuffs(D.potAt.x, D.potAt.z, { count: 10, y: 0.2, base: 0.05, spread: 0.5, color: 0x8a5a34, dur: 0.7, rise: 0.4 });
    sound('dog');
  }
  function dogEnd(now = false) {
    const D = S.dog; if (!D) return;
    const dog = D.dog; dog.chase = null;
    if (!now) {
      D.phase = 'home'; D.endAt = D.t; if (D.fly) D.flyAway = { t: 0, from: D.fly.position.clone() };
      dog.runK = null; dog.decideAt = dog.t; stage.event('pet_dog');
      return;
    }
    drop(D.fly); drop(D.pot); dog.runK = null; dog.decideAt = dog.t; if (dog.state === 'run') dog.state = 'walk';
    S.dog = null; beatOff('dogButterfly');
  }

  /* ── snowman: the stage's own (item 'snowman', states 0..3) ── */
  function snowmanItem() { return ((stage.data && stage.data.items) || []).find((i) => i.id === 'snowman'); }
  function snowStep(step, quiet = false) {
    const it = snowmanItem(); if (!it) return;
    const [x, z] = it.at; const was = S.snow;
    S.snow = step;
    stage.setState('snowmanMelt', 0); stage.setState('snowman', step);
    if (!quiet && step > was) {
      fxPuffs(x, z, { count: 12, y: 0.4 + step * 0.2, base: 0.1, spread: 0.6, color: 0xf8fbff, dur: 0.8, rise: 0.6 });
      fxSparks(x, 0.5 + step * 0.25, z, { count: 8, color: 0xffffff, speed: 1.6, up: 1.6, glow: 0.3 });
      beat('snowman', { x, y: 0.6, z }, [{ x, y: 0.05, z }, { x, y: 1.3, z }, ...herPts()], { her: 2, dist: [2.8, 4.2], heights: [1.1, 1.6], fov: 42, hold: [7, 9] });
    }
  }
  function snowEnd() {
    const it = snowmanItem(); S.snow = 0;
    if (it) { const [x, z] = it.at; fxPuffs(x, z, { count: 16, y: 0.5, base: 0.1, spread: 0.8, color: 0xf0f6ff, dur: 1.1, rise: 0.4 }); }
    stage.setState('snowman', 0);
  }

  /* ── fish_catch ── */
  const _p = new THREE.Vector3();
  function lineEnd(out) { // the rod's tip (props.js rod: the shaft ends at z 2.38), or her right hand
    const pr = nana.model && nana.model.props;
    for (const hand of ['Right', 'Left']) {
      if (!pr || pr.held[hand] !== 'rod') continue;
      const m = pr.cache.get(`rod:${hand}`); if (!m || m.visible === false) continue;
      m.updateWorldMatrix(true, false); const k = (m.userData.full || 1) / (m.scale.x || 1);
      const at = out.set(0, 0, 2.38 * SCALE * k).applyMatrix4(m.matrixWorld); at.y -= 0.22; return { at, rod: true }; // (reeled in: the fish hangs a short line under the rod's tip)
    }
    const b = nana.model && nana.model.bones && (nana.model.bones.RightHand || nana.model.bones.Head);
    if (b) { b.getWorldPosition(out); return { at: out, rod: false }; }
    return { at: out.set(nana.position.x, nana.position.y + 0.8, nana.position.z), rod: false };
  }
  function fishMesh(size) {
    const F = FISH[size] || FISH.tiny; const L = F.len; const g = new THREE.Group(); g.name = 'incidentFish';
    const inner = new THREE.Group(); g.add(inner); // (head up: hung by the mouth)
    inner.add(box(L * 0.3, L, L * 0.12, lam(F.body), 0, -L / 2, 0), box(L * 0.18, L * 0.7, L * 0.13, lam(0xf4f4f0), L * 0.07, -L * 0.45, 0));
    const tail = box(L * 0.42, L * 0.22, L * 0.06, lam(F.fin), 0, -L - L * 0.08, 0); inner.add(tail);
    inner.add(box(L * 0.14, L * 0.3, L * 0.05, lam(F.fin), -L * 0.17, -L * 0.5, 0));
    for (const s of [-1, 1]) inner.add(box(L * 0.06, L * 0.06, L * 0.02, lam(0x1a1a1a), L * 0.05, -L * 0.12, s * L * 0.07));
    g.userData = { tail, inner, L };
    if (size === 'big') g.scale.setScalar(1.1);
    return g;
  }
  function fishStart(size) {
    fishEnd(true);
    const f = add(fishMesh(size));
    const line = add(new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)), new THREE.LineBasicMaterial({ color: 0xffffff })));
    line.frustumCulled = false;
    S.fish = { f, line, size, t: 0, phase: 'hang', end: null };
    const e = lineEnd(_p).at.clone(); f.position.copy(e);
    fxSparks(e.x, e.y - 0.2, e.z, { count: 12, color: 0xbfe6ff, speed: 2, up: 2.2, glow: 0.3 });
    const p = her();
    beat('fishCatch', { x: (p.x + e.x) / 2, y: (p.y + 1 + e.y) / 2, z: (p.z + e.z) / 2 }, [{ x: e.x, y: e.y - 0.4, z: e.z }, { x: e.x, y: e.y + 0.1, z: e.z }, ...herPts()], { her: 2, dist: [2.4, 3.6], heights: [1.1, 1.5], fov: 42, hold: [9, 12], side: p.h, sideK: 70 });
  }
  function fishTick(dt) {
    const F = S.fish; if (!F) return;
    F.t += dt; const f = F.f; const { tail, inner } = f.userData;
    if (F.phase === 'hang') {
      // on a short line from the rod's tip, in front of her at chest height (the reel's rod points down: the fish where the
      // lens sees it), the line drawn
      const e = lineEnd(_p); const n = nana.position, h = nana.heading;
      const want = { x: n.x + Math.sin(h) * 0.5, y: n.y + (F.size === 'big' ? 0.95 : 1.05), z: n.z + Math.cos(h) * 0.5 };
      if (e.at.y - 0.05 > want.y) f.position.copy(e.at); else f.position.set(want.x + Math.sin(F.t * 2.2) * 0.04, want.y, want.z);
      const L = F.line.geometry.attributes.position; L.setXYZ(0, e.at.x, e.at.y + 0.22, e.at.z); L.setXYZ(1, f.position.x, f.position.y + 0.02, f.position.z); L.needsUpdate = true; F.line.visible = !!e.rod;
      inner.rotation.z = Math.sin(F.t * 11) * 0.35; inner.rotation.y = F.t * 1.6; tail.rotation.y = Math.sin(F.t * 18) * 0.6; // (wriggling, turning on the line)
      if (F.size === 'big' && F.end === 'keep') { inner.rotation.y = Math.atan2(Math.sin(nana.heading), Math.cos(nana.heading)) + Math.PI / 2; inner.rotation.z *= 0.4; }
    } else if (F.phase === 'leap') {
      const u = Math.min(1, F.t / 0.8); const a = F.from, b = F.to;
      f.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + Math.sin(Math.PI * u) * 0.9, a.z + (b.z - a.z) * u);
      inner.rotation.z = -Math.PI / 2 + Math.PI * u; tail.rotation.y = Math.sin(F.t * 20) * 0.5;
      if (u >= 1) { fxRing(b.x, b.z, { color: 0xbfe6ff, y: b.y + 0.05, to: 1.2 }); fxSparks(b.x, b.y + 0.1, b.z, { count: 14, color: 0xd6f0ff, speed: 2.2, up: 2.6 }); fishEnd(true); }
    } else if (F.phase === 'keep' && F.t > 3) { fxSparks(f.position.x, f.position.y, f.position.z, { count: 12, color: 0xffd23f, speed: 2, up: 2, glow: 0.6 }); fishEnd(true); }
  }
  function fishEnd(now = false, what = 'release') {
    const F = S.fish; if (!F) return;
    if (now) { drop(F.f); drop(F.line); S.fish = null; beatOff('fishCatch'); return; }
    if (what === 'keep') { F.end = 'keep'; F.phase = 'keep'; F.t = 0; F.line.visible = false; fxSparks(F.f.position.x, F.f.position.y, F.f.position.z, { count: 14, color: 0xffd23f, speed: 2.4, up: 2.4, glow: 0.6 }); return; }
    F.line.visible = false; const p = her(); const from = F.f.position.clone();
    const to = { x: p.x + Math.sin(p.h) * 2.4, z: p.z + Math.cos(p.h) * 2.4 };
    const y = Math.min(from.y - 0.4, ground(to.x, to.z));
    F.phase = 'leap'; F.t = 0; F.from = from; F.to = { ...to, y };
  }

  function run(raw, done) {
    const c = parseIncident(raw);
    if (!c.ok) return done(false, c.why);
    try {
      const { kind, phase } = c;
      if (kind === 'hens_escape') { if (phase === 'start') hensStart(c.n); else if (phase === 'step') hensStep(c.i); else hensEnd(false); }
      else if (kind === 'duck_parade') { if (phase === 'start') ducksStart(c.sec || 18); else ducksEnd(false); }
      else if (kind === 'cow_kick') { if (phase === 'start') cowStart(); else cowEnd(false); }
      else if (kind === 'cat_roof') { if (phase === 'start') catStart(); else if (phase === 'step') catLadder(); else catEnd(false); }
      else if (kind === 'dog_butterfly') { if (phase === 'start') dogStart(c.sec || 12); else if (phase === 'step') dogKnock(); else dogEnd(false); }
      else if (kind === 'snowman') { if (phase === 'end') snowEnd(); else snowStep(Math.max(1, c.step || 1), c.step === 3 && S.snow === 0); } // (step 3 at once: a page reload, the snowman as it stands)
      else if (kind === 'fish_catch') { if (phase === 'start') fishStart(c.size); else fishEnd(false, c.what || (c.size === 'big' ? 'keep' : 'release')); }
      console.info(`[incident] ${kind} ${phase}`);
      return done(true);
    } catch (e) {
      console.error('[incident]', e);
      return done(false, String(e.message || e));
    }
  }

  function tick(dt) {
    S.t += dt;
    hensTick(dt); ducksTick(dt); cowTick(dt); catTick(dt); dogTick(dt); fishTick(dt); beatTick();
    if (S.snow > 0 && stage.states && stage.states.snowmanMelt > 0) stage.setState('snowmanMelt', 0); // (it stands until the brain melts it)
  }

  return { ops: INCIDENT_OPS, run, tick, beat, lastBeat: () => S.lastBeat, state: () => ({ hens: !!S.hens, ducks: !!S.ducks, cow: !!S.cow, cat: S.cat ? S.cat.phase : null, dog: S.dog ? S.dog.phase : null, snow: S.snow, fish: S.fish ? S.fish.phase : null }) };
}
