// Long video 1, sketch 2: "Three heads, one ball" (Cerberus and the pug). Wordless. docs/TAP-GHEP-01.md, docs/QUAY-PHIM.md.
// The pug wakes the baby Cerberus with his ball -> the three heads wake one by one (three voices) -> the pug throws it: it bounces
// left, right, over his head -> each head follows another bounce, the body stuck in the middle -> the ball stops by the hay: all three
// see it, all three want to lead: they pull apart (tug, feet scrambling) -> they run round and round, faster -> flung into the hay pile
// (crash, straw rains) -> dizzy, crossed eyes; the cat looks at us -> the pug trots over, takes the ball, sits smug, squeaks it ->
// twist: the three heads look at each other, grin -> all three lick the pug at once (slurp), the ball pops out -> the soaked pug shakes,
// then laughs on his back; he gives them the ball, everybody wags -> tag: the cat walks off with the ball.
// Heads one by one: rig.heads (beast.js; `heads: { hl: silly (tongue out, his left = the picture's right when he faces us), hr: cross
// (teeth), head: the middle }`, turns in degrees, jaw, lids, tongue). Every sound passed the CLAP judge (sound-judge.py).
import { props, BALL } from './cast.mjs';
const D2R = Math.PI / 180; const hTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / D2R; // (the heading from a to b, degrees)
const fwd = (p, h, f, s = 0) => [p[0] + Math.sin(h * D2R) * f + Math.cos(h * D2R) * s, p[1] + Math.cos(h * D2R) * f - Math.sin(h * D2R) * s];
const HAYP = [-2.4, 7.0]; // the hay pile
const C0 = [0.2, 7.85]; const P0 = [1.25, 8.0]; const HC = 15; const HP = hTo(P0, C0); // Cerberus (sits facing us) and the pug at his side, facing him
const MOUTH = (p, h) => [...fwd(p, h, .26), .44]; const ON_MOUTH = ['dog', .44, 0, .26]; // (the ball in the pug's mouth)
const B0 = [...fwd(P0, HP, .52), BALL]; // the ball dropped before the pug
// the bounces (the throw): from the sky left of him, right of him, over his head, behind him, rolling to the foot of the hay
const SKY = [C0[0] + .1, C0[1] + 1.6, 3.6]; const B1 = [C0[0] - .72, C0[1] + .62, BALL]; const B2 = [C0[0] + .55, C0[1] + .95, BALL]; const B3 = [C0[0] - .3, C0[1] - .95, BALL];
const RB = [-0.85, 8.55, BALL]; const B4 = [(B3[0] + RB[0]) / 2 + .1, (B3[1] + RB[1]) / 2 - .1, BALL];
const HB = hTo(C0, RB); // Cerberus facing the ball
const LEFT = [Math.cos(HB * D2R), -Math.sin(HB * D2R)]; // (his left, facing it)
// the run round and round (js): about CC, radius R, from TH0 to TH1 (the way out points at the hay); speeds W0 -> W1 rad/s over TR s
const CC = [C0[0] - .45, C0[1]]; const R = .55; const TR = 3.6; const W0 = 2.2;
const dirT = (th) => [Math.cos(th), -Math.sin(th)]; // (the way he runs at th: as th grows)
const TH1 = (() => { const want = Math.atan2(HAYP[0] + .7 - CC[0], HAYP[1] + 1.0 - CC[1]); for (let th = 0; th < 6.283; th += .001) { const d = dirT(th); if (Math.abs(Math.atan2(d[0], d[1]) - want) < .002) return th + 4 * Math.PI; } return 4 * Math.PI; })();
const TH0 = TH1 - (W0 + 5.6) / 2 * TR; const AL = (5.6 - W0) / TR; // (from W0 to 5.6 rad/s)
const ON_C = (th) => [CC[0] + R * Math.sin(th), CC[1] + R * Math.cos(th)]; const HC_AT = (th) => { const d = dirT(th); return Math.atan2(d[0], d[1]) / D2R; };
const FS = ON_C(TH1); const LAND = [HAYP[0] + .7, HAYP[1] + 1.0]; const HF = hTo(FS, LAND); // the fling: from the circle into the hay (he ends sitting at the front edge of the flattened pile)
const run = (t0, t1) => `if(q>=${t0}){const s=Math.min(q,${t1})-${t0};const th=${TH0}+${W0}*s+.5*${AL}*s*s;const c=st.cerberus;c.at=[${CC[0]}+${R}*Math.sin(th),${CC[1]}+${R}*Math.cos(th)];c.h=Math.atan2(Math.cos(th),-Math.sin(th));c.mv=null;}`;
// the fling (js): along FS -> LAND over T s, up in an arc (feet free); u0..u1 of the whole flight in this shot
const FT = .9; const fling = (t0, u0, u1, top = .45) => `if(q>=${t0}){const u=Math.min(${u1},${u0}+(q-${t0})/${FT});const c=st.cerberus;c.at=[${FS[0]}+(${LAND[0] - FS[0]})*u,${FS[1]}+(${LAND[1] - FS[1]})*u];c.up=u>=1?0:4*${top}*u*(1-u)+.02;c.mv=null;}`;
// the tug (js): he is pulled left and right along LEFT, his feet scramble (the rig steps), he stays facing the ball
const tug = (t0, t1, amp = .13, hz = 1.55) => `if(q>=${t0}&&q<${t1}){const s=q-${t0};const e=Math.min(1,s/.3,(${t1}-q)/.3);const o=${amp}*e*Math.sin(6.283*${hz}*s);const c=st.cerberus;c.at=[${C0[0]}+${LEFT[0]}*o,${C0[1]}+${LEFT[1]}*o];c.mv=null;}`;
// the ball (js): segments [t0, t1, [x, z, y], [x, z, y], g]: a throw under gravity g (m/s²), or g 0: a roll that slows to its end
const ball = (segs, spin = 9) => `{const B=obj.ball&&obj.ball.g,b=st.ball;if(B&&b){for(const [t0,t1,a,e,g] of ${JSON.stringify(segs)}){if(q>=t0&&q<=t1+.06){const T=t1-t0,s=Math.min(T,q-t0);let u=s/T;if(!g)u=1-(1-u)*(1-u);const x=a[0]+(e[0]-a[0])*u,z=a[1]+(e[1]-a[1])*u;let y;if(g){const v=(e[2]-a[2]+.5*g*T*T)/T;y=a[2]+v*s-.5*g*s*s;}else y=a[2]+(e[2]-a[2])*u;b.on=null;b.off=false;b.at=[x,z];b.y=y;b.mv=null;B.position.set(x,y,z);const r=${spin}*(g?s:u*T*.7)+t0*3;B.rotation.set(r,0,r*.6);}}}}`;
// straw (js): bright thin sticks that fly out of the hay, flutter and fall slowly (installed once; S.strw(x, y, z, n, {speed, up, life}))
const STRAW = `if(!S._sw){S._sw=1;S.sws=[];const o0=S.stepBits;const R=Math.random;const C=['#f2d473','#e8c35a','#d9ad3c','#fff0a0'];
 S.strw=(x,y,z,n,o={})=>{for(let i=0;i<n;i++){const g=S.group([[C[i%4],0,0,0,.013,.013,.12+R()*.08]],1);g.traverse(m=>{if(m.isMesh&&m.material&&m.material.emissive){m.material.emissive.copy(m.material.color);m.material.emissiveIntensity=.25;}});
  g.position.set(x+(R()-.5)*(o.sx||.3),y+(R()-.5)*.2,z+(R()-.5)*(o.sz||.3));const a=R()*6.283,sp=(o.speed||1.4)*(.4+R()*.8);S.sws.push({g,v:{x:Math.sin(a)*sp,y:(o.up??2.2)*(.5+R()*.7),z:Math.cos(a)*sp},r:[R()*6,R()*6,R()*6],w:[(R()-.5)*9,(R()-.5)*9,(R()-.5)*9],t:0,life:(o.life||3.2)*(.8+R()*.4)});}};
 S.stepBits=(dt)=>{o0(dt);S.sws=S.sws.filter(q=>{q.t+=dt;const p=q.g.position;const k=Math.exp(-1.6*dt);q.v.x*=k;q.v.z*=k;q.v.y=Math.max(-.7,q.v.y-2.4*dt);
  if(p.y>.03){p.x+=q.v.x*dt;p.y=Math.max(.03,p.y+q.v.y*dt);p.z+=q.v.z*dt;for(let j=0;j<3;j++)q.r[j]+=q.w[j]*dt;q.g.rotation.set(q.r[0],q.r[1],q.r[2]);}else q.g.rotation.set(0,q.r[1],0);
  const e=q.life-q.t;q.g.scale.setScalar(Math.min(1,q.t/.08,e/.5)+1e-4);if(e<=0){q.g.parent.remove(q.g);return false}return true;});};}`;
const js = (s = '') => STRAW + s;
let nOnce = 0; const once = (at, code) => { const k = `_o${nOnce += 1}`; return `if(q>=${at}&&!S.${k}){S.${k}=1;${code}}`; };
const straw = (at, p, y, n, o = {}) => once(at, `S.strw(${p[0]},${y},${p[1]},${n},${JSON.stringify(o)});`);
const rain = (t0, t1, p, w, k) => `if(q>=${t0}&&q<${t1}&&Math.random()<${k})S.strw(${p[0]}+(Math.random()-.5)*${w},1.9,${p[1]}+(Math.random()-.5)*${w},1,{speed:.15,up:0,life:2.6});`;
const HIT = (t, n, g, k = 1, pan = 0) => [t, n, g, k, pan, 'hit']; // (a sound whose burst lands on t)
// the three voices: the silly head yips high, the middle one a puppy bark, the cross one a low grumpy bark; all three at once
const SILLY = (t, g = .45) => HIT(t, 'puppy_yip', g, 1.12, .25); const MID = (t, g = .45) => HIT(t, 'pug_bark_happy', g, 1.25); const CROSS = (t, g = .45) => HIT(t, 'puppy_bark_grumpy', g, .8, -.25);
const WHINE = (t, g = .35) => HIT(t, 'pug_whine', g, 1.3);
// heads over time: a list of [t, { hl, hr, head }] -> do-list items for cerberus (each item the whole heads object at that moment)
const headsAt = (base, ...marks) => { let now = { ...base }; return marks.sort((a, b) => a[0] - b[0]).map(([t, ch]) => { now = { ...now }; for (const k in ch) now[k] = ch[k] === null ? undefined : { ...(now[k] || {}), ...ch[k] }; for (const k in ch) if (ch[k] && !Object.keys(ch[k]).length) now[k] = { ...(now[k] || {}), jaw: undefined }; const o = {}; for (const k in now) if (now[k]) o[k] = Object.fromEntries(Object.entries(now[k]).filter(([, v]) => v !== undefined)); return { t, heads: o }; }); };
const PG = [RB[0] + .66, RB[1]]; const HPG = -90; // where the pug takes the ball (facing it)
const CL = fwd(PG, HPG, .64); const HCL = 90; // where Cerberus licks him from (before him, facing him)
const PM = MOUTH(PG, HPG); // the pug's mouth there
const CAT = [2.7, 7.05];
const DUST = { cols: ['#c8b48a', '#d8c8a0', '#b8a47a'], speed: .5, up: .35, size: .09 }; const WET = { cols: ['#d8f0ff', '#ffffff', '#b8e0ff'], speed: .9, up: .9, size: .035 };

export default { id: 's2', hour: 13, weather: 'clear', props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 10, from: 0, gain: .26, stop: .4 }, { file: 'accordion-lane-a', shot: 15, to: 18, from: 0, gain: .24, stop: .4 },
    { file: 'porch-swing-piano-a', shot: 23, to: 24, from: 0, gain: .26, stop: .6 }],
  start: { hay: { at: HAYP, h: 10 }, cat: { at: CAT, h: -20, pose: 'sit', face: 'neutral' },
    cerberus: { at: C0, h: HC, pose: 'sit', face: 'sleepy', heads: { hl: { lids: 1, x: 18 }, hr: { lids: 1, x: 22 }, head: { lids: 1, x: 15 } } },
    dog: { at: P0, h: HP, pose: 'sit', face: 'happy', wag: 1 }, ball: { on: ON_MOUTH } },
  shots: [
    { note: 'the pug, ball in his mouth, wagging before the sleeping three-headed puppy; he drops the ball (it bounces) and barks', d: 3.0, cam: { on: ['cerberus', 'dog'], size: 'mid', yaw: 0, pitch: 6 }, js: js(ball([[1.1, 1.42, MOUTH(P0, HP), B0, 9.8], [1.42, 1.7, B0, B0, 9.8]], 4)),
      do: { dog: [{ t: 1.9, add: { jaw: .4 }, face: 'happy' }, { t: 2.2, add: {} }], cerberus: [{ t: .8, heads: { hl: { lids: 1, x: 24 }, hr: { lids: 1, x: 16 }, head: { lids: 1, x: 20 } } }, { t: 2.0, heads: { hl: { lids: 1, x: 14 }, hr: { lids: 1, x: 24 }, head: { lids: 1, x: 12 } } }] },
      sfx: [HIT(1.42, 'ball_boing', .5), HIT(1.7, 'ball_boing', .3, 1.1), HIT(1.95, 'pug_bark_happy', .5)] },
    { note: 'close: the heads wake one by one, each with its own voice: the silly one yips, the cross one barks low, the middle one barks; all happy, tail wags', d: 2.8, cam: { on: 'cerberus', size: 'close', yaw: 10, pitch: 6 }, js: js(),
      do: { cerberus: [...headsAt({ hl: { lids: 1, x: 14 }, hr: { lids: 1, x: 24 }, head: { lids: 1, x: 12 } },
        [.3, { hl: { lids: 0, x: -12, jaw: .8 } }], [.55, { hl: { x: -5 } }], [.6, { hl: {} }],
        [.9, { hr: { lids: 0, x: 0, jaw: .7 } }], [1.15, { hr: {} }],
        [1.5, { head: { lids: 0, x: -8, jaw: .8 } }], [1.75, { head: {} }],
        [2.0, { hl: null, hr: null, head: null }]), { t: 2.0, face: 'happy', wag: 1 }] },
      sfx: [SILLY(.32), CROSS(.92), MID(1.52)] },
    { note: 'the pug: a play bow, the ball between his paws, wagging, one bark: play!', d: 1.8, cam: { on: 'dog', size: 'close', yaw: -55, pitch: 5 }, js: js(),
      do: { dog: [{ pose: 'bow', face: 'happy', wag: 1, add: {} }, { t: .7, add: { jaw: .4 } }, { t: 1.0, add: {} }], ball: { at: B0 } }, sfx: [HIT(.72, 'pug_bark_happy', .5, 1.05)] },
    { note: 'Cerberus jumps up, all three heads bark at once', d: 1.6, cam: { on: 'cerberus', size: 'mid', yaw: 5, pitch: 4 }, js: js(),
      do: { cerberus: [{ pose: 'stand', face: 'happy', heads: null, jump: true }, ...headsAt({}, [.6, { hl: { jaw: .8 } }], [.8, { hl: {}, head: { jaw: .8 } }], [1.0, { head: {}, hr: { jaw: .8 } }], [1.22, { hr: {} }])] },
      sfx: [HIT(.62, 'cerberus_bark_triple', .5)] },
    { note: 'the pug picks the ball up and flings it high with a toss of his head', d: 1.7, cam: { on: 'dog', size: 'mid', yaw: -60, pitch: 6 },
      js: js(ball([[.85, 1.7, MOUTH(P0, HP), [P0[0] - .4, P0[1] - .3, 3.4], 2]], 12)),
      do: { dog: [{ pose: 'stand', face: 'happy', wag: 1, add: { hx: .35 } }, { t: .35, add: { hx: .2, jaw: .25 } }, { t: .6, add: { hx: -.15 } }, { t: .82, add: { hx: -.55, jaw: .4 } }, { t: 1.2, add: { hx: -.3 } }],
        ball: [{ t: .35, on: ON_MOUTH }] },
      sfx: [HIT(.38, 'squeak_ball', .4), HIT(.85, 'whoosh_a', .35, 1.1)] },
    { note: 'the ball falls out of the sky: bounces left (the cross head looks), right (the silly head looks), high over him (the middle head looks up), away behind him; his body jerks left and right, stuck', d: 3.8, cam: { on: C0, size: 'full', yaw: 0, pitch: 7 },
      js: js(ball([[.0, .55, SKY, B1, 9.8], [.55, 1.25, B1, B2, 9.8], [1.25, 2.25, B2, B3, 9.8], [2.25, 2.75, B3, B4, 9.8], [2.75, 3.8, B4, RB, 0]], 10)),
      do: { dog: [{ face: 'astonished', look: [C0[0], C0[1], 1.6] }, { t: 1.0, look: [B2[0], B2[1], .2] }, { t: 1.6, look: [C0[0], C0[1], 1.4] }, { t: 2.5, look: [RB[0], RB[1], .1], face: 'happy' }], cerberus: [{ at: C0, h: 0, pose: 'stand', face: 'surprised', look: null, heads: { hl: { x: -30 }, hr: { x: -30 }, head: { x: -30 } } },
        ...headsAt({ hl: { x: -30 }, hr: { x: -30 }, head: { x: -30 } }, [.5, { hr: { y: -28, x: 32, jaw: .8 } }], [.75, { hr: { y: -28, x: 32 } }], [1.2, { hl: { y: 28, x: 32, jaw: .8 } }], [1.45, { hl: { y: 28, x: 32 } }],
          [1.55, { head: { x: -48, jaw: .7 } }], [1.85, { head: { x: -50 } }]),
        { t: 2.5, add: { roll: .16 } }, { t: 2.85, add: { roll: -.16 } }, { t: 3.2, add: { roll: .12 } }, { t: 3.5, add: {} }] },
      sfx: [HIT(.55, 'ball_boing', .5, 1, -.4), CROSS(.6, .4), HIT(1.25, 'ball_boing', .5, 1.05, .4), SILLY(1.3, .4), MID(1.65, .35), HIT(2.25, 'ball_boing', .35, .95, -.1), HIT(2.75, 'ball_boing', .25, 1.1, -.4), [2.5, 'scramble', .3]] },
    { note: 'close: the three heads, each looking another way (down left, down right, up); the middle one looks at us, blinks, whines', d: 2.2, cam: { on: 'cerberus', size: 'close', yaw: 0, pitch: 5 }, js: js(),
      do: { cerberus: [{ add: {}, face: 'surprised', heads: { hl: { y: 32, x: 32 }, hr: { y: -32, x: 32 }, head: { x: -45 } } }, { t: 1.0, heads: { hl: { y: 32, x: 32 }, hr: { y: -32, x: 32 }, head: { x: 0 } } },
        { t: 1.35, heads: { hl: { y: 32, x: 32 }, hr: { y: -32, x: 32 }, head: { x: 0, lids: 1 } } }, { t: 1.5, heads: { hl: { y: 32, x: 32 }, hr: { y: -32, x: 32 }, head: { x: 0 } } }] },
      sfx: [WHINE(1.6)] },
    { note: 'insert: the ball rolls to a stop at the foot of the hay pile', d: 1.6, cam: { on: [RB[0] - .4, RB[1], 0, .75], size: 'full', yaw: -55, pitch: 12 }, js: js(ball([[0, 1.1, [RB[0] + .6, RB[1] + .15, BALL], RB, 0]], 8)) },
    { note: 'close: all three heads snap to it together, eyes wide; a triple bark: GO!', d: 1.6, cam: { on: 'cerberus', size: 'close', yaw: 0, pitch: 5, rel: true }, js: js(),
      do: { ball: { at: RB.slice(0, 2), y: BALL }, cerberus: [{ at: C0, h: HB, heads: null, face: 'surprised', look: [RB[0], RB[1], .15] }, { t: .45, face: 'happy' }, ...headsAt({}, [.9, { hl: { jaw: .8 } }], [1.08, { hl: {}, head: { jaw: .8 } }], [1.26, { head: {}, hr: { jaw: .8 } }], [1.45, { hr: {} }])] },
      sfx: [HIT(.4, 'idea_ding', .3), HIT(.92, 'cerberus_bark_triple', .5)] },
    { note: 'the tug: the silly head pulls to his left, the cross head to his right, the middle one panics; the body slides left, right, the feet scramble', d: 3.4, cam: { on: 'cerberus', size: 'full', yaw: 25, pitch: 6, rel: true }, js: js(tug(.15, 3.2)),
      do: { cerberus: [{ look: null, face: 'shocked', heads: { hl: { y: 48, z: 14 }, hr: { y: -48, z: -14 }, head: { y: 0 } } },
        ...headsAt({ hl: { y: 48, z: 14 }, hr: { y: -48, z: -14 }, head: { y: 0 } }, [.4, { head: { y: 28 } }], [.95, { head: { y: -28 } }], [1.1, { hr: { jaw: .8 } }], [1.35, { hr: {} }], [1.6, { head: { y: 28 }, hl: { jaw: .8 } }], [1.85, { hl: {} }], [2.25, { head: { y: -25 } }], [2.85, { head: { y: 20 } }])] },
      sfx: [[.15, 'scramble', .35], HIT(.55, 'stretch', .4), CROSS(1.12, .45), SILLY(1.62, .4), HIT(2.05, 'stretch', .35, 1.15), [2.4, 'scramble', .3, 1.1]] },
    { note: 'from above: he runs round and round (the heads pull outward), faster and faster, dust flies', d: TR, cam: { on: [CC[0], CC[1], 0, 1.7], size: 'full', yaw: 0, pitch: 40 },
      js: js(run(0, TR)),
      do: { cerberus: [{ at: ON_C(TH0), h: HC_AT(TH0), face: 'surprised', heads: { hl: { y: 40, z: 12 }, hr: { y: -40, z: -12 } } }, { t: 1.8, face: 'shocked' }] },
      puff: [.6, 1.2, 1.7, 2.1, 2.5, 2.85, 3.15, 3.4].map((t) => [t, 'cerberus', 6, DUST]),
      sfx: [[.05, 'scramble', .35], [1.25, 'scramble', .35, 1.1], HIT(1.8, 'whoosh_a', .3), HIT(2.45, 'whoosh_a', .32, 1.15), HIT(3.0, 'whoosh_a', .35, 1.3)] },
    { note: 'close, in the air: flung off the circle, all three faces shocked, mouths open', d: .6, cam: { on: [FS[0] - .45, FS[1], 0, 1.5], size: 'full', yaw: 0, pitch: 4 },
      js: js(fling(0, 0, 1)), do: { cerberus: [{ h: HF, pose: 'leap', face: 'shocked', heads: { hl: { y: 30, jaw: .9 }, hr: { y: -30, jaw: .9 }, head: { jaw: .9 } } }] }, sfx: [HIT(.05, 'whoosh_b', .4)] },
    { note: 'CRASH into the hay pile: straw bursts everywhere, the pile flattened', d: 2.0, cam: { on: [HAYP[0] + .6, HAYP[1] + .3, 0, 1.1], size: 'full', yaw: 15, pitch: 12, shake: .07, shakeFade: true },
      js: js(fling(0, .6 / FT, 1) + straw(.3, [HAYP[0] + .4, HAYP[1] + .5], .45, 70, { speed: 1.6, up: 2.6, sx: .8, sz: .6 }) + straw(.4, [HAYP[0] + .5, HAYP[1] + .6], .3, 30, { speed: 2.2, up: 1.5, sx: 1, sz: .8 }) + rain(.6, 2.0, LAND, 1.6, .6)),
      do: { hay: [{ t: .3, off: true }], hay2: [{ t: .3, at: HAYP, h: 10 }], straw: [{ t: .3, at: HAYP, h: 10 }], cerberus: [{ t: .3, at: LAND, h: 20, up: 0, pose: 'sit', face: 'shocked', heads: { hl: { lids: 1 }, hr: { lids: 1 }, head: { lids: 1 } } }] },
      sfx: [HIT(.3, 'hay_crash', .75), HIT(.3, 'heavy_thud_b', .3)] },
    { note: 'close: he sits in the flattened hay, straw raining; three dizzy heads wobble, eyes crossed (birds)', d: 2.8, cam: { on: 'cerberus', size: 'close', yaw: 15, pitch: 8 },
      js: js(rain(0, 2.8, LAND, 1.4, .5)),
      do: { cerberus: [{ face: 'sleepy', add: { cx: 1 } }, ...[[.0, 1], [.45, -1], [.9, 1], [1.35, -1], [1.8, 1], [2.25, -1]].map(([t, s]) => ({ t, heads: { hl: { z: 18 * s, y: 10 * s }, hr: { z: -16 * s, y: -12 * s }, head: { z: 14 * -s, x: 6 } } }))] },
      sfx: [HIT(.25, 'dizzy_birds', .4)] },
    { note: 'the cat, unimpressed, looks at us; a slow blink', d: 1.6, cam: { on: 'cat', size: 'face', yaw: 0, pitch: 3 }, js: js(),
      do: { cat: [{ face: 'judge', look: 'lens' }, { t: .9, face: 'closed' }, { t: 1.15, face: 'judge' }] } },
    { note: 'the pug trots past the dizzy puppy to the ball and picks it up (squeak)', d: 3.4, cam: { on: [-0.4, 8.1, 0, 1.0], size: 'full', yaw: 5, pitch: 10 }, js: js(),
      do: { cerberus: [{ face: 'sleepy', add: { cx: 1 }, heads: { hl: { z: 14 }, hr: { z: -12 }, head: { z: -8 } } }],
        dog: [{ at: [1.6, 8.3], h: -100, pose: 'stand', face: 'happy', wag: 1, add: {} }, { go: PG, sec: 2.4, h: HPG }, { t: 2.55, add: { hx: .45 } }, { t: 2.9, add: { hx: 0 } }],
        ball: [{ t: 2.85, on: ON_MOUTH }] },
      sfx: [[.1, 'tiptoe', .35], HIT(2.88, 'squeak_ball', .45)] },
    { note: 'close: the pug sits with the ball, chin up, smug, squeaks it twice, snorts at them', d: 2.4, cam: { on: 'dog', size: 'close', yaw: -40, pitch: 4 }, js: js(),
      do: { dog: [{ at: PG, h: hTo(PG, LAND) + 40, pose: 'sit', face: 'sideeye', wag: 1, look: 'cerberus', add: { hx: -.22 } }, { t: .5, add: { hx: -.22, jaw: .12 } }, { t: .62, add: { hx: -.22 } }, { t: .9, add: { hx: -.22, jaw: .12 } }, { t: 1.02, add: { hx: -.22 } }, { t: 1.5, face: 'squint' }] },
      sfx: [HIT(.52, 'squeak_ball', .4), HIT(.92, 'squeak_ball', .38), HIT(1.55, 'pug_snort', .45)] },
    { note: 'close: the three heads see him with their ball: sad, watery eyes, a whine', d: 2.0, cam: { on: 'cerberus', size: 'close', yaw: 30, pitch: 6 }, js: js(),
      do: { cerberus: [{ face: 'ashamed', add: {}, look: 'dog', heads: null }] }, sfx: [WHINE(.6, .4)] },
    { note: 'the heads look at each other: silly and middle, middle and cross; then all three grin (an idea)', d: 3.0, cam: { on: 'cerberus', size: 'close', yaw: 18, pitch: 6 }, js: js(),
      do: { cerberus: [{ face: 'neutral', look: null, add: {} }, { t: .3, heads: { hl: { y: -55 }, head: { y: 40 } } }, { t: 1.0, heads: { hr: { y: 55 }, head: { y: -40 } } }, { t: 1.7, heads: null, face: 'sly' }] },
      sfx: [HIT(.32, 'whoosh_b', .15, 1.5), HIT(1.02, 'whoosh_b', .15, 1.6), HIT(1.75, 'idea_ding', .3)] },
    { note: 'close: the pug stops squeaking: his smug face turns worried', d: 1.3, cam: { on: 'dog', size: 'face', yaw: -40, pitch: 3 }, js: js(),
      do: { dog: [{ face: 'sideeye', wag: 0, add: { hx: -.22 } }, { t: .45, face: 'astonished', add: { hx: 0 } }] } },
    { note: 'Cerberus pounces out of the hay at the pug, all three mouths open', d: .8, cam: { on: [(CL[0] + PG[0]) / 2, (CL[1] + PG[1]) / 2, 0, .9], size: 'full', yaw: 0, pitch: 6 }, js: js(),
      do: { dog: [{ at: PG, h: HPG, face: 'astonished', pose: 'sit', add: {} }],
        cerberus: [{ pose: 'stand', face: 'happy', heads: null, look: null }, { t: .05, go: CL, sec: .6, run: true, h: HCL },
          { t: .62, face: 'happy', add: { pitch: .3 }, heads: { hl: { y: -18, x: 10, jaw: .6 }, hr: { y: 18, x: 10, jaw: .6 }, head: { x: 10, jaw: .6 } } }] },
      sfx: [[.05, 'scramble', .3, 1.2]] },
    { note: 'SLURP, closer: all three tongues lick the pug at once; the pug squashed, eyes shut, the ball pops out of his mouth', d: 2.2, cam: { on: [(CL[0] + PG[0]) / 2, (CL[1] + PG[1]) / 2, 0, .9], size: 'mid', yaw: 0, pitch: 4 },
      js: js(ball([[.12, .75, PM, [(CL[0] + PG[0]) / 2 - .05, (CL[1] + PG[1]) / 2 + .35, BALL], 9.8], [.75, 1.1, [(CL[0] + PG[0]) / 2 - .05, (CL[1] + PG[1]) / 2 + .35, BALL], [(CL[0] + PG[0]) / 2 - .15, (CL[1] + PG[1]) / 2 + .45, BALL], 9.8]], 9)),
      do: { dog: [{ t: .12, bump: -3, face: 'closed', add: { hx: -.12 } }, { t: .9, add: { hx: -.05 } }],
        cerberus: [{ add: { pitch: .34 }, heads: { hl: { y: -20, x: -34, jaw: .6, tongue: 1 }, hr: { y: 20, x: -34, jaw: .6, tongue: 1 }, head: { x: -34, jaw: .6, tongue: 1 } } },
          { t: .6, add: {}, heads: { hl: { y: -10, x: 0, tongue: .3 }, hr: { y: 10, x: 0, tongue: .3 }, head: { tongue: .3 } } }, { t: 1.1, heads: null, face: 'proud' }] },
      sfx: [HIT(.12, 'lick_slurp', .7), HIT(.75, 'ball_boing', .35), HIT(1.1, 'ball_boing', .2, 1.1)] },
    { note: 'close: the pug, soaked, eyes shut; then he shakes the slobber off (drops fly)', d: 2.0, cam: { on: 'dog', size: 'face', yaw: -40, pitch: 4 }, js: js(),
      do: { cerberus: [{ at: fwd(CL, HCL, -.45), h: HCL, add: {}, heads: null, face: 'proud' }], dog: [{ face: 'closed', add: { hx: -.1 } }, { t: .7, shake: .6, face: 'squint' }, { t: 1.4, face: 'puzzled', add: {} }] },
      puff: [[.75, 'dog', 10, WET], [.95, 'dog', 10, WET], [1.15, 'dog', 8, WET]], sfx: [HIT(.4, 'pug_snort', .4), [.72, 'scramble', .2, 1.4]] },
    { note: 'warm: the pug laughs and flops on his back, wagging; the three heads pant happily; he noses the ball over to them', d: 3.6, cam: { on: [(CL[0] + PG[0]) / 2, (CL[1] + PG[1]) / 2, 0, .9], size: 'full', yaw: 10, pitch: 7 },
      js: js(ball([[2.2, 3.1, [(CL[0] + PG[0]) / 2 - .15, (CL[1] + PG[1]) / 2 + .45, BALL], [CL[0] + .02, CL[1] + .32, BALL], 0]], 7)),
      do: { dog: [{ face: 'happy', pose: 'flop', wag: 1, add: {} }, { t: 1.6, pose: 'sit', face: 'happy' }, { t: 2.0, add: { hx: .4 } }, { t: 2.5, add: {} }],
        cerberus: [{ face: 'happy', wag: 1, heads: { hl: { jaw: .45, tongue: .45 }, hr: { jaw: .45, tongue: .45 }, head: { jaw: .45, tongue: .45 } } }, { t: 2.7, face: 'inlove', heads: null }] },
      sfx: [HIT(.3, 'pug_pant', .4), HIT(2.15, 'ball_boing', .2, 1.15), HIT(2.8, 'twinkle', .25)] },
    { note: 'the end: the cat walks in, takes the ball and walks off; she stops and glances at us', d: 4.6, cam: { on: [(CL[0] + PG[0]) / 2 + .35, (CL[1] + PG[1]) / 2 + .3, 0, 1.0], size: 'full', yaw: 0, pitch: 6 }, js: js(),
      do: { cerberus: [{ face: 'inlove', look: 'dog', wag: 1 }], dog: [{ face: 'happy', look: null, wag: 1 }],
        cat: [{ at: [CL[0] + 1.4, CL[1] + .9], h: -110, pose: 'stand', face: 'neutral', add: {} }, { go: [CL[0] + .3, CL[1] + .42], sec: 1.3 }, { t: 1.45, add: { hx: .4 } }, { t: 1.75, add: {} }, { t: 1.95, go: [CL[0] + .8, CL[1] + 1.05], sec: 1.15 }, { t: 3.2, to: 'lens', look: 'lens', face: 'judge' }, { t: 4.0, face: 'closed' }, { t: 4.2, face: 'judge' }],
        ball: [{ at: [CL[0] + .02, CL[1] + .32, BALL] }, { t: 1.7, on: ['cat', .3, 0, .22] }] },
      sfx: [[.1, 'tiptoe', .3], HIT(1.72, 'squeak_ball', .3)] },
  ] };
