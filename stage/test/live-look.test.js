// The lab draws as the live does: the same day light as the game's ambience.js, the same shader rules as its
// look.js / kit.js, the toon material on Nana (round 3: the round-2 sheets were far too dark).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/live-look.js';
import * as THREE from 'three';
import { LOOK, liveLights, lookAt } from '../src/live-light.js';
import { buildModel } from '../src/nana/model.js';
import { createStage } from '../src/index.js';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('the light of the day is the game\'s (ambience.js LOOK), word for word', () => {
  const src = fs.readFileSync(path.join(repo, 'app/game-copy/client/src/game/ambience.js'), 'utf8');
  for (const [name, L] of Object.entries(LOOK)) {
    const line = src.match(new RegExp(`^\\s*${name}:\\s*\\{([^}]*)\\}`, 'm'));
    assert.ok(line, name);
    for (const [k, v] of Object.entries(L)) {
      const m = line[1].match(new RegExp(`\\b${k}:\\s*(0x[0-9a-f]+|[0-9.]+)`, 'i'));
      assert.ok(m, `${name}.${k}`);
      assert.equal(Number(m[1]), v, `${name}.${k}`);
    }
  }
  const d = liveLights('day');
  assert.equal(d.sun.intensity, 0.5); assert.equal(d.hemi.intensity, 0.69);
  assert.equal(lookAt(10).sunI, 0.5);
});

test('the shader rules of the live are on: colour management off, lights ×π, toon taming', () => {
  assert.equal(THREE.ColorManagement.enabled, false);
  assert.ok(THREE.ShaderChunk.lights_pars_begin.includes('LEGACY_LIGHTS_R128'));
  assert.ok(THREE.ShaderChunk.lights_pars_begin.includes('directionalLight.color * PI'));
  assert.ok(THREE.ShaderLib.toon.fragmentShader.includes('tameWhite') && THREE.ShaderLib.toon.fragmentShader.includes('shoulderLight'));
  assert.equal(THREE.ShaderLib.toon.fragmentShader.split('vec3 tameWhite').length, 2, 'patched once');
});

test('Nana is drawn with the live\'s toon material; colours are the palette as written', async () => {
  const m = buildModel();
  assert.ok(m.material.isMeshToonMaterial && m.material.vertexColors && m.material.flatShading && m.material.gradientMap);
  const c = new THREE.Color(0xf6cfac);
  assert.deepEqual([c.r, c.g, c.b].map((v) => Math.round(v * 255)), [0xf6, 0xcf, 0xac], 'no sRGB -> linear conversion');
  const stage = await createStage(null);
  const sun = stage.scene.children.find((o) => o.isDirectionalLight);
  assert.equal(sun.intensity, 0.5);
});
