// The live app's look, for the stage's own pages (the character lab, its contact sheets): the same colours, lights and
// toon shading the live picture has, so a screenshot here compares with the live and with docs/pictures.
// Copied from the game (app/game-copy/client/src/…), the parts that decide how a character looks:
//   engine/look.js    three draws as r128: colour management off, linear output, no tone mapping, lights ×π
//   engine/kit.js     the toon material (3 light bands 0.45 / 0.78 / 1, flat shading), whites tamed (TAME),
//                     lit colours rolled off above 0.7 (SHOULDER)
//   game/ambience.js  LOOK (the light of the day: sky, sun, hemisphere, intensities)
//   engine/engine.js  the renderer (PCF shadows), the sun's direction (28, 30, 12)
// IMPORT THIS FIRST in a page (before any THREE.Color is made). Never import it from the library (src/index.js…): the
// live app has the originals already (kit.js patches the toon shader without a guard; doing it twice breaks it).
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;

// --- engine/look.js: three r128's single-pass transparent materials and light units
Object.defineProperty(THREE.Material.prototype, 'forceSinglePass', {
  configurable: true,
  get() { return true; },
  set() { /* always one pass, as r128 */ },
});
function patchChunk(name, from, to) {
  const src = THREE.ShaderChunk[name];
  const next = src.replace(from, to);
  if (next === src) console.error(`[live-look] shader chunk ${name} changed: ${from}`);
  THREE.ShaderChunk[name] = next;
}
if (!THREE.ShaderChunk.lights_pars_begin.includes('LEGACY_LIGHTS_R128')) {
  patchChunk('lights_pars_begin', 'uniform bool receiveShadow;', '// LEGACY_LIGHTS_R128\nuniform bool receiveShadow;');
  patchChunk('lights_pars_begin', 'vec3 irradiance = ambientLightColor;', 'vec3 irradiance = ambientLightColor * PI;');
  patchChunk('lights_pars_begin', /float getDistanceAttenuation\([^)]*\) \{[\s\S]*?\n\}/, `float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {

	if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {

		return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );

	}

	return 1.0;

}`);
  patchChunk('lights_pars_begin', 'light.color = directionalLight.color;', 'light.color = directionalLight.color * PI;');
  patchChunk('lights_pars_begin', 'light.color = pointLight.color;', 'light.color = pointLight.color * PI;');
  patchChunk('lights_pars_begin', 'light.color = spotLight.color * spotAttenuation;', 'light.color = spotLight.color * spotAttenuation * PI;');
  patchChunk('lights_pars_begin', 'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );',
    'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight ) * PI;');
}
if (THREE.ShaderChunk.shadowmap_pars_fragment.includes('interleavedGradientNoise( gl_FragCoord.xy )')) {
  patchChunk('shadowmap_pars_fragment', /interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2/g, '0.0');
}

// --- engine/kit.js: the toon shader's white taming and light roll-off (guarded: once only)
const TAME = { knee: 0.55, slope: 0.38, satFrom: 0.12, satTo: 0.38 };
const SHOULDER = { knee: 0.7 };
const glsl = (v) => v.toFixed(3);
if (!THREE.ShaderLib.toon.fragmentShader.includes('tameWhite')) {
  THREE.ShaderLib.toon.fragmentShader = THREE.ShaderLib.toon.fragmentShader
    .replace('void main() {', `vec3 tameWhite( vec3 c ) {
	float hi = max( max( c.r, c.g ), c.b );
	if ( hi <= ${glsl(TAME.knee)} ) return c;
	float sat = ( hi - min( min( c.r, c.g ), c.b ) ) / hi;
	float k = ( ${glsl(TAME.knee)} + ( hi - ${glsl(TAME.knee)} ) * ${glsl(TAME.slope)} ) / hi;
	return c * mix( k, 1.0, smoothstep( ${glsl(TAME.satFrom)}, ${glsl(TAME.satTo)}, sat ) );
}
void main() {`)
    .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = tameWhite( diffuseColor.rgb );')
    .replace('void main() {', `vec3 shoulderLight( vec3 c ) {
	float hi = max( max( c.r, c.g ), c.b );
	if ( hi <= ${glsl(SHOULDER.knee)} ) return c;
	float to = ${glsl(SHOULDER.knee)} + ${glsl(1 - SHOULDER.knee)} * ( 1.0 - exp( - ( hi - ${glsl(SHOULDER.knee)} ) / ${glsl(1 - SHOULDER.knee)} ) );
	return c * ( to / hi );
}
void main() {`)
    .replace('#include <opaque_fragment>', 'outgoingLight = shoulderLight( outgoingLight );\n\t#include <opaque_fragment>');
}

export { LOOK, SUN_DIR, liveRenderer, liveLights } from './live-light.js';
