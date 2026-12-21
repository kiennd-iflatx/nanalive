// The two pets as data (owner 21/12: "đẹp hơn, dễ thương hơn, hài hơn", his own pictures docs/pictures/pets): a fawn PUG
// (a head as big as its body, bulging eyes that look apart, a black mask, wrinkles, folded ears, the tongue out, one
// tooth, a curl of a tail) and an orange-white EXOTIC SHORTHAIR (a flat face, big round amber eyes, cheeks, stripes, a
// white bib and paws, pink ears, a white tail tip). Shapes: ./geo.js. Bones: [name, parent, x, y, z] in the rest pose
// (standing), metres at the drawn size; left = +x.
const legs = (fx, fz, hx, hz, top, knee, ankle) => [
  ['legFL', 'chest', fx, top, fz], ['shinFL', 'legFL', fx, knee, fz], ['pawFL', 'shinFL', fx, ankle, fz],
  ['legFR', 'chest', -fx, top, fz], ['shinFR', 'legFR', -fx, knee, fz], ['pawFR', 'shinFR', -fx, ankle, fz],
  ['legHL', 'hips', hx, top, hz], ['shinHL', 'legHL', hx, knee, hz], ['pawHL', 'shinHL', hx, ankle, hz],
  ['legHR', 'hips', -hx, top, hz], ['shinHR', 'legHR', -hx, knee, hz], ['pawHR', 'shinHR', -hx, ankle, hz],
];
const face = (eye, H) => { // the face's bones, both sides: the eyeball, the pupil, the lids (hinged at the eye's upper and lower edge), the brow, the mouth's corner, the cheek
  const o = [];
  for (const [s, k] of [['L', 1], ['R', -1]]) o.push(
    [`eye${s}`, 'head', k * eye.x, H[1] + eye.y, H[2] + eye.z], [`pupil${s}`, `eye${s}`, k * eye.x, H[1] + eye.y, H[2] + eye.z + eye.out],
    [`lidU${s}`, `eye${s}`, k * eye.x, H[1] + eye.y + eye.r, H[2] + eye.z], [`lidD${s}`, `eye${s}`, k * eye.x, H[1] + eye.y - eye.r, H[2] + eye.z],
    [`brow${s}`, 'head', k * eye.x, H[1] + eye.brow, H[2] + eye.z], [`corner${s}`, 'head', k * eye.cx, H[1] + eye.cy, H[2] + eye.cz],
    [`cheek${s}`, 'head', k * eye.kx, H[1] + eye.ky, H[2] + eye.kz]);
  return o;
};
/** A shape and its mirror image on the other side (bones named …L -> …R). */
const both = (s) => [s, { ...s, on: typeof s.on === 'string' ? s.on.replace(/L(\d?)$/, 'R$1') : { ...s.on, stops: s.on.stops.map(([z, b]) => [z, b.replace(/L(\d?)$/, 'R$1')]) },
  at: [-s.at[0], s.at[1], s.at[2]], ...(s.rot ? { rot: [s.rot[0], -s.rot[1], -s.rot[2]] } : {}),
  ...(s.poly ? { poly: s.poly.map(([x, y]) => [-x, y]).reverse() } : {}) }];
const headed = (H) => (s) => ({ ...s, at: [s.at[0] + H[0], s.at[1] + H[1], s.at[2] + H[2]] });
const lidU = (r, w, d, c, lash) => [ // (drawn shut: the whole eye covered; the bone's height opens it)
  { on: 'lidUL', poly: [[-w, -1.86 * r], [w, -1.86 * r], [w, -0.62 * r], [0.56 * w, 0.04 * r], [-0.56 * w, 0.04 * r], [-w, -0.62 * r]], depth: d, c },
  { on: 'lidUL', box: [1.9 * w, 0.2 * r, d + 0.006], c: lash, dy: -1.86 * r, dz: d / 2 },
];
const lidD = (r, w, d, c) => [{ on: 'lidDL', poly: [[-0.56 * w, -0.04 * r], [0.56 * w, -0.04 * r], [w, 0.6 * r], [w, 0.95 * r], [-w, 0.95 * r], [-w, 0.6 * r]], depth: d, c }];

/* ── The pug ── */
const PH = [0, 0.5, 0.2]; // (the head's middle)
const P_EYE = { x: 0.128, y: 0.026, z: 0.166, r: 0.062, out: 0.046, brow: 0.125, cx: 0.146, cy: -0.118, cz: 0.165, kx: 0.055, ky: -0.05, kz: 0.17 };
const ph = headed(PH);
const pugHead = [
  { on: 'head', box: [0.44, 0.38, 0.34], at: [0, 0, 0], bevel: 0.045, cells: [5, 5, 5], c: 'fawn',
    paint: { front: ['hhhhh'], top: ['hhhhh', 'fhhhf', 'fffff'], back: ['fffff', 'fffff', 'fffff', 'fffff', 'sssss'], side: ['fffff', 'fffff', 'fffff', 'fffff', 'sssss'], bottom: ['sssss'] } },
  // the mask round the eyes, the eyes themselves
  ...both({ on: 'head', poly: [[-0.05, -0.086], [0.046, -0.086], [0.084, -0.044], [0.084, 0.044], [0.042, 0.084], [-0.044, 0.084], [-0.082, 0.044], [-0.082, -0.05]], depth: 0.012, at: [P_EYE.x - 0.004, P_EYE.y - 0.004, 0.166], c: 'mask' }),
  ...both({ on: 'eyeL', disc: P_EYE.r, n: 8, depth: 0.046, front: 0.74, at: [P_EYE.x, P_EYE.y, 0.166], c: 'eye' }),
  ...both({ on: 'pupilL', disc: 0.035, n: 8, depth: 0.008, front: 0.92, at: [P_EYE.x, P_EYE.y, 0.209], c: 'iris' }),
  ...both({ on: 'pupilL', disc: 0.022, n: 8, depth: 0.006, front: 0.95, at: [P_EYE.x, P_EYE.y, 0.215], c: 'ink' }),
  { on: 'pupilL', box: [0.015, 0.015, 0.006], at: [P_EYE.x + 0.01, P_EYE.y + 0.013, 0.2225], c: 'glint' }, { on: 'pupilR', box: [0.015, 0.015, 0.006], at: [-P_EYE.x + 0.01, P_EYE.y + 0.013, 0.2225], c: 'glint' },
  ...lidU(P_EYE.r, 0.064, 0.066, 'lid', 'lash').flatMap((s) => both({ ...s, at: [P_EYE.x, P_EYE.y + P_EYE.r + (s.dy || 0), 0.164 + (s.dz || 0)] })),
  ...lidD(P_EYE.r, 0.062, 0.064, 'lid').flatMap((s) => both({ ...s, at: [P_EYE.x, P_EYE.y - P_EYE.r, 0.164] })),
  // brows and wrinkles
  ...both({ on: 'browL', box: [0.115, 0.03, 0.03], at: [0.112, 0.13, 0.172], rot: [0, 0, -0.32], bevel: 0.008, c: 'cream' }),
  ...both({ on: 'browL', box: [0.085, 0.015, 0.014], at: [0.086, 0.162, 0.17], rot: [0, 0, -0.42], c: 'crease' }),
  ...both({ on: 'head', box: [0.015, 0.062, 0.014], at: [0.026, 0.12, 0.17], rot: [0, 0, 0.2], c: 'crease' }),
  ...both({ on: 'head', box: [0.014, 0.05, 0.012], at: [0.02, 0.05, 0.172], rot: [0, 0, -0.3], c: 'crease' }),
  { on: 'head', box: [0.135, 0.036, 0.05], at: [0, -0.012, 0.183], bevel: 0.012, c: 'fawn' }, // (the fold over the nose)
  // the muzzle: the nose, two jowls that hang, the jaw with the smile, the mouth, the tongue, the tooth
  { on: 'head', box: [0.082, 0.05, 0.05], at: [0, -0.052, 0.235], bevel: 0.012, taper: [0.7, 1], c: 'ink' },
  { on: 'head', box: [0.05, 0.075, 0.07], at: [0, -0.1, 0.195], c: 'maskSoft' },
  { on: 'head', poly: [[-0.112, -0.186], [0.112, -0.186], [0.172, -0.13], [0.166, -0.09], [0.07, -0.028], [-0.07, -0.028], [-0.166, -0.09], [-0.172, -0.13]], depth: 0.016, at: [0, 0, 0.166], c: 'mask' }, // (the black mask all round the mouth)
  ...both({ on: 'cheekL', box: [0.128, 0.084, 0.084], at: [0.062, -0.094, 0.194], rot: [0, 0.14, -0.17], bevel: 0.022, c: 'mask' }),
  { on: 'head', box: [0.262, 0.062, 0.03], at: [0, -0.146, 0.176], c: 'mouth' },
  { on: 'jaw', box: [0.244, 0.05, 0.078], at: [0, -0.189, 0.178], bevel: 0.016, taper: [0.8, 0.9], c: 'mask' },
  { on: 'jaw', box: [0.19, 0.02, 0.064], at: [0, -0.164, 0.176], c: 'mouth' },
  ...both({ on: 'cornerL', box: [0.034, 0.092, 0.046], at: [0.15, -0.133, 0.18], rot: [0, 0, -0.52], bevel: 0.008, c: 'mask' }),
  { on: 'jaw', box: [0.022, 0.026, 0.02], at: [0.068, -0.15, 0.2], c: 'tooth' },
  { on: 'tongue1', box: [0.074, 0.018, 0.06], at: [-0.035, -0.148, 0.208], c: 'tongue' },
  { on: 'tongue2', box: [0.07, 0.076, 0.019], at: [-0.035, -0.178, 0.243], bevel: 0.006, taper: [0.82, 1], c: 'tongue' },
  { on: 'tongue2', box: [0.01, 0.05, 0.005], at: [-0.035, -0.17, 0.2545], c: 'tongueIn' },
  // the ears: a root on the head's corner, the folded flap
  ...both({ on: 'earL1', box: [0.135, 0.044, 0.15], at: [0.2, 0.185, 0.06], rot: [0, 0.18, 0.36], bevel: 0.014, c: 'ear' }),
  ...both({ on: 'earL2', box: [0.062, 0.2, 0.165], at: [0.281, 0.11, 0.062], rot: [0, 0.62, 0.2], bevel: 0.018, taper: [0.72, 0.42], c: 'ear' }),
].map(ph);
export const PUG = {
  name: 'pug', height: 0.69, back: 0.33, seat: [0, 0.335, -0.07], grips: [[0.13, 0.49, 0.03], [-0.13, 0.49, 0.03]], eye: P_EYE, headC: PH, headHalf: [0.22, 0.19, 0.17], tag: 0.86,
  palette: { fawn: 0xcfb285, light: 0xbfa27a, hi: 0xd7bc91, h: 0xd7bc91, f: 0xcfb285, s: 0xb99a6c, t: 0xb29263, cream: 0xe6d2ac, mask: 0x3e2f28, maskSoft: 0x4a3830, ear: 0x45352d, crease: 0x9c7a50, lid: 0xb08c5c, lash: 0x2a1f1a, eye: [0xf6f2ea, 1.5], iris: 0x6b4128, ink: 0x15110f,
    glint: [0xffffff, 1.8], mouth: 0x5e2024, tongue: 0xe8808c, tongueIn: 0xc9616f, tooth: [0xfbf8f0, 1.5], w: 0xe2cba0, toe: 0x7c5e3e },
  bones: [
    ['hips', null, 0, 0.23, -0.18], ['spine1', 'hips', 0, 0.235, -0.09], ['spine2', 'spine1', 0, 0.24, 0.0], ['chest', 'spine2', 0, 0.24, 0.09],
    ['neck', 'chest', 0, 0.3, 0.13], ['head', 'neck', 0, 0.38, 0.13],
    ['jaw', 'head', 0, PH[1] - 0.165, PH[2] + 0.09], ['tongue1', 'jaw', -0.035, PH[1] - 0.15, PH[2] + 0.16], ['tongue2', 'tongue1', -0.035, PH[1] - 0.144, PH[2] + 0.234],
    ['earL1', 'head', 0.16, PH[1] + 0.165, PH[2] + 0.055], ['earL2', 'earL1', 0.262, PH[1] + 0.2, PH[2] + 0.055],
    ['earR1', 'head', -0.16, PH[1] + 0.165, PH[2] + 0.055], ['earR2', 'earR1', -0.262, PH[1] + 0.2, PH[2] + 0.055],
    ...face(P_EYE, PH),
    ['tail1', 'hips', 0, 0.315, -0.255], ['tail2', 'tail1', 0.008, 0.375, -0.3], ['tail3', 'tail2', 0.018, 0.44, -0.297], ['tail4', 'tail3', 0.03, 0.47, -0.245], ['tail5', 'tail4', 0.042, 0.435, -0.2],
    ...legs(0.1, 0.12, 0.105, -0.185, 0.245, 0.14, 0.045),
  ],
  shapes: [
    { on: { axis: 'z', stops: [[-0.21, 'hips'], [-0.1, 'spine1'], [0.0, 'spine2'], [0.1, 'chest']] }, box: [0.31, 0.215, 0.5], at: [0, 0.2275, -0.03], bevel: 0.042, cells: [5, 5, 10], c: 'fawn',
      paint: { front: ['fwwwf', 'fwwwf', 'fwwwf', 'swwws', 'swwws'], back: ['fffff', 'fffff', 'fwwwf', 'wwwww', 'swwws'], bottom: ['swwws'], top: ['fftff'], side: ['ffffffffff', 'ffffffffff', 'ffffffffff', 'ffffffffff', 'ssssssssss'] } },
    // the legs (their upper ends hide in the body), the haunch, the paws with two toe lines
    ...both({ on: { axis: 'y', stops: [[0.165, 'legFL'], [0.115, 'shinFL']] }, box: [0.1, 0.21, 0.105], at: [0.1, 0.14, 0.12], bevel: 0.018, cells: [3, 7, 3], c: 'fawn' }),
    ...both({ on: 'pawFL', box: [0.112, 0.052, 0.145], at: [0.1, 0.027, 0.135], bevel: 0.016, cells: [3, 3, 3], c: 'light' }),
    ...both({ on: { axis: 'y', stops: [[0.17, 'legHL'], [0.115, 'shinHL']] }, box: [0.095, 0.21, 0.11], at: [0.105, 0.14, -0.185], bevel: 0.018, cells: [3, 7, 3], c: 'fawn' }),
    ...both({ on: 'legHL', box: [0.075, 0.13, 0.155], at: [0.137, 0.205, -0.18], bevel: 0.025, cells: [3, 3, 3], c: 'fawn' }),
    ...both({ on: 'pawHL', box: [0.108, 0.052, 0.15], at: [0.105, 0.027, -0.169], bevel: 0.016, cells: [3, 3, 3], c: 'light' }),
    ...[['pawFL', 0.1, 0.2035], ['pawHL', 0.105, -0.0975]].flatMap(([on, x, z]) => [-0.017, 0.017].flatMap((dx) => both({ on, box: [0.008, 0.026, 0.01], at: [x + dx, 0.022, z], c: 'toe' }))),
    // the curl
    ...[['tail1', [0, 0.315, -0.255], [0.008, 0.375, -0.3], 0.062], ['tail2', [0.008, 0.375, -0.3], [0.018, 0.44, -0.297], 0.058], ['tail3', [0.018, 0.44, -0.297], [0.03, 0.47, -0.245], 0.054], ['tail4', [0.03, 0.47, -0.245], [0.042, 0.435, -0.2], 0.05], ['tail5', [0.042, 0.435, -0.2], [0.046, 0.402, -0.222], 0.046]]
      .map(([on, a, b, w], i) => ({ on, box: [w, w, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + w * 0.62], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [-Math.atan2(b[1] - a[1], b[2] - a[2]), 0, 0], bevel: 0.01, c: i % 2 ? 'light' : 'fawn' })),
    ...pugHead,
  ],
};

/* ── The exotic shorthair ── */
const CH = [0, 0.425, 0.165];
const C_EYE = { x: 0.088, y: 0.012, z: 0.134, r: 0.054, out: 0.034, brow: 0.1, cx: 0.04, cy: -0.088, cz: 0.15, kx: 0.04, ky: -0.06, kz: 0.13 };
const ch = headed(CH);
const earOut = [[-0.062, 0], [0.056, 0], [0.056, 0.092], [0.034, 0.112], [0.012, 0.112]];
const catHead = [
  { on: 'head', box: [0.36, 0.29, 0.28], at: [0, 0, 0], bevel: 0.036, cells: [11, 8, 8], c: 'orange',
    paint: {
      front: ['oododododoo', 'oododododoo', 'opppowopppo', 'oppppwppppo', 'dppppwppppd', 'oopwwwwwpoo', 'dowwwwwwwod', 'wwwwwwwwwww'],
      side: ['oooooooo', 'oooooooo', 'oooooooo', 'dddooooo', 'oooooooo', 'dddooooo', 'wwoooooo', 'wwwwwooo'],
      top: ['oododododoo', 'oododododoo', 'oododododoo', 'oododododoo', 'ooododdoooo', 'ooooooooooo'],
      back: ['oododododoo', 'oododododoo', 'oooododoooo', 'oooooooooo', 'ooooooooooo', 'ooooooooooo', 'ooooooooooo', 'wwooooooowww'], bottom: ['wwwwwwwwwww', 'wwwwwwwwwww', 'wwwwwwwwwww', 'ooooooooooo'] } },
  ...both({ on: 'head', box: [0.05, 0.115, 0.17], at: [0.187, -0.05, 0.022], bevel: 0.018, cells: [3, 5, 4], c: 'orange', paint: { front: ['ooo', 'ddd', 'ooo', 'ooo', 'www'], side: ['oooo', 'dddo', 'oooo', 'ddoo', 'wwwo'], bottom: ['www', 'www', 'www', 'ooo'] } }),
  // the eyes: a dark ring, amber, the pupil
  ...both({ on: 'eyeL', disc: 0.0625, n: 12, depth: 0.018, front: 0.94, at: [C_EYE.x, C_EYE.y, 0.134], c: 'ring' }),
  ...both({ on: 'eyeL', disc: 0.053, n: 12, depth: 0.03, front: 0.84, at: [C_EYE.x, C_EYE.y, 0.138], c: 'amber' }),
  ...both({ on: 'pupilL', disc: 0.037, n: 12, depth: 0.008, front: 0.94, at: [C_EYE.x, C_EYE.y, 0.165], c: 'ink' }),
  { on: 'pupilL', box: [0.018, 0.018, 0.006], at: [C_EYE.x + 0.012, C_EYE.y + 0.015, 0.1735], c: 'glint' }, { on: 'pupilR', box: [0.018, 0.018, 0.006], at: [-C_EYE.x + 0.012, C_EYE.y + 0.015, 0.1735], c: 'glint' },
  ...lidU(0.06, 0.064, 0.048, 'lid', 'ring').flatMap((s) => both({ ...s, at: [C_EYE.x, C_EYE.y + 0.054 + (s.dy || 0), 0.133 + (s.dz || 0)] })),
  ...lidD(0.06, 0.062, 0.046, 'lid').flatMap((s) => both({ ...s, at: [C_EYE.x, C_EYE.y - 0.054, 0.133] })),
  ...both({ on: 'browL', box: [0.06, 0.017, 0.014], at: [0.092, 0.098, 0.141], rot: [0, 0, 0], c: 'd' }),
  // the flat little muzzle: a pink nose, two white puffs, the small mouth, the chin
  { on: 'head', box: [0.05, 0.034, 0.03], at: [0, -0.03, 0.166], bevel: 0.007, taper: [0.55, 1], c: 'nose' },
  ...both({ on: 'cheekL', box: [0.086, 0.07, 0.056], at: [0.042, -0.07, 0.15], rot: [0, 0.1, -0.2], bevel: 0.016, c: 'white' }),
  { on: 'head', box: [0.052, 0.045, 0.02], at: [0, -0.1, 0.141], c: 'mouth' },
  { on: 'jaw', box: [0.068, 0.03, 0.044], at: [0, -0.126, 0.148], bevel: 0.009, c: 'white' },
  { on: 'jaw', box: [0.04, 0.012, 0.036], at: [0, -0.108, 0.146], c: 'mouth' },
  { on: 'tongue1', box: [0.032, 0.012, 0.04], at: [0, -0.1, 0.168], c: 'tongue' },
  { on: 'tongue2', box: [0.031, 0.034, 0.012], at: [0, -0.113, 0.19], bevel: 0.004, c: 'tongue' },
  // whiskers: two short bars a side (they read as whiskers, not as threads)
  ...both({ on: 'cheekL', box: [0.1, 0.006, 0.006], at: [0.125, -0.066, 0.158], rot: [0, 0.35, 0.1], c: 'white' }),
  ...both({ on: 'cheekL', box: [0.092, 0.006, 0.006], at: [0.12, -0.09, 0.156], rot: [0, 0.35, -0.12], c: 'white' }),
  ...both({ on: 'cornerL', box: [0.014, 0.014, 0.014], at: [0.04, -0.094, 0.147], c: 'mouth' }),
  // the ears: at the head's corners, pink inside
  ...both({ on: { axis: 'y', stops: [[CH[1] + 0.15, 'earL1'], [CH[1] + 0.21, 'earL2']] }, poly: earOut, depth: 0.062, front: 0.96, at: [0.121, 0.128, 0.03], rot: [0, 0.16, -0.1], c: 'orange' }),
  ...both({ on: { axis: 'y', stops: [[CH[1] + 0.15, 'earL1'], [CH[1] + 0.21, 'earL2']] }, poly: earOut.map(([x, y]) => [x * 0.62 + 0.004, y * 0.68 + 0.01]), depth: 0.008, at: [0.131, 0.128, 0.092], rot: [0, 0.16, -0.1], c: 'pink' }),
].map(ch);
const catTail = [[0, 0.255, -0.24], [0, 0.243, -0.31], [0, 0.24, -0.38], [0, 0.24, -0.45], [0, 0.24, -0.52], [0, 0.24, -0.585]];
export const CAT = {
  name: 'cat', height: 0.57, back: 0.295, seat: [0, 0.3, -0.05], eye: C_EYE, headC: CH, headHalf: [0.18, 0.145, 0.14], tag: 0.78,
  palette: { orange: 0xe59c4c, o: 0xe59c4c, d: 0xc77a32, p: 0xf1bd84, w: [0xf9f6f1, 1.34], white: [0xf9f6f1, 1.34], ring: 0x4b2a18, amber: 0xeda33a, ink: 0x14100f, glint: [0xffffff, 1.8], nose: 0xe98a92, pink: 0xeea3a2, mouth: 0x7a2c31, tongue: 0xf08f99, lid: 0xe3a158, toe: 0xd9a99a, wool: 0x6fa8c9, woolIn: 0x4f88ab },
  bones: [
    ['hips', null, 0, 0.21, -0.16], ['spine1', 'hips', 0, 0.215, -0.08], ['spine2', 'spine1', 0, 0.22, 0.0], ['chest', 'spine2', 0, 0.22, 0.08],
    ['neck', 'chest', 0, 0.27, 0.11], ['head', 'neck', 0, 0.325, 0.11],
    ['jaw', 'head', 0, CH[1] - 0.105, CH[2] + 0.08], ['tongue1', 'jaw', 0, CH[1] - 0.1, CH[2] + 0.14], ['tongue2', 'tongue1', 0, CH[1] - 0.097, CH[2] + 0.188],
    ['earL1', 'head', 0.12, CH[1] + 0.13, CH[2] + 0.06], ['earL2', 'earL1', 0.135, CH[1] + 0.18, CH[2] + 0.06],
    ['earR1', 'head', -0.12, CH[1] + 0.13, CH[2] + 0.06], ['earR2', 'earR1', -0.135, CH[1] + 0.18, CH[2] + 0.06],
    ...face(C_EYE, CH),
    ...catTail.slice(0, 5).map((p, i) => [`tail${i + 1}`, i ? `tail${i}` : 'hips', ...p]),
    ...legs(0.08, 0.11, 0.085, -0.165, 0.215, 0.125, 0.04),
    ['toy', null, 0.07, 0.045, 0.3], // (a ball of wool: only there while it bats at it, else nothing)
  ],
  shapes: [
    { on: { axis: 'z', stops: [[-0.19, 'hips'], [-0.09, 'spine1'], [0.0, 'spine2'], [0.09, 'chest']] }, box: [0.25, 0.212, 0.46], at: [0, 0.19, -0.03], bevel: 0.034, cells: [5, 6, 13], c: 'orange',
      paint: {
        side: ['oodooodoodooo', 'wodooodoodoo', 'wwoodoodooodo', 'wwooooodoooo', 'wwwooooooooo', 'wwwwwwwwwwww'], top: ['odddo', 'ooooo', 'ooooo', 'odddo', 'ooooo', 'ooooo', 'odddo', 'ooooo', 'ooooo', 'odddo', 'ooooo', 'ooooo', 'ooooo'],
        front: ['wwwww'], back: ['ooooo', 'odddo', 'ooooo', 'odddo', 'owwwo', 'wwwww'], bottom: ['wwwww'] } },
    ...both({ on: { axis: 'y', stops: [[0.15, 'legFL'], [0.1, 'shinFL']] }, box: [0.09, 0.19, 0.096], at: [0.08, 0.125, 0.11], bevel: 0.015, cells: [3, 8, 3], c: 'orange', paint: { side: ['ooo', 'ooo', 'odd', 'ooo', 'ddo', 'ooo', 'www', 'www'], front: ['www', 'www', 'www', 'ooo', 'ddd', 'ooo', 'www', 'www'], back: ['ooo', 'ooo', 'ddd', 'ooo', 'ooo', 'ooo', 'www', 'www'] } }),
    ...both({ on: 'pawFL', box: [0.1, 0.048, 0.13], at: [0.08, 0.025, 0.121], bevel: 0.015, cells: [3, 3, 3], c: 'white' }),
    ...both({ on: { axis: 'y', stops: [[0.15, 'legHL'], [0.1, 'shinHL']] }, box: [0.088, 0.19, 0.098], at: [0.085, 0.125, -0.165], bevel: 0.015, cells: [3, 8, 3], c: 'orange', paint: { side: ['ooo', 'ooo', 'ddd', 'ooo', 'ooo', 'ooo', 'www', 'www'], front: ['ooo', 'ooo', 'ooo', 'ooo', 'ooo', 'ooo', 'www', 'www'], back: ['ooo', 'ooo', 'ddd', 'ooo', 'ooo', 'ooo', 'www', 'www'] } }),
    ...both({ on: 'legHL', box: [0.064, 0.13, 0.15], at: [0.111, 0.172, -0.158], bevel: 0.022, cells: [3, 5, 5], c: 'orange', paint: { side: ['ooooo', 'odddo', 'ooooo', 'ddddo', 'ooooo'] } }),
    ...both({ on: 'pawHL', box: [0.098, 0.048, 0.135], at: [0.085, 0.025, -0.153], bevel: 0.015, cells: [3, 3, 3], c: 'white' }),
    ...[['pawFL', 0.08, 0.1835], ['pawHL', 0.085, -0.088]].flatMap(([on, x, z]) => [-0.014, 0.014].flatMap((dx) => both({ on, box: [0.007, 0.024, 0.01], at: [x + dx, 0.021, z], c: 'toe' }))),
    ...catTail.slice(0, 5).map((a, i) => { const b = catTail[i + 1]; const w = i === 4 ? 0.07 : i % 2 ? 0.06 : 0.052; return { on: `tail${i + 1}`, box: [w, w, Math.hypot(b[1] - a[1], b[2] - a[2]) + 0.03], at: [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [-Math.atan2(b[1] - a[1], b[2] - a[2]), 0, 0], bevel: 0.012, c: i === 4 ? 'white' : i % 2 ? 'd' : 'orange' }; }),
    ...catHead,
    { on: 'toy', box: [0.085, 0.085, 0.085], at: [0.07, 0.045, 0.3], bevel: 0.024, cells: [3, 3, 3], c: 'wool' }, { on: 'toy', box: [0.093, 0.016, 0.06], at: [0.07, 0.055, 0.3], rot: [0.5, 0, 0.35], c: 'woolIn' }, { on: 'toy', box: [0.016, 0.06, 0.093], at: [0.066, 0.045, 0.3], rot: [0, 0, 0.5], c: 'woolIn' },
  ],
};
export const LOOKS = { dog: PUG, cat: CAT };
