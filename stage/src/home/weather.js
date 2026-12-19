// The weather of the home (stage.setWeather): rain (drops round the camera, rings on the pond and the puddles, drips
// off the eaves, a grey sky), snow (flakes, a thin white cover on the ground and the roofs that grows while it snows and
// melts after), wind (trees, flowers and crops sway, the laundry swings, drops and flakes slant, leaves blow off the
// trees). Everything moves to the new weather smoothly (~4 s for the sky and the fall, minutes for the cover).
//   const w = createWeather({ scene, built, data, rand });   w.set({ kind, intensity, wind });   w.update(dt, { focus })
//   w.shade(look)  darkens / greys a lookAt(hour) for the clouds (stage's applyLight)   w.state (numbers, for tests)
import * as THREE from 'three';

const KINDS = ['clear', 'rain', 'snow'];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const GREY = new THREE.Color(0x9aa2aa);
const GREY_NIGHT = new THREE.Color(0x232a36);

export function createWeather({ scene, built, data, rand = Math.random, rainN = 1400, snowN = 900 }) {
  const h = data.house;
  const group = new THREE.Group(); group.name = 'weather'; scene.add(group);
  const fence = built.fences.find((f) => f.id === 'fence') || { x0: -20, z0: -20, x1: 20, z1: 20 };
  const roofOver = (x, z) => x > h.x0 - 0.7 && x < h.x1 + 0.7 && z > h.z0 - 0.7 && z < (h.porch ? h.porch.z1 + 0.3 : h.z1 + 0.7);
  const want = { kind: 'clear', intensity: 0, wind: 0.15 };
  // now: rain / snow (0..1, the share of a full fall), wind (0..1), cover (snow on the ground 0..1), wet (puddles 0..1)
  const now = { rain: 0, snow: 0, wind: 0.15, cover: 0, wet: 0, t: 0 };
  const dummy = new THREE.Object3D();

  // --- falling things: one instanced mesh each, spread round the focus (the camera or Nana)
  const SPAN = 26; const TOP = 11;
  function fall(n, geo, mat, name) {
    const m = new THREE.InstancedMesh(geo, mat, n); m.name = name; m.frustumCulled = false; m.count = 0;
    const P = new Float32Array(n * 4); // x, y, z, phase
    for (let i = 0; i < n; i += 1) { P[i * 4] = (rand() - 0.5) * SPAN; P[i * 4 + 1] = rand() * TOP; P[i * 4 + 2] = (rand() - 0.5) * SPAN; P[i * 4 + 3] = rand() * 6.28; }
    group.add(m);
    return { m, P, n };
  }
  const rain = fall(rainN, new THREE.BoxGeometry(0.012, 0.26, 0.012), new THREE.MeshToonMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.55 }), 'rain');
  const snow = fall(snowN, new THREE.BoxGeometry(0.045, 0.045, 0.045), new THREE.MeshToonMaterial({ color: 0xffffff }), 'snow');
  // drips off the eaves (front and back of the roof, the porch roof's edge)
  const eaves = [];
  const eaveY = h.wallH - 0.1;
  for (let x = h.x0 - 0.3; x <= h.x1 + 0.3; x += 0.55) { eaves.push([x, eaveY, h.z0 - 0.55]); if (!h.porch || x < h.porch.x0 || x > h.porch.x1) eaves.push([x, eaveY, h.z1 + 0.55]); }
  if (h.porch) for (let x = h.porch.x0 - 0.2; x <= h.porch.x1 + 0.2; x += 0.5) eaves.push([x, h.wallH - 0.45, h.porch.z1 + 0.45]);
  const drips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.07, 0.025), rain.m.material, eaves.length); drips.name = 'drips'; drips.frustumCulled = false; drips.count = 0;
  const dripT = eaves.map(() => rand());
  group.add(drips);
  // rings on the water: the pond and the puddles (a flat square that widens and goes)
  const pond = data.items.find((it) => it.kind === 'pond');
  const puddleAt = [[-1.4, 3.4, 1.0, 0.6], [2.2, 4.6, 0.8, 0.5], [-6.4, 6.4, 1.1, 0.7], [5.0, 9.6, 0.9, 0.6], [-1.0, 11.6, 1.2, 0.5], [7.6, 2.2, 0.7, 0.5]];
  const puddleMat = new THREE.MeshToonMaterial({ color: 0x6c7a86, transparent: true, opacity: 0 });
  for (const [x, z, w, d] of puddleAt) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), puddleMat); p.position.set(x, 0.008, z); p.name = 'puddle'; p.receiveShadow = true; group.add(p); }
  const waters = [...(pond ? [[pond.at[0], pond.at[1], (pond.w || 5) - 1.0, (pond.dd || 3.4) - 1.0, 0.06]] : []), ...puddleAt.map(([x, z, w, d]) => [x, z, w * 0.8, d * 0.8, 0.016])];
  const RINGS = 60;
  const rings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.006, 1), new THREE.MeshToonMaterial({ color: 0xe8f0f8, transparent: true, opacity: 0.5 }), RINGS); rings.name = 'ripples'; rings.frustumCulled = false; rings.count = 0;
  const ringP = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, z: 0, age: rand(), live: false }));
  group.add(rings);
  // snow cover: the yard (a sheet over the grass) and the roofs (their slopes again, white, a hair higher)
  const coverMat = new THREE.MeshToonMaterial({ color: 0xf4f6fa, transparent: true, opacity: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(fence.x1 - fence.x0 + 6, fence.z1 - fence.z0 + 6), coverMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set((fence.x0 + fence.x1) / 2, 0.004, (fence.z0 + fence.z1) / 2); ground.name = 'snowCover'; ground.receiveShadow = true;
  group.add(ground);
  for (const [grp, mname] of [[built.roof, 'roof:mesh'], [built.porchRoof, 'porchRoof:mesh']]) {
    const src = grp.getObjectByName(mname);
    if (!src) continue;
    const m = new THREE.Mesh(src.geometry, coverMat); m.name = 'snowRoof'; m.position.copy(src.position); m.position.y += 0.035; m.rotation.copy(src.rotation); m.scale.copy(src.scale);
    grp.add(m); // (in the roof's group: cut away with it)
  }
  // wind: the trees (rock about their foot), the beds' plants and flowers, the laundry (swings about the line)
  const trees = Object.values(built.items).filter((it) => it.kind === 'fruitTree' || it.kind === 'bigTree' || it.kind === 'swing');
  const plants = Object.values(built.items).filter((it) => it.kind === 'vegBed' || it.kind === 'flowerBed');
  const laundry = built.parts.laundry ? built.parts.laundry.meshes : [];
  const lineY = 1.42;
  for (const m of laundry) { if (m.geometry) { m.geometry = m.geometry.clone(); m.geometry.translate(0, -lineY, 0); } m.position.y += lineY; }
  // leaves off the trees when it blows
  const LEAVES = 50;
  const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.01, 0.07), new THREE.MeshToonMaterial({ color: 0x9cba4c }), LEAVES); leaves.name = 'leaves'; leaves.frustumCulled = false; leaves.count = LEAVES;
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
        if (P[o + 1] < 0 && f === rain && rand() < 0.25) splash(wx0, wz0);
        for (let k2 = 0; k2 < 6; k2 += 1) { P[o] = (rand() - 0.5) * SPAN; P[o + 2] = (rand() - 0.5) * SPAN; wx0 = focus.x + P[o]; wz0 = focus.z + P[o + 2]; if (!inside(wx0, wz0)) break; }
        P[o + 1] = TOP * (0.6 + rand() * 0.4);
      }
      dummy.position.set(wx0, P[o + 1], wz0);
      dummy.rotation.set(wz * 0.06, 0, -wx * 0.06);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      f.m.setMatrixAt(i, dummy.matrix);
    }
    f.m.instanceMatrix.needsUpdate = true;
  }
  function splash(x, z) {
    for (const [cx, cz, w, d, y] of waters) {
      if (Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2) {
        const r = ringP.find((q) => !q.live); if (!r) return;
        Object.assign(r, { x, y, z, age: 0, live: true }); return;
      }
    }
  }

  function update(dt, { focus: at = null } = {}) {
    now.t += dt;
    if (at) focus.set(at.x, 0, at.z);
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
    if (now.rain > 0.05) for (let n = 0; n < Math.round(now.rain * 40 * dt + rand() * now.rain); n += 1) {
      const [cx, cz, w, d, y] = waters[Math.floor(rand() * waters.length)] || [];
      if (cx == null) break;
      const r = ringP.find((q) => !q.live); if (!r) break;
      Object.assign(r, { x: cx + (rand() - 0.5) * w, z: cz + (rand() - 0.5) * d, y, age: 0, live: true });
    }
    let nR = 0;
    for (const r of ringP) {
      if (!r.live) continue;
      r.age += dt / 0.8; if (r.age >= 1) { r.live = false; continue; }
      const s = 0.04 + r.age * 0.3;
      dummy.position.set(r.x, r.y, r.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(s, 1, s); dummy.updateMatrix();
      rings.setMatrixAt(nR++, dummy.matrix);
    }
    rings.count = nR; rings.instanceMatrix.needsUpdate = true;
    puddleMat.opacity = now.wet * 0.75;
    coverMat.opacity = now.cover * 0.92;
    for (const o of group.children) if (o.name === 'puddle') o.visible = now.wet > 0.02;
    ground.visible = now.cover > 0.01;
    built.roof.traverse((o) => { if (o.name === 'snowRoof') o.visible = now.cover > 0.01; });
    built.porchRoof.traverse((o) => { if (o.name === 'snowRoof') o.visible = now.cover > 0.01; });
    // wind on the trees, the plants, the laundry (gusts: two slow waves)
    const gust = now.wind * (0.6 + 0.4 * Math.sin(now.t * 0.37) * Math.sin(now.t * 0.23 + 1));
    for (const [i, it] of trees.entries()) { const ph = now.t * 1.7 + i * 1.3; it.group.rotation.z = Math.sin(ph) * 0.035 * gust; it.group.rotation.x = Math.sin(ph * 0.8) * 0.02 * gust; }
    for (const [i, it] of plants.entries()) for (const m of it.group.children) if (m.name.startsWith('crop:')) { m.rotation.z = Math.sin(now.t * 2.6 + i) * 0.025 * gust; }
    for (const m of laundry) m.rotation.z = Math.sin(now.t * 2.2) * 0.35 * gust + 0.25 * gust; // (about the line, which runs along z)
    // leaves: off a tree top now and then while it blows, drifting down with the wind
    for (const [li, l] of leafP.entries()) {
      if (!l.live) {
        if (gust > 0.25 && rand() < dt * gust * 0.8 && treeTops.length) {
          const t = treeTops[Math.floor(rand() * treeTops.length)];
          Object.assign(l, { x: t.x + (rand() - 0.5) * 1.6, y: t.top, z: t.z + (rand() - 0.5) * 1.6, vy: 0.5 + rand() * 0.4, t: 0, live: true });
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
  }

  return { group, set, update, shade, state, wind: () => now.wind };
}
