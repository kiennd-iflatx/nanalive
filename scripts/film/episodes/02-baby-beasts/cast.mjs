// Things of long video 1 (the baby beasts on the farm). Metres, y up from the thing's foot: [colour, x, y, z, w, h, d, rx, ry, rz].
// Cartoon sizes: what carries a joke is drawn big (a match is 22 cm, a popcorn handed over 15 cm).
const ring = (r, n, c1, c2) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [i % 2 ? c1 : c2, Math.sin(a) * r, .06, Math.cos(a) * r, .17, .12, .15, 0, a, 0]; });
const pops = (n, w, d, seed = 1, y = .035) => Array.from({ length: n }, (_, i) => { const h = (k) => { const x = Math.sin((i + 1) * 127.1 * k + seed * 31.7) * 43758.5; return x - Math.floor(x); }; return [['#fffaf0', '#fff1c2', '#ffe07a', '#ffffff'][i % 4], (h(1) - .5) * w, y, (h(2) - .5) * d, .07, .06, .07, h(3), h(4) * 3, h(5)]; });
export const POP = ['#fffaf0', '#fff1c2', '#ffe07a', '#ffffff']; // the popcorn's colours (puffs)
export const props = {
  // the camp fire: a ring of stones, three cold logs inside, a black grate on top for the pot (the pot stands at y .3)
  fire: { tall: .32, parts: [...ring(.4, 9, '#9a958c', '#7f7a72'), ...ring(.4, 9, '#8a857c', '#a29d94').map((q) => { q[2] = .2; q[8] += .35; q[5] = .1; return q; }),
    ['#6b4325', 0, .08, 0, .6, .1, .11, 0, .4, 0], ['#7a5230', 0, .08, 0, .58, .1, .11, 0, -.5, 0], ['#5e3a20', 0, .17, 0, .48, .09, .1, 0, 1.5, 0],
    ['#2a2a2e', -.14, .28, 0, .03, .03, .86], ['#2a2a2e', .14, .28, 0, .03, .03, .86], ['#2a2a2e', 0, .28, -.14, .86, .03, .03], ['#2a2a2e', 0, .28, .14, .86, .03, .03]] },
  // the same logs burning (put at the fire's place when it burns; glows)
  flames: { tall: .6, glow: true, parts: [['#ff7a1a', 0, .2, 0, .34, .2, .3], ['#ffb020', 0, .32, 0, .24, .2, .2], ['#ffe066', 0, .45, 0, .13, .16, .12], ['#ff5a1a', .12, .26, .05, .12, .18, .1], ['#ff9a20', -.11, .27, -.04, .12, .16, .1]] },
  // the pot (on the grate: y .3) and its lid (y .63)
  pot: { tall: .36, parts: [['#34343a', 0, .15, 0, .44, .3, .44], ['#4a4a52', 0, .31, 0, .5, .04, .5], ['#26262b', -.27, .24, 0, .06, .05, .12], ['#26262b', .27, .24, 0, .06, .05, .12]] },
  lid: { tall: .08, parts: [['#3f3f46', 0, .02, 0, .48, .04, .48], ['#26262b', 0, .06, 0, .1, .05, .1]] },
  // a bowl of corn in her hands, the corn seen from above in the pot
  bowl: { tall: .14, parts: [['#c9824a', 0, .05, 0, .3, .1, .3], ['#b06a36', 0, .11, 0, .34, .03, .34], ['#ffcf3a', 0, .12, 0, .26, .02, .26], ['#f0b020', .05, .135, .04, .05, .02, .05], ['#f0b020', -.06, .135, -.03, .05, .02, .05]] },
  corn: { tall: .02, parts: [['#ffcf3a', 0, .01, 0, .38, .02, .38], ['#f0b020', .08, .02, .06, .06, .02, .06], ['#f0b020', -.1, .02, -.05, .06, .02, .06], ['#f0b020', .02, .02, -.12, .06, .02, .06]] },
  // matches: whole, broken (and its head falling), lit, gone out; the flame on its own (glows)
  match: { tall: .24, parts: [['#c98a45', 0, .11, 0, .034, .22, .034], ['#d8322b', 0, .235, 0, .06, .06, .06]] },
  match2: { tall: .24, parts: [['#c98a45', 0, .11, 0, .034, .22, .034], ['#d8322b', 0, .235, 0, .06, .06, .06]] },
  stub: { tall: .12, parts: [['#c98a45', 0, .06, 0, .034, .12, .034], ['#fff6dc', 0, .125, 0, .03, .012, .03]] },
  tip: { tall: .14, parts: [['#c98a45', 0, .05, 0, .034, .1, .034], ['#d8322b', 0, .125, 0, .06, .06, .06]] },
  flame: { tall: .14, glow: true, parts: [['#ff8a1a', 0, .03, 0, .07, .06, .07], ['#ffc22e', 0, .075, 0, .05, .06, .05], ['#fff07a', 0, .115, 0, .026, .04, .026]] },
  burnt: { tall: .24, parts: [['#c98a45', 0, .11, 0, .034, .22, .034], ['#1e1a18', 0, .235, 0, .044, .05, .044]] },
  // popcorn: one (handed over), a hat of it (on her head), heaps on the ground
  pop1: { tall: .17, parts: [['#fffaf0', 0, .08, 0, .15, .13, .15], ['#ffffff', .065, .13, .03, .1, .1, .1], ['#fff1c2', -.06, .14, -.02, .1, .09, .1], ['#ffe07a', 0, .03, .05, .08, .06, .08]] },
  pophat: { tall: .12, parts: pops(9, .24, .22, 3, .04) },
  heap1: { tall: .1, parts: pops(46, 1.8, 1.1, 1) }, heap2: { tall: .1, parts: pops(46, 1.8, 1.1, 2) }, heap3: { tall: .1, parts: pops(40, 1.6, 1.0, 4) }, heap4: { tall: .1, parts: pops(40, 1.6, 1.0, 5) },
  // leaves in the wind are puffs; a flower pot the dragon hides behind
  tub: { tall: .5, parts: [['#b5643a', 0, .2, 0, .62, .4, .5], ['#9a5230', 0, .42, 0, .68, .06, .56], ['#4f8f3a', 0, .55, 0, .58, .2, .44], ['#6aa84a', -.12, .68, .05, .22, .16, .2], ['#6aa84a', .14, .66, -.06, .2, .14, .2], ['#ff8fb0', -.05, .76, 0, .1, .08, .1], ['#ffd23f', .16, .73, .05, .08, .07, .08]] },
};
