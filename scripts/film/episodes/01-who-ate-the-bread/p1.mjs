// Part 1: the bread is gone. Morning; breakfast is laid in the garden, before the porch (on the porch the posts and the rail stand before every face).
import { props } from './cast.mjs';
const T = [1.6, 7.2], P = [1.5, 7.24, .53], N = [.7, 7.25], D = [2.55, 7.3];
const C = { cols: ['#e0ab5c', '#b8722f', '#f6deb0'], speed: 1.1, up: 1.3, size: .035 };
const F = c => ({ cols: ['#ffffff', c], up: 2, size: .07 });
const bite = t => [[t, 'crunch', .9], [t + .02, 'bonk', .15]];
const thump = (a, b) => Array.from({ length: Math.floor((b - a) / .24) }, (_, i) => [a + i * .24, 'bonk', .13]);
const away = (...k) => Object.fromEntries(k.map(n => [n, { off: true }]));
export default { id: 'p1', hour: 9, weather: 'clear', props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 1, from: 0, gain: .35, stop: .45 }, { file: 'accordion-lane-a', shot: 8, to: 14, from: 0, gain: .26 }],
  start: { table: { at: T }, plate: { at: [1.5, 7.24, .5] }, bread: { at: P }, teapot: { at: [1.98, 7.08, .5] }, cup: { at: [1.98, 7.4, .5] } },
  shots: [
    // 0 three bites, nobody
    { d: 2.5, cam: { on: [1.5, 7.24, .44, .42], size: 'close', yaw: -14, pitch: 14, push: .93 },
      do: { bread: [{ t: .5, off: true }], bread2: [{ t: .5, at: P }, { t: 1, off: true }], bread3: [{ t: 1, at: P }, { t: 1.5, off: true }], crumbs: [{ t: 1.5, at: P }],
        plate: [{ t: .5, jump: .03 }, { t: 1, jump: .03 }, { t: 1.5, jump: .06 }] },
      sfx: [...bite(.5), ...bite(1), ...bite(1.5), [2.05, 'tick', .4]],
      puff: [[.5, [1.66, 7.3, .6], 16, C], [1, [1.52, 7.3, .6], 16, C], [1.5, [1.4, 7.3, .6], 26, C]] },
    // 1 Nana, happy, with the jam
    { d: 2.9, cam: { on: [.7, 7.1, 0, 1.75], size: 'full', yaw: 24, pitch: 8 },
      do: { nana: [{ at: [-1.6, 6.4], h: 70, face: 'hum', clip: 'carry_front', go: N, sec: 2 }, { t: 2.05, clip: 'hold_front', h: 60, face: 'happy' }, { t: 2.45, face: 'surprised' }], jam: { on: ['nana', .75, 0, .38] } }, sfx: [[.1, 'whistle', .25], [2.45, 'SCRATCH', .6]] },
    // 2 her face; the jam falls out of the picture
    { d: 2, cam: { on: 'nana', size: 'face', yaw: 20, pitch: -3, dy: -.2, push: .88 },
      do: { nana: { face: 'frozen', h: 25 }, jam: [...[.68, .56, .4, .2].map((u, i) => ({ t: .45 + i * .04, on: ['nana', u, 0, .38] })), { t: .62, off: true }] }, sfx: [[.7, 'FALL', .3], [1.25, 'smack', .7], [1.27, 'splash', .4]] },
    // 3 the shout
    { d: 1, cam: { on: 'nana', size: 'mid', yaw: 0, pitch: -4, shake: .06 }, do: { nana: { face: 'scream', pose: 'scream', h: 0, shake: .8 } }, say: [[0, 'WHO ATE MY BREAD?!', { big: true }]], sfx: [[0, 'SCREAM', .5], [0, 'BOOM', .5]] },
    // 4 the yard flies up
    { d: 1.5, cam: { on: [-.2, 7.8, 0, 1.4], size: 'full', yaw: 0, pitch: 10, shake: .08 },
      do: { hen1: [{ at: [-1.7, 8.3], h: 30 }, { t: .1, jump: .7, shake: .8 }], hen2: [{ at: [-.5, 8.6], h: -30 }, { t: .16, jump: .9, shake: .8 }], hen3: [{ at: [-.5, 7.4], h: 10 }, { t: .22, jump: .6, spin: 9 }],
        duck: [{ at: [.5, 8.5], h: -40 }, { t: .12, jump: .5, shake: .8 }], duck2: [{ at: [1.5, 8.4], h: -20 }, { t: .2, jump: .8, shake: .8 }], sheep: [{ at: [-1.9, 7], h: 40 }, { t: .25, jump: .4 }], nana: { h: 0 } },
      say: [[0, 'WHO ATE MY BREAD?!', { big: true }]], sfx: [[.1, 'cluck', .8], [.16, 'quack', .7], [.3, 'baa', .5], [.4, 'cluck', .6, 1.3]],
      puff: [[.12, 'hen1', 16, F('#f2e2c4')], [.18, 'hen2', 16, F('#d98a4a')], [.24, 'duck2', 16, F('#7fae6a')]] },
    // 5 to the left: nobody
    { d: 1.3, cam: { on: 'nana', size: 'close', yaw: -25, pitch: 4 }, do: { ...away('hen1', 'hen2', 'hen3', 'duck', 'duck2', 'sheep'), nana: [{ face: 'focus', pose: null, clip: 'idle', h: 0 }, { t: .2, h: -70 }] }, sfx: [[.15, 'whoosh', .3], [.5, 'CRICKET', .5]] },
    // 6 to the right: ...
    { d: .8, cam: { on: 'nana', size: 'mid', yaw: 25, pitch: 4 }, do: { nana: [{ t: .1, h: 75 }, { t: .5, face: 'surprised' }] }, sfx: [[.1, 'whoosh', .35, 1.2]] },
    // 7 the pug, radiant
    { d: 2, cam: { on: 'dog', size: 'close', yaw: -18, pitch: 6, push: .88 }, do: { dog: { at: D, h: -40, pose: 'sit', face: 'happy', wag: 1, look: null } }, sfx: [[.05, 'twinkle', .5], ...thump(.4, 1.9)] },
    // 8 crumbs, pug, crumbs: he looks too, and is proud
    { d: 2.9, cam: { on: ['nana', 'dog', 'plate'], size: 'full', yaw: 0, pitch: 9 },
      do: { nana: [{ face: 'focus', h: 50, clip: 'idle' }, { t: .3, bones: { Head: [26, 10, 0] } }, { t: 1, bones: { Head: [6, 25, 0] } }, { t: 1.7, bones: { Head: [26, 10, 0] } }, { t: 2.3, bones: { Head: [6, 25, 0] } }],
        dog: [{ h: -50, wag: 1 }, { t: .6, look: [1.6, 7.6, .45] }, { t: 1.25, look: [.9, 7.6, 1.5] }, { t: 1.95, look: [1.6, 7.6, .45] }, { t: 2.4, look: 'lens', jump: .12 }] },
      sfx: [[.3, 'tick', .5], [1, 'tick', .5, 1.2], [1.7, 'tick', .5], [2.3, 'tick', .5, 1.2], [2.4, 'bark', .4, 1.3]] },
    // 9 the cat knows
    { d: 4, cam: { on: 'cat', size: 'close', yaw: 75, pitch: 5 },
      do: { cat: [{ at: [-2.8, 1.1, .45], h: 75, pose: 'sit', face: 'neutral', look: [2.5, 3.2, .6] }, { t: 1, look: [.7, 4, 1.4] }, { t: 2, look: 'lens', face: 'judge' }, { t: 3.3, face: 'sideeye' }],
        pig: { at: [-9.5, 4.2], go: [-9.5, -1.5], v: 1.1 }, pig2: { at: [-9.5, 5.6], go: [-9.5, -.1], v: 1.1 }, napkin: { on: ['pig', .3, 0, .42] }, napkin2: { on: ['pig2', .3, 0, .42] } }, sfx: [[2, 'tick', .4], [2.6, 'oink', .1]] },
    // 10 you?
    { d: 1.8, cam: { on: ['nana', 'dog'], size: 'mid', yaw: 8, pitch: 7 },
      do: { ...away('pig', 'pig2', 'napkin', 'napkin2'), nana: { at: [1.75, 8.3], h: 55, face: 'focus', clip: 'squat' }, dog: { at: [2.65, 8.4], h: -45, pose: 'sit', face: 'happy', look: null, wag: 1 } }, say: [[.4, 'you?']], sfx: [[.4, 'grumble', .4], ...thump(.8, 1.8)] },
    // 11 yes! (he has no idea)
    { d: 1.9, cam: { on: 'dog', size: 'close', yaw: 5, pitch: 5 }, do: { dog: [{ h: -15 }, { t: .15, add: { hz: .35 }, face: 'puzzled' }, { t: .9, add: { hz: 0 }, face: 'happy', jump: .3 }, { t: 1.4, jump: .3 }] }, say: [[.9, 'YES!']], sfx: [[.15, 'squeak', .3], [.9, 'bark', .7, 1.2], [1.4, 'bark', .7, 1.3]] },
    // 12 the kiss
    { d: 1.5, cam: { on: ['nana', 'dog'], size: 'mid', yaw: 0, pitch: 6 }, do: { dog: [{ h: -70, face: 'blep' }, { t: .2, jump: .35, go: [2.5, 8.42], sec: .2, h: -62 }], nana: [{ h: 40 }, { t: .45, face: 'shy', shake: .3 }] }, sfx: [[.45, 'smack', .7], [.47, 'squeak', .4]], puff: [[.45, [2.05, 8.5, 1.1], 10, { cols: ['#ff8fb0', '#ff5f8f'], speed: .7, up: 1.2, size: .05 }]] },
    // 13 she will prove it; he nods too
    { d: 3.2, cam: { on: ['nana', 'dog'], size: 'mid', yaw: 0, pitch: 3, push: .85 },
      do: { nana: { at: [1.5, 8.3], face: 'focus', h: 20, clip: 'nod' }, dog: [{ at: [2.25, 8.4], h: 0, pose: 'sit', face: 'happy', look: 'nana', add: { hx: 0 } }, { t: 1.1, add: { hx: .3 } }, { t: 1.45, add: { hx: -.1 } }, { t: 1.8, add: { hx: .3 } }, { t: 2.15, add: { hx: -.1 } }, { t: 2.5, look: 'lens' }] }, sfx: [[1.1, 'tick', .4], [1.8, 'tick', .4], [2.7, 'DUN', .6]] },
  ] };
