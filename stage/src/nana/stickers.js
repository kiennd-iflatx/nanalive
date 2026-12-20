// (brain-decide §3) Stickers: a small speech bubble over Nana's head for 1.5–3 s (a heart, a cake, a question mark…),
// the brain's quick reflex to a viewer before the model answers. Voxel style like the rest of her (one baked mesh a
// sticker, vertex colours, no texture, no font: the stream machine's Chrome has no emoji font). The bubble faces the
// camera that draws it (nana.js stepSticker). Names = the brain's (brain/src/bt/skills.js STICKERS).
// Each icon is a 9×9 pixel grid; '.' is empty; the letters are the palette below.
const P = {
  r: 0xe0475b, R: 0xb52d40, p: 0xf6a5b9, w: 0xfffdf6, y: 0xf7c843, Y: 0xd9a21a, o: 0xf08a3c, b: 0x6aa7e8, B: 0x3d6fb8,
  g: 0x6bb04a, G: 0x3f7f2e, k: 0x4a3426, c: 0xc98a52, n: 0x8c5a3c, s: 0xbfe3f5, v: 0x9b7bd4, d: 0x6b6b7b,
};
export const STICKER_ICONS = {
  heart: ['.........', '.rr...rr.', 'rpRr.rrRr', 'rprrrrrRr', 'rrrrrrrRr', '.rrrrrRr.', '..rrrRr..', '...rRr...', '....r....'],
  cake: ['....y....', '....o....', '....w....', '..rwrwr..', '.pppppppp', '.wwwwwwww', '.cccccccc', '.nnnnnnnn', '.........'],
  question: ['..bbbbb..', '.bb...bb.', '......bb.', '.....bb..', '....bb...', '....bb...', '.........', '....bb...', '....bb...'],
  idea: ['...yyy...', '..yyyyy..', '.yywyyyy.', '.ywyyyyy.', '.yyyyyyy.', '..yyyyy..', '...ddd...', '...ddd...', '....d....'],
  sleep: ['.........', '....BBBB.', '......B..', '.....B...', '....BBBB.', 'BBB......', '..B......', '.B.......', 'BBB......'],
  music: ['....vvvv.', '....vvvv.', '....v..v.', '....v..v.', '....v..v.', '..vvv.vv.', '.vvvvvvv.', '.vvv.vv..', '.........'],
  smile: ['..yyyyy..', '.yyyyyyy.', 'yykyyykyy', 'yykyyykyy', 'yyyyyyyyy', 'ykyyyyyky', 'yykkkkkyy', '.yyyyyyy.', '..yyyyy..'],
  star: ['....y....', '....y....', '...yyy...', 'yyyyYyyyy', '.yyyYyyy.', '..yyyyy..', '..yy.yy..', '.yy...yy.', '.y.....y.'],
  flower: ['...ppp...', '..ppppp..', '.ppyyypp.', '.ppyyypp.', '..ppppp..', '...pGp...', '....G....', '..GgG....', '....G....'],
  tear: ['....s....', '....s....', '...sss...', '...sbs...', '..ssbss..', '..sbbbs..', '..sbbbs..', '...sss...', '.........'],
  gift: ['..r...r..', '...r.r...', 'gggrrrggg', 'gggGrGggg', 'gggGrGggg', 'GGGGrGGGG', 'gggGrGggg', 'gggGrGggg', 'GGGGGGGGG'],
  sun: ['y...y...y', '.y..y..y.', '...ooo...', 'yyoooooyy', '..ooooo..', '...ooo...', '.y..y..y.', 'y...y...y', '.........'],
  rain: ['..ddddd..', '.ddddddd.', 'ddddddddd', '.........', '.b..b..b.', 'b..b..b..', '.........', '.b..b..b.', 'b..b..b..'],
  snow: ['....s....', '.s..s..s.', '..s.s.s..', '...sss...', 'sssssssss', '...sss...', '..s.s.s..', '.s..s..s.', '....s....'],
};
export const STICKER_KINDS = Object.keys(STICKER_ICONS);
export const STICKER_SEC = { min: 1.5, max: 3, dflt: 2.2 };

const PX = 0.024;      // one pixel (metres)
const BUBBLE = 0.3;    // the bubble's side (metres)

/** The boxes of a sticker (metres, its middle at 0, facing +z): the bubble, its rim, its little tail, the icon. */
export function stickerBoxes(kind) {
  const grid = STICKER_ICONS[kind];
  if (!grid) return null;
  const boxes = [
    [BUBBLE + 0.03, BUBBLE + 0.03, 0.02, 0x5b4632, 0, 0, -0.012],                   // the rim (dark wood)
    [BUBBLE, BUBBLE, 0.03, 0xfff8ec, 0, 0, 0],                                       // the paper
    [0.06, 0.05, 0.03, 0xfff8ec, -0.05, -BUBBLE / 2 - 0.02, 0, [0, 0, 0.5]],          // the tail
  ];
  grid.forEach((row, i) => [...row].forEach((ch, j) => {
    const c = P[ch];
    if (c == null) return;
    boxes.push([PX, PX, 0.02, c, (j - 4) * PX, (4 - i) * PX, 0.022]);
  }));
  return boxes;
}
