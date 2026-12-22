// Long video 1, sketch 1 (the pilot): "The fire starter". Wordless. docs/TAP-GHEP-01.md, docs/QUAY-PHIM.md.
// Nana shells corn into a pot by a cold camp fire; her match snaps (the baby dragon peeks from behind the planter). He wants to help:
// he blows -> only a sad little puff of smoke from his nose, ashamed -> he braces himself, tiny roar -> ah… ah… AHH (he swells) -> CHOO:
// a ball of fire out of his mouth lights the logs (far too much) and her face -> the pot blows up, popcorn snows on the yard; the pug
// catches kernel after kernel, one bonks the unimpressed cat -> Nana, black with soot, blank stare (crickets) -> the dragon proudly brings
// her an armful of popcorn -> she eats it and laughs -> tag: he hiccups a tiny flame, one kernel pops into her mouth.
// v4 (22/12 evening, after the owner rejected v3): her feet stand still (the kit: a hand clip over a standing body, steps only when she
// travels), smoke and fire come out of HIS nose and mouth (the beast's own breath: fire.js soft smoke, not grey squares at a fixed place),
// the wind-up is the sneeze's own marks (tickle, ah, ah, AHH, CHOO) and he swells on them, every sound passed the CLAP judge
// (sound-judge.py) and a sound on a mark has its burst on it (shoot.mjs -timing.txt). `note`: what the shot shows (the timing report).
import { props } from './cast.mjs';
const FP = [1.0, 7.8]; const NS = [0.45, 7.75]; const DR = [2.4, 7.95]; // the fire ring, Nana's place at it, the dragon's
const PT = [1.62, 7.85]; const LD = [PT[0], PT[1], .33]; // the pot stands ready on the ground beside the ring (the logs stay in sight), its lid
const MATCH = ['nana', .38, -.12, .42]; // the match in her right hand, over the logs (she squats at the ring)
const SQ = [NS[0], NS[1], 0, 1.15]; // the lens on her, squatting
const TUB = [0.1, 6.25]; const PEEK = [0.42, 6.05]; // the planter behind her (seen past her in the match shot), the dragon behind it
const DOG = [-1.2, 8.35]; const CAT = [-2.15, 8.25]; const DOG2 = [1.85, 9.0]; const CAT2 = [2.6, 9.0]; // the pets before, and under the popcorn
const HN = -96; // the dragon at the ring faces her: his breath goes over the logs into her face
const KERN = { cols: ['#ffcf3a', '#f0b020'], speed: .2, up: .2, size: .035, g: 4, drag: 2, life: .7 };
const FIRE = { cols: ['#ff5a1a', '#ff9a20', '#ffd23f', '#fff07a'], speed: .35, up: .3, size: .17, g: -1, drag: 2, life: .45 };
// Own particles, installed once (every shot's js starts with it): popcorn S.popc = bright fluffy pieces that fall slowly and lie a while
// (o: speed up g drag vmax life size sx sz, v: [vx,vy,vz] exact, kill: y where it vanishes (a mouth), bounce: y where it bounces once).
// Smoke is the kit's S.smoke (soft round puffs, fire.js).
const PARTS = `if(!S._pw){S._pw=1;S.pops=[];const o0=S.stepBits;const R=Math.random;
 const lit=(g,k)=>g.traverse(m=>{if(m.isMesh&&m.material&&m.material.emissive){m.material.emissive.copy(m.material.color);m.material.emissiveIntensity=k;}});S.lit=lit;
 for(const k of ['heap1','heap2','heap3','heap4','pop1','pop1b','pophat'])if(obj[k])lit(obj[k].g,.3);
 S.popc=(x,y,z,n,o={})=>{for(let i=0;i<n;i++){const P=[];for(let j=0;j<3;j++){const s=.07+R()*.035;P.push([j?'#ffffff':'#fffdf2',(R()-.5)*.07,(R()-.5)*.06,(R()-.5)*.07,s,s*.88,s,R(),R(),R()])}P.push(['#ffd23f',(R()-.5)*.05,-.035,(R()-.5)*.05,.05,.04,.05]);P.push(['#ffc21a',(R()-.5)*.06,.02,(R()-.5)*.06,.035,.03,.035]);
  const g=S.group(P,1);lit(g,.32);g.position.set(x+(R()-.5)*(o.sx||0),y,z+(R()-.5)*(o.sz||0));const a=R()*6.283,sp=(o.speed||0)*(.5+R()*.7);
  S.pops.push({g,s:(o.size||1)*(.85+R()*.3),v:o.v?{x:o.v[0],y:o.v[1],z:o.v[2]}:{x:Math.sin(a)*sp,y:(o.up||0)*(.6+R()*.6),z:Math.cos(a)*sp},r:R()*6,t:0,life:(o.life||4)*(o.v?1:.85+R()*.3),gr:o.g??1.2,drag:o.drag??1,vmax:o.vmax||1.3,kill:o.kill??-1,bounce:o.bounce??-1,kick:o.kick||[0,0],fade:o.fade||.4});}};
 S.stepBits=(dt)=>{o0(dt);
  S.pops=S.pops.filter(q=>{q.t+=dt;const p=q.g.position;const k=Math.exp(-q.drag*dt);q.v.x*=k;q.v.z*=k;q.v.y=Math.max(-q.vmax,q.v.y-q.gr*dt);
   if(p.y>.06){p.x+=q.v.x*dt;p.y=Math.max(.06,p.y+q.v.y*dt);p.z+=q.v.z*dt;q.g.rotation.set(q.r+q.t*2.5,q.r,q.t*1.7);}
   if(q.bounce>0&&p.y<q.bounce&&q.v.y<0){q.v.y=-q.v.y*.55;q.v.x+=q.kick[0];q.v.z+=q.kick[1];q.bounce=-1;}
   const e=q.life-q.t;q.g.scale.setScalar(q.s*Math.min(1,q.t/.12,e/q.fade)+1e-4);if(e<=0||p.y<q.kill){q.g.parent.remove(q.g);return false}return true;});};}`;
const js = (s = '') => PARTS + s;
let nOnce = 0; const once = (at, code) => { const k = `_o${nOnce += 1}`; return `if(q>=${at}&&!S.${k}){S.${k}=1;${code}}`; };
const popAt = (at, x, y, z, n, o) => once(at, `S.popc(${x},${y},${z},${n},${JSON.stringify(o)});`);
const smoke = (at, x, y, z, size = 1, way = [0, 1, 0]) => once(at, `S.smoke(${x},${y},${z},${JSON.stringify(way)},${size});`);
const stream = (t0, t1, x0, x1, z0, z1, k, o) => `if(q>=${t0}&&q<${t1})S.popc(${x0}+Math.random()*${x1 - x0},${o.y || 3.2},${z0}+Math.random()*${z1 - z0},${k},${JSON.stringify(o)});`;
const soot = (at) => once(at, `const P=S.nana.model.parts.Head;const m=P.material.clone();m.color.set('#4a4440');P.material=m;if(S.nana.model.hat)S.nana.model.hat.material=m;`);
const blink = (t) => [{ t, face: 'asleep' }, { t: t + .13, face: 'stare' }];
const arc = (a, b, T, g) => [(b[0] - a[0]) / T, (b[1] - a[1]) / T + .5 * g * T, (b[2] - a[2]) / T]; // [x,y,z] start -> end in T s under gravity g
const FM = [0.78, 7.86, .26]; // the insert: her fist with the big match over the logs (world places), the head flies off
const DM = [DOG2[0], DOG2[1] + .2]; const catch3 = [.25, 1.15, 2.05]; // the pug's three kernels: dropped from 2.2 m over his mouth, caught
const GIVE = [-0.22, 7.98]; const HG = 109; const NH = -25; // where the dragon stands to give her the popcorn (at her left, facing her), how she sits after the blast (half to him)
const KA = [0.05, .08, 8.25]; const KB = [NS[0] - .12, .9, NS[1] + .25]; // the tag: the kernel the hiccup pops off the ground into her open mouth
const HIT = (t, n, g, k = 1) => [t, n, g, k, 0, 'hit']; // (a sound whose burst lands on t)

export default { id: 's1', hour: 9.5, weather: 'clear', props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 3, from: 0, gain: .3, stop: .5 }, { file: 'accordion-lane-a', shot: 4, to: 6, from: 0, gain: .24, stop: .4 },
    { file: 'teapot-polka-a', shot: 15, to: 17, from: 0, gain: .26, stop: .4 }, { file: 'porch-swing-piano-a', shot: 19, to: 24, from: 0, gain: .26, stop: .6 }],
  start: { fire: { at: FP }, pot: { at: PT }, lid: { at: [2.05, 7.4] }, tub: { at: TUB, h: 20 },
    nana: { at: [1.3, 7.55], h: 45, face: 'hum', clip: 'hold_front' }, cob: { on: ['nana', .78, 0, .4] },
    dog: { at: DOG, h: 20, pose: 'lie', face: 'sleepy' }, cat: { at: CAT, h: 30, pose: 'sit', face: 'neutral' } },
  shots: [
    { note: 'Nana stands at the pot, shells the cob: kernels rain into it; the lid on', d: 3.4, cam: { on: [1.25, 7.75, 0, 1.6], size: 'mid', yaw: 8, pitch: 22 }, js: js(),
      do: { corn: [{ t: 1.0, at: [PT[0], PT[1], .3] }], nana: [{ t: 2.2, face: 'happy' }], lid: [{ t: 2.85, at: [LD[0], LD[1], .7] }, { t: 2.95, at: [LD[0], LD[1], .45] }, { t: 3.05, at: LD }], cob: [{ t: 2.8, h: 45 }] },
      sfx: [[.35, 'corn_pour', .4], [1.3, 'corn_pour', .3, 1.1]], puff: [.4, .7, 1.0, 1.3, 1.6, 1.9, 2.2].map((t) => [t, [1.58, 7.83, .86], 6, KERN]) },
    { note: 'she squats at the cold logs, a match; the dragon peeks from the planter behind her', d: 2.2, cam: { on: [0.55, 7.4, 0, 1.3], size: 'full', yaw: 40, pitch: 12 }, js: js(),
      do: { cob: { at: [2.05, 7.55], h: 30 }, corn: { off: true }, nana: { at: NS, h: 70, clip: 'squat', face: 'focus' }, match: { on: MATCH },
        dragon: [{ at: PEEK, h: 20, pose: 'peek', face: 'happy', look: 'nana' }] } },
    { note: 'insert: the big match strikes the logs and snaps, its head flies off', d: 1.6, cam: { on: [FM[0] + .02, FM[1], .12, .5], size: 'close', yaw: -25, pitch: 12 }, js: js(),
      do: { nana: { off: true }, match: { off: true }, fistmatch: [{ at: FM, h: 0 }, { t: .25, at: [FM[0] + .03, FM[1], FM[2] - .02] }, { t: .45, at: FM }, { t: .8, off: true }], fiststub: [{ t: .8, at: FM, h: 0 }],
        bigtip: [{ t: .8, at: [FM[0], FM[1], FM[2] + .17], tumble: 16 }, ...[[.06, .32], [.13, .42], [.21, .47], [.29, .45], [.37, .37], [.45, .24], [.52, .08]].map(([dx, y], i) => ({ t: .86 + i * .06, at: [FM[0] + dx, FM[1] + .02, FM[2] + y] }))] },
      sfx: [[.22, 'whoosh_b', .2, 1.3], HIT(.8, 'match_snap', .7)], puff: [[.8, [FM[0], FM[1], FM[2] + .19], 10, { cols: ['#c98a45', '#f3dfb0'], speed: .5, up: .8, size: .025, life: .5 }]] },
    { note: 'her frown, the broken stub in her hand', d: 1.5, cam: { on: SQ, size: 'close', yaw: 55, pitch: -2 }, js: js(),
      do: { fiststub: { off: true }, bigtip: { off: true }, stub: { on: ['nana', .5, -.2, .4] }, nana: [{ at: NS, h: 70, face: 'flat' }, { t: .8, face: 'pout' }] } },
    { note: 'the baby dragon behind the planter, eager, hops twice', d: 1.8, cam: { on: 'dragon', size: 'close', yaw: 45, pitch: 4 }, js: js(),
      do: { stub: { off: true }, dragon: [{ at: [PEEK[0] + .12, PEEK[1] + .05], h: 40, pose: 'peek', face: 'happy', look: 'nana' }, { t: .7, pose: 'stand', face: 'happy' }, { t: .85, jump: true }, { t: 1.35, jump: true }] } },
    { note: 'he trots to the fire ring, points at the logs, then proudly at himself (hop); Nana turns to him', d: 3, cam: { on: [1.4, 7.85, 0, 1.15], size: 'full', yaw: 0, pitch: 9 }, js: js(),
      do: { dragon: [{ at: [0.9, 6.75], go: [1.25, 6.9], sec: .5 }, { t: .5, go: DR, sec: 1.3, h: -75 }, { t: 1.9, pose: 'point', face: 'happy' }, { t: 2.4, pose: 'proud', face: 'proud', jump: true }], nana: [{ t: 1.5, h: 85, face: 'surprised' }] },
      sfx: [[.1, 'tiptoe', .3]] },
    { note: 'Nana stands up: go ahead, a smile; he hops', d: 1.8, cam: { on: [1.4, 7.85, 0, 1.6], size: 'full', yaw: 20, pitch: 6 }, js: js(),
      do: { nana: { clip: 'serve', face: 'smile' }, dragon: [{ pose: 'stand', look: 'nana', face: 'happy' }, { t: 1.1, jump: true }] } },
    { note: 'he breathes in and blows at the logs: only a sad little puff of smoke from his nose', d: 2.3, cam: { on: 'dragon', size: 'close', yaw: -35, pitch: 3 }, js: js(),
      do: { nana: { at: NS, h: 85, clip: 'squat', face: 'focus' }, dragon: [{ h: HN, look: null, play: 'puff' }] } },
    { note: 'ashamed, close (the smoke drifts away)', d: 1.7, cam: { on: 'dragon', size: 'face', yaw: -75, pitch: 2 }, js: js(), do: {}, sfx: [[.35, 'dragon_sad_whimper', .42]] },
    { note: 'the pets: the cat looks at us, the pug tilts his head', d: 1.4, cam: { on: ['cat', 'dog'], size: 'mid', yaw: 0, pitch: 5 }, js: js(),
      do: { cat: [{ look: 'lens', face: 'judge' }, { t: .9, face: 'sideeye' }], dog: [{ pose: 'sit', face: 'puzzled', look: [1.85, 7.95, .4], add: { hz: .35 } }] } },
    { note: 'the dragon braces himself: chest out, a tiny roar', d: 1.6, cam: { on: 'dragon', size: 'mid', yaw: -50, pitch: -3 }, js: js(),
      do: { dragon: [{ play: null, h: HN, look: null, pose: 'proud', face: 'angry' }, { t: .3, pose: 'proud', face: 'proud' }] }, sfx: [HIT(.35, 'dragon_roar_baby', .45)] },
    { note: 'the sneeze starts: tickle, ah... ah... he swells', d: 1.1, cam: { on: 'dragon', size: 'mid', yaw: -10, pitch: 2 }, js: js(),
      do: { dragon: [{ sneeze: true, fire: 5 }, { t: .42, scale: 1.12, sec: .3 }, { t: .8, scale: 1.25, sec: .3 }] } },
    { note: 'his face, close: AHHH (swollen)', d: .4, cam: { on: 'dragon', size: 'face', yaw: -65, pitch: 2, dy: .3 }, js: js(),
      do: { dragon: [{ t: .04, scale: 1.45, sec: .34 }] } },
    { note: 'CHOO: a ball of fire out of his mouth over the logs into her face; the logs burn, far too much; she screams, black with soot', d: 2.4, cam: { on: [1.4, 7.85, 0, 1.25], size: 'full', yaw: 0, pitch: 8, shake: .06, shakeFade: true },
      do: { dragon: [{ scale: 1, sec: .18 }], nana: [{ t: .15, face: 'scream' }], flames: [{ t: .35, at: FP, scale: 1.25 }], pot: [{ t: .45, shake: 2 }], lid: [{ t: .45, shake: 2 }] },
      js: js(soot(.3)) },
    { note: 'the pot blows up: the lid shoots up high, a fountain of popcorn', d: 2.4, cam: { on: [PT[0], PT[1], 0, 1.2], size: 'mid', yaw: -15, pitch: 6 },
      do: { pot: [{ shake: 1.2 }], lid: [{ shake: 1.2 }, ...[[.8, 1.0], [.9, 1.5], [1.0, 1.95], [1.1, 2.25], [1.25, 2.45], [1.45, 2.5], [1.7, 2.3], [1.95, 1.8]].map(([t, y], i) => ({ t, at: [LD[0] + .05 * i, LD[1], y], tumble: 8 })), { t: 2.2, off: true }] },
      sfx: [HIT(.8, 'boom', .8), [.85, 'popcorn_burst', .55]],
      js: js(stream(.8, 1.4, PT[0] - .12, PT[0] + .12, PT[1] - .12, PT[1] + .12, 5, { y: .36, speed: 1.4, up: 5, g: 2.6, drag: .4, vmax: 1.6, life: 4.5 }) + smoke(.82, PT[0] - .12, .45, PT[1] + .05, 1.1) + smoke(.88, PT[0] + .14, .5, PT[1], 1.2) + smoke(.98, PT[0], .6, PT[1] + .1, 1.3) + smoke(1.1, PT[0] + .05, .55, PT[1] - .1, 1.1)) },
    { note: 'popcorn snows down over the yard; the pug and the cat look up', d: 2.8, cam: { on: [2.2, 8.9, 0, 2.2], size: 'full', yaw: 15, pitch: 2 },
      do: { flames: { scale: 1 }, heap1: { at: [1.6, 9.1] }, heap2: { at: [-0.5, 8.4] }, heap3: { at: [2.9, 8.8] }, heap4: { at: [1.3, 7.1] },
        dog: { at: DOG2, h: 0, pose: 'sit', face: 'astonished', look: [DOG2[0], DOG2[1], 3] }, cat: { at: CAT2, h: 0, pose: 'sit', face: 'astonished', look: [CAT2[0], CAT2[1], 3] } },
      sfx: [[.1, 'popcorn_burst', .35, .95], [1.4, 'popcorn_burst', .25, 1.05]],
      js: js(stream(0, 2.8, .8, 3.6, 8.2, 9.6, 1, { y: 3.4, speed: .15, g: .8, vmax: 1.1, life: 5 })) },
    { note: 'the pug catches kernel after kernel (chomp x3, gulp); the cat beside, unimpressed', d: 3.6, cam: { on: [2.15, 9.0, 0, .8], size: 'mid', yaw: 0, pitch: -3 },
      do: { dog: [{ face: 'astonished', look: null, add: { hx: -.35, jaw: .35 } }, ...catch3.flatMap((t, i) => [{ t: t + .98, face: 'squint', add: { hx: -.25, jaw: 0 } }, ...(i < 2 ? [{ t: t + 1.35, face: 'astonished', add: { hx: -.35, jaw: .35 } }] : [])])],
        cat: [{ face: 'neutral', look: 'dog', add: {} }, { t: 1.6, face: 'judge', look: 'lens' }, { t: 2.9, face: 'sideeye', look: 'dog' }] },
      sfx: [...catch3.map((t, i) => HIT(t + .98, 'chomp', .55, 1.1 - i * .12)), HIT(catch3[2] + 1.3, 'gulp', .5)],
      js: js(catch3.map((t) => popAt(t, DM[0], 2.2, DM[1], 1, { g: 3, vmax: 3, kill: .6, life: 3 })).join('') + stream(0, 3.6, 1.0, 3.4, 8.2, 8.9, 1, { y: 2.8, speed: .1, g: .8, vmax: 1.1, life: 4 })) },
    { note: 'one kernel bonks off the cat\'s head; she is NOT amused', d: 1.8, cam: { on: 'cat', size: 'face', yaw: -10, pitch: 4 },
      do: { cat: [{ face: 'judge', look: 'lens', add: {} }, { t: .7, face: 'squint', add: { hx: .15 } }, { t: 1.0, face: 'cross', add: {} }] },
      sfx: [HIT(.68, 'bonk_head', .45), HIT(.72, 'boing', .22, 1.3), HIT(1.15, 'cat_meow_annoyed', .45)],
      js: js(popAt(0, CAT2[0], 1.65, CAT2[1] + .08, 1, { g: 3, vmax: 3, bounce: .66, kick: [1.1, .3], life: 2 })) },
    { note: 'Nana, black with soot, a blank stare; smoke curls off her head; she blinks twice (crickets)', d: 4.2, cam: { on: SQ, size: 'close', yaw: -20, pitch: -3, dy: .05 },
      do: { flames: { off: true }, nana: [{ at: NS, h: NH, face: 'stare' }, ...blink(1.5), ...blink(2.9)], pophat: { on: ['nana', 1.36, 0, .05] } },
      sfx: [[.5, 'cricket', .3]], js: js([[.1, -.24, .05], [.7, .2, .02], [1.6, -.2, .08], [2.4, .22, .04], [3.2, -.22, .06]].map(([t, dx, dz]) => smoke(t, NS[0] + dx, 1.12, NS[1] + dz, 1.1, [dx > 0 ? .3 : -.3, 1, 0])).join('')) },
    { note: 'the dragon, proud, with an armful of popcorn (from the heap on the left)', d: 2.2, cam: { on: 'dragon', size: 'face', yaw: 45, pitch: 4 }, js: js(),
      do: { dragon: [{ play: null, at: [-0.9, 8.6], h: 60, pose: 'carry', carry: 'pop1', face: 'proud' }] }, sfx: [HIT(.45, 'dragon_roar_baby', .35, 1.1)] },
    { note: 'he trots to her with it', d: 2.6, cam: { on: [-0.2, 8.1, 0, 1.3], size: 'full', yaw: -10, pitch: 6 }, js: js(),
      do: { dragon: [{ go: GIVE, sec: 1.7, h: HG }, { t: 2.2, face: 'happy' }], nana: [{ face: 'flat' }] }, sfx: [[.1, 'tiptoe', .3]] },
    { note: 'he hands it up, she takes it: her flat face and the popcorn', d: 1.7, cam: { on: [0.12, 7.86, 0, 1.15], size: 'mid', yaw: 15, pitch: 4 }, js: js(),
      do: { dragon: [{ carry: null }], pop1: { on: ['nana', .5, .28, .35] }, nana: { face: 'flat' } } },
    { note: 'she EATS it: mouth wide, a big bite (crunch), chews, then laughs', d: 2.8, cam: { on: SQ, size: 'close', yaw: -25, pitch: -3 }, js: js(),
      do: { nana: [{ face: 'flat' }, { t: .3, face: 'wow' }, { t: .7, face: 'happy' }, { t: 1.0, face: 'smile' }, { t: 1.25, face: 'happy' }, { t: 1.5, face: 'smile' }, { t: 1.8, face: 'laugh' }],
        pop1: [{ t: .2, on: ['nana', .8, 0, .3] }, { t: .7, off: true }], pop1b: [{ t: .7, on: ['nana', .5, .18, .36] }] },
      sfx: [HIT(.7, 'crunch', .55), HIT(1.0, 'crunch', .3, 1.2), HIT(1.3, 'crunch', .3, 1.1)],
      puff: [[.7, [KB[0], KB[2], .95], 8, { cols: ['#ffffff', '#ffd23f'], speed: .5, up: .6, size: .03, life: .6 }]] },
    { note: 'tag: the dragon hiccups a tiny flame; a kernel pops off the ground right into her laughing mouth', d: 1.9, cam: { on: [0.1, 8.0, 0, 1.2], size: 'mid', yaw: -15, pitch: 5 },
      do: { pop1b: { off: true }, nana: [{ face: 'laugh' }, { t: 1.25, face: 'stare' }], dragon: [{ at: GIVE, h: HG, face: 'happy', pose: 'stand' }, { t: .3, jump: .12, face: 'surprised', flame: .7 }, { t: .55, face: 'happy' }] },
      sfx: [HIT(.3, 'dragon_hiccup', .55), HIT(.6, 'boing', .18, 1.6), HIT(1.22, 'gulp', .55)],
      js: js(popAt(.58, KA[0], KA[1], KA[2], 1, { v: arc(KA, KB, .62, 3), g: 3, vmax: 9, life: .62, fade: .08 })) },
    { note: 'the end: her surprised face (one more kernel inside), his sheepish grin', d: 1.8, cam: { on: [0.12, 7.95, 0, 1.0], size: 'close', yaw: -5, pitch: 3 }, js: js(),
      do: { nana: [{ face: 'stare' }, ...blink(1.1)], dragon: [{ h: 25, pose: 'stand', face: 'happy', look: 'lens' }] },
      sfx: [HIT(1.0, 'twinkle', .25)] },
  ] };
