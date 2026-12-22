// Long video 1, sketch 1 (the pilot): "The fire starter". Wordless. docs/TAP-GHEP-01.md, docs/QUAY-PHIM.md.
// Nana wants to pop corn on a camp fire before the porch; the matches fail (one breaks, the wind blows the next out).
// The baby dragon wants to help: a tiny puff, nothing, ashamed -> a big breath -> he sneezes a huge flame: the pot blows up,
// popcorn rains on the yard, the pug and the cat catch it with open mouths -> Nana's face is black with soot, she blinks ->
// the dragon proudly hands her ONE popcorn -> she eats it and smiles. (board: the moments of the storyboard sheet)
import { props, POP } from './cast.mjs';
const FP = [1.0, 7.8]; const NS = [0.3, 7.7]; const DR = [1.85, 7.95]; // the fire, Nana's place by it, the dragon's
const PT = [FP[0], FP[1], .3]; const LD = [FP[0], FP[1], .63]; // the pot and its lid
const HAND = ['nana', .52, -.24, .36]; // what she holds up, squatting (in her right hand, beside her face)
const SQ = [NS[0], NS[1], 0, 1.15]; const SIT = [NS[0], NS[1], 0, .95]; // the lens on her, squatting / sitting
const DOG = [-1.3, 8.15]; const CAT = [-1.85, 7.75]; const DOG2 = [1.9, 8.95]; const CAT2 = [2.75, 8.55]; // the pets before and after the run
const smoke = (o = {}) => ({ cols: ['#9a9a9a', '#c8c8c8', '#7d7d7d'], speed: .15, up: .4, size: .07, g: -.6, drag: 1.5, life: 1.8, ...o });
const LEAF = { cols: ['#6aa84a', '#4f8f3a', '#9ccc5a', '#e0b84a'], speed: .7, up: .7, size: .12, g: .3, drag: .3, life: 2.4 };
const POPF = { cols: POP, speed: .6, up: 0, size: .13, g: 3.2, drag: 1, life: 2.6 }; // popcorn falling from the sky
const rain = (t0, t1, x0, x1, z0, z1, n = 10, seed = 1, k = 7) => { const h = (i, j) => { const v = Math.sin((i + 1) * 91.7 * j + seed * 13.1) * 43758.5; return v - Math.floor(v); }; return Array.from({ length: n }, (_, i) => [t0 + (t1 - t0) * i / n, [x0 + (x1 - x0) * h(i, 1), z0 + (z1 - z0) * h(i, 2), 2.6 + h(i, 3)], k, POPF]); };
const soot = (at) => `const P=S.nana.model.parts.Head;if(q>${at}&&!P._s){P._s=1;const m=P.material.clone();m.color.set('#4a4440');P.material=m;if(S.nana.model.hat)S.nana.model.hat.material=m;}`;
const wind = 'S.bits.forEach(b=>{b.v.x+=.12;b.v.y+=.03})';
const blink = (t) => [{ t, face: 'asleep' }, { t: t + .13, face: 'stare' }];

export default { id: 's1', hour: 9.5, weather: 'clear', props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 5, from: 0, gain: .32, stop: .5 }, { file: 'accordion-lane-a', shot: 8, to: 15, from: 0, gain: .26, stop: .4 },
    { file: 'teapot-polka-a', shot: 20, to: 24, from: 0, gain: .3, stop: .4 }, { file: 'porch-swing-piano-a', shot: 27, to: 30, from: 0, gain: .28 }],
  start: { fire: { at: FP }, pot: { at: PT }, lid: { at: [1.55, 7.35] }, tub: { at: [3.35, 7.45], h: -20 },
    nana: { at: [0.45, 7.55], h: 55, face: 'hum', clip: 'hold_front' }, bowl: { on: ['nana', .75, 0, .38] },
    dog: { at: DOG, h: 40, pose: 'lie', face: 'sleepy' }, cat: { at: CAT, h: 50, pose: 'sit', face: 'neutral' } },
  shots: [
    // 0 set-up: Nana pours corn into the pot on the cold fire
    { d: 3, board: .62, cam: { on: [0.75, 7.7, 0, 1.6], size: 'mid', yaw: 18, pitch: 14 },
      do: { corn: [{ t: 1.3, at: [FP[0], FP[1], .64] }], nana: [{ t: 2.3, face: 'happy' }] }, sfx: [[.2, 'whistle', .25]],
      puff: [[.9, [0.95, 7.75, .8], 8, { cols: ['#ffcf3a', '#f0b020'], speed: .25, up: .2, size: .04, g: 4, drag: 2, life: .7 }], [1.2, [0.95, 7.75, .8], 8, { cols: ['#ffcf3a', '#f0b020'], speed: .25, up: .2, size: .04, g: 4, drag: 2, life: .7 }]] },
    // 1 the corn in the pot, the lid on
    { d: 1.4, board: .4, cam: { on: [FP[0], FP[1], .3, .5], size: 'mid', yaw: 10, pitch: 50, d: 1.7 },
      do: { bowl: { off: true }, nana: { at: NS, h: 60, clip: 'squat', face: 'focus' }, lid: [{ t: .75, at: [LD[0], LD[1], 1.0] }, { t: .85, at: [LD[0], LD[1], .8] }, { t: .95, at: LD }], corn: [{ t: .97, off: true }] }, sfx: [[.95, 'clang', .35]] },
    // 2 she squats with a match: it snaps
    { d: 2.6, board: .64, cam: { on: SQ, size: 'mid', yaw: 20, pitch: 6 },
      do: { match: [{ on: HAND }, { t: 1.5, off: true }], stub: [{ t: 1.5, on: HAND }],
        tip: [{ t: 1.5, on: ['nana', .76, -.24, .36], tumble: 14 }, ...[[.9, -.4, .4], [.98, -.55, .42], [.9, -.7, .44], [.6, -.8, .46], [.2, -.85, .48], [0, -.9, .5]].map((o, i) => ({ t: 1.58 + i * .08, on: ['nana', ...o] })), { t: 2.06, tumble: 0 }] },
      sfx: [[.7, 'SCRATCH', .25], [1.5, 'crunch', .7, 1.3]], puff: [[1.5, [.49, 8.09, .76], 10, { cols: ['#f3dfb0', '#d8322b'], speed: .6, up: .8, size: .03, life: .6 }]] },
    // 3 her face: the half match
    { d: 1.4, board: .55, cam: { on: SQ, size: 'close', yaw: 35, pitch: -2 }, do: { nana: { face: 'flat' }, tip: { off: true } }, sfx: [[.5, 'sad_trombone', .25]] },
    // 4 the second match burns: she beams
    { d: 2.2, board: .55, cam: { on: SQ, size: 'mid', yaw: 25, pitch: 4 },
      do: { stub: { off: true }, match2: { on: HAND }, flame: [{ t: .35, on: ['nana', .77, -.24, .36] }], nana: [{ t: .45, face: 'bright' }] },
      sfx: [[.15, 'SCRATCH', .3], [.35, 'fire_puff', .35]] },
    // 5 a gust: leaves across, the flame is gone
    { d: 2, board: .42, cam: { on: [0.5, 7.8, 0, 1.3], size: 'full', yaw: -15, pitch: 6 },
      do: { flame: [{ t: .75, off: true }], match2: [{ t: .75, off: true }], burnt: [{ t: .75, on: HAND }], nana: [{ t: .8, face: 'stare' }] },
      sfx: [[.1, 'gust', .6]], js: wind,
      puff: [[.0, [-0.6, 8.2, 1.0], 16, LEAF], [.15, [-0.4, 8.5, .7], 16, LEAF], [.3, [-0.2, 7.9, 1.3], 14, LEAF], [.45, [0, 8.4, 1.1], 14, LEAF], [.6, [.1, 8.0, .9], 12, LEAF], [.8, [.49, 8.09, .8], 5, smoke()]] },
    // 6 her face, cross, smoke from the burnt match
    { d: 1.5, board: .6, cam: { on: SQ, size: 'close', yaw: 10, pitch: -3 }, do: { nana: { face: 'cross' } },
      puff: [[.05, [.49, 8.09, .8], 5, smoke()], [.5, [.49, 8.09, .8], 5, smoke()]], sfx: [[.2, 'grumble', .35]] },
    // 7 she plops down, sulky; the pets watch
    { d: 2.2, board: .7, cam: { on: [-0.5, 7.9, 0, 1.1], size: 'full', yaw: 35, pitch: 9 },
      do: { burnt: { off: true }, nana: [{ clip: 'sit_floor', face: 'pout' }], cat: [{ t: .8, look: 'nana' }], dog: [{ t: 1.2, look: 'nana', face: 'neutral' }] }, sfx: [[.25, 'thud', .35]] },
    // 8 beside the flower tub: the baby dragon, eager
    { d: 2.1, board: .65, cam: { on: 'dragon', size: 'close', yaw: -10, pitch: 4 },
      do: { dragon: [{ at: [2.85, 7.3], h: -50, pose: 'peek', face: 'happy', look: 'nana' }, { t: 1.1, pose: 'stand', face: 'happy' }, { t: 1.3, jump: true }] }, sfx: [[1.2, 'dragon_happy_chirp', .55]] },
    // 9 he trots up and points at himself: let me!
    { d: 3, board: .88, cam: { on: [1.0, 7.8, 0, 1.0], size: 'full', yaw: 0, pitch: 7 },
      do: { dragon: [{ go: DR, sec: 1.8, h: -75 }, { t: 2, pose: 'point', face: 'proud' }], nana: [{ t: 1.6, face: 'look_r' }] }, sfx: [[2.05, 'dragon_happy_chirp', .5, 1.15]] },
    // 10 Nana: him?
    { d: 1.5, board: .55, cam: { on: SIT, size: 'close', yaw: 15, pitch: -2 }, do: { nana: { face: 'suspect', h: 35 } } },
    // 11 he breathes in at the logs...
    { d: 2.2, board: .8, cam: { on: 'dragon', size: 'mid', yaw: 10, pitch: 3 }, do: { dragon: [{ pose: 'inhale', face: 'ahh' }, { t: 1.4, pose: 'choo', face: 'choo' }] },
      sfx: [[.2, 'inhale', .4], [1.4, 'pfft', .5]], puff: [[1.4, [1.62, 7.99, .45], 10, smoke({ speed: .45, g: -.3, size: .09 })]] },
    // 12 ... nothing. Ashamed
    { d: 1.8, board: .6, cam: { on: 'dragon', size: 'face', yaw: -25, pitch: 2 }, do: { dragon: { pose: 'shy', face: 'ashamed' } }, sfx: [[.3, 'dragon_sad_whimper', .5]] },
    // 13 the cat looks at us
    { d: 1.4, board: .6, cam: { on: 'cat', size: 'close', yaw: 0, pitch: 4 }, do: { cat: [{ look: 'lens', face: 'judge' }, { t: .9, face: 'sideeye' }] }, sfx: [[.5, 'tick', .3]] },
    // 14 Nana gets up to a squat: come on, you can!
    { d: 2.2, board: .65, cam: { on: [1.05, 7.85, 0, 1.25], size: 'full', yaw: 0, pitch: 6 },
      do: { nana: [{ clip: 'squat', face: 'bright', h: 75 }], dragon: [{ t: .3, pose: 'stand', face: 'surprised', look: 'nana' }, { t: 1.3, face: 'proud', jump: true }] }, sfx: [[1.3, 'dragon_happy_chirp', .45, 1.1]] },
    // 15 a BIG breath: he swells
    { d: 2.6, board: .9, cam: { on: 'dragon', size: 'mid', yaw: 20, pitch: -4 },
      do: { dragon: [{ h: -75, look: null, pose: 'inhale', face: 'ahh' }, { t: .6, scale: 1.1 }, { t: 1.1, scale: 1.2 }, { t: 1.6, scale: 1.3 }, { t: 2.1, scale: 1.38 }] }, sfx: [[.2, 'INHALE', .55]] },
    // 16 Nana sees it coming (silence)
    { d: 1.1, board: .6, cam: { on: SQ, size: 'close', yaw: 40, pitch: -2 }, do: { nana: { face: 'worry', h: 70 } } },
    // 17 ah... ah...
    { d: 1.4, board: .75, cam: { on: 'dragon', size: 'close', yaw: -35, pitch: 0 }, do: { dragon: { scale: 1, sneeze: true, fire: 5 } } },
    // 18 CHOO: a huge flame through the pot into her face
    { d: 2, board: .2, cam: { on: [1.0, 7.85, 0, 1.2], size: 'full', yaw: 0, pitch: 6, shake: .06, shakeFade: true },
      do: { nana: [{ t: .25, face: 'scream' }], pot: [{ t: .5, shake: 1.4 }], lid: [{ t: .5, shake: 1.4 }] }, flash: .15, js: soot(.32) },
    // 19 the pot rattles... then BOOM
    { d: 2.2, board: .62, cam: { on: [FP[0], FP[1], .2, .8], size: 'mid', yaw: 25, pitch: 10 },
      do: { pot: [{ shake: 1 }], lid: [{ shake: 1 }, { t: 1.1, at: [LD[0], LD[1], 1.1], tumble: 10 }, { t: 1.25, at: [LD[0] + .1, LD[1], 1.7] }, { t: 1.4, off: true }] },
      sfx: [[.1, 'clatter', .35], [1.1, 'boom', .8]], flash: 1.1,
      puff: [[1.1, [FP[0], FP[1], .66], 70, { cols: POP, speed: 1.6, up: 4.5, size: .12, g: 3.5, drag: .8, life: 2.4 }], [1.2, [FP[0], FP[1], .66], 50, { cols: POP, speed: 2.4, up: 3, size: .1, g: 3.5, drag: .8, life: 2.2 }]] },
    // 20 popcorn rains on the yard
    { d: 2.2, board: .6, cam: { on: [0.7, 8.2, 0, 1.9], size: 'mid', yaw: -12, pitch: 4 },
      do: { heap1: { at: [0.9, 8.6] }, heap2: { at: [-0.7, 8.2] }, heap3: { at: [2.4, 8.7] }, heap4: { at: [1.2, 7.2] } }, sfx: [[.1, 'pop_a', .5], [.35, 'pop_b', .45], [.6, 'pop_c', .5], [.9, 'pop_a', .4, 1.2], [1.2, 'pop_b', .45, .9]],
      puff: rain(0, 2.2, -1.2, 2.8, 7.6, 9.4, 40, 1, 9) },
    // 21 the pug wakes: mouth open
    { d: 1.6, board: .6, cam: { on: 'dog', size: 'close', yaw: -45, pitch: 2 }, do: { dog: [{ pose: 'sit', face: 'astonished', look: [DOG[0], DOG[1] + .4, 3], add: { hx: -.35, jaw: .3 } }] },
      sfx: [[.4, 'pug_snort', .5]], puff: rain(0, 1.6, -2.2, -.6, 8.0, 8.9, 10, 2) },
    // 22 pug and cat run under the rain
    { d: 2.4, board: .4, cam: { on: [0.2, 8.6, 0, 1.0], size: 'full', yaw: 0, pitch: 6 },
      do: { cat: [{ t: .3, go: CAT2, v: 2.2, h: -10, face: 'happy', look: null }], dog: [{ go: DOG2, v: 2.2, h: 10, face: 'pant', add: {}, look: null }] },
      sfx: [[.1, 'scramble', .5]], puff: rain(0, 2.4, 0, 3, 8.3, 9.4, 16, 3) },
    // 23 heads up, mouths open, catching
    { d: 2.4, board: .45, cam: { on: ['dog', 'cat'], size: 'mid', yaw: 0, pitch: -3 },
      do: { dog: [{ pose: 'sit', face: 'astonished', look: [DOG2[0], DOG2[1] + .3, 3], add: { hx: -.4, jaw: .35 } }, { t: .8, jump: .25 }, { t: 1.7, jump: .25 }],
        cat: [{ pose: 'sit', face: 'astonished', look: [CAT2[0], CAT2[1] + .3, 3], add: { hx: -.4, jaw: .3 } }, { t: 1.2, jump: .2 }] },
      sfx: [[.8, 'chomp', .55], [1.2, 'chomp', .5, 1.2], [1.7, 'chomp', .55, .9]], puff: rain(0, 2.4, 1.6, 3.0, 8.7, 9.2, 18, 4, 5) },
    // 24 the cat, delighted
    { d: 1.5, board: .6, cam: { on: 'cat', size: 'close', yaw: -15, pitch: 3 }, do: { cat: [{ face: 'squint', add: { hx: .1 } }] }, sfx: [[.15, 'chomp', .5], [.7, 'cat_trill', .45]] },
    // 25 Nana: black with soot. Blinks. (half a second of nothing first)
    { d: 2.8, board: .4, cam: { on: SQ, size: 'close', yaw: 20, pitch: -3 },
      do: { nana: [{ face: 'stare', h: 40 }, ...blink(.9), ...blink(1.7)], pophat: { on: ['nana', 1.36, 0, .05] } },
      sfx: [[.9, 'blink', .6], [1.7, 'blink', .6]], puff: [[.2, [0.32, 7.7, 1.25], 5, smoke()], [1.3, [0.25, 7.72, 1.25], 5, smoke()]] },
    // 26 the dragon, proud, with ONE popcorn (from the heap on the left)
    { d: 2.2, board: .6, cam: { on: 'dragon', size: 'face', yaw: 45, pitch: 4 }, do: { dragon: [{ play: null, at: [-1.3, 8.05], h: 60, pose: 'carry', carry: 'pop1', face: 'proud' }] }, sfx: [[.4, 'dragon_happy_chirp', .5]] },
    // 27 he brings it to her, holds it up
    { d: 2.8, board: .85, cam: { on: [0.0, 7.8, 0, 1.3], size: 'full', yaw: -20, pitch: 6 },
      do: { dragon: [{ go: [-0.4, 7.72], sec: 1.6, h: 90 }, { t: 1.7, face: 'happy' }], nana: [{ t: .3, h: -90, face: 'flat' }], pophat: { on: ['nana', 1.36, 0, .05] } } },
    // 28 she takes it...
    { d: 1.6, board: .55, cam: { on: SQ, size: 'close', yaw: -60, pitch: 4 },
      do: { dragon: [{ carry: null }], pop1: { on: ['nana', .58, .2, .4] }, nana: { face: 'flat' } } },
    // 29 ... eats it, and smiles
    { d: 2.6, board: .75, cam: { on: SQ, size: 'close', yaw: -10, pitch: -3 },
      do: { pop1: [{ t: .3, on: ['nana', .82, .05, .3] }, { t: .55, off: true }], nana: [{ h: -30 }, { t: .6, face: 'happy' }, { t: 1.5, face: 'laugh' }] },
      sfx: [[.6, 'crunch', .5], [.9, 'crunch', .4, 1.2], [1.5, 'giggle', .45]] },
    // 30 warm: the dragon beams, everybody munches in the popcorn
    { d: 3.4, board: .6, cam: { on: [0.7, 8.3, 0, 1.2], size: 'full', yaw: -30, pitch: 14 },
      do: { dragon: [{ face: 'inlove', pose: 'clap' }, { t: 1.2, jump: true }], nana: [{ face: 'laugh', h: -60 }], dog: [{ face: 'happy', add: {}, wag: 1, look: null }], cat: [{ face: 'happy', add: {}, look: null }] },
      sfx: [[.5, 'dragon_happy_chirp', .5], [1.3, 'chomp', .35]] },
  ] };
