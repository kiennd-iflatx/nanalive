// Part 4: it was not you. Night on the porch; quiet, slow, the heart of the film.
// y of a place is from the ground of the yard, not from the porch floor. The lens looks down 14 degrees here: so the rail of the porch stays out of the picture.
import { props } from './cast.mjs';
// a print of flour, two toes, and crumbs round it
const hoof = [['#fff6df', -.05, .012, 0, .075, .024, .15, 0, .16, 0], ['#fff6df', .05, .012, 0, .075, .024, .15, 0, -.16, 0], ...[[-.15, .05], [.14, -.08], [.02, .16], [-.1, -.15], [.17, .1]].map(([x, z], i) => [i % 2 ? '#c98237' : '#8a5424', x, .02, z, .035, .035, .035])];
const crumb = (k) => ({ tall: .06, parts: [['#fff0c8', 0, .03, 0, .09 * k, .055 * k, .07 * k], ['#c98237', .035 * k, .05, .02, .05 * k, .03, .05 * k]] });
const mine = {
  side: { tall: .34, parts: [['#a8683a', 0, .31, 0, .95, .05, .46], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ['#7d4a28', a * .42, .145, b * .18, .06, .29, .06])] },
  dark: { tall: 4, parts: [['#000000', 0, 2, 0, 8, 6, .05]] },
  hoof: { tall: .03, parts: hoof }, hoof2: { tall: .03, parts: hoof },
  c1: crumb(1.3), c2: crumb(1.3), c3: crumb(1.4), c4: crumb(1.5), c5: crumb(1.6),
  cord: { tall: .3, parts: [['#efe6d0', -.17, .415, 0, .025, .11, .02, 0, 0, -.5], ['#efe6d0', .17, .415, 0, .025, .11, .02, 0, 0, .5]] },
};
const noStick = 'obj.thief.g.children[1].visible=false;';
const ease = (u) => u * u * (3 - 2 * u), r4 = (v) => +v.toFixed(4);
// a thing carried slowly from one place on her to another
const glide = (t0, sec, a, b, rz = [0, 0]) => Array.from({ length: Math.round(sec * 30) + 1 }, (_, i) => { const u = ease(i / Math.round(sec * 30)); return { t: r4(t0 + i / 30), on: ['nana', ...a.map((v, k) => r4(v + (b[k] - v) * u))], rz: r4(rz[0] + (rz[1] - rz[0]) * u) }; });
// the same, but it goes out to the lens on its way (round his nose)
const arc = (t0, sec, a, b, out) => glide(t0, sec, a, b).map((o, i, L) => ({ ...o, on: [o.on[0], o.on[1], o.on[2], r4(o.on[3] + out * Math.sin(Math.PI * i / (L.length - 1)))] }));
// she sits, with arms and head of her own; both = the same for the two arms
const sit = (L, R, head = [18, 0, 8], rate = 4, lean = 0) => ({ y: 0, rate, bones: { UpLeg: [-88, 0, 6], Leg: [88, 0, 0], LeftArm: L[0], LeftForeArm: L[1], RightArm: R[0], RightForeArm: R[1], Head: head, Spine: [lean, 0, 0] } });
const HUG = [[[-70, 40, 0], [0, 60, 0]], [[-70, -40, 0], [0, -60, 0]]];
const STROKE = [HUG[0], [[-62, 0, 34], [-60, 0, 0]]]; // the right hand goes over his ear
const REACH = [[[-60, 0, 0], [0, 0, 0]], [[-60, 0, 0], [0, 0, 0]]];
const LIFT = [[[-94, 0, 0], [-6, 0, 0]], [[-94, 0, 0], [-6, 0, 0]]], HELD = [.35, .04, .62], ASIDE = [.08, .52, .44]; // the sign in her two hands, then in the left one
const AWAY = [[[-55, 0, 45], [-15, 0, 0]], [[-70, -40, 0], [0, -60, 0]]];
const LAP = [.42, -.14, .34], NECK = [-.22, .04, .78], CORD = [.08, .04, .76];
const lap = { on: ['nana', ...LAP], h: 34, pose: 'lie', look: null };
const night = { on: [2.75, 1.2, .1, 1.45], size: 'full', yaw: 8, pitch: 20 };
const table = { on: [3.4, 1.15, .45, .55], size: 'full', yaw: 0, pitch: 16 };
export default {
  id: 'p4', hour: 22.5, grade: 'brightness(.8) contrast(1.16) saturate(.86)', weather: 'clear', props: { ...props, ...mine },
  music: [{ file: 'barn-lullaby-a', shot: 14, to: 20, from: 0, gain: .34 }],
  start: {
    nana: { at: [2.4, 1.03], h: 0, clip: 'sit_rock', face: 'focus', hat: false }, bread: { on: ['nana', .4, 0, .42] },
    side: { at: [3.45, 1.1] }, lantern: { on: ['side', .335, -.32, 0] }, plate: { on: ['side', .335, .16, .02] },
    dog: { at: [3.1, 1.8], h: -10, pose: 'lie', face: 'neutral', look: 'nana' }, thief: { on: ['dog', -.34, 0, .36] }, cord: { on: ['dog', -.06, 0, .34] },
    cat: { at: [-2.8, 1.1, .52], h: 40, pose: 'sit', face: 'neutral' },
  },
  shots: [
    { d: 2.2, js: noStick, cam: { on: [.5, 1.2, 0, 2.6], size: 'wide', yaw: 8, pitch: 9, push: .8 }, sfx: [[0, 'CRICKET', .5], [1.5, 'CRICKET', .5]] },
    { d: 1.9, cam: { on: [2.4, 1.1, .5, .85], size: 'full', pitch: 14 }, do: { nana: [{ face: 'surprised', look: 'lens' }, { t: .7, face: 'focus', look: [5, 4, .5] }, { t: 1.2, look: [-1, 4, .5] }, { t: 1.65, look: null }] }, say: 'not this time.', sfx: [[0, 'CRICKET', .4]] },
    // time goes by; each time he is a little nearer
    { d: 1.5, cam: night, do: { nana: { face: 'surprised', look: null }, dog: [{ look: 'nana' }, { t: .7, face: 'sleepy' }] }, sfx: [[0, 'TICK2', .5], [0, 'CRICKET', .35]] },
    { d: 1.9, cam: night, do: { nana: [{ face: 'sleepy' }, { t: .75, face: 'surprised' }, { t: 1.25, face: 'sleepy' }], dog: { at: [3, 1.62], h: -50, pose: 'sit', face: 'happy', look: null, wag: .5, add: { hx: -.15 } } }, sfx: [[0, 'TICK2', .5], [0, 'CRICKET', .35]] },
    { d: 2.4, cam: { ...night, push: .86 }, do: { nana: { ...sit(...HUG), face: 'sleepy' }, bread: { on: ['side', .37, .16, .02] }, dog: { ...lap, face: 'closed', wag: 0, add: { hx: -.14, hz: .1, nx: -.15 } }, thief: { on: ['nana', ...NECK] }, cord: { on: ['nana', ...CORD] } }, sfx: [[0, 'TICK2', .5], [.4, 'snore', .3], [.2, 'CRICKET', .35], [1.6, 'CRICKET', .35]] },
    // dark, and only the sound
    { d: 1.3, still: true, cam: table, sfx: [[0, 'CRICKET', .3], [1.15, 'poof', .25]] },
    { d: 3.1, still: true, cam: table, do: { dark: { at: [3.4, 1.7, -1.5] }, bread: { off: true }, crumbs: { on: ['side', .37, .16, .02] }, hoof: { on: ['side', .02, -.08, .44], ry: -60 }, hoof2: { on: ['side', .02, -.46, .52], ry: -75 } }, say: [[.5, 'crunch', { until: 1.1 }], [1.25, 'crunch', { until: 1.85 }], [2, 'crunch', { until: 2.7 }]], sfx: [[.5, 'crunch', .5], [1.25, 'crunch', .5], [2, 'crunch', .5]] },
    { d: 1.7, still: true, cam: table, do: { dark: { off: true } }, sfx: [[0, 'CRICKET', .3]] },
    { d: 1.2, cam: { on: [3.18, 1.52, .2, .2], size: 'full', yaw: 0, pitch: 50, d: 1.1, push: .9 } },
    // she wakes
    { d: 2.6, cam: { on: [2.5, 1.1, .55, .8], size: 'full', yaw: 6, pitch: 14 }, do: { nana: [{ face: 'sleepy' }, { t: .9, face: 'surprised' }, { t: 1.4, bones: { ...sit(...HUG).bones, Head: [12, 45, 0] } }] }, sfx: [[1.4, 'pop', .2]] },
    { d: 2.5, cam: { on: [2.36, 1.5, .2, .56], size: 'full', yaw: 4, pitch: 31, push: .9 }, do: { nana: sit(...HUG, [22, 0, 0]) }, sfx: [[.3, 'snore', .4], [1.8, 'snore', .4]] },
    { d: 3, still: true, cam: { on: [2.4, 1.05, .85, .6], size: 'full', yaw: 0, pitch: 8, push: .92 }, do: { nana: [{ face: 'surprised', ...sit(...HUG, [8, 0, 0]) }, { t: 1.4, face: 'sad', bones: sit(...HUG, [18, 0, 5]).bones }] } },
    { d: 1.8, still: true, cam: { on: [2.42, 1.72, .15, .5], size: 'full', yaw: 0, pitch: 36 } },
    // she takes it off
    { d: 5.4, still: true, cam: { on: [2.5, 1.2, .15, 1.35], size: 'full', yaw: 8, pitch: 21 }, do: { nana: [{ face: 'sad', ...sit(...HUG, [18, 0, 5], 3) }, { t: .5, ...sit(...REACH, [14, 0, 0], 3, 15) }, { t: 1.45, ...sit(...LIFT, [8, 0, 0], 3, 10) }, { t: 3.5, ...sit(...AWAY, [10, 25, 0], 3, 8) }, { t: 4.6, ...sit(...HUG, [20, 0, 6], 3) }],
      dog: { t: 1.9, add: { hx: .12, hz: .1, nx: -.1 } }, // free of it, his head sinks
      thief: [...arc(1.4, 1.5, NECK, HELD, .22), ...glide(3.5, .75, HELD, ASIDE, [0, -12]), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => ({ t: r4(4.25 + i / 30), on: ['nana', r4(ASIDE[0] - 4.9 * (i / 30) ** 2), ASIDE[1] + i * .01, ASIDE[2]], rz: -12 - i * 3 })), { t: 4.68, off: true }], cord: [...arc(1.4, 1.5, CORD, HELD.map((v, k) => v + [.14, 0, -.02][k]), .22), { t: 3.5, off: true }] }, sfx: [[1.4, 'sweep', .12], [4.62, 'clatter', .3]] },
    // 14 the music
    { d: 3.4, cam: { on: [2.4, 1.2, .3, 1.1], size: 'full', yaw: 14, pitch: 18, push: .88 }, do: { thief: { off: true }, nana: [{ face: 'sad', ...sit(...HUG, [20, 0, 8], 3) }, { t: .3, ...sit(...HUG, [24, 0, 10], 2.5, 9) }, { t: 1.5, ...sit(...STROKE, [24, 0, 12], 3, 9) }, { t: 2.3, ...sit(...HUG, [24, 0, 10], 3, 9) }, { t: 3, ...sit(...STROKE, [24, 0, 12], 3, 9) }] }, say: [[.9, 'it wasn’t you.', { until: 3.2 }]] },
    { d: 4.2, cam: { on: [2.4, 1.2, .3, 1.1], size: 'full', yaw: -14, pitch: 18 }, do: { nana: [{ face: 'sad', ...sit(...HUG, [24, 0, 10], 3, 9) }, { t: 1.8, face: 'smile', ...sit(...HUG, [12, 0, 4], 4, 0) }, { t: 3, face: 'love' }], dog: [{ t: 1.1, face: 'sleepy', add: { hx: .15 } }, { t: 1.8, face: 'happy', pose: 'lie', wag: 1, h: -20, look: 'nana', add: { hx: -.1 } }, { t: 2.7, face: 'blep', add: { hx: -.25, hz: .2 } }] }, say: [[.2, 'sorry, good boy.', { until: 2.1 }]], sfx: [[2.8, 'smack', .4]], puff: [[2.9, [2.55, 1.35, 1.35], 7, { cols: ['#ff8fb0', '#ff5f8f'], up: 1.2, speed: .5, size: .06 }]] },
    // the cat has seen it
    { grade: 'brightness(1.15)', d: 2.5, cam: { on: [-2.8, 1.1, .45, .75], size: 'full', yaw: 22, pitch: 12 }, do: { cat: [{ h: 40, look: 'nana', face: 'neutral' }, { t: 1, look: [-6, 3, .5] }, { t: 2.1, look: 'nana', add: { hx: .1 } }] } },
    { grade: 'brightness(1.15)', d: 1.9, cam: { on: [-2.8, 1.1, .5, .72], size: 'full', yaw: 0, pitch: 12 }, do: { cat: [{ h: 10, look: 'lens', face: 'judge', add: {} }, { t: .7, face: 'closed', add: { hx: .3 }, bump: -2 }] }, sfx: [[.7, 'gust', .2, 1.6]] },
    { d: 3.1, cam: { on: [.12, 1.5, .1, .66], size: 'full', yaw: 6, pitch: 18 }, do: { c1: { at: [.35, 1.55] }, c2: { at: [.85, 1.85] }, cat: [{ at: [-1.1, 1.4], go: [-.12, 1.5], h: 75, pose: 'stand', face: 'neutral', look: null, add: {} }, { t: 1.1, look: [.35, 1.55, .2] }, { t: 1.4, pose: 'push' }, { t: 1.8, pose: 'stand' }, { t: 2.1, pose: 'push' }, { t: 2.6, pose: 'sit', look: 'nana' }] }, sfx: [[1.55, 'tick', .6], [2.25, 'tick', .6]] },
    { d: 2, cam: { on: [2.35, 1.2, .32, 1.1], size: 'full', yaw: -8, pitch: 19 }, do: { nana: { face: 'surprised', ...sit(...HUG, [10, -40, 0]) }, dog: { face: 'puzzled', h: -40, look: [0, 1.8, .2], add: { hz: .3 } } }, sfx: [[.4, 'pop', .25]] },
    { d: 2.3, cam: { on: [.75, 2.4, 0, 1.4], size: 'full', yaw: 0, pitch: 32, push: 1.2 }, do: { c3: { at: [.95, 2.5] }, c4: { at: [.7, 3.1] }, c5: { at: [.95, 3.7] }, cat: [{ h: 25, look: [1, 2.9, 0], face: 'neutral' }, { t: 1.4, look: 'lens', face: 'sideeye' }, { t: 2.4, look: [-5, 3, 1] }] }, sfx: [[.6, 'twinkle', .3]] },
  ],
};
