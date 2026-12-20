// A visitor's look (docs/VISITORS.md): a viewer who chats comes into Nana's home as a blocky person of the Zoo game. The
// body is Nana's own (the same skeleton, boxes per bone, poses, IK: look.js lookFrom); the colours and the hair come from the
// Zoo's player choices, copied here (ZooOnline shared/config.ts SHIRTS, PANTS, HAIR, HAIR_COLOURS_BASE, SKINS, CAPS;
// client/src/game/hair-styles.js names: short, ponytail, bob, spiky, pigtails, long, buzz, bun). The same seed always gives
// the same person (a returning viewer is recognised): the brain sends `look` as an int seed from the viewer's id.
//
//   visitorLook(seed) -> { palette, hat, outfit, hair, pants, whistle: false, bun, seed }   (plain data, tested)
//   visitorLookData(seed) -> the boxes for buildModel({ data }) / createNana({ lookData })
import { lookFrom } from './look.js';

export const ZOO = Object.freeze({
  SHIRTS: [0xf0b23b, 0xd8483c, 0x6f8fd8, 0x58b05a, 0xe86e8f, 0x8e6bd1, 0xf2f2ee, 0x2fa3a6, 0xff8a3d],
  PANTS: [0x2f5ea8, 0x3f6d4a, 0x444444, 0x7aa3d6, 0x6b4a2f, 0x2b2b33],
  HAIR: [0x4a2a12, 0x5a3416, 0x1f1a16, 0x3a2213, 0xb5833f, 0x7a4a26, 0xc4622d, 0xe3c069, 0xd9809a, 0x6fa8c9, 0x9a86c4, 0x2f9a94],
  SKINS: [0xf1c49b, 0xe0ac7e, 0xc68a5c, 0xf5d0ae, 0xd99a6c, 0xa86b42, 0x8a5634, 0x6e4128],
  CAPS: [0xd8483c, 0x2f5ea8, 0xf0b23b],
  STRAW: [0xe8c77c],
});
export const HAIR_STYLES = ['short', 'ponytail', 'bob', 'spiky', 'pigtails', 'long', 'buzz', 'buns'];
/** A visitor's size against Nana's (her big head: a little smaller, so she stays the lead of every picture). */
export const VISITOR_SCALE = 0.9;

/** mulberry32: 0..1, the same numbers for the same seed. */
export function seeded(seed) {
  let a = (Math.floor(Number(seed) || 0) >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A colour lighter (k > 0) or darker (k < 0), as a share of the way to white / black. */
export function shade(hex, k) {
  const ch = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)));
  return (ch[0] << 16) | (ch[1] << 8) | ch[2];
}
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

export function visitorLook(seed) {
  const r = seeded(seed);
  const skin = pick(r, ZOO.SKINS); const hair = pick(r, ZOO.HAIR); const shirt = pick(r, ZOO.SHIRTS); let pants = pick(r, ZOO.PANTS);
  const style = pick(r, HAIR_STYLES);
  const outfit = r() < 0.25 ? 'overalls' : 'vest';
  // the vest: a second colour over the shirt, or the shirt's own (a plain tee)
  const vest = r() < 0.5 ? shirt : pick(r, ZOO.SHIRTS.filter((c) => c !== shirt));
  const cloth = outfit === 'overalls' ? pick(r, ZOO.PANTS) : vest;
  if (outfit === 'overalls') pants = cloth;
  const hr = r(); const hat = style === 'spiky' || style === 'buns' ? null : hr < 0.22 ? 'cap' : hr < 0.32 ? 'straw' : null;
  const hatC = hat === 'straw' ? ZOO.STRAW[0] : pick(r, ZOO.CAPS);
  const boot = pick(r, [0x986b48, 0x5a3e28, 0x3b3b44, 0xd8d2c4, 0x8a3a2e]);
  const palette = {
    skin, skinShade: shade(skin, -0.08), ear: shade(skin, -0.04), cheek: 0xf0a090,
    hair, hairDark: shade(hair, -0.25), hairLight: shade(hair, 0.18), clip: pick(r, [0xf27fa0, 0xffd23f, 0x6fa8c9, 0xf4f1ea]),
    shirt, shirtCuff: shade(shirt, -0.12), cloth, clothDark: shade(cloth, -0.2), clothLight: shade(cloth, 0.15), button: 0xd9b25a, lace: 0x5a3e28,
    shorts: pants, shortsCuff: shade(pants, -0.18), belt: 0x5a3e28, buckle: 0xd9b25a,
    sock: 0xf3e6cc, boot, bootDark: shade(boot, -0.25), bootLace: shade(boot, 0.35),
    hat: hatC, hatDark: shade(hatC, -0.2), hatLight: shade(hatC, 0.2), ribbon: shade(hatC, -0.3), badge: 0xf4f1ea, badgeMark: shade(hatC, -0.35),
  };
  return { seed: Number(seed) || 0, palette, hat, outfit, hair: style, bun: style === 'buns' ? (r() < 0.5 ? 'round' : null) : null, pants: outfit === 'overalls' ? 'long' : r() < 0.5 ? 'long' : 'short', whistle: false };
}
export function visitorLookData(seed) { return lookFrom(visitorLook(seed), `visitor:${seed}`); }
