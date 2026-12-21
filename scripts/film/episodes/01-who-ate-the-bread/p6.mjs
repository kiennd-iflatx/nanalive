// The tag: next morning, on the porch. Peace. Then somebody eats the cup, and THE END too.
import { props as cast } from './cast.mjs';
const G = { T: ['111', '010', '010', '010', '010'], H: ['101', '101', '111', '101', '101'], E: ['111', '100', '110', '100', '111'], N: ['1001', '1101', '1011', '1001', '1001'], D: ['110', '101', '101', '101', '110'] }, q = .1;
const letter = k => ({ tall: .5, parts: G[k].flatMap((l, j) => [...l].flatMap((c, i) => c === '1' ? [['#c98237', (i - (l.length - 1) / 2) * q, (4.5 - j) * q, 0, q, q, .08], ['#f6deb0', (i - (l.length - 1) / 2) * q, (4.5 - j) * q, .04, q * .72, q * .72, .02]] : [])) });
const B = [3, 8], names = ['t', 'h', 'e', 'e2', 'n', 'd'], xs = [-1.05, -.65, -.25, .3, .73, 1.16];
const props = { ...cast, black: { tall: 8, parts: [['#000000', 0, 0, 0, 24, 16, .1]] }, bib: cast.napkin, ...Object.fromEntries(names.map((n, i) => [n, letter('THEEND'[i])])) };
const CR = { cols: ['#c98237', '#f6deb0', '#e0ab5c'], speed: 1.4, up: 1, size: .05 };
export default { id: 'p6', hour: 9, weather: 'clear', props,
  music: [{ file: 'new-day-rising-a', shot: 0, to: 1, from: 0, gain: .32, stop: .3 }],
  start: { nana: { at: [2.4, 1.03], h: 0, clip: 'sit_tea', face: 'smile' }, dog: { at: [3.2, 1.25, .3], h: 5, pose: 'sit', face: 'closed' }, partyhat: { on: ['dog', .53, 0, .08] }, cat: { at: [1.85, 1.75, .3], h: 20, pose: 'sit', face: 'closed' }, bib: { on: ['cat', .2, 0, .2] } },
  shots: [
    { d: 3.2, cam: { on: [2.45, 1.4, .3, 1.35], size: 'full', yaw: 22, pitch: 19, push: .92 }, do: { nana: [{ t: 2.2, face: 'calm' }], cat: [{ t: 1, add: { hz: .15 } }] }, say: [[.6, 'today will be a peaceful day.']], sfx: [[.4, 'twinkle', .3]] },
    { d: 3.4, cam: { on: [2.55, 1.2, .24, 1.35], size: 'mid', yaw: 20, pitch: 10 }, do: { nana: [{ face: 'calm' }, { t: .9, clip: 'sit_rock' }, { t: 2.6, face: 'stare' }], cup: [{ off: true }, { t: 1.05, at: [2.2, 1.6, 1], go: [.2, 1.8, 1], sec: .3 }, { t: 1.4, off: true }], dog: [{ t: 1.6, add: { hz: .12 } }, { t: 2.6, add: { hz: 0 } }], cat: [{ face: 'closed' }, { t: 1, face: 'neutral', look: [0, 1.8, 1] }, { t: 2.2, look: 'lens', face: 'judge' }] }, sfx: [[1.02, 'whoosh', .35], [.3, 'snore', .3], [1.9, 'crunch', .9]] },
    { d: 3.6, cam: { on: [B[0], B[1], 9, 1.3], size: 'full', yaw: 0, pitch: 0 }, do: { black: { at: [B[0], B[1] - .6, 9] }, ...Object.fromEntries(names.map((n, i) => [n, [{ at: [B[0] + xs[i], B[1], 9.4] }, ...(i === 5 ? [{ t: 1.5, off: true }] : i === 4 ? [{ t: 2.1, off: true }] : [])]])) }, sfx: [[1.5, 'crunch', .8], [2.1, 'crunch', .8, 1.1]], puff: [[1.5, [B[0] + xs[5], B[1] + .1, 9.65], 16, CR], [2.1, [B[0] + xs[4], B[1] + .1, 9.65], 16, CR]] },
  ] };
