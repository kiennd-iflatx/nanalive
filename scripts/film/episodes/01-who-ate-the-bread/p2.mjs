// Part 2: the trap. Before the porch, eleven o'clock. The crate opens towards the lens: we see the loaf, who comes in, and later her boots.
// She hides behind a barrel (there is no well to be seen in the yard now).
import { props as cast } from './cast.mjs';
const X = 2.6, Z = 7.2, F = Z + .62, B = [5.9, 6.4], H = [5.9, 5.72], TOP = [5.9, 6, .7, .85];
const props = { ...cast, prop: { tall: .8, parts: [['#7a5230', 0, .37, 0, .05, .76, .05]] }, line: { tall: .05, parts: [['#efe6d0', 1.38, .03, 0, 2.76, .025, .025]] },
  barrel: { tall: .9, parts: [['#3f7f86', 0, .45, 0, .74, .9, .74], ['#55a0a6', 0, .45, 0, .86, .6, .56], ['#55a0a6', 0, .45, 0, .56, .6, .86], ['#4a3a30', 0, .2, 0, .8, .07, .8], ['#4a3a30', 0, .7, 0, .8, .07, .8], ['#2f5f66', 0, .9, 0, .62, .02, .62]] } };
const drop = t => [-28, -18, -8, 0].map((rx, i) => ({ t: t + i * .034, rx, y: [.31, .2, .09, 0][i] }));
const row = (a, z, x0, x1, sec, gap) => Object.fromEntries(a.map((n, i) => [n, { at: [x0 - i * gap, z], go: [x1 - i * gap, z], sec }]));
const away = (...k) => Object.fromEntries(k.map(n => [n, { off: true }]));
const steps = (n, dt, g = .4) => Array.from({ length: n }, (_, i) => [.1 + i * dt, 'tick', g, i % 2 ? 1.15 : 1]);
const S = [X + .66, F - .04], DUST = { cols: ['#d9c8a4', '#efe6d0'], speed: 2.2, up: .8, size: .12 };
export default { id: 'p2', hour: 11, weather: 'clear', props,
  music: [{ file: 'accordion-lane-a', shot: 0, to: 4, from: 8, gain: .32, stop: .3 }, { file: 'whistle-and-ukulele-a', shot: 13, to: 13, from: 0, gain: .28, stop: .3 }],
  start: { crate: { at: [X, Z, .4], rx: -36, scale: 1.5 }, prop: { at: S }, plate: { at: [X, Z + .1] }, bread: { at: [X, Z + .1, .03] }, line: { at: S, ry: 28 }, barrel: { at: B }, nana: { at: [3.7, 7.7], h: -50, face: 'focus' } },
  shots: [
    // 0 backwards on tiptoe, the string runs to the barrel
    { d: 2.6, cam: { on: [4.2, 7, 0, 1.75], size: 'full', yaw: -12, pitch: 9 }, do: { nana: { back: true, go: [5.2, 7.1], sec: 2.4, face: 'focus' } }, sfx: steps(6, .4) },
    // 1 cap and eyes
    { d: 1.9, cam: { on: TOP, size: 'mid', yaw: 0, pitch: -4 }, do: { nana: [{ at: H, y: -1, h: 0, clip: 'idle' }, { t: .3, y: -.6 }, { t: .36, y: -.13 }, { t: 1, h: -40 }, { t: 1.4, h: 0 }] }, say: [[.5, 'now we wait.']], sfx: [[.32, 'pop', .4]] },
    // 2 the hens
    { d: 4.2, cam: { on: [X, Z, 0, 1.1], size: 'full', yaw: 0, pitch: 7 },
      do: { ...row(['hen1', 'hen2'], F, X - 1.5, X + 4.4, 4.2, .75), hen3: [{ at: [X - 3, F], go: [X - .45, F], sec: 2 }, { t: 2.1, to: [X, Z] }, { t: 2.7, to: 'lens' }, { t: 3.4, go: [X + 1.6, F], sec: .8 }] }, sfx: [[.4, 'cluck', .4], [1.1, 'cluck', .4, 1.2], [2.7, 'cluck', .5, .8]] },
    // 3 the ducks in step
    { d: 3.6, cam: { on: [X, F, 0, .9], size: 'full', yaw: 25, pitch: 12 },
      do: { ...away('hen1', 'hen2', 'hen3'), duck: [{ at: [X - 1, F], go: [X + .9, F], sec: 1.5 }, { t: 1.7, go: [X - 1.6, F], sec: 1.8 }], duck2: [{ at: [X - 1.6, F], go: [X + .3, F], sec: 1.5 }, { t: 1.7, go: [X - 2.2, F], sec: 1.8 }] },
      sfx: [...steps(5, .3, .5), [1.6, 'quack', .7], [1.9, 'tick', .5], [2.2, 'tick', .5], [2.5, 'tick', .5], [2.8, 'tick', .5]] },
    // 4 her head sinks
    { d: 1.6, cam: { on: TOP, size: 'close', yaw: -20, pitch: -3 }, do: { ...away('duck', 'duck2'), nana: [{ face: 'sleepy', y: -.13 }, { t: .8, y: -.17, rz: 5 }, { t: 1.1, y: -.28, rz: 10, face: 'sad' }] }, sfx: [[1.1, 'thud', .4]] },
    // 5 the pug
    { d: 2.2, cam: { on: [X - .3, F, 0, 1], size: 'full', yaw: 12, pitch: 7 }, do: { dog: [{ at: [X - 2.8, F + .3], go: [X - .75, F + .15], sec: 1.3, face: 'happy', wag: 1 }, { t: 1.35, h: 115, face: 'astonished' }, { t: 1.75, add: { hx: .3 } }] }, sfx: [[1.5, 'dook', .4], [1.8, 'dook', .4]] },
    // 6 she holds her breath
    { d: 1.7, cam: { on: TOP, size: 'mid', yaw: 12, pitch: -4, push: .82 }, do: { nana: { y: -.13, rz: 0, h: -20, face: 'surprised', shake: 1.7 } }, sfx: [[0, 'INHALE', .5], [.6, 'heartbeat', .7], [1.2, 'heartbeat', .7]] },
    // 7 he turns round and guards it
    { d: 3.4, cam: { on: ['dog', 'plate'], size: 'mid', yaw: 0, pitch: 8 }, do: { dog: [{ h: 115, add: { hx: .3 }, face: 'neutral' }, { t: .9, add: { hx: 0 }, h: 0 }, { t: 1.6, pose: 'sit', face: 'happy', look: 'lens', wag: 1 }] }, sfx: [[.2, 'heartbeat', .7], [.8, 'heartbeat', .7], [1.7, 'thud', .3], [2, 'twinkle', .5]] },
    // 8 ???
    { d: 1.3, cam: { on: TOP, size: 'close', yaw: 25, pitch: -4 }, do: { nana: [{ y: -.1, h: 10, face: 'surprised' }, { t: .4, rz: 12, face: 'think' }] }, say: [[.4, '???', { big: true }]], sfx: [[.4, 'squeak', .5]] },
    // 9 on tiptoe, to see why
    { d: 2.3, cam: { on: ['nana', 'dog', 'crate'], size: 'full', yaw: -20, pitch: 8 }, do: { nana: { at: [5.4, 7.9], y: null, rz: 0, face: 'focus', go: [X + .85, F + .9], sec: 1.9 }, dog: [{ look: null }, { t: .8, look: 'nana', face: 'happy' }], line: { off: true } }, sfx: steps(5, .4) },
    // 10 in she crawls; he is so glad; the stick
    { d: 2.8, cam: { on: ['crate', [X, F + .8, 0, .8]], size: 'full', yaw: 28, pitch: 13 }, do: { nana: { at: [X + .05, F + 1.5], h: 180, rx: 90, y: .16, pose: 'stand', go: [X + .05, F + .45], sec: 1.4 }, dog: [{ at: [X + 1.35, Z + .3], h: -75, pose: 'stand', look: null, wag: 1 }, { t: .8, jump: .3 }, { t: 1.45, jump: .5, go: [S[0] + .3, Z + .45], sec: .3 }], prop: [{ t: 1.75, rz: 40 }, { t: 1.83, rz: 85, at: [S[0] + .5, F + .1] }], crate: drop(1.9) }, sfx: [...steps(4, .33, .3), [.8, 'bark', .6, 1.2], [1.45, 'bark', .6, 1.3], [1.75, 'tick', .8], [1.82, 'whoosh', .5], [2, 'bonk', .9], [2, 'heavy_thud', .7]], puff: [[2, [X - .85, F + .1, .12], 18, DUST], [2, [X + .1, F + .25, .12], 18, DUST], [2, [X + .9, F + .1, .12], 18, DUST], [2.05, [X + .8, Z - .4, .3], 14, DUST]] },
    // 11 boots
    { d: 2, cam: { on: ['crate', 'dog'], size: 'mid', yaw: 8, pitch: 14 }, do: { nana: [{ at: [X + .05, F + .45], h: 180, rx: 90, y: .16, bones: { LeftLeg: [10, 0, 0], RightLeg: [10, 0, 0] } }, { t: .9, bones: { LeftLeg: [70, 0, 0], RightLeg: [10, 0, 0] } }, { t: 1.2, bones: { LeftLeg: [10, 0, 0], RightLeg: [70, 0, 0] } }, { t: 1.5, bones: { LeftLeg: [10, 0, 0], RightLeg: [10, 0, 0] } }], dog: [{ at: [X + 1.2, Z + .5], h: -60, pose: 'sit', face: 'puzzled' }, { t: .7, add: { hz: .4 } }, { t: 1.4, add: { hz: -.4 } }], prop: { off: true } }, sfx: [[.7, 'squeak', .4], [1.4, 'squeak', .4, .9]] },
    // 12 the cat
    { d: 1.9, cam: { on: 'cat', size: 'close', yaw: 0, pitch: 4 }, do: { cat: [{ at: [-1.2, 7], h: 20, pose: 'sit', face: 'neutral', look: [X, Z, .3] }, { t: .9, look: 'lens', face: 'judge' }] }, sfx: [[.9, 'tick', .4]] },
    // 13 the crate goes for a walk
    { d: 3.2, cam: { on: [X + .6, Z, 0, 2], size: 'full', yaw: -8, pitch: 9 }, do: { nana: [{ at: [X, Z - .2], h: 90, rx: 0, y: null, clip: 'idle', face: 'scared' }, { t: .8, go: [X + 3, 6.5], sec: 2.4 }], crate: { on: ['nana', .72, 0, 0], y: null, rx: 0 }, dog: [{ at: [X - .6, F], h: 45, pose: 'sit', add: { hz: 0 }, look: 'nana', face: 'puzzled' }, { t: 2.4, h: 0, look: 'lens', face: 'happy' }] }, sfx: [[.1, 'pop', .5], [.8, 'bonk', .2], [1.2, 'bonk', .2, 1.2], [1.6, 'bonk', .2], [2, 'bonk', .2, 1.2], [2.4, 'bonk', .2], [2.8, 'bonk', .2, 1.2]] },
    // 14 the barrel; then, out of the picture: crunch
    { d: 3.2, cam: { on: [5, 6.4, 0, 1.8], size: 'full', yaw: -10, pitch: 6 }, do: { nana: [{ at: [3.8, 6.4], h: 90, go: [4.75, 6.4], sec: .7 }, { t: .72, back: true, go: [4.5, 6.4], sec: .2 }, { t: 1.42, shake: .25 }, { t: 1.8, shake: .25 }, { t: 2.18, shake: .25 }, { t: 2.6, h: -60 }], barrel: [{ t: .7, jump: .18, shake: .4 }] }, sfx: [[.1, 'bonk', .2], [.4, 'bonk', .2, 1.2], [.7, 'bonk', .9], [1.4, 'crunch', .8], [1.78, 'crunch', .8], [2.16, 'crunch', .8], [2.6, 'squeak', .4]], puff: [[.7, [5.3, 6.6, .8], 14, DUST]] },
    // 15 off with it
    { d: 1.5, cam: { on: 'nana', size: 'mid', yaw: -30, pitch: -2, push: .8 }, do: { nana: { h: -35, pose: 'scream', face: 'scream', shake: .5 }, crate: { on: ['nana', 1.8, 0, 0] } }, sfx: [[.05, 'pop', .6]] },
    // 16 crumbs, and a proud guard who saw nothing; far off, two pigs
    { d: 2.6, cam: { on: ['plate', 'dog'], size: 'mid', yaw: -8, pitch: 7 }, do: { bread: { off: true }, crumbs: { at: [X, Z + .1, .03] }, dog: { h: -10, look: 'lens', face: 'happy', wag: 1 }, nana: { at: [6, 11] }, crate: { off: true }, barrel: { off: true }, pig: { at: [6.9, -1], go: [9.7, -1], v: 1 }, pig2: { at: [5.6, -1], go: [8.4, -1], v: 1 }, napkin: { on: ['pig', .3, 0, .42] }, napkin2: { on: ['pig2', .3, 0, .42] } }, sfx: [[.4, 'sad_trombone', .5]] },
    // 17 that's it
    { d: 1.5, cam: { on: 'nana', size: 'mid', yaw: -12, pitch: -2, push: .9 }, do: { ...away('pig', 'pig2', 'napkin', 'napkin2'), barrel: { at: B }, nana: { at: [X + 1.7, F + .7], h: -30, clip: 'point', face: 'angry' } }, say: [[.4, "THAT'S IT.", { big: true }]], sfx: [[.35, 'zoom', .4]] },
    // 18 he looks behind him: whom does she mean?
    { d: 2.6, cam: { on: 'dog', size: 'mid', yaw: 10, pitch: 6 }, do: { dog: [{ h: 15, look: 'nana', face: 'happy', wag: 1 }, { t: .4, h: 170, look: null, face: 'puzzled', wag: 0 }, { t: 1.2, h: 10, look: 'lens', add: { hz: .35 } }, { t: 1.7, face: 'happy', add: { hz: 0 }, wag: 1 }] }, sfx: [[.4, 'whoosh', .25], [1.2, 'squeak', .35], [2.1, 'DUN', .9]] },
  ] };
