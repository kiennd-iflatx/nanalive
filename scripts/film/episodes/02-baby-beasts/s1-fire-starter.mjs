// Long video 1, sketch 1 (the pilot): "The fire starter". Wordless. docs/TAP-GHEP-01.md, docs/QUAY-PHIM.md.
// Nana wants to pop corn on a camp fire before the porch; her match snaps. The baby dragon wants to help: a sad little
// wisp of smoke, ashamed -> one big breath -> he sneezes a huge flame: the fire is lit (too much), the pot blows up,
// popcorn rains on the yard, the pug and the cat catch it with open mouths -> Nana's face is black with soot, she blinks ->
// the dragon proudly hands her ONE popcorn -> she eats it and smiles. (board: the moment of the storyboard sheet)
// Board v2 (22/12, after the blind test): one failure, one wind-up, fluffy popcorn (own particles, S.pops), the pot explodes.
import { props } from './cast.mjs';
const FP = [1.0, 7.8]; const NS = [0.45, 7.75]; const DR = [2.4, 7.95]; // the fire ring, Nana's place at it, the dragon's
const PT = [1.62, 7.85]; const LD = [PT[0], PT[1], .33]; // the pot stands ready on the ground beside the ring (the logs stay in sight), its lid
const MATCH = ['nana', .38, -.12, .42]; // the match in her right hand, over the logs (she squats at the ring)
const SQ = [NS[0], NS[1], 0, 1.15]; // the lens on her, squatting
const DOG = [-1.2, 8.35]; const CAT = [-2.15, 8.25]; const DOG2 = [1.85, 9.0]; const CAT2 = [2.6, 9.0]; // the pets before, and under the popcorn
const smoke = (o = {}) => ({ cols: ['#9a9a9a', '#b5b5b5', '#7f7f7f'], speed: .06, up: .5, size: .045, g: -.35, drag: 2, life: 2.2, ...o });
const FIRE = { cols: ['#ff5a1a', '#ff9a20', '#ffd23f', '#fff07a'], speed: .35, up: .3, size: .17, g: -1, drag: 2, life: .45 };
// popcorn: fluffy pieces (white lumps and a yellow bit) that fall slowly, as snow, and lie a while on the ground. Installed once.
const POPS = `if(!S._pw){S._pw=1;S.pops=[];const o0=S.stepBits;const C=['#fffaf0','#ffffff','#fff3d6'];
 S.popc=(x,y,z,n,o={})=>{for(let i=0;i<n;i++){const P=[];for(let j=0;j<3;j++){const s=.055+Math.random()*.035;P.push([C[j],(Math.random()-.5)*.07,(Math.random()-.5)*.06,(Math.random()-.5)*.07,s,s*.9,s,Math.random(),Math.random(),Math.random()])}P.push(['#ffd24a',(Math.random()-.5)*.04,-.035,(Math.random()-.5)*.04,.04,.03,.04]);
  const g=S.group(P,1);g.position.set(x+(Math.random()-.5)*(o.sx||0),y,z+(Math.random()-.5)*(o.sz||0));const a=Math.random()*6.283,sp=(o.speed||0)*(.5+Math.random()*.7);
  S.pops.push({g,s:(o.size||1)*(.85+Math.random()*.3),v:{x:Math.sin(a)*sp,y:(o.up||0)*(.6+Math.random()*.6),z:Math.cos(a)*sp},r:Math.random()*6,t:0,life:(o.life||4)*(.85+Math.random()*.3),gr:o.g??1.2,drag:o.drag??1,vmax:o.vmax||1.3,kill:o.kill??-1});}};
 S.stepBits=(dt)=>{o0(dt);S.pops=S.pops.filter(q=>{q.t+=dt;const p=q.g.position;const k=Math.exp(-q.drag*dt);q.v.x*=k;q.v.z*=k;q.v.y=Math.max(-q.vmax,q.v.y-q.gr*dt);
  if(p.y>.06){p.x+=q.v.x*dt;p.y=Math.max(.06,p.y+q.v.y*dt);p.z+=q.v.z*dt;q.g.rotation.set(q.r+q.t*2.5,q.r,q.t*1.7);}
  const e=q.life-q.t;q.g.scale.setScalar(q.s*Math.min(1,q.t/.12,e/.4)+1e-4);if(e<=0||p.y<q.kill){q.g.parent.remove(q.g);return false}return true;});};}`;
const js = (s = '') => POPS + s;
const pop = (at, x, y, z, n, o) => `if(q>=${at}&&!S['_p'+${JSON.stringify(String(at) + x + z)}]){S['_p'+${JSON.stringify(String(at) + x + z)}]=1;S.popc(${x},${y},${z},${n},${JSON.stringify(o)});}`;
const stream = (t0, t1, x0, x1, z0, z1, k, o) => `if(q>=${t0}&&q<${t1})S.popc(${x0}+Math.random()*${x1 - x0},${o.y || 3.2},${z0}+Math.random()*${z1 - z0},${k},${JSON.stringify(o)});`;
const soot = (at) => `const P=S.nana.model.parts.Head;if(q>${at}&&!P._s){P._s=1;const m=P.material.clone();m.color.set('#4a4440');P.material=m;if(S.nana.model.hat)S.nana.model.hat.material=m;}`;
const blink = (t) => [{ t, face: 'asleep' }, { t: t + .13, face: 'stare' }];
const KERN = { cols: ['#ffcf3a', '#f0b020'], speed: .2, up: .2, size: .035, g: 4, drag: 2, life: .7 };
// the breath: a stream of flame squares from his mouth to her face, then flames all round the pot
const MO = [2.06, 7.86, .52]; const MO1 = [2.14, 7.88, .42]; const NF = [0.5, 7.78, .95]; // his mouth (swollen, normal), her face
const blast = Array.from({ length: 14 }, (_, i) => Array.from({ length: 6 }, (_, j) => { const u = (j + 1) / 6; return [.3 + i * .045, [MO[0] + (NF[0] - MO[0]) * u, MO[1] + (NF[1] - MO[1]) * u, MO[2] + (NF[2] - MO[2]) * u], 3, FIRE]; })).flat();

export default { id: 's1', hour: 9.5, weather: 'clear', props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 4, from: 0, gain: .32, stop: .5 }, { file: 'accordion-lane-a', shot: 5, to: 10, from: 0, gain: .26, stop: .4 },
    { file: 'teapot-polka-a', shot: 15, to: 17, from: 0, gain: .3, stop: .4 }, { file: 'porch-swing-piano-a', shot: 19, to: 23, from: 0, gain: .28 }],
  start: { fire: { at: FP }, pot: { at: PT }, lid: { at: [1.55, 7.35] }, tub: { at: [3.35, 7.45], h: -20 },
    nana: { at: [1.3, 7.55], h: 45, face: 'hum', clip: 'hold_front' }, cob: { on: ['nana', .78, 0, .4] },
    dog: { at: DOG, h: 20, pose: 'lie', face: 'sleepy' }, cat: { at: CAT, h: 30, pose: 'sit', face: 'neutral' } },
  shots: [
    // 0 set-up: Nana shells a big corn cob over the pot on the cold camp fire
    { d: 3.4, board: .65, cam: { on: [1.45, 7.7, 0, 1.6], size: 'mid', yaw: 10, pitch: 14 }, js: js(),
      do: { corn: [{ t: 1.4, at: [PT[0], PT[1], .3] }], nana: [{ t: 2.4, face: 'happy' }] }, sfx: [[.2, 'whistle', .25]],
      puff: [.5, .8, 1.1, 1.4, 1.7, 2.0].map((t) => [t, [1.58, 7.83, .86], 6, KERN]) },
    // 1 the kernels in the pot, the cob beside, the lid comes on
    { d: 1.6, board: .4, cam: { on: [PT[0], PT[1], 0, .5], size: 'mid', yaw: 10, pitch: 50, d: 1.7 },
      do: { cob: { at: [2.0, 7.6], h: 30 }, nana: { at: NS, h: 70, clip: 'squat', face: 'focus' }, lid: [{ t: .95, at: [LD[0], LD[1], 1.0] }, { t: 1.05, at: [LD[0], LD[1], .6] }, { t: 1.15, at: LD }], corn: [{ t: 1.17, off: true }] }, sfx: [[1.15, 'clang', .35]] },
    // 2 she squats at the fire ring, a match over the logs
    { d: 1.6, board: .55, cam: { on: [0.75, 7.8, 0, 1.2], size: 'full', yaw: 40, pitch: 16 }, do: { match: { on: MATCH } }, sfx: [[.7, 'SCRATCH', .3]] },
    // 3 the match at the logs: it snaps, its head flies off
    { d: 1.6, board: .57, cam: { on: [0.86, 7.89, .1, .62], size: 'close', yaw: -10, pitch: 22 },
      do: { match: [{ t: .8, off: true }], stub: [{ t: .8, on: MATCH }],
        tip: [{ t: .8, on: ['nana', .5, -.12, .42], tumble: 14 }, ...[[.65, -.2, .5], [.72, -.3, .56], [.66, -.42, .6], [.48, -.5, .64], [.25, -.56, .66], [.05, -.6, .68]].map((o, i) => ({ t: .88 + i * .08, on: ['nana', ...o] })), { t: 1.4, tumble: 0 }] },
      sfx: [[.3, 'SCRATCH', .35], [.8, 'crunch', .7, 1.3]], puff: [[.8, [.75, 7.87, .62], 12, { cols: ['#f3dfb0', '#d8322b', '#c98a45'], speed: .7, up: .9, size: .03, life: .6 }]] },
    // 4 her face: flat. A sigh.
    { d: 1.6, board: .5, cam: { on: SQ, size: 'close', yaw: 55, pitch: -2 }, do: { nana: [{ face: 'flat' }, { t: 1.0, face: 'pout' }], stub: { on: ['nana', .5, -.2, .4] }, tip: { off: true } }, sfx: [[.5, 'sad_trombone', .25]] },
    // 5 beside the flower tub: the baby dragon, eager, hops
    { d: 2, board: .7, cam: { on: 'dragon', size: 'close', yaw: -10, pitch: 4 },
      do: { stub: { off: true }, dragon: [{ at: [2.85, 7.3], h: -50, pose: 'peek', face: 'happy', look: 'nana' }, { t: .9, pose: 'stand', face: 'happy' }, { t: 1.1, jump: true }, { t: 1.6, jump: true }] }, sfx: [[1.1, 'dragon_happy_chirp', .55]] },
    // 6 he trots up, points at the fire, then proudly at himself: let me!
    { d: 3, board: .85, cam: { on: [1.4, 7.85, 0, 1.15], size: 'full', yaw: 0, pitch: 9 },
      do: { dragon: [{ go: DR, sec: 1.4, h: -75 }, { t: 1.5, pose: 'point', face: 'happy' }, { t: 2.2, pose: 'proud', face: 'proud', jump: true }], nana: [{ t: 1.2, h: 85, face: 'surprised' }] }, sfx: [[2.2, 'dragon_happy_chirp', .5, 1.15]] },
    // 7 Nana: go ahead (an open hand to the fire)
    { d: 1.8, board: .6, cam: { on: [1.4, 7.85, 0, 1.6], size: 'full', yaw: 25, pitch: 6 }, do: { nana: { clip: 'serve', face: 'smile', h: 75 }, dragon: [{ pose: 'stand', look: 'nana', face: 'happy' }, { t: 1.1, jump: true }] } },
    // 8 he blows at the logs: only a sad little wisp from his mouth
    { d: 2.2, board: .8, cam: { on: 'dragon', size: 'close', yaw: -30, pitch: 3 }, do: { nana: { clip: 'squat', h: 70, face: 'focus' }, dragon: [{ h: -75, look: null, pose: 'inhale', face: 'ahh' }, { t: 1.3, pose: 'choo', face: 'choo' }] },
      sfx: [[.2, 'inhale', .35], [1.3, 'pfft', .45]], puff: [1.3, 1.38, 1.46, 1.56, 1.68, 1.82].map((t) => [t, [MO1[0] - .1, MO1[1], MO1[2]], 4, smoke({ size: .085, up: .12, g: -.08, speed: .1 })]) },
    // 9 ashamed, big
    { d: 1.7, board: .6, cam: { on: 'dragon', size: 'face', yaw: -70, pitch: 2 }, do: { dragon: { pose: 'shy', face: 'ashamed' } }, sfx: [[.3, 'dragon_sad_whimper', .5]] },
    // 10 the pets: the cat looks at us, the pug tilts his head
    { d: 1.5, board: .6, cam: { on: ['cat', 'dog'], size: 'mid', yaw: 0, pitch: 5 },
      do: { cat: [{ look: 'lens', face: 'judge' }, { t: .9, face: 'sideeye' }], dog: [{ pose: 'sit', face: 'puzzled', look: [1.85, 7.95, .4], add: { hz: .35 } }] }, sfx: [[.5, 'tick', .3]] },
    // 11 one BIG breath: he swells
    { d: 2.4, board: .9, cam: { on: 'dragon', size: 'mid', yaw: 25, pitch: -5 },
      do: { dragon: [{ h: -75, look: null, pose: 'inhale', face: 'ahh' }, ...[1.12, 1.24, 1.36, 1.48].map((s, i) => ({ t: .4 + i * .45, scale: s }))] }, sfx: [[.15, 'INHALE', .55]] },
    // 12 his face, close: nostrils twitch, ah... ah... (music off, nothing else)
    { d: 1.3, board: .7, cam: { on: 'dragon', size: 'face', yaw: -60, pitch: 2, dy: .28 }, do: { dragon: { scale: 1.3, sneeze: true, fire: 5 } } },
    // 13 CHOO: one long flame from his mouth through the pot into her face; the fire is lit, far too much
    { d: 2.4, board: .27, cam: { on: [1.35, 7.85, 0, 1.25], size: 'full', yaw: 0, pitch: 8, shake: .06, shakeFade: true },
      do: { nana: [{ t: .35, face: 'scream' }], flames: [{ t: .45, at: FP, scale: 1.25 }], pot: [{ t: .5, shake: 2 }], lid: [{ t: .5, shake: 2 }] }, flash: .3, js: js(soot(.5)), puff: [...blast, ...[.5, .62, .74, .86].map((t) => [t, [PT[0], PT[1], .15], 6, { ...FIRE, speed: .6, up: 1.2, life: .6 }])] },
    // 14 the pot itself blows up: the lid shoots up high, a fountain of popcorn
    { d: 2.4, board: .5, cam: { on: [PT[0], PT[1], 0, 2.4], size: 'mid', yaw: 25, pitch: 4 },
      do: { dragon: { scale: 1 }, pot: [{ shake: 1.2 }], lid: [{ shake: 1.2 }, ...[[.8, 1.0], [.9, 1.5], [1.0, 1.95], [1.1, 2.25], [1.25, 2.45], [1.45, 2.5], [1.7, 2.3], [1.95, 1.8]].map(([t, y], i) => ({ t, at: [LD[0] + .05 * i, LD[1], y], tumble: 8 })), { t: 2.2, off: true }] },
      sfx: [[.1, 'clatter', .35], [.8, 'boom', .8], [1.0, 'pop_a', .5], [1.2, 'pop_b', .5], [1.4, 'pop_c', .5]], flash: .8,
      js: js(stream(.8, 1.5, PT[0] - .12, PT[0] + .12, PT[1] - .12, PT[1] + .12, 7, { y: .36, speed: 1.4, up: 5, g: 2.6, drag: .4, vmax: 1.6, life: 4.5 })) },
    // 15 popcorn snows down over the yard; the pug and the cat look up
    { d: 3, board: .55, cam: { on: [2.2, 8.9, 0, 2.2], size: 'full', yaw: 15, pitch: 2 },
      do: { flames: { scale: 1 }, heap1: { at: [1.6, 9.1] }, heap2: { at: [-0.5, 8.4] }, heap3: { at: [2.9, 8.8] }, heap4: { at: [1.3, 7.1] },
        dog: { at: DOG2, h: 0, pose: 'sit', face: 'astonished', look: [DOG2[0], DOG2[1], 3] }, cat: { at: CAT2, h: 0, pose: 'sit', face: 'astonished', look: [CAT2[0], CAT2[1], 3] } },
      sfx: [[.3, 'pop_a', .4], [.9, 'pop_b', .35], [1.6, 'pop_c', .4]], js: js(stream(0, 3, .8, 3.6, 8.2, 9.6, 2, { y: 3.4, speed: .15, g: .8, vmax: 1.1, life: 5 })) },
    // 16 the catch: side by side, heads up, mouths wide; popcorn drops right in (chomp, chomp), cheeks full
    { d: 3, board: .4, cam: { on: ['dog', 'cat'], size: 'close', yaw: 0, pitch: -8 },
      do: { dog: [{ face: 'astonished', look: null, add: { hx: -.55, jaw: .4 } }, { t: 1.2, add: { hx: -.4, jaw: 0 }, face: 'squint' }, { t: 1.45, add: { hx: -.55, jaw: .4 }, face: 'astonished' }, { t: 2.3, add: { hx: -.2, jaw: 0 }, face: 'squint' }],
        cat: [{ face: 'astonished', look: null, add: { hx: -.55, jaw: .35 } }, { t: 1.75, add: { hx: -.3, jaw: 0 }, face: 'squint' }] },
      sfx: [[1.2, 'chomp', .6], [1.75, 'chomp', .55, 1.2], [2.3, 'chomp', .6, .9]],
      js: js(pop(.15, DOG2[0], 2.2, DOG2[1] + .2, 1, { g: 3, vmax: 3, kill: .62 }) + pop(.7, CAT2[0], 2.2, CAT2[1] + .18, 1, { g: 3, vmax: 3, kill: .58 }) + pop(1.25, DOG2[0], 2.2, DOG2[1] + .2, 1, { g: 3, vmax: 3, kill: .62 }) + stream(0, 3, 1.2, 3.3, 8.6, 9.4, 1, { y: 2.6, speed: .1, g: .8, vmax: 1.1, life: 4 })) },
    // 17 the cat, in popcorn, delighted
    { d: 1.6, board: .6, cam: { on: 'cat', size: 'face', yaw: -20, pitch: 3 }, do: { cat: [{ face: 'squint', add: { hx: .1 } }] }, sfx: [[.15, 'chomp', .5], [.8, 'cat_trill', .45]], js: js() },
    // 18 Nana: black with soot. She blinks. (half a second of nothing first; held long)
    { d: 3.4, board: .38, cam: { on: SQ, size: 'close', yaw: 20, pitch: -3 },
      do: { flames: { off: true }, nana: [{ face: 'stare', h: 40 }, ...blink(1.0), ...blink(2.0)], pophat: { on: ['nana', 1.36, 0, .05] } },
      sfx: [[1.0, 'blink', .6], [2.0, 'blink', .6]], puff: [[.2, [0.47, 7.75, 1.25], 5, smoke({ size: .07 })], [1.5, [0.4, 7.77, 1.25], 5, smoke({ size: .07 })]], js: js() },
    // 19 the dragon, proud, with ONE popcorn (from the heap on the left)
    { d: 2.2, board: .6, cam: { on: 'dragon', size: 'face', yaw: 45, pitch: 4 }, do: { dragon: [{ play: null, at: [-1.0, 8.05], h: 60, pose: 'carry', carry: 'pop1', face: 'proud' }] }, sfx: [[.4, 'dragon_happy_chirp', .5]], js: js() },
    // 20 he brings it to her, holds it up
    { d: 2.6, board: .85, cam: { on: [0.1, 7.8, 0, 1.3], size: 'full', yaw: -20, pitch: 6 },
      do: { dragon: [{ go: [-0.25, 7.75], sec: 1.4, h: 90 }, { t: 1.5, face: 'happy' }], nana: [{ t: .3, h: -90, face: 'flat' }] }, js: js() },
    // 21 she holds it up: her face and the one popcorn
    { d: 1.8, board: .55, cam: { on: SQ, size: 'close', yaw: -55, pitch: 4 },
      do: { dragon: [{ carry: null }], pop1: { on: ['nana', .5, .28, .35] }, nana: { face: 'flat', h: -70 } }, js: js() },
    // 22 ... eats it, and smiles
    { d: 2.4, board: .75, cam: { on: SQ, size: 'close', yaw: -10, pitch: -3 },
      do: { pop1: [{ t: .3, on: ['nana', .82, .05, .3] }, { t: .55, off: true }], nana: [{ h: -30 }, { t: .6, face: 'happy' }, { t: 1.5, face: 'laugh' }] },
      sfx: [[.6, 'crunch', .5], [.9, 'crunch', .4, 1.2], [1.5, 'giggle', .45]], js: js() },
    // 23 warm: the dragon beams, everybody munches in the popcorn
    { d: 4, board: .55, cam: { on: [0.9, 8.3, 0, 1.2], size: 'full', yaw: -30, pitch: 14 },
      do: { dragon: [{ face: 'inlove', pose: 'clap' }, { t: 1.2, jump: true }], nana: [{ face: 'laugh', h: -60 }], dog: [{ face: 'happy', add: {}, wag: 1, look: null }], cat: [{ face: 'happy', add: {}, look: null }] },
      sfx: [[.5, 'dragon_happy_chirp', .5], [1.3, 'chomp', .35]], js: js() },
  ] };
