// The weather of the home (stage.setWeather): rain (drops round the camera, rings on the pond and the puddles, drips
// off the eaves, a grey sky), snow (flakes, a thin white cover on the ground and the roofs that grows while it snows and
// melts after), wind (trees, flowers and crops sway, the laundry swings, drops and flakes slant, leaves blow off the
// trees). Everything moves to the new weather smoothly (~4 s for the sky and the fall, minutes for the cover).
//   const w = createWeather({ scene, built, data, rand });   w.set({ kind, intensity, wind });   w.update(dt, { focus })
//   w.shade(look)  darkens / greys a lookAt(hour) for the clouds (stage's applyLight)   w.state (numbers, for tests)
import * as THREE from 'three';
import { toonMaterial } from '../nana/model.js';
import { HOME_COLOURS } from './kinds.js';
import { makePuddle, makeRings, puddleMaterial, puddleOutline, toEdge } from './puddles.js';

const KINDS = ['clear', 'rain', 'snow'];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const GREY = new THREE.Color(0x9aa2aa);
const GREY_NIGHT = new THREE.Color(0x232a36);
const SNOW = new THREE.Color(0xf6f8fc);

export function createWeather({ scene, built, data, rand = Math.random, rainN = 1400, snowN = 900 }) {
  const h = data.house;
  const group = new THREE.Group(); group.name = 'weather'; scene.add(group);
  const fence = built.fences.find((f) => f.id === 'fence') || { x0: -20, z0: -20, x1: 20, z1: 20 };
  const roofOver = (x, z) => x > h.x0 - 0.7 && x < h.x1 + 0.7 && z > h.z0 - 0.7 && z < (h.porch ? h.porch.z1 + 0.3 : h.z1 + 0.7);
  const want = { kind: 'clear', intensity: 0, wind: 0.15 };
  // now: rain / snow (0..1, the share of a full fall), wind (0..1), cover (snow on the ground 0..1), wet (puddles 0..1)
  const now = { rain: 0, snow: 0, wind: 0.15, cover: 0, wet: 0, t: 0 };
  const dummy = new THREE.Object3D();

  // --- falling things: one instanced mesh each, spread round the focus (the camera or Nana), thicker near it (the
  // drops you see are the near ones: a wide shot sees the streaks before its lens, a close one the drops round her)
  const SPAN = 26; const TOP = 11;
  const NEAR = 1.6; // (none right at the lens: a streak there would cross the whole picture)
  const place = (P, o) => { const r = NEAR + (SPAN / 2 - NEAR) * Math.pow(rand(), 1.6); const a = rand() * 6.283; P[o] = Math.cos(a) * r; P[o + 2] = Math.sin(a) * r; };
  function fall(n, geo, mat, name) {
    const m = new THREE.InstancedMesh(geo, mat, n); m.name = name; m.frustumCulled = false; m.count = 0;
    const P = new Float32Array(n * 4); // x, y, z (off the focus), phase
    for (let i = 0; i < n; i += 1) { place(P, i * 4); P[i * 4 + 1] = rand() * TOP; P[i * 4 + 3] = rand() * 6.28; }
    group.add(m);
    return { m, P, n };
  }
  // (unlit: a streak reads on the grey sky and on dark walls; dimmed with the light of the hour in update)
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.55, depthWrite: false });
  const rain = fall(rainN, new THREE.BoxGeometry(0.022, 0.62, 0.022), rainMat, 'rain');
  const snowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const snow = fall(snowN, new THREE.BoxGeometry(0.075, 0.075, 0.075), snowMat, 'snow');
  // splashes where the near drops land (ground, porch steps): a small white burst for a fifth of a second
  const SPL = 160;
  const splashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.03, 0.1), rainMat, SPL); splashes.name = 'splashes'; splashes.frustumCulled = false; splashes.count = 0;
  const splP = Array.from({ length: SPL }, () => ({ x: 0, y: 0, z: 0, age: 1, live: false }));
  group.add(splashes);
  // drips off the eaves (front and back of the roof, the porch roof's edge)
  const eaves = [];
  const eaveY = h.wallH - 0.1;
  for (let x = h.x0 - 0.3; x <= h.x1 + 0.3; x += 0.55) { eaves.push([x, eaveY, h.z0 - 0.55]); if (!h.porch || x < h.porch.x0 || x > h.porch.x1) eaves.push([x, eaveY, h.z1 + 0.55]); }
  if (h.porch) for (let x = h.porch.x0 - 0.2; x <= h.porch.x1 + 0.2; x += 0.5) eaves.push([x, h.wallH - 0.45, h.porch.z1 + 0.45]);
  const drips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), rainMat, eaves.length); drips.name = 'drips'; drips.frustumCulled = false; drips.count = 0;
  const dripT = eaves.map(() => rand());
  group.add(drips);
  // water on the window panes: thin runs sliding down the outer glass of every window
  const panes = [];
  for (const w of h.windows || []) {
    const out = h.wallT / 2 + 0.012; const y0 = w.sill; const y1 = w.sill + w.h;
    const at = (u) => (w.wall === 'front' ? [w.at + u, h.z1 + out] : w.wall === 'back' ? [w.at + u, h.z0 - out] : w.wall === 'left' ? [h.x0 - out, w.at + u] : [h.x1 + out, w.at + u]);
    for (let k = 0; k < 4; k += 1) panes.push({ at, u: (rand() - 0.5) * (w.w - 0.2), y0, y1, t: rand(), sp: 0.15 + rand() * 0.2, side: w.wall });
  }
  const runs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.16, 0.014), rainMat, panes.length); runs.name = 'paneRuns'; runs.frustumCulled = false; runs.count = 0;
  group.add(runs);
  // rings on the water: the pond and the puddles (a round ring that widens and goes)
  const pond = data.items.find((it) => it.kind === 'pond');
  // (data.puddles: the layout's own places { x, z, w, d, y }: app/src/zoo-layout.js; else the stage's own home's)
  const puddleAt = data.puddles || [[-1.4, 3.4, 1.0, 0.6], [2.2, 4.6, 0.8, 0.5], [-6.4, 6.4, 1.1, 0.7], [5.0, 9.6, 0.9, 0.6], [-1.0, 11.6, 1.2, 0.5], [7.6, 2.2, 0.7, 0.5], [0.6, 7.4, 1.4, 0.8], [-4.4, 9.8, 0.9, 0.6]].map(([x, z, w, d]) => ({ x, z, w, d, y: 0.018 }));
  const puddleLook = puddleMaterial();
  const puddles = puddleAt.map((p) => { const m = makePuddle(p, puddleLook.material); group.add(m); return m; });
  // where a ring may start: the pond's middle, a puddle's inside (its rounded outline keeps to its box: 0.55 of it is always water)
  const waters = [...(pond ? [[pond.at[0], pond.at[1], (pond.w || 5) - 1.0, (pond.dd || 3.4) - 1.0, 0.045]] : []), ...puddleAt.map((p) => [p.x, p.z, p.w * 0.55, p.d * 0.55, (p.y ?? 0.018) + 0.006, puddleOutline(p.x, p.z, p.w, p.d)])];
  const RING_R = 0.42; // (a ring's full radius, m; on a puddle never past its edge)
  let grown = 0;
  const RINGS = 90;
  const rings = makeRings(RINGS);
  const ringP = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, z: 0, age: rand(), live: false }));
  group.add(rings);
  // the ground: wet (a darker grass, opaque, over the whole lawn: no edge) and snowed (white, lit like snow, not toon)
  const GRASS = new THREE.Color(HOME_COLOURS.grassDark); const WETG = GRASS.clone().multiplyScalar(0.72);
  const wetMat = new THREE.MeshToonMaterial({ color: GRASS.clone(), gradientMap: toonMaterial().gradientMap });
  const wetGround = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), wetMat);
  wetGround.rotation.x = -Math.PI / 2; wetGround.position.y = 0.004; wetGround.name = 'wetGround'; wetGround.receiveShadow = true; wetGround.visible = false;
  group.add(wetGround);
  const snowWhite = new THREE.MeshLambertMaterial({ color: 0xf6f8fc, emissive: 0x1a1e26 });
  // (the roof's snow copy lies 0.06 over the roof and the barge boards at the gable edges: pulled toward the camera in depth so the two never z-fight)
  snowWhite.polygonOffset = true; snowWhite.polygonOffsetFactor = -4; snowWhite.polygonOffsetUnits = -4;
  const coverMat = new THREE.MeshLambertMaterial({ color: 0xf6f8fc, emissive: 0x1a1e26 }); // (the ground's: its colour goes from grass to white)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), coverMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.007; ground.name = 'snowCover'; ground.receiveShadow = true; ground.visible = false;
  group.add(ground);
  // the snow on the roofs: the house's two slopes each one slab (not a copy of the roof's shingles: a copy has every one of
  // their faces again in the roof's own planes, and fought with them), 2 cm bigger than the deck, its foot inside the shingles
  { const h = built.house; const W = h.x1 - h.x0; const D = h.z1 - h.z0; const over = 0.5; const rise = h.ridge - h.wallH;
    const slope = Math.atan2(rise, D / 2); const len = Math.hypot(D / 2 + over, rise * (D / 2 + over) / (D / 2));
    for (const sgn of [1, -1]) {
      const g = new THREE.Group(); g.position.set((h.x0 + h.x1) / 2, h.wallH + rise - rise * ((D / 2 + over) / 2) / (D / 2), (h.z0 + h.z1) / 2 + sgn * (D / 2 + over) / 2); g.rotation.x = sgn * slope;
      const m = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * over + 0.04, 0.07, len + 0.04), snowWhite); m.name = 'snowRoof'; m.position.y = 0.175; m.receiveShadow = true;
      g.add(m); built.roof.add(g); // (in the roof's group: cut away with it)
    }
    const src = built.porchRoof.getObjectByName('porchRoof:mesh');
    if (src) { const m = new THREE.Mesh(src.geometry, snowWhite); m.name = 'snowRoof'; m.position.copy(src.position); m.position.y += 0.1; m.position.x += 0.011; m.position.z += 0.03; m.rotation.copy(src.rotation); m.scale.copy(src.scale); m.receiveShadow = true; built.porchRoof.add(m); }
  }
  // snow caps on what stands a little above the lawn: the beds, the stepping stones, the compost, the well's roof
  const caps = [];
  // (a cap grows from its foot, in the soil, and is never thinner than 2.4 cm: its top is clear of the crops' tops (the z-fight test))
  const cap = (it, w, d, y, rot = 0) => { const gc = new THREE.BoxGeometry(w, 0.035, d); gc.translate(0, 0.0175, 0); const m = new THREE.Mesh(gc, snowWhite); m.position.set(0, y - 0.0175, 0); m.rotation.y = rot; m.name = 'snowCap'; m.scale.y = 1.2; m.receiveShadow = true; m.visible = false; it.group.add(m); caps.push(m); };
  for (const it of Object.values(built.items)) {
    if (it.kind === 'vegBed') cap(it, 0.98, 1.96, 0.1925);
    else if (it.kind === 'flowerBed') cap(it, 2.2, 0.78, 0.1695);
    else if (it.kind === 'stepStone') cap(it, 0.62, 0.52, 0.06, 0.2);
    else if (it.kind === 'compost') cap(it, 1.1, 0.9, 0.38);
  }
  // the pond frozen under snow (the snow does not cover the water: ice does)
  const ice = pond ? new THREE.Mesh(new THREE.BoxGeometry((pond.w || 5) - 0.7, 0.02, (pond.dd || 3.4) - 0.7), new THREE.MeshLambertMaterial({ color: 0xd8e8f0, emissive: 0x141a20 })) : null;
  if (ice) { ice.position.set(pond.at[0], 0.04, pond.at[1]); ice.name = 'ice'; ice.visible = false; ice.receiveShadow = true; group.add(ice); }
  // wind: the trees (rock about their foot), the beds' plants and flowers, the laundry (swings about the line)
  const trees = Object.values(built.items).filter((it) => it.kind === 'fruitTree' || it.kind === 'bigTree' || it.kind === 'swing');
  const plants = Object.values(built.items).filter((it) => it.kind === 'vegBed' || it.kind === 'flowerBed');
  const laundry = built.parts.laundry ? built.parts.laundry.meshes : [];
  const lineY = 1.42;
  for (const m of laundry) { if (m.geometry) { m.geometry = m.geometry.clone(); m.geometry.translate(0, -lineY, 0); } m.position.y += lineY; }
  // leaves off the trees when it blows
  const LEAVES = 50;
  const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.01, 0.07), new THREE.MeshToonMaterial({ color: 0xffffff }), LEAVES); leaves.name = 'leaves'; leaves.frustumCulled = false; leaves.count = LEAVES;
  const leafCol = new THREE.Color(0x9cba4c);
  for (let i = 0; i < LEAVES; i += 1) leaves.setColorAt(i, leafCol); // (each leaf its colour: green, or the autumn's)
  const leafP = Array.from({ length: LEAVES }, () => ({ x: 0, y: -1, z: 0, vy: 0, spin: rand() * 6, t: 0, live: false }));
  group.add(leaves);
  const treeTops = data.items.filter((it) => it.kind === 'fruitTree' || it.kind === 'bigTree').map((it) => ({ x: it.at[0], z: it.at[1], top: it.kind === 'bigTree' ? 3.6 : 2.4 }));

  const state = {
    get kind() { return want.kind; }, get intensity() { return want.intensity; }, get windWant() { return want.wind; },
    get rain() { return now.rain; }, get snow() { return now.snow; }, get wind() { return now.wind; }, get cover() { return now.cover; }, get wet() { return now.wet; },
    get clouds() { return clamp01(Math.max(now.rain, now.snow * 0.8) * 1.1); },
  };

  // instant: there at once (sheets, tests); cover / wet: the snow on the ground and the puddles, set by hand (0..1)
  function set({ kind = want.kind, intensity, wind, instant = false, cover, wet } = {}) {
    if (!KINDS.includes(kind)) throw new Error(`setWeather: kind ${kind} (${KINDS.join(', ')})`);
    want.kind = kind;
    want.intensity = clamp01(intensity == null ? (kind === 'clear' ? 0 : 0.7) : intensity);
    if (wind != null) want.wind = clamp01(wind);
    if (cover != null) now.cover = clamp01(cover);
    if (wet != null) now.wet = clamp01(wet);
    if (instant) {
      now.rain = kind === 'rain' ? want.intensity : 0; now.snow = kind === 'snow' ? want.intensity : 0; now.wind = want.wind;
      now.cover = kind === 'snow' ? Math.max(now.cover, 0.8 * want.intensity) : now.cover; now.wet = kind === 'rain' ? Math.max(now.wet, want.intensity) : now.wet;
      for (const f of [rain, snow]) for (let i = 0; i < f.n; i += 1) f.P[i * 4 + 1] = rand() * TOP; // (already falling, top to bottom)
    }
  }
  // the clouds on the day's light: a greyer, darker sky and less sun
  function shade(d) {
    const c = state.clouds;
    if (c <= 0.001) return d;
    const dark = (d.hemiI < 0.45);
    d.sky.lerp(dark ? GREY_NIGHT : GREY, c * 0.75);
    d.sun.lerp(new THREE.Color(0xd8dde4), c * 0.6);
    d.sunI *= 1 - c * 0.6; d.hemiI *= 1 - c * 0.18;
    d.hemiSky.lerp(new THREE.Color(0xc4ccd6), c * 0.5);
    return d;
  }

  const focus = new THREE.Vector3();
  function moveFall(f, k, dt, speed, wx, wz, wobble, inside) {
    const want = Math.round(f.n * k);
    f.m.count = want;
    for (let i = 0; i < want; i += 1) {
      const P = f.P; const o = i * 4;
      P[o + 1] -= speed * dt;
      P[o] += wx * dt + (wobble ? Math.sin(now.t * 1.3 + P[o + 3]) * wobble * dt : 0);
      P[o + 2] += wz * dt + (wobble ? Math.cos(now.t * 1.1 + P[o + 3]) * wobble * dt : 0);
      let wx0 = focus.x + P[o]; let wz0 = focus.z + P[o + 2];
      // landed, gone round the span, or under a roof: again from the top, somewhere round the focus
      if (P[o + 1] < 0 || Math.abs(P[o]) > SPAN / 2 || Math.abs(P[o + 2]) > SPAN / 2 || (inside(wx0, wz0) && P[o + 1] < h.ridge + 0.5)) {
        if (P[o + 1] < 0 && f === rain) splash(wx0, wz0);
        for (let k2 = 0; k2 < 6; k2 += 1) { place(P, o); wx0 = focus.x + P[o]; wz0 = focus.z + P[o + 2]; if (!inside(wx0, wz0)) break; }
        P[o + 1] = TOP * (0.6 + rand() * 0.4);
      }
      dummy.position.set(wx0, P[o + 1], wz0);
      dummy.rotation.set(f === rain ? wz * 0.035 : 0, 0, f === rain ? -wx * 0.035 : 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      f.m.setMatrixAt(i, dummy.matrix);
    }
    f.m.instanceMatrix.needsUpdate = true;
  }
  /** A ring at (x, z); on a puddle (its outline, its middle) only on the water there is now, up to its edge. */
  function ring(x, y, z, line, cx, cz) {
    const size = line ? Math.min(RING_R, toEdge(line, x - cx, z - cz)) * grown : RING_R;
    if (size < 0.07) return;
    const r = ringP.find((q) => !q.live); if (!r) return;
    Object.assign(r, { x: line ? cx + (x - cx) * grown : x, y, z: line ? cz + (z - cz) * grown : z, size, age: 0, live: true });
  }
  function splash(x, z) {
    for (const [cx, cz, w, d, y, line] of waters) {
      if (Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2) {
        if (rand() < 0.5) ring(x, y, z, line, cx, cz);
        return;
      }
    }
    if (Math.hypot(x - focus.x, z - focus.z) > 9 || rand() < 0.4) return; // (a splash far off is too small to see)
    const sp = splP.find((q) => !q.live); if (sp) Object.assign(sp, { x, y: 0.02, z, age: 0, live: true });
  }

  function update(dt, { focus: at = null, light = 0.69, fall = 0, leafTones = null } = {}) {
    now.t += dt;
    if (at) focus.set(at.x, 0, at.z);
    // the streaks and the flakes take the light of the hour (unlit, they would shine at night)
    const lit = 0.3 + 0.7 * clamp01((light - 0.3) / 0.42);
    rings.material.uniforms.uColour.value.setRGB(0.92 * lit, 0.95 * lit, 0.98 * lit); rainMat.color.setRGB(0.87 * lit, 0.91 * lit, 0.95 * lit); snowMat.color.setRGB(lit, lit, lit * 1.02);
    // towards the wanted weather (about 4 s)
    const k = 1 - Math.exp(-dt / 4);
    now.rain += ((want.kind === 'rain' ? want.intensity : 0) - now.rain) * k;
    now.snow += ((want.kind === 'snow' ? want.intensity : 0) - now.snow) * k;
    now.wind += (want.wind - now.wind) * k;
    now.cover = clamp01(now.cover + (now.snow > 0.05 ? dt * now.snow / 90 : -dt / (now.rain > 0.1 ? 60 : 240)));
    now.wet = clamp01(now.wet + (now.rain > 0.05 ? dt * now.rain / 40 : -dt / 300));
    const wx = now.wind * 3.2; const wz = now.wind * 1.2; // the wind blows from the hills (−x) towards the pond
    moveFall(rain, now.rain, dt, 9, wx, wz, 0, roofOver);
    moveFall(snow, now.snow, dt, 0.9, wx * 0.5, wz * 0.5, 0.5, roofOver);
    rain.m.visible = now.rain > 0.005; snow.m.visible = now.snow > 0.005;
    // drips: one drop now and then off each eave while wet
    drips.count = now.rain > 0.08 || now.wet > 0.3 ? eaves.length : 0;
    for (let i = 0; i < drips.count; i += 1) {
      dripT[i] += dt * (0.6 + now.rain * 1.4);
      const u = dripT[i] % 1; const [x, y, z] = eaves[i];
      dummy.position.set(x, y - u * u * (y - 0.05), z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(u < 0.02 ? 0.01 : 1); dummy.updateMatrix();
      drips.setMatrixAt(i, dummy.matrix);
    }
    drips.instanceMatrix.needsUpdate = true;
    // rings: a few on the water every second while it rains (more where it falls), each widening for 0.8 s
    if (now.rain > 0.05) for (let n = 0; n < Math.round(now.rain * 70 * dt + rand() * now.rain); n += 1) {
      const [cx, cz, w, d, y, line] = waters[Math.floor(rand() * waters.length)] || [];
      if (cx == null) break;
      ring(cx + (rand() - 0.5) * w, y, cz + (rand() - 0.5) * d, line, cx, cz);
    }
    let nR = 0;
    const { aRing, aAge } = rings.geometry.attributes;
    for (const r of ringP) {
      if (!r.live) continue;
      r.age += dt / 0.9; if (r.age >= 1) { r.live = false; continue; }
      aRing.setXYZW(nR, r.x, r.y, r.z, r.size); aAge.setX(nR, r.age); nR += 1;
    }
    rings.geometry.instanceCount = nR; aRing.needsUpdate = true; aAge.needsUpdate = true;
    // the ground: darker when wet, puddles that grow; under snow white (grass to white as it settles), caps, ice, roofs
    const wet = now.cover > 0.05 ? 0 : now.wet;
    wetGround.visible = wet > 0.02;
    wetMat.color.copy(GRASS).lerp(WETG, clamp01(wet * 1.4));
    grown = wet <= 0.15 ? 0 : 0.35 + 0.65 * clamp01((wet - 0.15) / 0.5);
    for (const o of puddles) { o.visible = wet > 0.15; o.scale.set(grown || 1, 1, grown || 1); }
    puddleLook.wet(clamp01((wet - 0.15) / 0.12)); puddleLook.time(now.t % 1000);
    ground.visible = now.cover > 0.04;
    coverMat.color.copy(GRASS).lerp(SNOW, clamp01(now.cover * 1.6)); coverMat.emissive.setRGB(0.1, 0.12, 0.15).multiplyScalar(clamp01(now.cover * 1.6));
    for (const c of caps) { c.visible = now.cover > 0.3; c.scale.y = clamp01((now.cover - 0.3) / 0.4) * 0.5 + 0.7; }
    if (ice) ice.visible = now.cover > 0.25;
    const roofSnow = now.cover > 0.25;
    built.roof.traverse((o) => { if (o.name === 'snowRoof') o.visible = roofSnow; });
    built.porchRoof.traverse((o) => { if (o.name === 'snowRoof') o.visible = roofSnow; });
    // splashes widen and go in a fifth of a second; runs slide down the panes while wet
    let nS = 0;
    for (const sp of splP) {
      if (!sp.live) continue;
      sp.age += dt / 0.22; if (sp.age >= 1) { sp.live = false; continue; }
      const k = 0.4 + sp.age * 1.4;
      dummy.position.set(sp.x, sp.y + sp.age * 0.05, sp.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(k, 1 - sp.age * 0.8, k); dummy.updateMatrix();
      splashes.setMatrixAt(nS++, dummy.matrix);
    }
    splashes.count = nS; splashes.instanceMatrix.needsUpdate = true;
    runs.count = now.rain > 0.08 || now.wet > 0.4 ? panes.length : 0;
    for (let i = 0; i < runs.count; i += 1) {
      const pn = panes[i]; pn.t += dt * pn.sp * (0.5 + now.rain);
      const u = pn.t % 1; const [x, z] = pn.at(pn.u + Math.sin(pn.t * 3) * 0.01);
      dummy.position.set(x, pn.y1 - 0.08 - u * (pn.y1 - pn.y0 - 0.16), z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 0.6 + u, 1); dummy.updateMatrix();
      runs.setMatrixAt(i, dummy.matrix);
    }
    runs.instanceMatrix.needsUpdate = true;
    // wind on the trees, the plants, the laundry (gusts: two slow waves)
    const gust = now.wind * (0.6 + 0.4 * Math.sin(now.t * 0.37) * Math.sin(now.t * 0.23 + 1));
    for (const [i, it] of trees.entries()) { const ph = now.t * 1.7 + i * 1.3; it.group.rotation.z = Math.sin(ph) * 0.035 * gust; it.group.rotation.x = Math.sin(ph * 0.8) * 0.02 * gust; }
    for (const [i, it] of plants.entries()) for (const m of it.group.children) if (m.name.startsWith('crop:')) { m.rotation.z = Math.sin(now.t * 2.6 + i) * 0.025 * gust; }
    for (const m of laundry) m.rotation.z = Math.sin(now.t * 2.2) * 0.35 * gust + 0.25 * gust; // (about the line, which runs along z)
    // leaves: off a tree top now and then while it blows, drifting down with the wind; in autumn (fall, stage-season)
    // they come down without wind too, in the season's colours
    let recoloured = false;
    for (const [li, l] of leafP.entries()) {
      if (!l.live) {
        if (((gust > 0.25 && rand() < dt * gust * 0.8) || (fall > 0.02 && rand() < dt * fall * 0.06)) && treeTops.length) {
          const t = treeTops[Math.floor(rand() * treeTops.length)];
          Object.assign(l, { x: t.x + (rand() - 0.5) * 1.6, y: t.top, z: t.z + (rand() - 0.5) * 1.6, vy: 0.5 + rand() * 0.4, t: 0, live: true });
          leaves.setColorAt(li, leafCol.setHex(leafTones && leafTones.length ? leafTones[Math.floor(rand() * leafTones.length)] : 0x9cba4c)); recoloured = true;
        }
      } else {
        l.t += dt;
        l.x += (wx * 0.6 + Math.sin(l.t * 3 + l.spin) * 0.4) * dt; l.z += (wz * 0.6 + Math.cos(l.t * 2.3 + l.spin) * 0.3) * dt;
        l.y -= l.vy * dt;
        if (l.y < 0.01) { l.y = 0.01; if (l.t > 12) l.live = false; } // (on the grass a while, then gone)
      }
      dummy.position.set(l.x, l.live ? l.y : -5, l.z);
      dummy.rotation.set(Math.sin(l.t * 4 + l.spin) * 0.8, l.spin + l.t, Math.cos(l.t * 3) * 0.6); dummy.scale.setScalar(1); dummy.updateMatrix();
      leaves.setMatrixAt(li, dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    if (recoloured && leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }

  // the lawn's colour under the wet and the snow layers follows the season's grass (stage-season)
  function setGrass(c) { GRASS.set(c); WETG.copy(GRASS).multiplyScalar(0.72); }
  /** The sky the puddles hold (the live's: app/src/zoo-world.js; the stage's own sky else). */
  const tintPuddles = (c) => puddleLook.tint(c);
  return { group, set, update, tintPuddles, shade, state, setGrass, wind: () => now.wind };
}
