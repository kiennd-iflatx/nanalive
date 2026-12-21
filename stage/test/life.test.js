// stage-life: the weather (rain, snow, wind), the yard's animals (hens home at dusk, the cat by her, the dog on the
// porch, the answers to her acts), the small life (smoke, fireflies, butterflies).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/index.js';

const seeded = (n) => { let seed = n; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };
const make = (o = {}) => createStage(null, { library: false, rand: seeded(7), ...o });
const run = (s, sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) s.update(1 / 30); };
// (with the promise chains of her acts let through every few frames, as a page's frames do)
const live = async (s, sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { s.update(1 / 30); if (i % 3 === 0) await new Promise((r) => setImmediate(r)); } };

test('rain comes in smoothly, greys the sky, falls outside the roofs, rings the pond and the puddles', async () => {
  const s = await make({ timeOfDay: 11 });
  run(s, 1);
  const sunClear = s.scene.children.find((o) => o.isDirectionalLight).intensity;
  assert.throws(() => s.setWeather({ kind: 'hail' }));
  s.setWeather({ kind: 'rain', intensity: 0.8, wind: 0.3 });
  run(s, 1);
  assert.ok(s.weather.rain > 0.1 && s.weather.rain < 0.4, `not at once (${s.weather.rain.toFixed(2)})`);
  run(s, 20);
  assert.ok(Math.abs(s.weather.rain - 0.8) < 0.02);
  assert.ok(s.scene.children.find((o) => o.isDirectionalLight).intensity < sunClear * 0.7, 'less sun under the clouds');
  const rain = s.scene.getObjectByName('rain');
  assert.ok(rain.count > 900);
  const h = s.data.house; const m = new rain.matrix.constructor(); const p = s.nana.position.clone();
  let under = 0;
  for (let i = 0; i < rain.count; i += 1) { rain.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (p.x > h.x0 && p.x < h.x1 && p.z > h.z0 && p.z < h.z1 && p.y < h.wallH) under += 1; }
  assert.equal(under, 0, 'no rain inside the house');
  assert.ok(s.scene.getObjectByName('ripples').geometry.instanceCount > 0, 'rings on the water');
  assert.ok(s.weather.wet > 0.3, 'puddles');
  assert.ok(s.scene.getObjectByName('drips').count > 0, 'drips off the eaves');
  assert.ok(s.scene.getObjectByName('paneRuns').count > 0, 'water running down the panes');
  assert.ok(s.scene.getObjectByName('wetGround').visible, 'the lawn darker');
  let splashed = 0; for (let i = 0; i < 30; i += 1) { s.update(1 / 30); splashed = Math.max(splashed, s.scene.getObjectByName('splashes').count); }
  assert.ok(splashed > 0, 'splashes on the ground');
  assert.ok(s.scene.getObjectsByProperty('name', 'puddle').every((p) => p.visible));
  s.setWeather({ kind: 'clear' }); run(s, 25);
  assert.ok(s.weather.rain < 0.01 && s.scene.getObjectByName('rain').visible === false);
});

test('snow: flakes, a white cover that grows while it snows and melts after; instant for the sheets', async () => {
  const s = await make({ timeOfDay: 10 });
  s.setWeather({ kind: 'snow', intensity: 1 });
  run(s, 30);
  const c1 = s.weather.cover;
  run(s, 30);
  assert.ok(s.weather.cover > c1 && s.weather.cover > 0.2, `cover grows (${c1.toFixed(2)} -> ${s.weather.cover.toFixed(2)})`);
  assert.ok(s.scene.getObjectByName('snow').count > 500);
  assert.equal(s.scene.getObjectByName('snowCover').visible, true);
  assert.ok(s.home.roof.getObjectByName('snowRoof').visible, 'on the roof too');
  assert.ok(s.scene.getObjectByName('ice').visible, 'the pond frozen');
  assert.ok(s.scene.getObjectsByProperty('name', 'snowCap').every((c) => c.visible), 'the beds and the stones white');
  const c = s.scene.getObjectByName('snowCover').material.color; assert.ok(c.r > 0.85 && c.g > 0.85 && c.b > 0.85, 'the lawn white');
  assert.equal(s.home.roof.getObjectByName('snowRoof').material.type, 'MeshLambertMaterial', 'white roof, not toon grey');
  s.setWeather({ kind: 'clear' }); const c2 = s.weather.cover; run(s, 40);
  assert.ok(s.weather.cover < c2, 'melts');
  s.setWeather({ kind: 'snow', intensity: 0.8, instant: true });
  assert.equal(s.weather.snow, 0.8); assert.ok(s.weather.cover >= 0.6);
});

test('wind sways the trees, the plants and the laundry; leaves blow off', async () => {
  const s = await make();
  s.setState('laundry', 1);
  s.setWeather({ kind: 'clear', wind: 1, instant: true });
  let maxTree = 0; let maxCloth = 0;
  for (let i = 0; i < 300; i += 1) { s.update(1 / 30); maxTree = Math.max(maxTree, Math.abs(s.home.items.tree_1.group.rotation.z)); maxCloth = Math.max(maxCloth, Math.abs(s.home.parts.laundry.meshes[1].rotation.z)); }
  assert.ok(maxTree > 0.01, `tree ${maxTree}`); assert.ok(maxCloth > 0.1, `laundry ${maxCloth}`);
  const leaves = s.scene.getObjectByName('leaves'); const m = new leaves.matrix.constructor(); const p = s.nana.position.clone();
  let up = 0; for (let i = 0; i < leaves.count; i += 1) { leaves.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (p.y > 0) up += 1; }
  assert.ok(up > 0, 'leaves in the air');
});

test('smoke while she cooks; fireflies at night, butterflies by day, neither in the rain', async () => {
  const s = await make({ timeOfDay: 11 });
  run(s, 12);
  assert.ok(s.life.state.smoke < 0.05); assert.ok(s.life.state.butterflies > 0.8); assert.ok(s.life.state.fireflies < 0.05);
  s.setState('steam', 1); run(s, 8);
  assert.ok(s.life.state.smoke > 0.8);
  assert.ok(s.scene.getObjectsByProperty('name', 'smoke').some((m) => m.visible && m.material.opacity > 0.1));
  s.setTimeOfDay(22, { instant: true }); run(s, 10);
  assert.ok(s.life.state.fireflies > 0.8 && s.life.state.butterflies < 0.05);
  s.setWeather({ kind: 'rain', intensity: 0.7, instant: true }); run(s, 10);
  assert.ok(s.life.state.fireflies < 0.1);
});

test('hens go into the coop at dusk and come out in the morning; feeding brings them running', async () => {
  const s = await make({ timeOfDay: 12 });
  const hens = s.animals.hens;
  run(s, 3);
  const food = { x: 9, z: 6 };
  const d = () => hens.reduce((a, h) => a + Math.hypot(h.pos.x - food.x, h.pos.z - food.z), 0);
  const d0 = d();
  assert.equal(s.event('feed_hens', { point: food }), true);
  run(s, 4);
  assert.ok(d() < d0 * 0.7, `closer (${d0.toFixed(1)} -> ${d().toFixed(1)})`);
  s.setTimeOfDay(20, { instant: true }); run(s, 40);
  assert.equal(hens.filter((h) => h.roost).length, hens.length, 'all in');
  assert.ok(hens.every((h) => !h.object3d.visible));
  s.setTimeOfDay(8, { instant: true }); run(s, 30);
  assert.ok(hens.filter((h) => !h.roost && h.object3d.visible).length >= 4, 'out again');
});

test('the cat comes to her side when she stays put and lies down while she sits; the dog wags and comes when called', async () => {
  const s = await make({ timeOfDay: 15 });
  const n = s.nana; const a = s.spots.armchair;
  n.position.set(a.x, a.y, a.z); n.heading = a.facing; n.atSpot = 'armchair'; n.actor.act('life_read');
  await live(s, 70);
  assert.match(n.motion, /sit/);
  const cat = s.animals.cat;
  const dc = Math.hypot(cat.pos.x - n.position.x, cat.pos.z - n.position.z);
  assert.ok(dc > 0.3 && dc < 1.6, `by her (${dc.toFixed(2)} m)`);
  assert.ok(cat.lie > 0.8, 'lying');
  let licked = false; for (let i = 0; i < 900; i += 1) { s.update(1 / 30); if (cat.lick > 0) licked = true; }
  assert.ok(licked, 'licks its fur');
  // the dog: called, it comes and wags
  n.position.set(0, 0, 6); n.atSpot = null; n.actor.act('home_look');
  assert.equal(s.event('call_dog'), true);
  run(s, 20);
  const dog = s.animals.dog;
  assert.ok(Math.hypot(dog.pos.x - n.position.x, dog.pos.z - n.position.z) < 1.6, 'came to her');
  assert.ok(dog.wag > 0, 'wags');
  assert.equal(s.event('nothing'), false);
});

test('her act life_feed_hens alone sends the hens running (no call needed); the dog lies on the porch', async () => {
  const s = await make({ timeOfDay: 9 });
  const f = s.spots.feedBin; const n = s.nana;
  n.position.set(f.x, 0, f.z); n.heading = f.facing; run(s, 2);
  n.actor.act('life_feed_hens'); await live(s, 0.2);
  assert.ok(s.animals.hens.some((h) => h.state === 'run'), 'running to the grain');
  s.animals.dogHome(); run(s, 2);
  const d = s.animals.dog; assert.ok(d.lie > 0.5 && d.pos.z > 0 && d.pos.z < 2.4, 'lying on the porch');
});
