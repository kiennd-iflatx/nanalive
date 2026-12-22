// Long video 1, sketch 1 (the pilot): "The fire starter". Wordless. docs/TAP-GHEP-01.md, docs/QUAY-PHIM.md.
// Nana wants to pop corn on a camp fire before the porch; her match snaps (the baby dragon peeks from behind the planter).
// He wants to help: a sad little wisp of smoke, ashamed -> one big breath -> he sneezes a huge flame: the fire is lit (too
// much), the pot blows up, popcorn snows on the yard; the pug catches kernel after kernel, one bounces off
// the unimpressed cat -> Nana's face is black with soot, she blinks -> the dragon proudly brings her an armful of popcorn ->
// she eats it and laughs -> tag: he hiccups a tiny flame, one last kernel pops into her mouth. (board: a still for the sheet)
// v3 (22/12, after two blind tests): soft smoke (S.smk), bright popcorn (S.popc), the match insert, the pug gag, the tag.
import { props } from './cast.mjs';
const FP = [1.0, 7.8]; const NS = [0.45, 7.75]; const DR = [2.4, 7.95]; // the fire ring, Nana's place at it, the dragon's
const PT = [1.62, 7.85]; const LD = [PT[0], PT[1], .33]; // the pot stands ready on the ground beside the ring (the logs stay in sight), its lid
const MATCH = ['nana', .38, -.12, .42]; // the match in her right hand, over the logs (she squats at the ring)
const SQ = [NS[0], NS[1], 0, 1.15]; // the lens on her, squatting
const TUB = [0.1, 6.25]; const PEEK = [0.42, 6.05]; // the planter behind her (seen past her in the match shot), the dragon behind it
const DOG = [-1.2, 8.35]; const CAT = [-2.15, 8.25]; const DOG2 = [1.85, 9.0]; const CAT2 = [2.6, 9.0]; // the pets before, and under the popcorn
const FIRE = { cols: ['#ff5a1a', '#ff9a20', '#ffd23f', '#fff07a'], speed: .35, up: .3, size: .17, g: -1, drag: 2, life: .45 };
const KERN = { cols: ['#ffcf3a', '#f0b020'], speed: .2, up: .2, size: .035, g: 4, drag: 2, life: .7 };
// Own particles, installed once (every shot's js starts with it): popcorn S.popc = bright fluffy pieces that fall slowly and lie a while
// (o: speed up g drag vmax life size sx sz, v: [vx,vy,vz] exact, kill: y where it vanishes (a mouth), bounce: y where it bounces once);
// smoke S.smk = soft see-through whitish puffs that rise, grow and fade.
const PARTS = `if(!S._pw){S._pw=1;S.pops=[];S.smks=[];const o0=S.stepBits;const R=Math.random;
 const lit=(g,k)=>g.traverse(m=>{if(m.isMesh&&m.material&&m.material.emissive){m.material.emissive.copy(m.material.color);m.material.emissiveIntensity=k;}});S.lit=lit;
 for(const k of ['heap1','heap2','heap3','heap4','pop1','pop1b','pophat'])if(obj[k])lit(obj[k].g,.3);
 S.popc=(x,y,z,n,o={})=>{for(let i=0;i<n;i++){const P=[];for(let j=0;j<3;j++){const s=.07+R()*.035;P.push([j?'#ffffff':'#fffdf2',(R()-.5)*.07,(R()-.5)*.06,(R()-.5)*.07,s,s*.88,s,R(),R(),R()])}P.push(['#ffd23f',(R()-.5)*.05,-.035,(R()-.5)*.05,.05,.04,.05]);P.push(['#ffc21a',(R()-.5)*.06,.02,(R()-.5)*.06,.035,.03,.035]);
  const g=S.group(P,1);lit(g,.32);g.position.set(x+(R()-.5)*(o.sx||0),y,z+(R()-.5)*(o.sz||0));const a=R()*6.283,sp=(o.speed||0)*(.5+R()*.7);
  S.pops.push({g,s:(o.size||1)*(.85+R()*.3),v:o.v?{x:o.v[0],y:o.v[1],z:o.v[2]}:{x:Math.sin(a)*sp,y:(o.up||0)*(.6+R()*.6),z:Math.cos(a)*sp},r:R()*6,t:0,life:(o.life||4)*(o.v?1:.85+R()*.3),gr:o.g??1.2,drag:o.drag??1,vmax:o.vmax||1.3,kill:o.kill??-1,bounce:o.bounce??-1,kick:o.kick||[0,0],fade:o.fade||.4});}};
 S.smk=(x,y,z,n,o={})=>{for(let i=0;i<n;i++){const P=[];for(let j=0;j<3;j++)P.push([['#f4f4f4','#e2e2e2','#d2d2d2'][j],(R()-.5)*.06,(R()-.5)*.05,(R()-.5)*.06,.08,.075,.08,R(),R(),R()]);const g=S.group(P,1);
  g.children.forEach(m=>{m.material.transparent=true;m.material.depthWrite=false;m.castShadow=false;});g.position.set(x,y,z);
  S.smks.push({g,t:-(o.dl||0)*i/Math.max(1,n),life:(o.life||1.8)*(.8+R()*.4),v:{x:(R()-.5)*(o.speed||.08)+(o.dx||0),y:(o.up||.28)*(.7+R()*.6),z:(R()-.5)*(o.speed||.08)},s0:(o.size||1)*(.8+R()*.4),gw:o.grow||2.4,a0:o.alpha||.7,r:R()*6});g.visible=false;}};
 S.stepBits=(dt)=>{o0(dt);
  S.pops=S.pops.filter(q=>{q.t+=dt;const p=q.g.position;const k=Math.exp(-q.drag*dt);q.v.x*=k;q.v.z*=k;q.v.y=Math.max(-q.vmax,q.v.y-q.gr*dt);
   if(p.y>.06){p.x+=q.v.x*dt;p.y=Math.max(.06,p.y+q.v.y*dt);p.z+=q.v.z*dt;q.g.rotation.set(q.r+q.t*2.5,q.r,q.t*1.7);}
   if(q.bounce>0&&p.y<q.bounce&&q.v.y<0){q.v.y=-q.v.y*.55;q.v.x+=q.kick[0];q.v.z+=q.kick[1];q.bounce=-1;}
   const e=q.life-q.t;q.g.scale.setScalar(q.s*Math.min(1,q.t/.12,e/q.fade)+1e-4);if(e<=0||p.y<q.kill){q.g.parent.remove(q.g);return false}return true;});
  S.smks=S.smks.filter(q=>{q.t+=dt;if(q.t<0)return true;q.g.visible=true;const u=q.t/q.life;const p=q.g.position;p.x+=q.v.x*dt;p.y+=q.v.y*dt;p.z+=q.v.z*dt;q.v.y*=Math.exp(-.4*dt);
   q.g.scale.setScalar(q.s0*(1+(q.gw-1)*Math.sqrt(u))+1e-4);q.g.rotation.set(q.r+u*.8,q.r+u,0);const a=q.a0*Math.min(1,u/.12)*Math.pow(Math.max(0,1-u),1.3);q.g.children.forEach(m=>{m.material.opacity=a;});
   if(u>=1){q.g.parent.remove(q.g);return false}return true;});};}`;
const js = (s = '') => PARTS + s;
let nOnce = 0; const once = (at, code) => { const k = `_o${nOnce += 1}`; return `if(q>=${at}&&!S.${k}){S.${k}=1;${code}}`; };
const popAt = (at, x, y, z, n, o) => once(at, `S.popc(${x},${y},${z},${n},${JSON.stringify(o)});`);
const smkAt = (at, x, y, z, n, o = {}) => once(at, `S.smk(${x},${y},${z},${n},${JSON.stringify(o)});`);
const stream = (t0, t1, x0, x1, z0, z1, k, o) => `if(q>=${t0}&&q<${t1})S.popc(${x0}+Math.random()*${x1 - x0},${o.y || 3.2},${z0}+Math.random()*${z1 - z0},${k},${JSON.stringify(o)});`;
const soot = (at) => once(at, `const P=S.nana.model.parts.Head;const m=P.material.clone();m.color.set('#4a4440');P.material=m;if(S.nana.model.hat)S.nana.model.hat.material=m;`);
const blink = (t) => [{ t, face: 'asleep' }, { t: t + .13, face: 'stare' }];
const arc = (a, b, T, g) => [(b[0] - a[0]) / T, (b[1] - a[1]) / T + .5 * g * T, (b[2] - a[2]) / T]; // [x,y,z] start -> end in T s under gravity g
// the breath: a stream of flame squares from his mouth to her face, then flames all round the pot
const MO = [2.06, 7.86, .52]; const MO1 = [2.14, 7.88, .42]; const NF = [0.5, 7.78, .95]; // his mouth (swollen, normal), her face
const blast = Array.from({ length: 14 }, (_, i) => Array.from({ length: 6 }, (_, j) => { const u = (j + 1) / 6; return [.3 + i * .045, [MO[0] + (NF[0] - MO[0]) * u, MO[1] + (NF[1] - MO[1]) * u, MO[2] + (NF[2] - MO[2]) * u], 3, FIRE]; })).flat();
// the insert: her fist with the big match over the logs (world places), the head flies off
const FM = [0.78, 7.86, .26];
// the pug's three kernels: dropped from 2.2 m over his mouth, caught (cheeks grow); the one that bounces off the cat
const DM = [DOG2[0], DOG2[1] + .2]; const catch3 = [.25, 1.15, 2.05];
// the tag: the kernel the hiccup pops off the ground into her open mouth (she faces -30: the mouth .28 before her face)
const KA = [0.0, .1, 7.78]; const KB = [NS[0] - .14, .9, NS[1] + .24];

export default { id: 's1', hour: 9.5, weather: 'clear', props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 3, from: 0, gain: .3, stop: .5 }, { file: 'accordion-lane-a', shot: 4, to: 9, from: 0, gain: .24, stop: .4 },
    { file: 'teapot-polka-a', shot: 14, to: 16, from: 0, gain: .26, stop: .4 }, { file: 'porch-swing-piano-a', shot: 18, to: 21, from: 0, gain: .26, stop: .6 }],
  start: { fire: { at: FP }, pot: { at: PT }, lid: { at: [2.05, 7.4] }, tub: { at: TUB, h: 20 },
    nana: { at: [1.3, 7.55], h: 45, face: 'hum', clip: 'hold_front' }, cob: { on: ['nana', .78, 0, .4] },
    dog: { at: DOG, h: 20, pose: 'lie', face: 'sleepy' }, cat: { at: CAT, h: 30, pose: 'sit', face: 'neutral' } },
  shots: [
    // 0 set-up: Nana shells a big corn cob into the pot beside the cold camp fire; the lid on
    { d: 3.6, board: .5, cam: { on: [1.25, 7.75, 0, 1.6], size: 'mid', yaw: 8, pitch: 22 }, js: js(),
      do: { corn: [{ t: 1.0, at: [PT[0], PT[1], .3] }], nana: [{ t: 2.3, face: 'happy' }], lid: [{ t: 3.05, at: [LD[0], LD[1], .7] }, { t: 3.15, at: [LD[0], LD[1], .45] }, { t: 3.25, at: LD }], cob: [{ t: 3.0, h: 45 }] },
      sfx: [[.2, 'whistle', .22], [3.25, 'clang', .3]], puff: [.4, .7, 1.0, 1.3, 1.6, 1.9, 2.2].map((t) => [t, [1.58, 7.83, .86], 6, KERN]) },
    // 1 she squats at the fire ring, a match over the logs; behind her, the baby dragon peeks from behind the planter
    { d: 2.2, board: .6, cam: { on: [0.55, 7.4, 0, 1.3], size: 'full', yaw: 40, pitch: 12 }, js: js(),
      do: { cob: { at: [2.05, 7.55], h: 30 }, corn: { off: true }, nana: { at: NS, h: 70, clip: 'squat', face: 'focus' }, match: { on: MATCH },
        dragon: [{ at: PEEK, h: 20, pose: 'peek', face: 'happy', look: 'nana' }] }, sfx: [[1.0, 'scratch', .3]] },
    // 2 the insert: the big match at the logs snaps in two, the head pops off
    { d: 1.6, board: .62, cam: { on: [FM[0] + .02, FM[1], .12, .5], size: 'close', yaw: -25, pitch: 12 }, js: js(),
      do: { nana: { off: true }, match: { off: true }, fistmatch: [{ at: FM, h: 0 }, { t: .25, at: [FM[0] + .03, FM[1], FM[2] - .02] }, { t: .45, at: FM }, { t: .8, off: true }], fiststub: [{ t: .8, at: FM, h: 0 }],
        bigtip: [{ t: .8, at: [FM[0], FM[1], FM[2] + .17], tumble: 16 }, ...[[.06, .32], [.13, .42], [.21, .47], [.29, .45], [.37, .37], [.45, .24], [.52, .08]].map(([dx, y], i) => ({ t: .86 + i * .06, at: [FM[0] + dx, FM[1] + .02, FM[2] + y] }))] },
      sfx: [[.15, 'scratch', .35], [.8, 'crunch', .75, 1.45], [.81, 'click_a', .4], [1.3, 'tick_a', .3]], puff: [[.8, [FM[0], FM[1], FM[2] + .19], 10, { cols: ['#c98a45', '#f3dfb0'], speed: .5, up: .8, size: .025, life: .5 }]] },
    // 3 her frown, the stub in her hand
    { d: 1.5, board: .55, cam: { on: SQ, size: 'close', yaw: 55, pitch: -2 }, js: js(),
      do: { fiststub: { off: true }, bigtip: { off: true }, stub: { on: ['nana', .5, -.2, .4] }, nana: [{ at: NS, h: 70, face: 'flat' }, { t: .9, face: 'pout' }] }, sfx: [[.45, 'sad_trombone', .22]] },
    // 4 the baby dragon behind the planter, eager, hops
    { d: 1.8, board: .7, cam: { on: 'dragon', size: 'close', yaw: -15, pitch: 4 }, js: js(),
      do: { stub: { off: true }, dragon: [{ at: [PEEK[0] + .12, PEEK[1] + .05], h: 40, pose: 'peek', face: 'happy', look: 'nana' }, { t: .7, pose: 'stand', face: 'happy' }, { t: .85, jump: true }, { t: 1.35, jump: true }] },
      sfx: [[.85, 'dragon_happy_chirp', .5]] },
    // 5 he trots to the fire, points at it, then proudly at himself: let me!
    { d: 3, board: .88, cam: { on: [1.4, 7.85, 0, 1.15], size: 'full', yaw: 0, pitch: 9 }, js: js(),
      do: { dragon: [{ at: [0.9, 6.75], go: [1.25, 6.9], sec: .3 }, { t: .3, go: DR, sec: 1.2, h: -75 }, { t: 1.6, pose: 'point', face: 'happy' }, { t: 2.2, pose: 'proud', face: 'proud', jump: true }], nana: [{ t: 1.2, h: 85, face: 'surprised' }] },
      sfx: [[.1, 'tiptoe', .3], [2.2, 'dragon_happy_chirp', .5, 1.15]] },
    // 6 Nana: go ahead
    { d: 1.8, board: .6, cam: { on: [1.4, 7.85, 0, 1.6], size: 'full', yaw: 20, pitch: 6 }, js: js(), do: { nana: { clip: 'serve', face: 'smile', h: 75 }, dragon: [{ pose: 'stand', look: 'nana', face: 'happy' }, { t: 1.1, jump: true }] } },
    // 7 he blows at the logs: only a sad little wisp of smoke from his mouth
    { d: 2.2, board: .82, cam: { on: 'dragon', size: 'close', yaw: -30, pitch: 3 }, js: js(smkAt(1.3, MO1[0] - .08, MO1[2], MO1[1], 4, { dl: .45, up: .22, dx: -.08, size: .9, life: 1.8 })),
      do: { nana: { clip: 'squat', h: 70, face: 'focus' }, dragon: [{ h: -75, look: null, pose: 'inhale', face: 'ahh' }, { t: 1.3, pose: 'choo', face: 'choo' }] }, sfx: [[.2, 'inhale', .3], [1.3, 'pfft', .45]] },
    // 8 ashamed, big
    { d: 1.6, board: .6, cam: { on: 'dragon', size: 'face', yaw: -70, pitch: 2 }, js: js(), do: { dragon: { pose: 'shy', face: 'ashamed' } }, sfx: [[.3, 'dragon_sad_whimper', .45]] },
    // 9 the pets: the cat looks at us, the pug tilts his head
    { d: 1.4, board: .6, cam: { on: ['cat', 'dog'], size: 'mid', yaw: 0, pitch: 5 }, js: js(),
      do: { cat: [{ look: 'lens', face: 'judge' }, { t: .9, face: 'sideeye' }], dog: [{ pose: 'sit', face: 'puzzled', look: [1.85, 7.95, .4], add: { hz: .35 } }] }, sfx: [[.5, 'tick_b', .3]] },
    // 10 one BIG breath: he swells
    { d: 2.4, board: .9, cam: { on: 'dragon', size: 'mid', yaw: 25, pitch: -5 }, js: js(),
      do: { dragon: [{ h: -75, look: null, pose: 'inhale', face: 'ahh' }, ...[1.12, 1.24, 1.36, 1.48].map((s, i) => ({ t: .4 + i * .45, scale: s }))] }, sfx: [[.15, 'inhale', .55]] },
    // 11 his face, close: ah... ah... (music off)
    { d: 1.3, board: .7, cam: { on: 'dragon', size: 'face', yaw: -60, pitch: 2, dy: .28 }, js: js(), do: { dragon: { scale: 1.3, sneeze: true, fire: 5 } } },
    // 12 CHOO: one long flame from his mouth past the pot into her face; the fire is lit, far too much
    { d: 2.4, board: .27, cam: { on: [1.35, 7.85, 0, 1.25], size: 'full', yaw: 0, pitch: 8, shake: .06, shakeFade: true },
      do: { nana: [{ t: .35, face: 'scream' }], flames: [{ t: .45, at: FP, scale: 1.25 }], pot: [{ t: .5, shake: 2 }], lid: [{ t: .5, shake: 2 }] }, flash: .3,
      js: js(soot(.5)), sfx: [[.3, 'skill_hoa_cast_a', .45], [.45, 'whoosh_b', .35], [.55, 'hit_burn_a', .35]],
      puff: [...blast, ...[.5, .62, .74, .86].map((t) => [t, [PT[0], PT[1], .15], 6, { ...FIRE, speed: .6, up: 1.2, life: .6 }])] },
    // 13 the pot itself blows up: the lid shoots up high, a fountain of popcorn
    { d: 2.4, board: .5, cam: { on: [PT[0], PT[1], 0, 2.4], size: 'mid', yaw: 25, pitch: 4 },
      do: { dragon: { scale: 1 }, pot: [{ shake: 1.2 }], lid: [{ shake: 1.2 }, ...[[.8, 1.0], [.9, 1.5], [1.0, 1.95], [1.1, 2.25], [1.25, 2.45], [1.45, 2.5], [1.7, 2.3], [1.95, 1.8]].map(([t, y], i) => ({ t, at: [LD[0] + .05 * i, LD[1], y], tumble: 8 })), { t: 2.2, off: true }] },
      sfx: [[.1, 'clatter', .3], [.8, 'boom', .8], [.85, 'firework_a', .35], [1.0, 'pop_a', .45], [1.2, 'pop_b', .45], [1.4, 'pop_c', .45], [1.65, 'pop_a', .35, 1.2]], flash: .8,
      js: js(stream(.8, 1.4, PT[0] - .12, PT[0] + .12, PT[1] - .12, PT[1] + .12, 5, { y: .36, speed: 1.4, up: 5, g: 2.6, drag: .4, vmax: 1.6, life: 4.5 })) },
    // 14 popcorn snows down over the yard; the pug and the cat look up
    { d: 2.8, board: .55, cam: { on: [2.2, 8.9, 0, 2.2], size: 'full', yaw: 15, pitch: 2 },
      do: { flames: { scale: 1 }, heap1: { at: [1.6, 9.1] }, heap2: { at: [-0.5, 8.4] }, heap3: { at: [2.9, 8.8] }, heap4: { at: [1.3, 7.1] },
        dog: { at: DOG2, h: 0, pose: 'sit', face: 'astonished', look: [DOG2[0], DOG2[1], 3] }, cat: { at: CAT2, h: 0, pose: 'sit', face: 'astonished', look: [CAT2[0], CAT2[1], 3] } },
      sfx: [.2, .5, .75, 1.1, 1.4, 1.8, 2.1, 2.5].map((t, i) => [t, ['pop_a', 'pop_b', 'pop_c'][i % 3], .25 + (i % 2) * .1, .9 + (i % 3) * .1]),
      js: js(stream(0, 2.8, .8, 3.6, 8.2, 9.6, 1, { y: 3.4, speed: .15, g: .8, vmax: 1.1, life: 5 })) },
    // 15 the pug catches kernel after kernel (chomp, chomp, gulp); the cat beside, unimpressed (cheeks that puff: the kit has none, a prop read as slabs)
    { d: 3.6, board: .8, cam: { on: [2.15, 9.0, 0, .8], size: 'mid', yaw: 0, pitch: -3 },
      do: { dog: [{ face: 'astonished', look: null, add: { hx: -.35, jaw: .35 } }, ...catch3.flatMap((t, i) => [{ t: t + .98, face: 'squint', add: { hx: -.25, jaw: 0 } }, ...(i < 2 ? [{ t: t + 1.35, face: 'astonished', add: { hx: -.35, jaw: .35 } }] : [])])],
        cat: [{ face: 'neutral', look: 'dog', add: {} }, { t: 1.6, face: 'judge', look: 'lens' }, { t: 2.9, face: 'sideeye', look: 'dog' }] },
      sfx: [...catch3.map((t, i) => [t + .98, 'chomp', .55, 1.1 - i * .12]), [catch3[2] + 1.3, 'gulp', .45], [2.9, 'pug_snort', .4]],
      js: js(catch3.map((t) => popAt(t, DM[0], 2.2, DM[1], 1, { g: 3, vmax: 3, kill: .6, life: 3 })).join('') + stream(0, 3.6, 1.0, 3.4, 8.2, 8.9, 1, { y: 2.8, speed: .1, g: .8, vmax: 1.1, life: 4 })) },
    // 16 one kernel bonks off the cat's head; she is NOT amused
    { d: 1.8, board: .45, cam: { on: 'cat', size: 'face', yaw: -10, pitch: 4 },
      do: { cat: [{ face: 'judge', look: 'lens', add: {} }, { t: .7, face: 'squint', add: { hx: .15 } }, { t: 1.0, face: 'cross', add: {} }] },
      sfx: [[.68, 'bonk_head', .45], [.7, 'boing', .25, 1.3], [1.15, 'cat_meow_annoyed', .45]],
      js: js(popAt(0, CAT2[0], 1.65, CAT2[1] + .08, 1, { g: 3, vmax: 3, bounce: .66, kick: [1.1, .3], life: 2 })) },
    // 17 Nana: black with soot. She blinks. (half a second of nothing first; held long)
    { d: 3.4, board: .38, cam: { on: SQ, size: 'close', yaw: 20, pitch: -3 },
      do: { flames: { off: true }, nana: [{ face: 'stare', h: 40 }, ...blink(1.0), ...blink(2.0)], pophat: { on: ['nana', 1.36, 0, .05] } },
      sfx: [[1.0, 'blink', .55], [2.0, 'blink', .55]], js: js(smkAt(.15, NS[0], 1.3, NS[1], 4, { dl: 1.6, up: .3, size: 1.1 }) + smkAt(1.9, NS[0] - .05, 1.3, NS[1] + .02, 3, { dl: 1.2, up: .3, size: 1.1 })) },
    // 18 the dragon, proud, with an armful of popcorn (from the heap on the left)
    { d: 2.2, board: .6, cam: { on: 'dragon', size: 'face', yaw: 45, pitch: 4 }, js: js(), do: { dragon: [{ play: null, at: [-1.0, 8.05], h: 60, pose: 'carry', carry: 'pop1', face: 'proud' }] }, sfx: [[.4, 'dragon_happy_chirp', .5]] },
    // 19 he brings it to her, holds it up
    { d: 2.6, board: .85, cam: { on: [0.1, 7.8, 0, 1.3], size: 'full', yaw: -20, pitch: 6 }, js: js(),
      do: { dragon: [{ go: [-0.25, 7.75], sec: 1.4, h: 90 }, { t: 1.5, face: 'happy' }], nana: [{ t: .3, h: -90, face: 'flat' }] }, sfx: [[.1, 'tiptoe', .3]] },
    // 20 she holds it up: her face and the popcorn
    { d: 1.7, board: .55, cam: { on: SQ, size: 'close', yaw: -55, pitch: 4 }, js: js(),
      do: { dragon: [{ carry: null }], pop1: { on: ['nana', .5, .28, .35] }, nana: { face: 'flat', h: -70 } } },
    // 21 she EATS it: mouth wide, a big bite, chews, then laughs
    { d: 2.8, board: .32, cam: { on: SQ, size: 'close', yaw: -10, pitch: -3 }, js: js(),
      do: { nana: [{ h: -30, face: 'flat' }, { t: .3, face: 'wow' }, { t: .7, face: 'happy' }, { t: 1.0, face: 'smile' }, { t: 1.25, face: 'happy' }, { t: 1.5, face: 'smile' }, { t: 1.8, face: 'laugh' }],
        pop1: [{ t: .2, on: ['nana', .8, 0, .3] }, { t: .7, off: true }], pop1b: [{ t: .7, on: ['nana', .62, .05, .32] }] },
      sfx: [[.7, 'crunch', .55], [1.0, 'crunch', .3, 1.2], [1.3, 'crunch', .3, 1.1], [1.8, 'giggle', .45]],
      puff: [[.7, [NS[0] - .12, NS[1] + .25, .95], 8, { cols: ['#ffffff', '#ffd23f'], speed: .5, up: .6, size: .03, life: .6 }]] },
    // 22 the tag: the dragon hiccups a tiny flame; one kernel pops off the ground right into her laughing mouth
    { d: 1.9, board: .45, cam: { on: [0.15, 7.85, 0, 1.25], size: 'mid', yaw: -15, pitch: 5 },
      do: { pop1b: { off: true }, nana: [{ face: 'laugh', h: -30 }, { t: 1.25, face: 'stare' }], dragon: [{ h: 70, face: 'happy', pose: 'stand' }, { t: .3, jump: .12, face: 'surprised' }, { t: .55, face: 'happy' }] },
      sfx: [[.3, 'pop_b', .45, 1.3], [.32, 'fire_puff', .3], [.55, 'pop_c', .45], [1.2, 'gulp', .55]],
      puff: [[.32, [KA[0] - .1, KA[2], .4], 5, { ...FIRE, size: .07, speed: .3, life: .35 }]],
      js: js(popAt(.55, KA[0], KA[1], KA[2], 1, { v: arc([KA[0], KA[1], KA[2]], KB, .65, 3), g: 3, vmax: 9, life: .65, fade: .08 })) },
    // 23 the end: her surprised face (one more kernel inside), his sheepish grin
    { d: 1.8, board: .5, cam: { on: [0.1, 7.8, 0, 1.1], size: 'close', yaw: -10, pitch: 3 }, js: js(),
      do: { nana: [{ face: 'stare' }, ...blink(1.1)], dragon: [{ h: 25, pose: 'stand', face: 'happy', look: 'lens' }] },
      sfx: [[.5, 'dragon_happy_chirp', .4, .9], [1.0, 'twinkle', .25]] },
  ] };
