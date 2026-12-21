/**
 * The song show's light and magic, all passing: ribbons of light behind her hands, one pool of glints / petals / fireflies / hearts, butterflies,
 * lanterns that rise, a pool of light at her feet, the colour of the picture's edge. Everything is made when a show is prepared and taken out of the
 * scene (and freed) by dispose(): nothing is left behind (app/test/song-fx.test.js). No light is added to the scene (a new light would recompile
 * every material): her key light is the stage's own fill (show.js), the rest is drawn light.
 * Nine draw calls at most: ribbons, particles, butterflies, lanterns and their glow, light sticks, flowers, marks on the ground (a song's script: puddle, boot prints, a shine), ground. Buffers are made once; nothing is made per frame.
 *   const fx = createSongFx({ scene, palette, night01 })   fx.tick(t, dt, { hands, light, camera, her, energy, beat })   fx.burst(kind, at, n)   fx.dispose()
 * After the Zoo's spirit wake (ride-trail.js: dense behind the hand, thinner and gone within the second, glints falling off it) and world-life's butterflies.
 */
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
// (colour and light together: One, 1 - a: it glows by night and still shows by day)
const MAT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false, fog: false };
const RIB = 4; const SEG = 80; // ribbons: her left hand, her right hand, her two feet
const CAP = 900; // particles
export const KIND = { glint: 0, dot: 1, petal: 2, heart: 3, flame: 4, tear: 5, note: 6, clap: 7, mud: 8, paper: 9, rain: 10, text: 20 }; // (text + n: the n-th word of the atlas)
const ATLAS = { cols: 4, rows: 4, w: 256, h: 128 };
const PLAIN = { ribbons: 1, motes: 1, petals: 1, rain: 0, fireflies: 0 };
/** The words a script writes in the air (up to 16), white with a dark edge as the big words of the Shorts; no canvas (tests): nothing. */
function wordAtlas(texts, font) {
  const cv = texts.length && typeof document !== 'undefined' ? document.createElement('canvas') : null; if (cv) { cv.width = ATLAS.cols * ATLAS.w; cv.height = ATLAS.rows * ATLAS.h; } const g = cv && cv.getContext ? cv.getContext('2d') : null;
  if (!g) { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  texts.slice(0, 16).forEach(({ text, color = '#ffffff', card }, i) => { const x = ((i % ATLAS.cols) + 0.5) * ATLAS.w; const y = (Math.floor(i / ATLAS.cols) + 0.5) * ATLAS.h;
    if (card) { g.fillStyle = '#3a2418'; g.fillRect(x - 60, y - 60, 120, 120); g.fillStyle = '#fffaf0'; g.fillRect(x - 52, y - 52, 104, 104); g.font = `900 92px ${font}`; g.fillStyle = color; g.fillText(text, x, y + 6); return; }
    let s = 92; g.font = `900 ${s}px ${font}`; const w = g.measureText(text).width; if (w > 216) { s = Math.floor((s * 216) / w); g.font = `900 ${s}px ${font}`; } g.lineWidth = s * 0.24; g.strokeStyle = '#2a1a12'; g.strokeText(text, x, y + 4); g.fillStyle = color; g.fillText(text, x, y + 4); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

/** set: what the song's mood gets (song-show.json effects); texts: the script's words [{ text, color, card }]. */
export function createSongFx({ scene, palette, night01 = 0, set = PLAIN, texts = [], font = 'sans-serif' }) {
  const day = 1 - 0.62 * night01; const atlas = wordAtlas(texts, font);
  const col = (h) => { const c = new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); return c; }; // (the picture is drawn in the screen's own values: no conversion)
  const C = { a: col(palette.a), b: col(palette.b), c: col(palette.c) }; const P1 = col('#ffb3cf').lerp(C.a, 0.25); const P2 = col('#ffd7e4').lerp(C.b, 0.12); // (petals stay petals: pink, leaning to the palette)
  const root = new THREE.Group(); root.name = 'songFx'; scene.add(root);
  const T = { value: 0 }; const own = []; const HEAD = { value: new THREE.Vector3(0, -99, 0) }; // (her head: nothing of this ever passes before her face)
  const KEEP = 'uniform vec3 uHead; float keepOff(vec4 mv){ vec4 h=viewMatrix*vec4(uHead,1.0); if(mv.z<h.z+0.12) return 1.0; vec2 d=mv.xy*(h.z/mv.z)-h.xy; return smoothstep(0.26,0.46,length(d*vec2(1.0,0.92))); }';
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.castShadow = o.receiveShadow = false; root.add(o); own.push(g, m); return o; };

  /* ── ribbons ── */
  const rp = new Float32Array(RIB * SEG * 2 * 3); const ra = new Float32Array(RIB * SEG * 2 * 3); // (position; side, age 0..1, strength)
  const rg = new THREE.BufferGeometry(); const rIdx = [];
  for (let r = 0; r < RIB; r += 1) for (let i = 0; i < SEG - 1; i += 1) { const a = (r * SEG + i) * 2; rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const rPos = new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage); const rAt = new THREE.BufferAttribute(ra, 3).setUsage(THREE.DynamicDrawUsage);
  rg.setAttribute('position', rPos); rg.setAttribute('aR', rAt); rg.setIndex(rIdx);
  const rm = new THREE.ShaderMaterial({ ...MAT, side: THREE.DoubleSide, uniforms: { uA: { value: C.a }, uB: { value: C.b }, uC: { value: C.c }, uG: { value: 1 } },
    vertexShader: 'attribute vec3 aR; varying vec3 vR; void main(){ vR=aR; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vR; uniform vec3 uA,uB,uC; uniform float uG;
      void main(){ float s=abs(vR.x); float core=exp(-s*s*34.0), glow=pow(max(0.0,1.0-s),2.2); float a=vR.z*pow(1.0-vR.y,1.35);
        vec3 c=mix(uA,uB,smoothstep(0.15,0.95,vR.y)); vec3 o=(c*glow*1.05+mix(uC,vec3(1.0),0.5)*core*0.95)*a*uG; gl_FragColor=vec4(o, clamp((glow*0.6+core*0.35)*a,0.0,1.0)); }` });
  const ribbons = mesh(rg, rm, 22);
  const hist = Array.from({ length: RIB }, () => ({ n: 0, x: new Float32Array(SEG), y: new Float32Array(SEG), z: new Float32Array(SEG), t: new Float32Array(SEG), k: new Float32Array(SEG), lx: 0, ly: 0, lz: 0, on: false, carry: 0 }));
  const push = (h, x, y, z, t, k) => { const m = Math.min(SEG - 1, h.n); h.x.copyWithin(1, 0, m); h.y.copyWithin(1, 0, m); h.z.copyWithin(1, 0, m); h.t.copyWithin(1, 0, m); h.k.copyWithin(1, 0, m); h.x[0] = x; h.y[0] = y; h.z[0] = z; h.t[0] = t; h.k[0] = k; h.n = Math.min(SEG, h.n + 1); };
  function ribbonStep(t, dt, P, light, cam, life, width) {
    const cx = cam.position.x; const cy = cam.position.y; const cz = cam.position.z;
    for (let r = 0; r < RIB; r += 1) {
      const h = hist[r]; const p = P[r]; const g = light[r];
      if (h.n && (t < h.t[0] || Math.abs(p.x - h.lx) + Math.abs(p.y - h.ly) + Math.abs(p.z - h.lz) > 1.2)) h.n = 0; // (a jump: a new line)
      const v = Math.hypot(p.x - h.lx, p.y - h.ly, p.z - h.lz) / Math.max(1e-3, dt); h.lx = p.x; h.ly = p.y; h.lz = p.z;
      const k = g * Math.min(1, Math.max(0, (v - 0.12) / 0.7)); // (light only from a hand that moves)
      push(h, p.x, p.y, p.z, t, k);
      if (k > 0.2 && dt > 0) { h.carry += dt * (10 + 26 * k); while (h.carry > 1) { h.carry -= 1; if (set.ribbons < 0.5) continue; spawn(KIND.glint, p.x + rnd(-0.04, 0.04), p.y + rnd(-0.04, 0.04), p.z + rnd(-0.04, 0.04), rnd(-0.12, 0.12), rnd(-0.05, 0.16), rnd(-0.12, 0.12), rnd(0.5, 1.1), rnd(0.025, 0.06), Math.random() < 0.5 ? C.c : C.a, -0.12, t); } }
      for (let i = 0; i < SEG; i += 1) {
        const j = Math.min(i, h.n - 1); const o = (r * SEG + i) * 6; const age = j < 0 ? 1 : Math.min(1, (t - h.t[j]) / life);
        const a = Math.max(0, j - 1); const b = Math.min(h.n - 1, j + 1); let tx = h.x[a] - h.x[b]; let ty = h.y[a] - h.y[b]; let tz = h.z[a] - h.z[b];
        const X = h.x[Math.max(0, j)]; const Y = h.y[Math.max(0, j)]; const Z = h.z[Math.max(0, j)]; const vx = cx - X; const vy = cy - Y; const vz = cz - Z;
        let sx = ty * vz - tz * vy; let sy = tz * vx - tx * vz; let sz = tx * vy - ty * vx; const l = Math.hypot(sx, sy, sz) || 1; const w = i >= h.n ? 0 : (width * (1 - age) ** 0.7 * (0.35 + 0.65 * Math.min(1, i / 3))) / l; sx *= w; sy *= w; sz *= w;
        rp[o] = X + sx; rp[o + 1] = Y + sy; rp[o + 2] = Z + sz; rp[o + 3] = X - sx; rp[o + 4] = Y - sy; rp[o + 5] = Z - sz;
        const s = i >= h.n ? 0 : h.k[j]; ra[o] = 1; ra[o + 1] = age; ra[o + 2] = s; ra[o + 3] = -1; ra[o + 4] = age; ra[o + 5] = s;
      }
    }
    rPos.needsUpdate = rAt.needsUpdate = true;
  }

  /* ── particles: written once, moved by the shader ── */
  const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.instanceCount = CAP;
  const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage); pg.setAttribute(n, a); return a; };
  const pP = at('aP'); const pV = at('aV'); const pC = at('aC'); const pK = at('aK'); for (let i = 0; i < CAP; i += 1) pP.array[i * 4 + 3] = -1e4;
  const pm = new THREE.ShaderMaterial({ ...MAT, uniforms: { uT: T, uHead: HEAD, uW: { value: atlas } },
    vertexShader: `${KEEP} attribute vec4 aP,aV,aC,aK; uniform float uT; varying vec2 vU; varying vec4 vC; varying float vK; varying float vT;
      void main(){ float t=uT-aP.w, L=aV.w, u=t/L; vU=position.xy; vK=aK.x; vT=t+aK.w;
        if(u<0.0||u>1.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        float drag=1.6; vec3 p=aP.xyz+aV.xyz*(1.0-exp(-drag*t))/drag+vec3(0.0,aK.z*t*(aK.z<0.0?min(t,1.6):1.0),0.0);
        float sw=(aK.x>1.5&&aK.x<2.5)?0.16:(aK.x>0.5&&aK.x<1.5?0.10:0.03); p.x+=sin(t*1.7+aK.w)*sw*min(1.0,t); p.z+=cos(t*1.3+aK.w*1.7)*sw*min(1.0,t);
        if(aK.x>7.5&&aK.x<8.5) p.y=max(p.y,aP.y-0.03);
        float pop=aK.x>7.5?smoothstep(0.0,0.05,t)*(1.0-smoothstep(0.8,1.0,u)):smoothstep(0.0,0.12,u)*(1.0-smoothstep(0.62,1.0,u)); float tw=(aK.x<0.5)?(0.55+0.45*sin(t*17.0+aK.w*5.0)):1.0;
        vec4 mv=viewMatrix*vec4(p,1.0); vC=vec4(aC.rgb,pop*tw*smoothstep(0.55,1.25,-mv.z)*keepOff(mv)); float s=aC.w*(aK.x<0.5?(0.6+0.4*tw):1.0); float r=aK.y*t+aK.w; vec2 q=vU; if(aK.x>1.5&&aK.x<2.5){ q=mat2(cos(r),-sin(r),sin(r),cos(r))*vec2(vU.x,vU.y*(0.35+0.65*abs(cos(t*2.1+aK.w)))); }
        else if(aK.x>19.5){ float g=0.3*exp(-t*7.0)*cos(t*24.0); float a=0.09*sin(aK.w)+aK.y*sin(t*9.0)*exp(-t*1.2); q=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(vU.x*2.0,vU.y)*(1.0+g)*smoothstep(0.0,0.09,t); }
        else if(aK.x>9.5) q=vec2(vU.x*0.07,vU.y); else if(aK.x>8.5){ q=mat2(cos(r),-sin(r),sin(r),cos(r))*vec2(vU.x*0.42,vU.y*(0.2+0.8*abs(cos(t*5.0+aK.w)))); } else if(aK.x>7.5) q=mat2(cos(r),-sin(r),sin(r),cos(r))*vU;
        // (a word is read or it is nothing: whole inside the picture, before whatever stands there)
        if(aK.x>19.5&&-mv.z>0.7){ float z=-mv.z; vec2 P=vec2(projectionMatrix[0][0],projectionMatrix[1][1]); vec2 h=min(vec2(s*1.75,s*0.8)*P/z,vec2(0.9,0.8)); vec2 n=clamp(mv.xy*P/z,vec2(-0.97,-0.6)+h,vec2(0.97,0.86)-h); mv.xy=n*z/P; float f=0.6/z; mv.xyz*=f; s*=f; }
        mv.xy+=q*s; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vK; varying float vT; uniform sampler2D uW;
      float hrt(vec2 p){ p.y-=0.12; p.x=abs(p.x); p*=1.15; return length(p-vec2(0.0,0.0)-vec2(0.36,0.18))-0.42<0.0||(p.x+(-p.y)*0.0<0.72&&p.y<0.3&&(p.x-0.72)-(p.y)<-0.0&&p.x-p.y*0.86<0.78&&p.y>-0.78)?1.0:0.0; }
      void main(){ vec2 p=vU; float a=0.0,o=0.0; vec3 c=vC.rgb; float r=length(p);
        if(vK<0.5){ float s=max(0.0,1.0-pow(abs(p.x)+0.002,0.5)-pow(abs(p.y)+0.002,0.5)); float g=exp(-r*r*7.0)*(1.0-smoothstep(0.7,1.0,r)); a=min(1.0,s*3.2+g*0.75); c=mix(c,vec3(1.0),min(1.0,s*2.5)); o=a*0.3; }
        else if(vK<1.5){ float g=1.0-smoothstep(0.0,1.0,r); a=g*g*0.75+(1.0-smoothstep(0.16,0.3,r))*0.8; a*=0.62+0.38*sin(vT*2.6); o=a*0.18; }
        else if(vK<2.5){ float w=0.52*sqrt(max(0.0,1.0-p.y*p.y))*(0.62-0.38*p.y); a=(1.0-smoothstep(w-0.05,w+0.03,abs(p.x)))*step(abs(p.y),0.98); if(p.y>0.78&&abs(p.x)<0.09) a*=0.0; c=mix(c,vec3(1.0),0.22+0.35*p.y); c*=1.0-0.12*smoothstep(0.05,0.0,abs(p.x)); o=a; }
        else if(vK<3.5){ vec2 q=vec2(abs(p.x),p.y+0.1)*1.25; float d=q.y>0.18?length(q-vec2(0.4,0.22))-0.46:(q.x*0.78-q.y*0.62)-0.55; float h=1.0-smoothstep(-0.02,0.05,d); a=h+(1.0-smoothstep(0.3,1.0,r))*0.22; c=mix(c,vec3(1.0),0.5*step(length(q-vec2(0.38,0.36)),0.14)); o=h*0.9; }
        else if(vK<4.5){ vec2 q=vec2(p.x*(1.5+0.6*p.y),p.y*0.86+0.12); float d=length(q); a=1.0-smoothstep(0.45,0.72,d); c=mix(vec3(1.0,0.95,0.6),c,smoothstep(0.05,0.55,d)); o=a*0.5; }
        else if(vK<5.5){ vec2 q=vec2(p.x*(1.4+0.9*max(0.0,p.y)),p.y); a=1.0-smoothstep(0.5,0.6,length(q)); c=mix(vec3(1.0),c,smoothstep(0.0,0.6,length(q-vec2(-0.12,0.1)))); o=a*0.8; }
        else if(vK<6.5){ float d=length((p-vec2(-0.25,-0.5))*vec2(1.0,1.35))-0.3; float st=max(abs(p.x-0.0)-0.055,abs(p.y-0.1)-0.62); float fl=max(abs(p.y-0.62+(p.x)*0.5)-0.1,abs(p.x-0.22)-0.24); a=1.0-smoothstep(0.0,0.05,min(d,min(st,fl))); o=a*0.9; }
        else if(vK>19.5){ float i=floor(vK-19.9); vec2 q=(vec2(mod(i,4.0),3.0-floor(i/4.0))+p*0.496+0.5)/4.0; vec4 w=texture2D(uW,q); a=w.a; o=a; c=w.rgb/max(0.01,w.a); }
        else if(vK>9.5){ a=(1.0-abs(p.x))*(1.0-smoothstep(0.55,1.0,abs(p.y)))*0.5; o=a*0.5; }
        else if(vK>8.5){ a=1.0; o=1.0; c*=0.8+0.2*step(0.0,p.y); }
        else if(vK>7.5){ a=step(max(abs(p.x),abs(p.y)),0.94); o=a; c*=p.y>0.35?1.25:(p.y<-0.5?0.72:1.0); }
        else { float an=atan(p.y,p.x); float ray=pow(abs(cos(an*4.0)),18.0)*smoothstep(0.3,0.5,r)*(1.0-smoothstep(0.75,1.0,r)); a=ray; o=a*0.4; }
        a*=vC.a; o*=vC.a; if(a<0.004) discard; gl_FragColor=vec4(c*a,o); }` });
  mesh(pg, pm, 24);
  let head = 0; let lo = CAP; let hi = -1;
  function spawn(kind, x, y, z, vx, vy, vz, life, size, c, lift, t, spin = 0) {
    const i = head; head = (head + 1) % CAP; const j = i * 4; const s = Math.random() * 6.28;
    pP.array[j] = x; pP.array[j + 1] = y; pP.array[j + 2] = z; pP.array[j + 3] = t; pV.array[j] = vx; pV.array[j + 1] = vy; pV.array[j + 2] = vz; pV.array[j + 3] = life;
    pC.array[j] = c.r; pC.array[j + 1] = c.g; pC.array[j + 2] = c.b; pC.array[j + 3] = size; pK.array[j] = kind; pK.array[j + 1] = spin; pK.array[j + 2] = lift; pK.array[j + 3] = s; lo = Math.min(lo, i); hi = Math.max(hi, i);
  }
  const ATTR = [pP, pV, pC, pK];
  function flush() { if (hi < 0) return; for (const a of ATTR) { a.clearUpdateRanges(); a.addUpdateRange(lo * 4, (hi - lo + 1) * 4); a.needsUpdate = true; } lo = CAP; hi = -1; }

  /* ── butterflies: two wings that beat, each on its own wandering way round her ── */
  const BN = 14; const wg = new THREE.InstancedBufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0, 0, -1, 0, -1, -1, 0, -1, 1, 0, 0, 1, 0]), 3)); wg.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); wg.instanceCount = BN;
  const wA = new THREE.InstancedBufferAttribute(new Float32Array(BN * 4), 4); const wC = new THREE.InstancedBufferAttribute(new Float32Array(BN * 3), 3); const B = [];
  for (let i = 0; i < BN; i += 1) { const c = [C.a, C.b, C.c][i % 3]; wC.setXYZ(i, c.r, c.g, c.b); B.push({ r: rnd(0.62, 1.25), h: rnd(0.55, 1.55), w: rnd(0.35, 0.7) * (i % 2 ? 1 : -1), p: rnd(0, 6.3), q: rnd(0, 6.3), x: 0, y: -9, z: 0, a: 0 }); }
  wA.setUsage(THREE.DynamicDrawUsage); wg.setAttribute('aA', wA); wg.setAttribute('aC', wC); const wH = new THREE.InstancedBufferAttribute(new Float32Array(BN), 1).setUsage(THREE.DynamicDrawUsage); wg.setAttribute('aH', wH);
  const wm = new THREE.ShaderMaterial({ ...MAT, side: THREE.DoubleSide, uniforms: { uT: T, uHead: HEAD, uK: { value: 0 }, uN: { value: night01 } },
    vertexShader: `${KEEP} attribute vec4 aA; attribute vec3 aC; attribute float aH; uniform float uT,uK; varying vec2 vU; varying vec3 vC; varying float vK;
      void main(){ vU=vec2(abs(position.x),position.y); vC=aC; float i=float(gl_InstanceID); vK=clamp(uK*14.0-i,0.0,1.0); float f=0.25+1.05*abs(sin(uT*(10.0+mod(i,3.0))+i*2.3)); float s=0.085*vK;
        vec3 q=vec3(sign(position.x)*abs(position.x)*cos(f),abs(position.x)*sin(f),-position.y*0.8)*s; float c=cos(aH),n=sin(aH); q=vec3(q.x*c+q.z*n,q.y,-q.x*n+q.z*c); vec3 w=aA.xyz+q; vec4 mv=viewMatrix*vec4(w,1.0); vK*=keepOff(mv)*smoothstep(0.5,1.0,-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vK; uniform float uN;
      void main(){ vec2 p=vU; float up=length((p-vec2(0.52,0.42))*vec2(1.0,1.15))-0.5, dn=length((p-vec2(0.4,-0.42))*vec2(1.15,1.0))-0.4; float d=min(up,dn); float a=1.0-smoothstep(-0.02,0.04,d); if(a*vK<0.02) discard;
        vec3 c=mix(vC,vC*0.42,smoothstep(-0.13,-0.02,d)); c=mix(c,vec3(1.0),0.75*(1.0-smoothstep(0.06,0.12,length(p-vec2(0.62,0.5))))); c*=1.0+0.25*uN; gl_FragColor=vec4(c*a*vK,a*vK*0.94); }` });
  const flies = mesh(wg, wm, 21); flies.visible = false; let flyWant = 0; let flyK = 0; let flyGo = -99;

  /* ── lanterns: small paper boxes with a light inside, going up slowly behind her ── */
  const LA = col('#ffb45e').lerp(C.a, 0.2); const LB = col('#ff7a3c').lerp(C.b, 0.2); // (paper lanterns are warm in every palette)
  const LN = 26; const lg = new THREE.InstancedBufferGeometry(); { const b = new THREE.BoxGeometry(0.2, 0.26, 0.2); lg.setAttribute('position', b.attributes.position); lg.setAttribute('normal', b.attributes.normal); lg.setIndex(b.index); lg.instanceCount = LN; own.push(b); }
  const lA = new THREE.InstancedBufferAttribute(new Float32Array(LN * 4), 4).setUsage(THREE.DynamicDrawUsage); const lB = new THREE.InstancedBufferAttribute(new Float32Array(LN * 2), 2).setUsage(THREE.DynamicDrawUsage); lg.setAttribute('aL', lA); lg.setAttribute('aM', lB); for (let i = 0; i < LN; i += 1) lA.array[i * 4 + 3] = -1e4;
  const lm = new THREE.ShaderMaterial({ ...MAT, uniforms: { uT: T, uA: { value: LA }, uB: { value: LB } },
    vertexShader: `attribute vec4 aL; attribute vec2 aM; uniform float uT; varying vec3 vP; varying float vK; varying vec3 vN;
      void main(){ float t=uT-aL.w; float life=16.0; vK=t<0.0||t>life?0.0:smoothstep(0.0,1.6,t)*(1.0-smoothstep(life-4.0,life,t)); vP=position; vN=normal; if(vK<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        float r=aM.y+0.25*sin(t*0.6+aM.y*9.0); float c=cos(r),s=sin(r); vec3 q=vec3(position.x*c+position.z*s,position.y,-position.x*s+position.z*c)*aM.x*smoothstep(0.0,1.2,t);
        vec3 w=aL.xyz+vec3(0.35*sin(t*0.42+aM.y*7.0),t*(0.26+0.05*sin(aM.y*3.0)),0.35*cos(t*0.37+aM.y*5.0)); gl_Position=projectionMatrix*viewMatrix*vec4(w+q,1.0); }`,
    fragmentShader: `varying vec3 vP; varying float vK; varying vec3 vN; uniform vec3 uA,uB; uniform float uT;
      void main(){ float y=vP.y/0.26+0.5; vec3 c=mix(vec3(1.0,0.93,0.7),mix(uA,uB,0.35),smoothstep(0.0,0.95,y)); float rim=max(step(0.9,y),step(y,0.07)); c=mix(c*(1.02-0.12*abs(vN.x)),vec3(0.42,0.2,0.12),rim*0.75); gl_FragColor=vec4(c*vK,vK); }` });
  mesh(lg, lm, 18);
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', pg.attributes.position.clone()); gg.setIndex([0, 1, 2, 0, 2, 3]); gg.setAttribute('aL', lA); gg.setAttribute('aM', lB); gg.instanceCount = LN;
  const gm = new THREE.ShaderMaterial({ ...MAT, uniforms: { uT: T, uA: { value: LA } },
    vertexShader: `attribute vec4 aL; attribute vec2 aM; uniform float uT; varying vec2 vU; varying float vK; void main(){ float t=uT-aL.w; vU=position.xy; vK=t<0.0||t>16.0?0.0:smoothstep(0.0,1.6,t)*(1.0-smoothstep(12.0,16.0,t)); if(vK<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
      vec3 w=aL.xyz+vec3(0.35*sin(t*0.42+aM.y*7.0),t*(0.26+0.05*sin(aM.y*3.0)),0.35*cos(t*0.37+aM.y*5.0)); vec4 mv=viewMatrix*vec4(w,1.0); mv.xy+=vU*0.62*aM.x; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: 'varying vec2 vU; varying float vK; uniform vec3 uA; void main(){ float g=max(0.0,1.0-length(vU)); g=g*g*0.5*vK; gl_FragColor=vec4(uA*g,g*0.06); }' });
  mesh(gg, gm, 19); let lanternHead = 0;

  /* ── light sticks in the crowd's hands (a glowing bar and its halo), flowers that open round her feet ── */
  const SN = 40; const sB = { a: new Float32Array(SN * 4), d: new Float32Array(SN * 4) }; const stickGeo = (n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pg.attributes.position.clone()); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
  const sg = stickGeo(SN); const sA = new THREE.InstancedBufferAttribute(sB.a, 4).setUsage(THREE.DynamicDrawUsage); const sD = new THREE.InstancedBufferAttribute(sB.d, 4).setUsage(THREE.DynamicDrawUsage); sg.setAttribute('aS', sA); sg.setAttribute('aD', sD);
  const sm = new THREE.ShaderMaterial({ ...MAT, uniforms: { uA: { value: C.a }, uB: { value: C.b }, uC: { value: C.c } },
    vertexShader: `attribute vec4 aS,aD; uniform vec3 uA,uB; varying vec2 vU; varying vec3 vC; varying float vK; void main(){ vK=aS.w; vU=position.xy; vC=mix(uA,uB,aD.w); if(vK<=0.01){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
      vec4 a=viewMatrix*vec4(aS.xyz,1.0), b=viewMatrix*vec4(aS.xyz+aD.xyz*0.24*min(1.0,vK*1.5),1.0); vec2 d=normalize(b.xy-a.xy+vec2(1e-5,1e-4)); vec2 n=vec2(d.y,-d.x); vec4 mv=mix(a,b,position.y*0.5+0.5); mv.xy+=d*position.y*0.07+n*position.x*0.075; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vC; varying float vK; uniform vec3 uC; void main(){ float y=max(0.0,abs(vU.y)-0.62)/0.38; float r=length(vec2(vU.x,y)); float core=1.0-smoothstep(0.16,0.27,length(vec2(vU.x,y*0.8))); float g=pow(max(0.0,1.0-r),2.0)*0.65; vec3 c=mix(vC,vec3(1.0),core*0.7)*(core+g)*vK; gl_FragColor=vec4(c,(core*0.85+g*0.12)*vK); }' });
  const sticks = mesh(sg, sm, 20); sticks.visible = false;
  const FN = 30; const fg = stickGeo(FN); const fA = new THREE.InstancedBufferAttribute(new Float32Array(FN * 4), 4).setUsage(THREE.DynamicDrawUsage); const fK = new THREE.InstancedBufferAttribute(new Float32Array(FN * 4), 4).setUsage(THREE.DynamicDrawUsage); fg.setAttribute('aF', fA); fg.setAttribute('aG', fK); for (let i = 0; i < FN; i += 1) fA.array[i * 4 + 3] = -1e4;
  const flm = new THREE.ShaderMaterial({ ...MAT, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { uT: T },
    vertexShader: `attribute vec4 aF,aG; uniform float uT; varying vec2 vU; varying vec3 vC; varying float vK,vO; void main(){ float t=uT-aF.w; float life=15.0; vK=t<0.0||t>life?0.0:1.0-smoothstep(life-3.0,life,t); vO=clamp(t/1.1,0.0,1.0); vO=1.0-pow(1.0-vO,3.0); vU=position.xy; vC=aG.rgb; if(vK<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
      float s=aG.w*(0.2+0.8*vO)*(1.0+0.05*sin(uT*2.0+aF.x*7.0)); vec3 w=aF.xyz+vec3(position.x*s,0.02+0.035*vO+(position.y*0.5+0.5)*s*0.35,-position.y*s*0.94); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vK,vO; void main(){ float r=length(vU), a=atan(vU.y,vU.x); float p=0.52+0.4*abs(cos(a*2.5)); float R=p*(0.35+0.65*vO); float m=1.0-smoothstep(R-0.05,R+0.01,r); float g=pow(max(0.0,1.0-r),2.0)*0.3; vec3 c=mix(vC,vec3(1.0),0.55*(1.0-r/max(R,0.01)))*m; c=mix(c,vec3(1.0,0.82,0.3),1.0-smoothstep(0.13,0.18,r)); gl_FragColor=vec4((c+vC*g*(1.0-m))*vK,(m+g*0.1)*vK); }` });
  mesh(fg, flm, 5); const FC = [C.a, C.b, C.c, P1, P2];

  /* ── marks on the ground, asked for by a song's script: a mud puddle, her boot prints, a freshly mopped shine ── */
  const DN = 64; const dg = stickGeo(DN); const dA = new THREE.InstancedBufferAttribute(new Float32Array(DN * 4), 4).setUsage(THREE.DynamicDrawUsage); const dB = new THREE.InstancedBufferAttribute(new Float32Array(DN * 4), 4).setUsage(THREE.DynamicDrawUsage); dg.setAttribute('aD', dA); dg.setAttribute('aE', dB); for (let i = 0; i < DN; i += 1) dA.array[i * 4 + 3] = -1e4;
  const dm = new THREE.ShaderMaterial({ ...MAT, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { uT: T, uDay: { value: day }, uK: { value: 1 } },
    vertexShader: `attribute vec4 aD,aE; uniform float uT; varying vec2 vU; varying float vK,vA,vT; void main(){ float t=uT-aD.w; float life=aE.w; vT=t; vK=aE.z; vA=t<0.0||t>life?0.0:smoothstep(0.0,aE.z<0.5?0.5:0.07,t)*(1.0-smoothstep(life-1.0,life,t)); vU=position.xy; if(vA<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
      float s=aE.x*(aE.z<0.5?(0.7+0.3*smoothstep(0.0,0.6,t)):1.0); float c=cos(aE.y),n=sin(aE.y); vec2 q=vec2(position.x,-position.y)*s; if(aE.z>0.5&&aE.z<1.5) q.x*=0.62; gl_Position=projectionMatrix*viewMatrix*vec4(aD.x+q.x*c+q.y*n,aD.y+0.012+0.002*aE.z,aD.z-q.x*n+q.y*c,1.0); }`,
    fragmentShader: `varying vec2 vU; varying float vK,vA,vT; uniform float uDay,uK; void main(){ vec2 p=vec2(vU.x,-vU.y); float a=0.0; vec3 c=vec3(0.0); float an=atan(p.y,p.x), r=length(p);
      if(vK<0.5){ float R=0.84+0.07*sin(an*3.0+1.0)+0.05*sin(an*5.0)+0.03*sin(an*8.0+2.0); a=1.0-smoothstep(R-0.02,R,r); c=mix(vec3(0.42,0.27,0.16),vec3(0.31,0.19,0.11),1.0-smoothstep(R-0.16,R-0.12,r)); float w=sin(r*19.0-vT*5.0)*exp(-r*1.5); c+=0.05*w; float g=step(length((p-vec2(-0.24,0.3))*vec2(1.0,2.6)),0.24)+step(length((p-vec2(0.16,0.46))*vec2(1.0,2.8)),0.12); c=mix(c,vec3(0.72,0.82,0.88),min(1.0,g)*0.7); a*=0.96; }
      else if(vK<1.5){ vec2 q=abs(p-vec2(0.0,0.3))-vec2(0.52,0.42), h=abs(p-vec2(0.0,-0.66))-vec2(0.46,0.2); float d=min(length(max(q,0.0))-0.14,length(max(h,0.0))-0.1); a=1.0-smoothstep(-0.02,0.03,d); float t=step(0.5,fract(p.y*4.2)); c=mix(vec3(0.33,0.2,0.11),vec3(0.42,0.27,0.16),t); a*=0.93; }
      else { vec2 q=abs(p); float d=max(q.x,q.y); a=(1.0-smoothstep(0.8,1.0,d)); vec2 k=p*4.0; float seam=max(step(0.95,fract(k.x)),step(0.95,fract(k.y))); float ck=mod(floor(k.x)+floor(k.y),2.0); c=mix(vec3(0.93,0.95,0.9),vec3(0.74,0.86,0.88),ck); c=mix(c,vec3(0.6,0.68,0.68),seam*0.5); float g=smoothstep(0.1,0.0,abs(fract((p.x+p.y)*0.5+vT*0.22)-0.5)-0.03); c=mix(c,vec3(1.0),g*0.75); a*=0.94*smoothstep(0.0,0.5,vT); }
      a*=vA*uK; if(a<0.01) discard; gl_FragColor=vec4(c*uDay*a,a); }` });
  const marks = mesh(dg, dm, 3); marks.visible = false; let markN = 0; let poolN = 0;
  /** A mark: 'puddle' | 'print' | 'shine' at p, size (m, half), turned (rad), for life seconds. */
  function mark(kind, p, size, turn, life, t) { const i = kind === 'shine' ? 0 : kind === 'puddle' ? 1 + (poolN++ % 3) : 4 + (markN++ % (DN - 4)); /* (drawn in this order: a print lies on the shine) */ dA.setXYZW(i, p.x, p.y, p.z, t); dB.setXYZW(i, size, turn, kind === 'puddle' ? 0 : kind === 'print' ? 1 : 2, life); dA.needsUpdate = dB.needsUpdate = true; marks.visible = true; }
  const MUD = [col('#6a4226'), col('#7d5232'), col('#553319')].map((c) => c.multiplyScalar(day)); const DUST = col('#e9d6ac').multiplyScalar(day); const PAPER = ['#ff5d73', '#ffd23f', '#3fc1ff', '#7ed957', '#b78bff', '#ffffff'].map((h) => col(h).multiplyScalar(day)); const HAY = col('#f0cf5a').multiplyScalar(day); const LEAF = [col('#7bb63c'), col('#d99a34')].map((c) => c.multiplyScalar(day)); const WET = col('#bcd8ee'); const FIRE = col('#ffe58a'); const DOWNY = col('#fffaf0').multiplyScalar(day);
  /** A word's effect (stage/src/song/script.js WORD_FX): o { kind, n, text, size, up, x, sec }; p: whom or what it comes from { x, y, z } (y: its ground), top: over whose head (m), front: which way it faces. */
  function word(kind, o, p, { top = 1.3, front = 0, t = T.value } = {}) {
    const n = o.n; const R = (r) => rnd(-r, r); const sx = Math.cos(front); const sz = -Math.sin(front); const side = o.x || 0;
    const many = (k, f) => { for (let i = 0; i < k; i += 1) f(i, (i / k) * 6.283 + Math.random() * 0.4); };
    if (kind === 'mud') many(n || 9, (i, a) => spawn(KIND.mud, p.x + R(0.05), p.y + 0.04, p.z + R(0.05), Math.cos(a) * rnd(0.5, 1.5), rnd(1.2, 2.6), Math.sin(a) * rnd(0.5, 1.5), rnd(0.7, 1.2), rnd(0.012, 0.032), MUD[i % 3], -5, t, R(6)));
    else if (kind === 'splash') { many(n || 46, (i, a) => spawn(KIND.mud, p.x + Math.cos(a) * 0.2, p.y + 0.05, p.z + Math.sin(a) * 0.2, Math.cos(a) * rnd(0.8, 2.9), rnd(2, 5.2), Math.sin(a) * rnd(0.8, 2.9), rnd(0.9, 1.6), rnd(0.018, 0.06), MUD[i % 3], -5, t, R(6))); many(12, (i, a) => spawn(KIND.tear, p.x, p.y + 0.1, p.z, Math.cos(a) * 1.6, rnd(2, 4), Math.sin(a) * 1.6, 1, 0.03, WET, -5, t)); }
    else if (kind === 'dust') many(n || 8, (i, a) => spawn(KIND.dot, p.x, p.y + 0.05, p.z, Math.cos(a) * 0.8, rnd(0.1, 0.5), Math.sin(a) * 0.8, rnd(0.5, 0.9), rnd(0.05, 0.1), DUST, 0.02, t));
    else if (kind === 'puddle') mark('puddle', p, o.size || 0.5, front, o.sec || 9, t); else if (kind === 'shine') { mark('shine', p, o.size || 0.95, front, o.sec || 20, t); } else if (kind === 'dry') { for (let i = 0; i < DN; i += 1) dA.setW(i, -1e4); dA.needsUpdate = true; }
    else if (kind === 'text') { const i = texts.findIndex((q) => q.text === String(o.text)); if (i >= 0) spawn(KIND.text + i, p.x + sx * side, p.y + top + (o.up || 0), p.z + sz * side, 0, 0.12, 0, o.sec || 1, o.size || 0.2, C.c, 0, t, o.shake || 0); }
    else if (kind === 'notes') many(n || 6, (i) => spawn(KIND.note, p.x + sx * (side || (i % 2 ? 0.5 : -0.5)) + R(0.2), p.y + top - rnd(0, 0.5), p.z + sz * (side || (i % 2 ? 0.5 : -0.5)) + R(0.2), R(0.3), rnd(0.2, 0.6), R(0.3), rnd(1.2, 2), rnd(0.05, 0.08), i % 2 ? C.a : C.b, 0.15, t));
    else if (kind === 'confetti') many(n || 70, (i, a) => spawn(KIND.paper, p.x + Math.cos(a) * rnd(0.3, 1.3), p.y + rnd(0.3, 1.1), p.z + Math.sin(a) * rnd(0.3, 1.3), Math.cos(a) * rnd(0.3, 1.3), rnd(2.2, 4.4), Math.sin(a) * rnd(0.3, 1.3), rnd(2, 3.4), rnd(0.02, 0.036), PAPER[i % 6], -0.8, t, R(5)));
    else if (kind === 'zzz') { const z = texts.findIndex((q) => q.text === 'z'); if (z >= 0) for (let i = 0; i < 3; i += 1) spawn(KIND.text + z, p.x + sx * ((side || 0.5) + 0.12 * i), p.y + top - 0.1 + 0.16 * i, p.z + sz * ((side || 0.5) + 0.12 * i), 0.05, 0.2, 0, 1.8, 0.05 + 0.025 * i, C.c, 0.02, t + i * 0.35); }
    else if (kind === 'drops') many(n || 8, (i, a) => spawn(KIND.tear, p.x + Math.cos(a) * 0.2, p.y + top - 0.15, p.z + Math.sin(a) * 0.2, Math.cos(a) * 0.9, rnd(0.8, 1.6), Math.sin(a) * 0.9, 0.9, 0.03, WET, -3, t));
    else if (kind === 'hay') many(n || 12, (i, a) => spawn(KIND.paper, p.x + Math.cos(a) * 0.25, p.y + top - rnd(0, 0.15), p.z + Math.sin(a) * 0.25, Math.cos(a) * rnd(0.3, 0.8), rnd(0.6, 1.5), Math.sin(a) * rnd(0.3, 0.8), rnd(1.2, 1.9), rnd(0.02, 0.04), HAY, -1.4, t, R(4)));
    else if (kind === 'leaves' || kind === 'feathers' || kind === 'petals') many(n || 16, (i, a) => spawn(KIND.petal, p.x + Math.cos(a) * rnd(0.3, 1.2), p.y + top + rnd(0, 0.7), p.z + Math.sin(a) * rnd(0.3, 1.2), R(0.3), 0, R(0.3), rnd(2.2, 3.6), rnd(0.035, 0.06), kind === 'leaves' ? LEAF[i % 2] : kind === 'feathers' ? DOWNY : P1, -0.5, t, R(2)));
    else if (kind === 'fireflies') many(n || 14, (i, a) => spawn(KIND.dot, p.x + Math.cos(a) * rnd(0.6, 2), p.y + rnd(0.2, 1.5), p.z + Math.sin(a) * rnd(0.6, 2), R(0.2), R(0.1), R(0.2), rnd(3, 5), rnd(0.03, 0.05), FIRE, 0.02, t));
    else if (kind === 'hearts') api.burst('hearts', { x: p.x, y: p.y + top * 0.55, z: p.z }, n || 10, t); else if (kind === 'sparkle') many(n || 14, (i, a) => spawn(KIND.glint, p.x + Math.cos(a) * rnd(0.2, 0.9), p.y + rnd(0.05, 0.5), p.z + Math.sin(a) * rnd(0.2, 0.9), 0, rnd(0.05, 0.2), 0, rnd(0.6, 1.4), rnd(0.05, 0.1), DOWNY, 0, t + rnd(0, 0.5)));
  }

  /* ── the light at her feet, and a faint shaft of it down on her by night ── */
  const cg = new THREE.PlaneGeometry(1, 1); const fm = new THREE.ShaderMaterial({ ...MAT, uniforms: { uC: { value: col(palette.key) }, uA: { value: C.a }, uK: { value: 0 }, uT: T }, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vU; uniform vec3 uC,uA; uniform float uK; void main(){ float r=length(vU); float g=exp(-r*r*4.6)*(1.0-smoothstep(0.2,1.0,r)); vec3 c=mix(vec3(1.0,0.86,0.7),uC,0.35); gl_FragColor=vec4(c*g*uK,g*uK*0.35); }' });
  const pool = mesh(cg, fm, 4); pool.rotation.x = -Math.PI / 2; pool.scale.setScalar(5.6);

  let motesAt = 0; let petalAt = 0; let fireAt = 0; let rainAt = 0;
  const api = {
    root, C, spawn, flush, word, mark,
    /** kind: 'stars' (glints flying out), 'petals', 'hearts', 'dots' round a point. */
    burst(kind, p, n, t = T.value) {
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * 6.283; const u = rnd(0.3, 1); const c = [C.a, C.b, C.c][(Math.random() * 3) | 0];
        if (kind === 'stars') spawn(KIND.glint, p.x, p.y, p.z, Math.cos(a) * 2.6 * u, rnd(0.2, 2.6), Math.sin(a) * 2.6 * u, rnd(0.9, 1.9), rnd(0.04, 0.1), c, -0.22, t);
        else if (kind === 'petals') spawn(KIND.petal, p.x + Math.cos(a) * u * 0.7, p.y + rnd(0.2, 1), p.z + Math.sin(a) * u * 0.7, Math.cos(a) * 1.5 * u, rnd(0.6, 1.8), Math.sin(a) * 1.5 * u, rnd(2.6, 4.2), rnd(0.035, 0.06), i % 3 ? P1 : P2, -0.42, t, rnd(-3, 3));
        else if (kind === 'hearts') spawn(KIND.heart, p.x + Math.cos(a) * u * 0.8, p.y + rnd(0, 0.7), p.z + Math.sin(a) * u * 0.8, Math.cos(a) * 0.3, rnd(0.3, 0.7), Math.sin(a) * 0.3, rnd(1.8, 3), rnd(0.05, 0.1), i % 2 ? C.b : C.a, 0.3, t);
        else spawn(KIND.dot, p.x + Math.cos(a) * u * 1.6, p.y + rnd(0, 1.2), p.z + Math.sin(a) * u * 1.6, 0, rnd(0.05, 0.25), 0, rnd(2.5, 5), rnd(0.05, 0.12), c, 0.05, t);
      }
    },
    butterflies(k) { flyWant = k; if (k > 0) flyGo = T.value; },
    /** The crowd's light sticks this frame: put(i, hand, up, strength 0..1, tone 0..1), then done(n). */
    stick(i, p, d, k, tone) { if (i >= SN) return; const j = i * 4; sB.a[j] = p.x; sB.a[j + 1] = p.y; sB.a[j + 2] = p.z; sB.a[j + 3] = k; sB.d[j] = d.x; sB.d[j + 1] = d.y; sB.d[j + 2] = d.z; sB.d[j + 3] = tone; },
    sticks(n) { for (let i = Math.min(SN, n); i < SN; i += 1) sB.a[i * 4 + 3] = 0; sticks.visible = n > 0; if (n > 0) { sA.needsUpdate = sD.needsUpdate = true; } },
    flowers(p, t = T.value) { for (let i = 0; i < FN; i += 1) { const a = i * 2.399; const d = 0.42 + 1.15 * Math.sqrt((i + 0.5) / FN); fA.setXYZW(i, p.x + Math.sin(a) * d, p.y, p.z + Math.cos(a) * d, t + d * 0.5); const c = FC[i % 5]; fK.setXYZW(i, c.r, c.g, c.b, 0.085 + 0.05 * Math.random()); } fA.needsUpdate = fK.needsUpdate = true; },
    /** Where lantern i is at t (its name is written over it: ui.js), and how much it shows. */
    lanternAt(i, t, out) { const j = i * 4; const s = t - lA.array[j + 3]; const r = lB.array[i * 2 + 1]; out.x = lA.array[j] + 0.35 * Math.sin(s * 0.42 + r * 7); out.y = lA.array[j + 1] + s * (0.26 + 0.05 * Math.sin(r * 3)); out.z = lA.array[j + 2] + 0.35 * Math.cos(s * 0.37 + r * 5); return s < 0 || s > 16 ? 0 : Math.min(1, s / 1.6) * Math.min(1, (16 - s) / 4); },
    lantern(x, y, z, size = 1, t = T.value) { const i = lanternHead; lanternHead = (lanternHead + 1) % LN; lA.setXYZW(i, x, y, z, t); lB.setXY(i, size, Math.random() * 6.28); lA.needsUpdate = lB.needsUpdate = true; return i; },
    /** t: the song's time; her: { x, y, z, front }; hands: [left, right, left foot, right foot]; light: how much each leaves; o.warm 0..1 (the chat's hearts); o.k the show's own fade 0..1. */
    tick(t, dt, { her, hands, light, camera, energy = 0.5, beat = 0, k = 1, warm = 0, lively = 0.5, petals = true, fireflies = false }) {
      T.value = t; if (her.head) HEAD.value.copy(her.head); ribbonStep(t, dt, hands, light, camera, 0.85 + 0.55 * warm, 0.085 + 0.03 * energy + 0.025 * warm); rm.uniforms.uG.value = k * (0.8 + 0.35 * warm) * set.ribbons; dm.uniforms.uK.value = k; /* (gone with the show's light, before the stage is cleared) */
      // the air round her: a few motes, petals drifting down in the light; never between the lens and her face (they are born beside and behind her)
      if (dt > 0) {
        motesAt += dt * ((2 + 5 * energy) * set.motes + 14 * warm) * k; while (motesAt > 1) { motesAt -= 1; const a = her.front + rnd(0.7, 5.58); const d = rnd(0.7, 2.7); spawn(fireflies || Math.random() < 0.6 ? KIND.dot : KIND.glint, her.x + Math.sin(a) * d, her.y + rnd(0.1, 1.9), her.z + Math.cos(a) * d, rnd(-0.1, 0.1), rnd(0.02, 0.2), rnd(-0.1, 0.1), rnd(2.5, 4.5), rnd(0.02, 0.045) * (1 + 0.4 * warm), Math.random() < 0.5 ? C.c : C.a, 0.03, t); }
        if (set.fireflies) { fireAt += dt * set.fireflies * k; while (fireAt > 1) { fireAt -= 1; const a = her.front + rnd(0.9, 5.38); const d = rnd(0.8, 2.6); spawn(KIND.dot, her.x + Math.sin(a) * d, her.y + rnd(0.2, 1.6), her.z + Math.cos(a) * d, rnd(-0.2, 0.2), rnd(-0.05, 0.1), rnd(-0.2, 0.2), rnd(3, 5), rnd(0.03, 0.05), FIRE, 0.02, t); } }
        if (set.rain) { rainAt += dt * set.rain * k; while (rainAt > 1) { rainAt -= 1; const a = rnd(0, 6.283); const d = 0.5 + 2.6 * Math.sqrt(Math.random()); spawn(KIND.rain, her.x + Math.sin(a) * d, her.y + 3.1, her.z + Math.cos(a) * d, 0, -3, 0, 0.72, rnd(0.09, 0.15), WET, -2.2, t); } }
        if (petals && set.petals) { petalAt += dt * (0.8 + 2.6 * lively * energy) * set.petals * k; while (petalAt > 1) { petalAt -= 1; const a = her.front + rnd(0.6, 5.7); const d = rnd(0.9, 3.2); spawn(KIND.petal, her.x + Math.sin(a) * d, her.y + rnd(1.9, 2.8), her.z + Math.cos(a) * d, rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2), rnd(4, 6), rnd(0.03, 0.05), Math.random() < 0.6 ? P1 : P2, -0.26, t, rnd(-2, 2)); } }
        flyK += (flyWant - flyK) * Math.min(1, dt * 1.4);
      }
      flies.visible = flyK > 0.01; wm.uniforms.uK.value = flyK;
      if (flies.visible) for (let i = 0; i < BN; i += 1) {
        const b = B[i]; const s = t - flyGo; const out = Math.min(1, s / 1.8); const a = b.p + t * b.w; const r = (b.r + 0.2 * Math.sin(t * 0.8 + b.q)) * (0.25 + 0.75 * out); const x = her.x + Math.sin(a) * r; const z = her.z + Math.cos(a) * r; let y = her.y + (b.h + 0.22 * Math.sin(t * 1.3 + b.q)) * (0.5 + 0.5 * out);
        const vx = Math.cos(a) * b.w; const vz = -Math.sin(a) * b.w; const da = Math.atan2(Math.sin(a - her.lens), Math.cos(a - her.lens)); if (Math.abs(da) < 0.5) y = y < her.y + 1 ? y - 0.35 : y + 0.35; // (before her face: under it or over it)
        wA.setXYZW(i, x, y, z, 0); wH.array[i] = Math.atan2(-vx, -vz);
      }
      if (flies.visible) { wA.needsUpdate = true; wH.needsUpdate = true; }
      pool.position.set(her.x, her.y + 0.012, her.z); fm.uniforms.uK.value = k * (0.05 + 0.12 * night01) * (0.75 + 0.25 * energy + 0.12 * beat + 0.4 * warm);
      flush();
    },
    clear() { for (const h of hist) h.n = 0; pP.array.fill(0); for (let i = 0; i < CAP; i += 1) pP.array[i * 4 + 3] = -1e4; for (const a of ATTR) { a.clearUpdateRanges(); a.needsUpdate = true; } },
    dispose() { scene.remove(root); for (const o of own) o.dispose(); gg.dispose(); atlas.dispose(); },
  };
  return api;
}
