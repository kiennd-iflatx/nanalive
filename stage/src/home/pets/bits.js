// The little comedies of a pet left alone, as data: a list of moments. The rig's springs go from one to the next.
//   { on: which rest it starts from ('sit' | 'lie' | 'any'), w: how often against the others, steps: [{ t: seconds, pose, face,
//     c: { channel: value } (on top of the pose), rate (how fast the springs), turn (rad: it turns round on the spot by so much
//     during the step; te: 'in' | 'out': speeding up, slowing down), up (a hop: its height, m), bump (a push on its squash), look ('away' | 'other' | 'her' | 'toy' | [yaw, pitch rad] | null),
//     osc: [[channel, size, Hz]…], still: true (no breath, no blink), toy: 0..1 (the ball of wool there), roll: m/s it rolls off, say: a name the page hears }] }
export const BITS = {
  dog: {
    sneeze: { on: 'sit', w: 1.2, steps: [
      { t: 0.45, pose: 'stand', face: 'puzzled', look: null }, { t: 0.75, pose: 'stand', face: 'sleepy', rate: 0.8, c: { nx: -0.28, hx: -0.3, jaw: 0.35, z: -0.02, tg: -0.5, br: 0.8 }, osc: [['hx', 0.05, 9]] },
      { t: 0.26, pose: 'crouch', face: 'closed', rate: 3.4, bump: -2.6, up: 0.045, c: { nx: 0.42, hx: 0.42, z: -0.055, jaw: 0.5, tg: 0.6, ez: 0.9 }, say: 'sneeze' },
      { t: 1.5, pose: 'sit', face: 'astonished', rate: 1.8, still: true, look: null, c: { hpy: 0.012 } }, { t: 0.8, pose: 'sit', face: 'happy', look: 'her' }] },
    tail: { on: 'sit', w: 1, steps: [
      { t: 0.8, pose: 'stand', face: 'puzzled', c: { by: 0.75, ny: 0.55, hy: 0.3, hz: 0.15 }, osc: [['ty', 0.5, 3]] },
      { t: 1.35, pose: 'crouch', face: 'happy', turn: 6.283, te: 'in', c: { by: 0.85, ny: 0.6, hy: 0.35 } }, { t: 1.05, pose: 'crouch', face: 'happy', turn: 6.283, te: 'out', c: { by: 0.9, ny: 0.6, hy: 0.35, roll: -0.1 } },
      { t: 0.75, pose: 'stand', face: 'dizzy', osc: [['roll', 0.13, 1.5], ['hz', 0.3, 1.5], ['px', 0.8, 2.2]] },
      { t: 1.5, pose: 'side', face: 'dizzy', rate: 1.35, bump: -1.6, osc: [['px', 0.9, 1.6], ['py', 0.6, 2.1], ['HLy', 0.02, 3], ['FLy', 0.02, 2.4]] }, { t: 0.7, pose: 'sit', face: 'dizzy' }, { t: 0.9, pose: 'sit', face: 'happy', osc: [['hz', 0.3, 5]] }] },
    tilt: { on: 'sit', w: 1.3, steps: [
      { t: 0.5, pose: 'sit', face: 'astonished', c: { ez: 0.35 }, look: 'away' }, { t: 1.05, pose: 'sit', face: 'puzzled', rate: 1.5, c: { hz: 0.52, ez: 0.3 }, look: 'away' },
      { t: 1.05, pose: 'sit', face: 'puzzled', rate: 1.5, c: { hz: -0.52, ez: 0.3 }, look: 'away' }, { t: 0.7, pose: 'sit', face: 'happy' }] },
    nod: { on: 'sit', w: 1.1, steps: [
      { t: 1.0, pose: 'sit', face: 'sleepy', look: null }, { t: 0.9, pose: 'sit', face: 'closed', rate: 0.5, look: null, c: { nx: 0.25, hx: 0.2 } }, { t: 0.4, pose: 'sit', face: 'sleepy', rate: 2, c: { nx: -0.05 } },
      { t: 1.4, pose: 'sit', face: 'closed', rate: 0.34, look: null, c: { nx: 0.2, hx: 0.22, roll: 0.38, hz: 0.3 } }, { t: 0.95, pose: 'side', face: 'closed', rate: 1.5, bump: -1.8, look: null },
      { t: 1.0, pose: 'side', face: 'astonished', rate: 1.2, still: true, look: null, c: { hz: -0.2 } }, { t: 0.7, pose: 'sit', face: 'puzzled' }] },
    scratch: { on: 'sit', w: 1, steps: [{ t: 0.4, pose: 'sit', face: 'puzzled' }, { t: 1.9, pose: 'scratch', face: 'squint', rate: 1.6, look: null, osc: [['HLy', 0.03, 7], ['HLz', 0.025, 7], ['hz', 0.05, 7], ['tg', 0.2, 7]] }, { t: 0.5, pose: 'sit', face: 'happy' }] },
    shake: { on: 'any', w: 0.8, steps: [{ t: 0.3, pose: 'crouch', face: 'closed' }, { t: 1.1, pose: 'stand', face: 'closed', rate: 3.5, look: null, osc: [['hz', 0.5, 5.2], ['roll', 0.13, 5.2], ['nz', 0.2, 5.2]] }, { t: 0.7, pose: 'sit', face: 'happy' }] },
    stretch: { on: 'lie', w: 1.2, steps: [{ t: 1.5, pose: 'stretch', face: 'sleepy', c: { jaw: 0.55, tg: 0.35 } }, { t: 0.5, pose: 'stand', face: 'closed' }, { t: 0.6, pose: 'stand', face: 'happy' }] },
  },
  cat: {
    stare: { on: 'any', w: 1.2, steps: [{ t: 0.35, pose: 'sit', face: 'puzzled', rate: 1.8, look: 'nothing' }, { t: 2.7, pose: 'sit', face: 'astonished', rate: 1.6, look: 'nothing', still: true, c: { jaw: -0.42, tg: -0.75, hpy: 0.012, ez: 0.2 } }, { t: 0.7, pose: 'sit', face: 'closed' }, { t: 0.8, pose: 'sit', face: 'judge', look: 'her' }] },
    push: { on: 'sit', w: 1.3, steps: [
      { t: 0.7, pose: 'sit', face: 'puzzled', toy: 1, look: 'toy' }, { t: 0.5, pose: 'push', face: 'neutral', toy: 1, look: 'toy', c: { FLz: -0.03 } }, { t: 0.32, pose: 'push', face: 'neutral', rate: 2.4, toy: 1, look: 'toy', c: { FLz: 0.02, FLy: -0.02 }, roll: 0.05 },
      { t: 0.45, pose: 'push', face: 'neutral', toy: 1, look: 'her', c: { FLz: -0.03 } }, { t: 0.5, pose: 'push', face: 'neutral', rate: 3.2, toy: 1, look: 'toy', c: { FLz: 0.04, FLy: -0.03 }, roll: 0.55 },
      { t: 0.35, pose: 'sit', face: 'astonished', toy: 1, look: 'toy', roll: 0.2 }, { t: 1.7, pose: 'sit', face: 'neutral', toy: 0, look: 'away', c: { hx: -0.12, lu: 0.3 } }] },
    startle: { on: 'never', w: 0, steps: [
      { t: 0.34, pose: 'splay', face: 'astonished', rate: 1.6, up: 0.2, bump: 1.4, look: 'other', still: true }, { t: 1.1, pose: 'arch', face: 'astonished', rate: 1.8, bump: -2, look: 'other', still: true, osc: [['ty', 0.12, 9]] }, { t: 0.5, pose: 'stand', face: 'cross', look: 'other' }, { t: 1.2, pose: 'sit', face: 'sulky', look: 'away' }] },
    contempt: { on: 'any', w: 1.2, steps: [{ t: 0.8, face: 'judge', look: 'other' }, { t: 0.75, face: 'closed', rate: 0.5, look: 'other', c: { hx: -0.08 } }, { t: 1.1, face: 'judge', rate: 0.5, look: 'other', c: { hx: -0.1 } }, { t: 1.0, face: 'sideeye', look: 'away' }] },
    wash: { on: 'sit', w: 1.1, steps: [{ t: 2.3, pose: 'lick', face: 'closed', look: null, osc: [['hx', 0.11, 2.3], ['FLy', 0.018, 2.3], ['tg', 0.8, 2.3]], c: { jaw: 0.12 } }, { t: 0.7, pose: 'lick', face: 'blep', look: 'her', still: true }, { t: 0.5, pose: 'sit', face: 'neutral' }] },
    scratch: { on: 'sit', w: 0.7, steps: [{ t: 1.9, pose: 'scratch', face: 'squint', rate: 1.6, look: null, osc: [['HLy', 0.026, 7], ['HLz', 0.02, 7], ['hz', 0.05, 7]] }, { t: 0.5, pose: 'sit', face: 'neutral' }] },
    stretch: { on: 'lie', w: 1.2, steps: [{ t: 1.6, pose: 'stretch', face: 'closed', c: { jaw: 0.5, tg: 0.5 } }, { t: 0.5, pose: 'stand', face: 'sleepy' }] },
  },
};
export const bitLength = (b) => b.steps.reduce((s, x) => s + x.t, 0);
