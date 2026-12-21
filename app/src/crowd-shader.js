/**
 * The shader side of the visitors' batch (./crowd-batch.js), after the Zoo's crowd-instanced-shader.js: hooks into three's own
 * toon and depth programs, so the light bands, the shadows, the fog, the white taming and the light roll-off
 * (game-copy engine/kit.js) are the very same code that draws a visitor's own meshes.
 *  - every vertex is a corner of a box; the box sits in its node's frame, the node in the visitor's, the visitor in the
 *    scene (crowd-rules.js TEXELS). Two poses are mixed (`mix`).
 *  - a box that throws no shadow collapses in the shadow pass; one that takes none (the head, the face) skips the map.
 *  - `position` itself is all zeros: drawn by any other material (the rain's look from above) the batch is nothing.
 */
import { ShaderChunk } from 'three';
import { NODES, HEAD_T, CASTS, TAKES } from './crowd-rules.js';

const pars = (depth) => `
attribute vec3 aCorner;
attribute vec4 aBoxC;
attribute vec4 aBoxH;
attribute vec4 aBoxQ;
uniform highp sampler2D uCrowd;
varying vec2 vCrowd; // takes a shadow, (unused)
vec4 crowdM0, crowdM1, crowdM2;
vec3 crowdHalf;
vec3 crowdRot( vec4 q, vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
void crowdLoad() {
	int ref = int( aBoxH.w + 0.5 ), row = ref & 1023, node = ( ref >> 10 ) & 63, flags = ref >> 16;
	vCrowd = vec2( ( flags & ${TAKES} ) != 0 ? 1.0 : 0.0, 0.0 );
	crowdHalf = aBoxH.xyz;${depth ? `\n	if ( ( flags & ${CASTS} ) == 0 ) crowdHalf = vec3( 0.0 );` : ''}
	vec4 st = texelFetch( uCrowd, ivec2( 3, row ), 0 );
	int now = st.y > 0.5 ? ${NODES * 3} : 0, was = ${NODES * 3} - now, at = ${HEAD_T} + node * 3;
	vec4 b0 = texelFetch( uCrowd, ivec2( at + now, row ), 0 ), b1 = texelFetch( uCrowd, ivec2( at + now + 1, row ), 0 ), b2 = texelFetch( uCrowd, ivec2( at + now + 2, row ), 0 );
	if ( st.x < 1.0 ) {
		b0 = mix( texelFetch( uCrowd, ivec2( at + was, row ), 0 ), b0, st.x );
		b1 = mix( texelFetch( uCrowd, ivec2( at + was + 1, row ), 0 ), b1, st.x );
		b2 = mix( texelFetch( uCrowd, ivec2( at + was + 2, row ), 0 ), b2, st.x );
	}
	vec4 r0 = texelFetch( uCrowd, ivec2( 0, row ), 0 ), r1 = texelFetch( uCrowd, ivec2( 1, row ), 0 ), r2 = texelFetch( uCrowd, ivec2( 2, row ), 0 );
	crowdM0 = r0.x * b0 + r0.y * b1 + r0.z * b2 + vec4( 0.0, 0.0, 0.0, r0.w );
	crowdM1 = r1.x * b0 + r1.y * b1 + r1.z * b2 + vec4( 0.0, 0.0, 0.0, r1.w );
	crowdM2 = r2.x * b0 + r2.y * b1 + r2.z * b2 + vec4( 0.0, 0.0, 0.0, r2.w );
}
vec3 crowdPlace() {
	vec4 h = vec4( aBoxC.xyz + crowdRot( aBoxQ, aCorner * crowdHalf ), 1.0 );
	return vec3( dot( crowdM0, h ), dot( crowdM1, h ), dot( crowdM2, h ) );
}
vec3 crowdTurn( vec3 n ) {
	n = crowdRot( aBoxQ, n );
	n = vec3( dot( crowdM0.xyz, n ), dot( crowdM1.xyz, n ), dot( crowdM2.xyz, n ) );
	return n / max( length( n ), 1e-6 );
}
vec3 crowdColour() {
	int c = int( aBoxC.w ); // (whole numbers up to 2^24 - 1, exact: a half added would round white up out of its 24 bits)
	return vec3( float( c >> 16 ), float( ( c >> 8 ) & 255 ), float( c & 255 ) ) / 255.0;
}
void main() {
	crowdLoad();`;

/** `uniforms`: { uCrowd }, shared by the two materials; `depth`: the shadow pass's material. */
export function crowdHook(sh, uniforms, depth = false) {
  sh.uniforms.uCrowd = uniforms.uCrowd;
  sh.vertexShader = sh.vertexShader.replace('void main() {', pars(depth))
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = crowdPlace();');
  if (depth) return;
  sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = crowdTurn( objectNormal );')
    .replace('#include <color_vertex>', '#include <color_vertex>\n\tvColor.rgb = crowdColour();');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec2 vCrowd;\nvoid main() {')
    .replace('#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin.replace(/\breceiveShadow\b/g, '( receiveShadow && vCrowd.x > 0.5 )'));
}
