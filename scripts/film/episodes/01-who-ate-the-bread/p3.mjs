// Part 3: the trial. A dead serious court, and a pug who thinks it is his birthday.
// headRot of the yard animals: [tilt, turn, nod (up +, down -)].
import { props } from './cast.mjs';
const PARTY = ['#ff5f8f', '#ffd23f', '#4db4ee', '#7fd36b', '#ffffff'];
const conf = (n = 16) => [n, { cols: PARTY, up: 2.2, speed: 1.5, size: .07 }], feathers = [9, { cols: ['#ffffff', '#f3d9b0'], size: .06, speed: 1.4 }];
const BIB = [['#ffffff', 0, .1, 0, .6, .24, .2], ['#ff8fb0', 0, -.01, 0, .61, .04, .21]];
const mine = {
  jurybox: { tall: .42, parts: [['#9a6a3a', 0, .18, 0, 2.7, .08, .6], ['#7d4a28', 0, .09, .27, 2.7, .18, .05], ['#7d4a28', -1.3, .09, 0, .06, .18, .5], ['#7d4a28', 1.3, .09, 0, .06, .18, .5]] },
  posts: { tall: 3, parts: [['#7d4a28', -.72, 1.35, 0, .08, 2.7, .08], ['#7d4a28', .72, 1.35, 0, .08, 2.7, .08], ['#9a6a3a', 0, 2.72, 0, 1.75, .08, .12]] },
  // the judges' bench, high, with the floor they stand on
  bench: { tall: .8, parts: [['#a8683a', 0, .77, 0, 2.5, .06, .55], ['#7d4a28', 0, .38, .2, 2.4, .74, .05], ['#8f5a30', -.75, .4, .23, .6, .5, .02], ['#8f5a30', .75, .4, .23, .6, .5, .02], ['#e8c14f', 0, .42, .24, .34, .34, .02], ['#7d4a28', 0, .19, -.85, 2.5, .36, 1.2]] },
  cord: { tall: .3, parts: [['#efe6d0', -.13, .47, 0, .025, .2, .02, 0, 0, -.5], ['#efe6d0', .13, .47, 0, .025, .2, .02, 0, 0, .5]] }, // the THIEF sign hangs on it
  bibA: { tall: .3, parts: BIB }, bibB: { tall: .3, parts: BIB }, // seen from the side too
};
const noStick = 'obj.thief.g.children[1].visible=false;'; // a sign round a neck has no stick
const SIGN = { thief: { on: ['dog', -.4, 0, .33] }, cord: { on: ['dog', -.08, 0, .32] } };
const verdict = { on: [2, 6.4, .1, 2], size: 'full', yaw: 12, pitch: 6, d: 4.3 };
const jury = { on: [5.2, 7.5, .2, 1.1], size: 'full', pitch: 5 };
export default {
  id: 'p3', hour: 14, weather: 'clear', props: { ...props, ...mine },
  music: [{ file: 'accordion-lane-a', shot: 0, to: 8, from: 0, gain: .34, stop: .4 }, { file: 'accordion-lane-a', shot: 11, to: 15, from: 24, gain: .3, stop: .4 }, { file: 'busy-little-hands-a', shot: 17, to: 20, from: 0, gain: .36, stop: .5 }],
  start: {
    posts: { at: [2, 5] }, court: { at: [2, 5.07, 1.95] }, bench: { at: [2, 6.95] },
    sheep: { at: [1.4, 6.05, .37], h: 0 }, sheep2: { at: [2.6, 6.05, .37], h: 0 },
    dock: { at: [2, 8.5] }, jurybox: { at: [5.2, 7.5] },
    hen1: { at: [4.35, 7.5, .22], h: 0 }, hen2: { at: [5.2, 7.5, .22], h: 0 }, hen3: { at: [6.05, 7.5, .22], h: 0, headRot: [0, 0, -40] },
    duck: { at: [-.9, 8.2], h: 0 }, duck2: { at: [7.1, 8.2], h: 0 },
    nana: { at: [.1, 7.6], h: 20, face: 'angry', clip: 'scold_hips' },
  },
  shots: [
    // 0 the court; the judge's gavel is his own head
    { d: 2, cam: { on: [3.05, 7.2, 0, 1.75], size: 'full', yaw: 4, pitch: 9, d: 5.4, fov: 48, push: .93 },
      do: { sheep: [{ t: .15, headRot: [0, 0, 25] }, { t: .27, headRot: [0, 0, -45] }, { t: .6, headRot: [0, 0, 0] }], hen1: { t: .3, jump: .08 }, hen2: { t: .32, jump: .08 }, duck: { t: .32, jump: .08 }, duck2: { t: .32, jump: .08 } },
      sfx: [[.25, 'DUN', .9], [.25, 'heavy_thud', .7]] },
    { d: 1.7, cam: { on: [2, 6.05, .55, 1.0], size: 'full', pitch: 3 },
      do: { sheep: [{ headRot: [0, 0, 0] }, { t: .25, headRot: [0, 0, 28] }, { t: .42, headRot: [0, 0, -45] }, { t: .75, headRot: [0, 0, 0] }], sheep2: [{ t: .5, jump: .07 }, { t: .95, headRot: [0, -45, 0] }, { t: 1.4, headRot: [0, 0, 0] }] },
      sfx: [[.42, 'bonk', .8]], puff: [[.42, [1.4, 6.8, .85], 8, { cols: ['#ffffff', '#efe6d0'], size: .06 }]] },
    // 2 the accused
    { d: 1.2, cam: { on: [2, 8.5, 0, .9], size: 'full', pitch: 4 }, do: { sheep: { headRot: [0, 0, 0] }, sheep2: { headRot: [0, 0, 0] } }, say: 'the accused.', sfx: [[.1, 'TICK2', .4]] },
    { d: 2.4, cam: { on: [2, 8.5, 0, 1], size: 'full', pitch: 4 },
      do: { dog: [{ at: [4, 8.8], face: 'happy', wag: 1, go: [2.3, 8.6], run: true }, { t: .5, at: [2, 8.45, .12], h: 0, jump: .45, look: 'lens' }, { t: 1.2, face: 'happy', jump: .2 }, { t: 1.7, face: 'blep', add: { hz: .3 } }], partyhat: { on: ['dog', .64] }, sheep: { t: 1.3, headRot: [0, 40, 0] }, sheep2: { t: 1.5, headRot: [0, -40, 0] } },
      sfx: [[.1, 'zoom', .3], [.6, 'boing', .5], [.95, 'horn', .5], [1.0, 'cheer', .25]], puff: [[.95, [1.3, 8.3, .7], ...conf(18)], [.95, [2.7, 8.3, .7], ...conf(18)]] },
    // nobody else is at a party
    { d: 1.4, still: true, cam: { on: [5.2, 7.5, .2, .8], size: 'full', yaw: 10, pitch: 4, d: 2.55 }, do: { hen1: { t: .6, headRot: [28, 0, 0] }, hen2: { headRot: [0, 0, 0] } }, sfx: [[.1, 'CRICKET', .6]] },
    // 5 exhibit A
    { d: 1.8, cam: { on: [.75, 8, .55, 1.15], size: 'full', yaw: 10, pitch: 4 },
      do: { sheep: { headRot: [0, 0, 0] }, sheep2: { headRot: [0, 0, 0] }, nana: { at: [.4, 8.1], h: 15, face: 'angry', clip: 'hold_front' }, plate: { on: ['nana', .82, 0, .42], rx: 18 }, crumbs: { on: ['nana', .85, 0, .42], rx: 18 }, exhibitA: { on: ['nana', .5, .62, .1] } },
      say: 'exhibit A.', sfx: [[.15, 'DUN', .4]] },
    { d: 1.0, cam: { on: ['hen1', 'hen2', 'hen3'], size: 'mid', yaw: -18, pitch: 5 }, do: { hen1: [{ headRot: [0, 0, 0] }, { t: .15, headRot: [0, 0, 30], jump: .45 }], hen2: [{ t: .18, headRot: [0, 0, 30], jump: .5 }] },
      sfx: [[.12, 'INHALE', .7], [.2, 'cluck', .6]], puff: [[.2, 'hen1', ...feathers], [.2, 'hen2', ...feathers]] },
    { d: 1.7, cam: { on: 'dog', size: 'mid', pitch: 2 }, do: { nana: { at: [-.6, 7.6] }, dog: [0, .33, .66, 1, 1.33].map((t, i) => ({ t, jump: .2, face: 'happy', wag: 1, add: { hz: i % 2 ? .22 : -.22 } })) },
      sfx: [[.05, 'clap', .6], [.4, 'clap', .6], [.75, 'clap', .6], [1.1, 'bark', .5]], puff: [[.3, [1.4, 8.2, .6], ...conf(10)], [1, [2.6, 8.2, .6], ...conf(10)]] },
    // 8 exhibit B: this face
    { d: 1.6, cam: { on: [1.5, 8.4, .1, 1.7], size: 'full', yaw: 14, pitch: 4, d: 3.4 },
      do: { nana: { at: [.85, 8.2], h: 55, face: 'angry', clip: 'point' }, plate: { off: true }, crumbs: { off: true }, exhibitA: { off: true }, exhibitB: { on: ['dog', .1, .66, 0] }, dog: { look: 'nana', add: {}, face: 'happy' } }, say: 'exhibit B: this face.', sfx: [[.15, 'DUN', .45]] },
    { d: 2.6, still: true, cam: { on: 'dog', size: 'face', pitch: 0 }, do: { nana: { at: [-.6, 7.6] }, exhibitB: { off: true }, dog: [{ look: 'lens', face: 'sideeye', wag: 0, add: {} }, { t: .5, add: { hy: .12 } }, { t: 1, add: {} }, { t: 1.55, face: 'blep' }, { t: 2, face: 'blep', add: { hz: .22 } }] }, sfx: [[1.55, 'slip', .7]] },
    { d: 1.4, still: true, cam: { on: [2, 6.05, .75, .8], size: 'full', pitch: 3 }, do: { sheep: { t: .25, headRot: [0, 55, 0] }, sheep2: { t: .55, headRot: [0, -55, 0] } }, sfx: [[.6, 'baa', .5]] },
    // 11 the jury votes
    { d: 3.8, still: true, cam: jury,
      do: { hen1: [{ headRot: [0, 0, 0] }, { t: .25, jump: .12 }], hen2: [{ headRot: [0, 0, 0] }, { t: .8, jump: .12 }, { t: 2, headRot: [0, 70, 0] }, { t: 2.55, jump: .3 }, { t: 3.1, headRot: [0, 0, 0] }], hen3: [{ t: 2.75, headRot: [0, 0, -10] }, { t: 3, headRot: [0, 0, -40] }],
        guilty1: { t: .25, on: ['hen1', .32, 0, -.25] }, guilty2: { t: .8, on: ['hen2', .32, 0, -.25] }, zzz: [{ t: 1.35, on: ['hen3', .32, 0, -.25] }, { t: 2.6, ry: 45 }, { t: 2.66, ry: 80 }, { t: 2.72, off: true }], guilty3: [{ t: 2.72, on: ['hen3', .32, 0, -.25], ry: -70 }, { t: 2.78, ry: -35 }, { t: 2.84, ry: 0 }] },
      sfx: [[.25, 'clang', .4], [.8, 'clang', .4], [1.4, 'snore', .7], [2.6, 'slap', .6], [2.85, 'clang', .5]] },
    // 12 the judges
    { d: 1.7, cam: { on: [2, 6.05, .7, .9], size: 'full', pitch: 4, push: .9 }, do: { guilty1: { off: true }, guilty2: { off: true }, guilty3: { off: true }, sheep: [{ at: [1.35, 6.05, .37], h: 62, headRot: [0, 0, -10] }, { t: .5, headRot: [10, 0, 5] }, { t: 1, headRot: [-10, 0, -12] }], sheep2: [{ at: [2.65, 6.05, .37], h: -62, headRot: [0, 0, 0] }, { t: .75, headRot: [-10, 0, -14] }, { t: 1.25, headRot: [8, 0, 6] }] }, say: 'psst psst psst', sfx: [[.2, 'grumble', .4], [.9, 'baa', .25, 1.4]] },
    { d: 1.7, cam: verdict, do: { nana: { at: [-1.4, 7.4] }, sheep: { at: [1.4, 6.05, .37], h: 0, headRot: [0, 0, 0] }, sheep2: { at: [2.6, 6.05, .37], h: 0, headRot: [0, 0, 0] }, s8: { t: .35, at: [2, 6.5, .75], scale: 1.45 }, dog: [{ h: 180, face: 'happy', wag: 1, look: null, add: { hx: -.2 } }, { t: .8, jump: .35 }, { t: 1.2, jump: .3 }] }, sfx: [[.35, 'success', .6], [.85, 'bark', .4]] },
    { d: 1.6, cam: { on: 'nana', size: 'mid', yaw: 0, pitch: 2, shake: .03 }, do: { s8: { off: true }, nana: { at: [.4, 8.1], h: 25, face: 'angry', clip: 'stop_fight' } }, say: [[.1, 'IT IS NOT A CONTEST!', { big: true }]], sfx: [[.05, 'bonk', .5], [.1, 'honk', .5]] },
    { d: 2.4, cam: { ...verdict, yaw: -10, on: [2, 6.4, .1, 1.9], d: 4 }, do: { nana: { at: [-1.4, 7.4] }, sheep: [{ headRot: [0, 60, 0] }, { t: .8, headRot: [0, 0, 0] }], sheep2: [{ headRot: [0, -60, 0] }, { t: .8, headRot: [0, 0, 0] }], s8: [{ at: [2, 6.5, .75] }, { t: .65, off: true }], s9: { t: 1.2, at: [2, 6.5, .75], scale: 1.45 }, dog: { h: 180, add: { hx: -.2, hz: .25 } } }, sfx: [[1.2, 'success', .7, 1.2]] },
    { d: 1.7, cam: { on: [1.45, 8.4, 0, 1.8], size: 'full', yaw: 14, pitch: 4, d: 3.5 }, do: { nana: { at: [.8, 8.3], h: 10, clip: 'cover_face' }, dog: [{ h: 0, face: 'happy', wag: 1, add: {}, jump: .4 }, { t: .45, jump: .4, h: 120 }, { t: .6, h: 240 }, { t: .75, h: 0 }, { t: 1.1, jump: .4 }], s9: { off: true } }, sfx: [[.1, 'cheer', .45], [.2, 'bark', .5]], puff: [[.15, [2, 8.2, .7], ...conf(26)]] },
    // 17 the punishment: a present!
    { d: 2.8, js: noStick, cam: { on: 'dog', size: 'mid', pitch: 4 },
      do: { dock: { off: true }, nana: { at: [1.2, 8.55], h: 80, face: 'angry', clip: 'kneel' }, dog: [{ at: [2, 8.6], h: 0, face: 'neutral', wag: 0, look: null }, { t: .8, add: { hx: .5 }, face: 'puzzled' }, { t: 1.8, add: { hx: 0 }, face: 'astonished', look: 'lens', jump: .3 }, { t: 2.25, face: 'happy', wag: 1, jump: .2 }], thief: { t: .4, ...SIGN.thief }, cord: { t: .4, ...SIGN.cord } },
      sfx: [[.4, 'clang', .6], [1.8, 'twinkle', .6]], puff: [[1.8, [1.6, 8.4, .6], ...conf(10)], [1.8, [2.5, 8.4, .6], ...conf(10)]] },
    // … shown to the jury (from behind their backs)
    { d: 2, cam: { on: [4.95, 8.2, 0, 1.05], size: 'full', yaw: 174, pitch: 13, d: 2.9 }, do: { nana: { at: [-1.4, 7.4], h: 60, clip: 'idle', face: 'surprised' }, dog: [{ at: [3, 9.2], go: [4.78, 8.55], run: true, look: null }, { t: .7, h: 180, jump: .25 }, { t: 1.2, h: 180, jump: .25 }], hen1: { t: .7, headRot: [0, -35, 0] }, hen2: { t: .9, headRot: [0, 0, -25] } }, sfx: [[0, 'zoom', .35], [.9, 'bark', .5]] },
    { d: 1.7, cam: { on: [2.1, 7.4, -.25, 1.85], size: 'full', yaw: 10, pitch: 7, d: 3.9 }, do: { hen1: { headRot: [0, 0, 0] }, hen2: { headRot: [0, 0, 0] }, dog: [{ at: [4.4, 8.1], go: [2.3, 8.2], run: true }, { t: .65, h: 20, jump: .3 }, { t: 1.1, jump: .3 }], sheep: { t: .7, headRot: [0, 25, -30] }, sheep2: { t: .85, headRot: [0, 0, -35] } }, sfx: [[0, 'zoom', .35], [.7, 'bark', .5]] },
    { d: 1.6, cam: { on: [-.4, 8.4, 0, 1.1], size: 'full', yaw: 12, pitch: 5 }, do: { duck: [{ at: [-1.1, 8.2], h: 30 }, { t: .8, headRot: [0, 0, -25], jump: .12 }], nana: { at: [2.4, 7.6], h: -40 }, dog: [{ at: [1.7, 8.8], go: [-.1, 8.5], run: true }, { t: .65, h: -5, jump: .3 }, { t: 1.1, jump: .2 }] }, sfx: [[0, 'zoom', .35], [.8, 'quack', .5]] },
    // … last to the cat
    { d: 4.4, cam: { on: [-2.7, 8.5, 0, 1.05], size: 'full', yaw: -8, pitch: 4, push: .85 }, do: { duck: { at: [.3, 7.2], headRot: [0, 0, 0] }, cat: [{ at: [-3.2, 8.4], h: 30, pose: 'sit', face: 'neutral', look: 'dog' }, { t: 1.9, look: [-6, 9, .1], add: { hx: .15 } }, { t: 2.5, h: -70, face: 'sulky', look: null, add: { hx: .15 } }], dog: [{ at: [-1.1, 8.8], go: [-2.2, 8.6], h: -20 }, { t: 1.25, look: 'cat', face: 'happy', wag: 1, jump: .2 }, { t: 3.1, add: { hz: .35 }, face: 'puzzled', wag: .2 }] }, sfx: [[1.3, 'bark', .35], [2.4, 'WIND', .25]] },
    { d: 2.3, still: true, cam: { on: 'cat', size: 'close', yaw: -60, pitch: 2 }, do: { dog: { face: 'puzzled', add: { hz: .35 } }, cat: [{ face: 'neutral', look: null, add: { hx: .1 } }, { t: .9, add: { hx: .3, lu: .35, ez: .25 } }] }, sfx: [[.3, 'heartbeat', .4]] },
    // 23 justice (and behind her …)
    { d: 4.4, cam: { on: [-.6, 8, .35, 1.45], size: 'full', yaw: 0, pitch: 5, d: 2.9 }, do: { posts: { off: true }, court: { off: true }, bench: { off: true }, jurybox: { off: true }, sheep: { off: true }, sheep2: { off: true }, duck: { off: true }, cat: { off: true }, dog: { off: true }, thief: { off: true }, cord: { off: true }, partyhat: { off: true },
      nana: [{ at: [-1.35, 8.3], h: 12, face: 'smile', clip: 'scold_hips' }, { t: 1.4, clip: 'nod' }, { t: 2.8, face: 'happy' }],
      pig: { at: [-4.2, 5.6], go: [3.2, 5.6], sec: 4.4 }, pig2: { at: [-5.6, 5.6], go: [1.8, 5.6], sec: 4.4 }, bibA: { on: ['pig', .3, 0, .44] }, bibB: { on: ['pig2', .3, 0, .44] }, plate: { on: ['pig', 1.05, .05, 0], rx: 0, rz: 60 } },
      say: [[.3, 'justice.', { until: 2 }]], sfx: [[.3, 'success', .4], [2.6, 'oink', .18]] },
  ],
};
