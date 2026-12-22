// Things of long video 1 (the baby beasts on the farm). Metres, y up from the thing's foot: [colour, x, y, z, w, h, d, rx, ry, rz].
// Cartoon sizes: what carries a joke is drawn big (a match is 22 cm, a popcorn handed over 15 cm).
const ring = (r, n, c1, c2) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [i % 2 ? c1 : c2, Math.sin(a) * r, .06, Math.cos(a) * r, .17, .12, .15, 0, a, 0]; });
const rnd = (i, k, seed) => { const x = Math.sin((i + 1) * 127.1 * k + seed * 31.7) * 43758.5; return x - Math.floor(x); };
// popcorn on the ground: n fluffy pieces (three white lumps and a yellow bit each) over w x d metres
const pops = (n, w, d, seed = 1, y = .05) => Array.from({ length: n }, (_, i) => { const x = (rnd(i, 1, seed) - .5) * w, z = (rnd(i, 2, seed) - .5) * d, r = rnd(i, 3, seed) * 3;
  return [['#ffffff', x, y, z, .09, .075, .085, 0, r, 0], ['#ffffff', x + .035, y + .035, z + .02, .065, .06, .065, .3, r, .2], ['#fffdf2', x - .035, y + .03, z - .02, .06, .055, .06, 0, r, .4], ['#ffd23f', x + .01, y - .02, z + .04, .05, .04, .05], ['#ffc21a', x - .03, y + .01, z + .035, .035, .03, .035]]; }).flat();
// corn kernels: small yellow grains
const grains = (n, w, seed = 1) => Array.from({ length: n }, (_, i) => [['#ffcf3a', '#f0b020', '#ffdd55'][i % 3], (rnd(i, 1, seed) - .5) * w, .012 + rnd(i, 4, seed) * .02, (rnd(i, 2, seed) - .5) * w, .045, .035, .04, 0, rnd(i, 3, seed) * 3, 0]);
// a corn cob along x: rows of kernels, the green husk peeled back at its end
const cob = () => [['#e8b020', 0, 0, 0, .34, .11, .11], ...Array.from({ length: 7 }, (_, i) => [[i % 2 ? '#ffd23f' : '#ffc21a'][0], -.14 + i * .047, 0, 0, .036, .125, .125]),
  ['#5f9e3a', .2, .03, .05, .14, .03, .09, 0, .5, .4], ['#4f8f3a', .21, -.03, -.05, .14, .03, .09, 0, -.5, -.4], ['#7ab84a', .22, .06, -.02, .12, .03, .07, 0, .2, .8], ['#9a7a3a', .19, 0, 0, .04, .05, .05]];
export const POP = ['#fffaf0', '#fff1c2', '#ffe07a', '#ffffff']; // the popcorn's colours (puffs)
export const props = {
  // the camp fire: a ring of stones, cold logs and tinder inside (open, the logs in sight)
  fire: { tall: .32, parts: [...ring(.4, 9, '#9a958c', '#7f7a72'), ...ring(.4, 9, '#8a857c', '#a29d94').map((q) => { q[2] = .2; q[8] += .35; q[5] = .1; return q; }),
    ['#6b4325', 0, .08, 0, .6, .1, .11, 0, .4, 0], ['#7a5230', 0, .08, 0, .58, .1, .11, 0, -.5, 0], ['#5e3a20', 0, .17, 0, .48, .09, .1, 0, 1.5, 0],
    ['#8a5a30', .1, .12, .12, .4, .08, .09, 0, 2.2, 0], ['#e8d8b0', -.05, .23, 0, .14, .05, .14]] }, // (+ a log, a tuft of tinder on top)
  // the same logs burning (put at the fire's place when it burns; glows)
  flames: { tall: .7, glow: true, parts: [['#ff9a20', .22, .3, .1, .14, .3, .12], ['#ff7a1a', -.22, .32, -.08, .14, .34, .12], ['#ffd23f', .05, .5, .2, .1, .2, .1], ['#ff5a1a', -.08, .55, -.2, .1, .24, .1], ['#ff7a1a', 0, .2, 0, .34, .2, .3], ['#ffb020', 0, .32, 0, .24, .2, .2], ['#ffe066', 0, .45, 0, .13, .16, .12], ['#ff5a1a', .12, .26, .05, .12, .18, .1], ['#ff9a20', -.11, .27, -.04, .12, .16, .1]] },
  // the pot (on the grate: y .3) and its lid (y .63)
  pot: { tall: .36, parts: [['#34343a', 0, .15, 0, .44, .3, .44], ['#4a4a52', 0, .31, 0, .5, .04, .5], ['#26262b', -.27, .24, 0, .06, .05, .12], ['#26262b', .27, .24, 0, .06, .05, .12]] },
  lid: { tall: .08, parts: [['#3f3f46', 0, .02, 0, .48, .04, .48], ['#26262b', 0, .06, 0, .1, .05, .1]] },
  // a bowl of corn in her hands, the corn seen from above in the pot
  bowl: { tall: .14, parts: [['#c9824a', 0, .05, 0, .3, .1, .3], ['#b06a36', 0, .11, 0, .34, .03, .34], ['#ffcf3a', 0, .12, 0, .26, .02, .26], ['#f0b020', .05, .135, .04, .05, .02, .05], ['#f0b020', -.06, .135, -.03, .05, .02, .05]] },
  corn: { tall: .04, parts: grains(46, .34, 2) },
  cob: { tall: .14, parts: cob() }, // held across her hands: ['nana', .75, 0, .38]
  // matches: whole, broken (and its head falling), lit, gone out; the flame on its own (glows)
  match: { tall: .24, parts: [['#c98a45', 0, .11, 0, .034, .22, .034], ['#d8322b', 0, .235, 0, .06, .06, .06]] },
  match2: { tall: .24, parts: [['#c98a45', 0, .11, 0, .034, .22, .034], ['#d8322b', 0, .235, 0, .06, .06, .06]] },
  stub: { tall: .12, parts: [['#c98a45', 0, .06, 0, .034, .12, .034], ['#fff6dc', 0, .125, 0, .03, .012, .03]] },
  tip: { tall: .14, parts: [['#c98a45', 0, .05, 0, .034, .1, .034], ['#d8322b', 0, .125, 0, .06, .06, .06]] },
  flame: { tall: .14, glow: true, parts: [['#ff8a1a', 0, .03, 0, .07, .06, .07], ['#ffc22e', 0, .075, 0, .05, .06, .05], ['#fff07a', 0, .115, 0, .026, .04, .026]] },
  burnt: { tall: .24, parts: [['#c98a45', 0, .11, 0, .034, .22, .034], ['#1e1a18', 0, .235, 0, .044, .05, .044]] },
  // popcorn: one (handed over), a hat of it (on her head), heaps on the ground
  pop1: { tall: .24, parts: [['#ffffff', 0, .1, 0, .17, .15, .15], ['#ffffff', .09, .17, .04, .12, .11, .12, .3, .2, .1], ['#fffdf2', -.09, .18, -.02, .12, .1, .12, .2, .5, .3], ['#ffffff', .01, .23, -.03, .11, .09, .1, .5, .1, .2], ['#ffd23f', .05, .05, .08, .08, .06, .07], ['#ffc21a', -.07, .12, .07, .06, .05, .05]] }, // an armful of popcorn
  pop1b: { tall: .2, parts: [['#ffffff', -.03, .1, 0, .12, .15, .15], ['#fffdf2', -.09, .18, -.02, .12, .1, .12, .2, .5, .3], ['#ffd23f', -.04, .05, .08, .08, .06, .07], ['#fff6dc', .035, .1, 0, .02, .12, .13]] }, // the same, bitten
  // the insert of the match at the logs: her fist (sleeve, fist, thumb) with a big match; the same with the broken stub
  fistmatch: { tall: .36, parts: [['#9cbf72', -.16, 0, 0, .14, .13, .13], ['#f2c4a0', -.05, 0, 0, .11, .12, .12], ['#f2c4a0', -.02, .065, .05, .05, .045, .045], ['#c98a45', 0, .15, 0, .036, .26, .036], ['#d8322b', 0, .3, 0, .07, .07, .07]] },
  fiststub: { tall: .2, parts: [['#9cbf72', -.16, 0, 0, .14, .13, .13], ['#f2c4a0', -.05, 0, 0, .11, .12, .12], ['#f2c4a0', -.02, .065, .05, .05, .045, .045], ['#c98a45', 0, .1, 0, .036, .14, .036], ['#fff6dc', 0, .175, 0, .04, .014, .04]] },
  bigtip: { tall: .16, parts: [['#c98a45', 0, .06, 0, .036, .12, .036], ['#d8322b', 0, .14, 0, .07, .07, .07]] },
  pophat: { tall: .12, parts: pops(6, .22, .2, 3, .04) },
  heap1: { tall: .1, parts: pops(40, 1.8, 1.1, 1) }, heap2: { tall: .1, parts: pops(40, 1.8, 1.1, 2) }, heap3: { tall: .1, parts: pops(34, 1.6, 1.0, 4) }, heap4: { tall: .1, parts: pops(34, 1.6, 1.0, 5) },
  // leaves in the wind are puffs; a flower pot the dragon hides behind
  tub: { tall: .5, parts: [['#b5643a', 0, .2, 0, .62, .4, .5], ['#9a5230', 0, .42, 0, .68, .06, .56], ['#4f8f3a', 0, .55, 0, .58, .2, .44], ['#6aa84a', -.12, .68, .05, .22, .16, .2], ['#6aa84a', .14, .66, -.06, .2, .14, .2], ['#ff8fb0', -.05, .76, 0, .1, .08, .1], ['#ffd23f', .16, .73, .05, .08, .07, .08]] },
};

// ── sketch 2 ("Three heads, one ball", Cerberus and the pug) ──
// the ball: big and bright (it carries the joke): red, a yellow band round it that shows it roll; its middle at the group's origin (at: [x, z, .11])
const BALL_R = '#e8322b'; const BALL_Y = '#ffd23f';
export const BALL = .11; // (its radius: stand it at y BALL)
props.ball = { tall: .22, parts: [[BALL_R, 0, 0, 0, .19, .19, .19], [BALL_R, 0, 0, 0, .19, .19, .19, 0, .785, 0], [BALL_R, 0, 0, 0, .19, .19, .19, .785, 0, 0], [BALL_R, 0, 0, 0, .19, .19, .19, 0, 0, .785],
  [BALL_Y, 0, 0, 0, .222, .05, .222, 0, 0, 0], [BALL_Y, 0, 0, 0, .222, .05, .222, 0, .785, 0], ['#ffffff', -.04, .085, .06, .045, .03, .045, .3, 0, -.4]] };
// a hay pile (golden, lumpy, straws sticking out) and the same pile after a crash (spread flat, a dent in it)
const HAY = ['#e8c35a', '#d9ad3c', '#f2d473', '#c99a2e', '#edc95e'];
const hay = (w, d, layers, seed, straws) => { const P = []; let i = 0;
  for (const [y, sw, sd, h, n] of layers) for (let k = 0; k < n; k += 1, i += 1) { const x = (rnd(i, 1, seed) - .5) * w * sw; const z = (rnd(i, 2, seed) - .5) * d * sd; const s = .45 + rnd(i, 3, seed) * .35;
    P.push([HAY[i % HAY.length], x, y + h / 2, z, w * sw * s, h * (.8 + rnd(i, 4, seed) * .4), d * sd * s, 0, rnd(i, 5, seed) * 1.2 - .6, (rnd(i, 6, seed) - .5) * .25]); }
  for (let k = 0; k < straws; k += 1, i += 1) { const a = rnd(i, 1, seed) * 6.283; const r = .25 + rnd(i, 2, seed) * .45; const y = .08 + rnd(i, 3, seed) * (layers.at(-1)[0] + .1);
    P.push([HAY[(i + 2) % HAY.length], Math.sin(a) * r * w * .55, y, Math.cos(a) * r * d * .55, .022, .022, .3, (rnd(i, 4, seed) - .5) * 1.4, a, (rnd(i, 5, seed) - .5) * 1.4]); }
  return P; };
props.hay = { tall: .9, parts: hay(1.5, 1.1, [[0, 1, 1, .32, 9], [.26, .8, .8, .3, 7], [.5, .55, .55, .26, 5], [.7, .3, .3, .18, 2]], 7, 26) };
props.hay2 = { tall: .45, parts: hay(2.3, 1.7, [[0, 1, 1, .16, 14], [.12, .75, .75, .17, 9], [.26, .45, .45, .14, 4]], 9, 40) };
props.straw = { tall: .05, parts: hay(3.4, 2.6, [[0, 1, 1, .02, 0]], 11, 60).map((q) => { q[2] = .02; q[7] = 0; q[9] = 0; return q; }) }; // (straws lying on the grass round it)
