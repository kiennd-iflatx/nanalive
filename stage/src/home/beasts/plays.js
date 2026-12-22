// Little scenes of a standing baby beast, as data: a list of moments, the rig's springs go from one to the next.
//   { t: seconds, pose, face, rate (the springs' speed), c: { channel: value } (on top), osc: [[channel, size, Hz]…], up (a hop: its height, m),
//     back: m he is thrown (- : comes) back, in all, by the end of the moment, bump (a push on his squash), look: 'fire' (what he did) | 'nose' | null,
//     still (no blink, no small life), fire: true (the breath goes out at its start), smoke: true (a puff of smoke from the nose), say: a name the caller hears (opts.said) }
export const PLAYS = {
  // tickle -> ah… ah… AHH -> CHOO, thrown back -> sees what he did -> hands on the mouth, ashamed (reads in 3 s, then holds)
  sneeze: [
    { t: 0.42, pose: 'tickle', face: 'tickled', rate: 1.7, still: true, osc: [['nt', 0.7, 6], ['hz', 0.035, 6]], say: 'tickle' },
    { t: 0.24, pose: 'inhale', face: 'ahh', rate: 1.15, still: true, c: { hx: 0.16, wu: -0.35, jaw: -0.25 }, say: 'ah' }, { t: 0.14, pose: 'tickle', face: 'tickled', rate: 1.4, still: true },
    { t: 0.24, pose: 'inhale', face: 'ahh', rate: 1.35, still: true, c: { hx: 0.06, wu: -0.15, jaw: -0.1 }, say: 'ah' }, { t: 0.1, pose: 'inhale', face: 'ahh', rate: 1.2, still: true, c: { hx: 0.14, wu: -0.3, jaw: -0.2 } },
    { t: 0.36, pose: 'inhale', face: 'ahh', rate: 1.6, still: true, bump: 0.9, osc: [['hz', 0.02, 9], ['wu', 0.05, 9]], say: 'ahh' },
    { t: 0.1, pose: 'choo', face: 'choo', rate: 3.2, still: true, bump: -1.8, say: 'choo' }, { t: 0.28, pose: 'choo', face: 'choo', rate: 2.2, still: true, fire: true, up: 0.07, back: 0.2 },
    { t: 0.16, pose: 'stagger', face: 'choo', rate: 1.5, bump: -1.5, back: 0.24, still: true, c: { jaw: -0.5 } }, { t: 0.55, pose: 'stagger', face: 'shocked', rate: 1.5, still: true, look: 'fire' },
    { t: 1.7, pose: 'oops', face: 'ashamed', rate: 1.15, look: 'fire', c: { py: 0.1 } }, { t: 1.3, pose: 'shy', face: 'ashamed', rate: 0.8 }],
  // the failed try (sketch 1): a breath in, the cheeks full -> he blows: only a sad little puff of smoke out of his nose -> he looks at it, sad
  puff: [{ t: 0.55, pose: 'inhale', face: 'ahh', rate: 1.2, still: true, c: { hx: 0.12, wu: -0.25 }, say: 'in' }, { t: 0.18, pose: 'inhale', face: 'ahh', rate: 1.6, still: true, bump: 0.7, osc: [['hz', 0.02, 9]] },
    { t: 0.14, pose: 'choo', face: 'choo', rate: 2.6, still: true, bump: -0.9 }, { t: 0.5, pose: 'choo', face: 'choo', rate: 1.6, still: true, smoke: true, say: 'pff' }, // (the smoke once the head is down: out of the nose where it is)
    { t: 0.9, pose: 'stand', face: 'surprised', rate: 1.2, still: true, c: { hx: 0.18 } }, { t: 1.0, pose: 'shy', face: 'ashamed', rate: 0.9 }],
  jump: [{ t: 0.24, pose: 'crouch', face: 'happy', rate: 1.6, bump: -0.6 }, { t: 0.46, pose: 'leap', face: 'happy', rate: 1.5, up: 0.24, bump: 1.4, osc: [['wu', 0.35, 7]] }, { t: 0.2, pose: 'crouch', face: 'happy', rate: 1.9, bump: -2 }, { t: 0.4, pose: 'stand', face: 'happy' }],
  tumble: [{ t: 0.16, pose: 'stagger', face: 'surprised', rate: 1.8, osc: [['roll', 0.08, 3]] }, { t: 0.24, pose: 'bottom', face: 'shocked', rate: 1.9, up: 0.03, back: 0.09, still: true }, { t: 0.7, pose: 'bottom', face: 'shocked', rate: 1.4, bump: -2.2, still: true }, { t: 1.0, pose: 'bottom', face: 'ashamed' }, { t: 0.6, pose: 'stand', face: 'ashamed' }],
  hide: [{ t: 0.4, pose: 'oops', face: 'ashamed', rate: 1.2 }, { t: 1.3, pose: 'hide', face: 'ashamed' }, { t: 1.0, pose: 'peek', face: 'surprised', rate: 1.3, still: true, c: { jaw: -0.28 } }, { t: 0.8, pose: 'hide', face: 'ashamed', rate: 1.4 }],
  hello: [{ t: 1.8, pose: 'wave', face: 'happy' }, { t: 0.5, pose: 'stand', face: 'happy' }],
};
export const playLength = (p) => p.reduce((s, x) => s + x.t, 0);
