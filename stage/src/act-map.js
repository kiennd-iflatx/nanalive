// The brain's act names -> Nana's motions (NANA-V2-DEV §2, the brief's "bảng nối tên").
// Source of the names: app/game-copy/shared/game-data/resident.json (resident.acts, resident.postures) and the acts the
// brain's scene planner writes (brain/src/scene/planner.js: 'fishing' with hold 'rod').
//
// Each entry:
//   clip      the body motion (clips.js); a loop runs until the next act, a one-shot plays and returns to the last loop
//   start     optional one-shot first (sit_down -> sit_chair, lie_down -> sleep, fish_cast -> fish)
//   prop      what is in her hand (props.js); omitted = the clip's own thing (the clip names it), null = empty hands
//   hand      'Right' (default) or 'Left'
//   layer     a hand motion over the body (masked clip), e.g. hold_front
//   face      expression for this act (faces.js); omitted = the clip's own face, then the mood's
//   alt       other clips that fit the same act (the actor picks one at random, so a repeat does not look the same)
//   sprinkle  small one-shot hand motions now and then while the act runs: { clips, everySec: [min, max] }
//
// Every clip named here exists (test/act-map.test.js checks it). The brain keeps its act names; only this file changes
// when a motion gets better.
import { CLIPS } from './nana/clips.js';
import { FACES } from './nana/faces.js';
import { PROPS } from './nana/props.js';
import { UAL_PICK } from './nana/ual.js';
import { bedHere, intoBed, outOfBed } from './nana/bed.js';
import { STICKER_KINDS } from './nana/stickers.js';

export const ACT_MAP = {
  // --- home_* (things around the cottage)
  home_look: { clip: 'look_around', alt: ['idle_look', 'idle_shift'] },
  home_water: { clip: 'water', prop: 'watering_can' },
  home_stretch: { clip: 'stretch', alt: ['yawn'] },
  home_tea: { clip: 'sit_tea', start: 'sit_down', prop: 'teacup', sprinkle: { clips: ['nod'], everySec: [8, 16] } },
  home_sleep: { clip: 'sleep', start: 'lie_down', alt: ['sleep_side'], sprinkle: { clips: ['sleep_turn'], everySec: [25, 45], body: true } },
  home_pick: { clip: 'pick_fruit', alt: ['pick_low'] },
  home_stir: { clip: 'stir', prop: 'ladle', sprinkle: { clips: ['sniff'], everySec: [10, 20], body: true } },
  home_crank: { clip: 'well_crank' },
  home_ring: { clip: 'ring_bell' },

  // --- life_* (the brain's small life moments)
  life_wave: { clip: 'wave' },
  life_yawn: { clip: 'yawn' },
  life_cheer: { clip: 'cheer' },
  life_clap: { clip: 'clap' },
  life_read: { clip: 'sit_read', start: 'sit_down', prop: 'book', sprinkle: { clips: ['turn_page'], everySec: [6, 12] } },
  life_sweep: { clip: 'sweep', prop: 'broom' },
  life_sit_porch: { clip: 'sit_edge', start: 'sit_down', alt: ['sit_rock'], sprinkle: { clips: ['nod'], everySec: [10, 20] } },
  life_dance: { clip: 'dance', alt: ['dance_2', 'dance_spin', 'ual_dance'] },
  life_cook: { clip: 'cook_toss', prop: 'pan', alt: ['chop', 'stir'], sprinkle: { clips: ['nod'], everySec: [8, 16] } },
  life_write: { clip: 'sit_write', start: 'sit_down', prop: 'diary_pen', face: 'focus' },
  life_hug_pet: { clip: 'hug_pet', face: 'love' },
  life_feed_hens: { clip: 'feed_hens', prop: 'feed_scoop' },
  life_water: { clip: 'water', prop: 'watering_can' },
  life_stir: { clip: 'stir', prop: 'ladle' },
  life_balloon: { clip: 'balloon' },
  life_sulk: { clip: 'sulk' },
  life_shock: { clip: 'shock' },
  life_cover_face: { clip: 'cover_face' },

  // --- stage-polish: the brain's new jobs (BRAIN-CONTENT-NOP), their own motions; the old stand-ins still work
  life_knit: { clip: 'knit', start: 'sit_down', prop: 'knitting', face: 'focus', sprinkle: { clips: ['knit_check'], everySec: [10, 18], body: true } },
  life_shovel_snow: { clip: 'shovel_snow', prop: 'shovel' },
  life_roll_snow: { clip: 'roll_snow', prop: 'snowball', face: 'happy' },
  life_pour_honey: { clip: 'pour_honey', prop: 'honey_pot', face: 'focus' },
  life_knead: { clip: 'knead_dough', alt: ['knead'], face: 'focus' },
  life_reap: { clip: 'reap', prop: 'sickle', face: 'focus' },
  life_bundle_wheat: { clip: 'bundle_wheat', prop: 'sheaf', face: 'focus' },

  // --- acts-kitchen: the kitchen and the chores (NANA-SCRIPT §3 beats); two-handed ones: the entry's thing in the left
  // hand, the clip's in the right
  life_chop: { clip: 'chop_board', prop: 'veg', hand: 'Left', face: 'focus' },
  life_peel: { clip: 'peel', prop: 'veg', hand: 'Left', face: 'focus' },
  life_rinse: { clip: 'rinse' },
  life_wash_dishes: { clip: 'wash_dishes', sprinkle: { clips: ['stack_bowl'], everySec: [7, 12], body: true } },
  life_taste: { clip: 'season_taste', face: 'happy' },
  life_serve: { clip: 'serve', prop: 'bowl', hand: 'Left' },
  life_carry_tray: { clip: 'carry_tray', prop: 'tray' },
  life_wipe: { clip: 'wipe', prop: 'rag' },
  life_water_dipper: { clip: 'water_dipper', prop: 'bucket', hand: 'Left' },
  life_sweep_in: { clip: 'sweep_small', prop: 'small_broom' },
  life_fold: { clip: 'fold', prop: 'cloth', face: 'smile' },
  life_hang_laundry: { clip: 'hang_laundry', prop: 'cloth' },
  life_stoke: { clip: 'stoke_fire', prop: 'firewood', face: 'focus' },
  life_blow_fire: { clip: 'blow_fire', face: 'focus' },

  // --- stage-night: waking (in bed: the blanket down, up onto the edge, a stretch, the hat on, up: bed.js), the curtains
  // (home_* names: the brain takes any home_ act without a list of its own)
  home_wake: { clip: 'idle', wake: true, face: 'sleepy' },
  // brain-requests2: a song for a viewer (sway, eyes closed, notes rising); a nod toward the camera over whatever she
  // is doing (a reaction: it does not replace her act)
  life_hum: { clip: 'hum', face: 'hum' },
  home_nod: { clip: 'nod', react: 'yes', look: 'camera' },
  home_curtains_open: { clip: 'curtains_open', face: 'happy', turn: 'window' },
  home_curtains_close: { clip: 'curtains_close', turn: 'window' },

  // --- the farm animals (bugs 20/12 evening: real work with the cow and the sheep): `animal` = the kind she goes to (the app's
  // body walks her to the nearest one awake, the animal stands still for it)
  life_milk_cow: { clip: 'milk_cow', prop: null, face: 'focus', animal: 'cow' },
  life_feed_sheep: { clip: 'feed_sheep', prop: 'sheaf', face: 'happy', animal: 'sheep' },
  life_pat_sheep: { clip: 'hug_pet', prop: null, face: 'love', animal: 'sheep' },

  // --- the yard's rides and seats (the body walks her to the toy / chair first: body-v2.js ACT_SPOT; the ride itself is the
  // body's: on the swing she swings, on the seesaw it tips, on the carousel it turns)
  life_swing: { clip: 'sit_swing', ride: 'swing' },
  life_carousel: { clip: 'ride_horse', ride: 'carousel' },
  life_seesaw: { clip: 'sit_seesaw', ride: 'seesaw' },
  // (owner 20/12) the dog ride (app body-v2.js: to the dog, on its back, loops of the yard, it flops; act again = ride on) and
  // after it, hands on hips scolding the flat-out dog; the cat-and-dog squabble: she runs over waving
  life_ride_dog: { clip: 'ride_dog', dog: 'ride' },
  life_scold_dog: { clip: 'scold_hips', dog: 'scold', face: 'angry' },
  life_stop_fight: { clip: 'stop_fight', dog: 'fight', face: 'surprised' },
  life_rock_chair: { clip: 'sit_rock', start: 'sit_down', face: 'smile' },
  sit_window: { clip: 'sit_chair', start: 'sit_down', alt: ['sit_edge'] },
  life_telescope: { clip: 'look_scope' },
  life_treehouse: { clip: 'look_around' },

  // --- the planner's scene acts
  fishing: { clip: 'fish', start: 'fish_cast', prop: 'rod', face: 'focus', sprinkle: { clips: ['fish_cast'], everySec: [10, 15], body: true } },
  // (fishing-rod-pose) the fishing tree's steps, each with its own rod pose: waiting / baiting (rod low) / reeling
  // (bugs 20/12 evening, owner's rule: no motion held > 10-15 s) waiting: a new cast every 10-15 s; "quăng cần" is the cast itself
  // (it was the waiting clip with the cast as its way in: already seated, nothing played)
  life_fish_wait: { clip: 'fish', start: 'fish_cast', prop: 'rod', face: 'focus', sprinkle: { clips: ['fish_cast'], everySec: [10, 15], body: true } },
  life_fish_bait: { clip: 'fish_bait', start: 'fish_cast', prop: 'rod', face: 'focus' },
  life_fish_cast: { clip: 'fish_cast', prop: 'rod', face: 'focus' },
  // the rod on her shoulder, standing (and walking: nana.js carries a rod in hand that way): "vác cần ra cầu tàu / vác cần về"
  life_carry_rod: { clip: 'idle', prop: 'rod', layer: 'carry_rod', alt: ['look_around'] },
  life_fish_reel: { clip: 'fish_reel', start: 'fish_cast', prop: 'rod', face: 'focus' },
};

// (brain-decide §3) stickers: sticker_<kind> shows a little bubble over her head (nana.sticker); her act goes on (no
// motion of its own: the clip is only the act map's rule that every entry names one)
for (const k of STICKER_KINDS) ACT_MAP[`sticker_${k}`] = { clip: 'idle', sticker: k };
// the game's own feelings (game/feelings.js; the live page shows them with the game's feel()): sticker_laugh, sticker_smug …
for (const k of ['happy', 'laugh', 'startled', 'scared', 'cross', 'sad', 'cry', 'worried', 'puzzled', 'sleepy', 'hungry', 'loving', 'smug', 'sheepish', 'suspicious', 'breathless', 'mischievous', 'holdbreath']) ACT_MAP[`sticker_${k}`] = { clip: 'idle', sticker: k };

// resident.postures: the brain's "how she rests" names
export const POSTURE_MAP = {
  sit_chair: { clip: 'sit_chair', start: 'sit_down' },
  sleep: { clip: 'sleep', start: 'lie_down' },
  dance: { clip: 'dance', alt: ['dance_2', 'ual_dance'] },
};

// The UAL library (CC0 mocap, src/nana/ual.js) where it has a better clip: used when it is loaded and nana.useLibrary
// is on (default). Everything else stays hand-made (UAL has no cooking, watering, reading, writing…).
export const LIBRARY_PREFER = {
  walk: 'ual_walk', walk_slow: 'ual_walk', jog: 'ual_jog',
};
// (round 2: UAL's idle is a staggered, turned stance and its sitting reads as kneeling on Nana: the hand-made idle and
// chair sit are used; ual_idle / ual_sit stay in the library to call by name)
// when she talks: the same pose with talking hands (nana.talk)
export const TALKING = { ual_idle: 'ual_idle_talk', ual_sit: 'ual_sit_talk' }; // only from UAL's own stance (see above)
export const LIBRARY_NAMES = Object.values(UAL_PICK).map((v) => v.name);
export const preferClip = (name, on = true) => (on && LIBRARY_PREFER[name] && CLIPS[LIBRARY_PREFER[name]] ? LIBRARY_PREFER[name] : name);

// resident.moods -> a face when the act names none (calm = the clip's own)
export const MOOD_FACE = { calm: null, happy: 'smile', emotional: 'love' };

// Chat reactions while the hands are busy (NANA-SCRIPT §6.1 #2): a head layer, the hands keep working.
export const REACTIONS = { yes: 'nod', no: 'shake_head', wave: 'wave', point: 'point' };

// The brain's hold names (scene/vocab.js) -> props.js
export const HOLD_MAP = { rod: 'rod', cup: 'teacup', book: 'book', basket: 'basket', lantern: 'lantern', bucket: 'bucket', broom: 'broom', ladle: 'ladle' };

// what pose a clip leaves her in (so an act knows to get up / sit down first)
const ROOT_Y = (name) => { const r = CLIPS[name]?.root; return Array.isArray(r) && r.length && Array.isArray(r.at(-1)[1]) ? r.at(-1)[1][1] : 0; };
export function pose(name) {
  if (!name || !CLIPS[name]) return 'stand';
  if (/^sleep|^lie_down$|^lie_in$|^pull_blanket$|^push_blanket$/.test(name)) return 'lie';
  if (name === 'sit_floor' || name === 'sit_up_bed' || name === 'sit_floor_down') return 'floor';
  if (name === 'bed_out' || name === 'stretch_sit') return 'sit';
  if (name === 'stand_up' || name === 'stand_up_floor' || name === 'ual_sit_exit') return 'stand';
  if (/^sit_|^ride_|^fish|^sew$|^knit$|^ual_sit/.test(name)) return 'sit';
  return ROOT_Y(name) <= -0.4 ? 'low' : 'stand';
}

const STEP_OUT = 0.3; // m (stage-motion2: up from a seat, the step out)
const REST_LOOP = { stand: 'idle', low: 'idle', sit: 'sit_chair', floor: 'sit_floor', lie: 'sleep' };

export const ACT_NAMES = Object.keys(ACT_MAP);
// the acts added for the brain's new jobs (stage-polish): the names the brain can send for them
export const NEW_ACTS = ['life_knit', 'life_shovel_snow', 'life_roll_snow', 'life_pour_honey', 'life_knead', 'life_reap', 'life_bundle_wheat',
  // acts-kitchen
  'life_chop', 'life_peel', 'life_rinse', 'life_wash_dishes', 'life_taste', 'life_serve', 'life_carry_tray', 'life_wipe', 'life_water_dipper',
  'life_sweep_in', 'life_fold', 'life_hang_laundry', 'life_stoke', 'life_blow_fire'];
// where each of these acts happens (the brain's spot names): the body walks her there first when she is not there
export const ACT_SPOT = { life_swing: 'swing', life_carousel: 'carousel', life_seesaw: 'seesaw', life_rock_chair: 'porch_rocker', sit_window: 'window', life_telescope: 'telescope', life_treehouse: 'treehouse' };
export const POSTURE_NAMES = Object.keys(POSTURE_MAP);

// an act / posture / plain clip name -> its entry (or null)
export function actEntry(name) {
  if (ACT_MAP[name]) return ACT_MAP[name];
  if (POSTURE_MAP[name]) return POSTURE_MAP[name];
  if (CLIPS[name]) return { clip: name };
  return null;
}

// Every name the entries use, for the tests
export function actRefs(entry) {
  const clips = [entry.clip, entry.start, entry.layer, ...(entry.alt || []), ...(entry.sprinkle?.clips || [])].filter(Boolean);
  return { clips, prop: entry.prop, face: entry.face };
}
export function checkMap() {
  const bad = [];
  for (const [name, e] of [...Object.entries(ACT_MAP), ...Object.entries(POSTURE_MAP)]) {
    const r = actRefs(e);
    for (const c of r.clips) if (!CLIPS[c] && !LIBRARY_NAMES.includes(c)) bad.push(`${name}: no clip ${c}`);
    if (r.prop != null && !PROPS[r.prop]) bad.push(`${name}: no prop ${r.prop}`);
    if (r.face != null && !FACES[r.face]) bad.push(`${name}: no face ${r.face}`);
  }
  for (const [k, v] of Object.entries(HOLD_MAP)) if (!PROPS[v]) bad.push(`hold ${k}: no prop ${v}`);
  for (const [k, v] of Object.entries(REACTIONS)) if (!CLIPS[v]) bad.push(`reaction ${k}: no clip ${v}`);
  for (const [k, v] of [...Object.entries(LIBRARY_PREFER), ...Object.entries(TALKING)]) { if (!CLIPS[k] && !LIBRARY_NAMES.includes(k)) bad.push(`prefer ${k}`); if (!LIBRARY_NAMES.includes(v)) bad.push(`prefer ${k}: ${v} not in the library`); }
  return bad;
}

// The actor: plays brain acts on a Nana (nana.actor). nana.update(dt) calls actor.update(dt).
//   actor.act(name, { mood, hold, variant })  -> Promise (one-shot: when it ends; loop: when the next act replaces it)
//   actor.react('yes' | 'no' | 'wave' | 'point')  a small head / arm motion over what she is doing
//   actor.cancel()                               the rest of the act's way in is dropped (a walk elsewhere takes over)
//   actor.current   the act now running
/** Would this act be done IN her seat now (she sits, its motion is marked in SEATED: clips.js)? The body asks it too: no getting up for it. */
export function seatedAct(name, nana) {
  const e = actEntry(name);
  return !!(e && CLIPS[e.clip]?.layerable && pose(nana.motion) === 'sit' && pose(e.clip) === 'stand' && !nana.walk && !nana.bed);
}
export function createActor(nana, { rand = Math.random } = {}) {
  let run = null; // { name, entry, clip, nextSprinkle }
  const pick = (list) => list[Math.floor(rand() * list.length) % list.length];
  const between = ([a, b]) => a + rand() * (b - a);

  // up from a seat and on to a standing act there: one step out, clear of the seat (stage-motion2)
  const stepOut = () => {
    const h = nana.heading; const p = nana.hipPoint ? nana.hipPoint() : nana.position;
    const x = p.x + Math.sin(h) * STEP_OUT; const z = p.z + Math.cos(h) * STEP_OUT;
    // (owner 20/12: up from the dining chair the step went into the table) a seat with a table before it: no step forward
    if (nana.blocked && nana.blocked(x, z)) return Promise.resolve(true);
    return nana.walkTo({ x, z, facing: h }, { speed: 0.35 });
  };
  let seatLayer = null; // a looping hand motion over her seat (SEATED, clips.js)
  const actor = {
    get current() { return run?.name || null; },

    act(name, { mood = 'calm', hold, variant = true } = {}) {
      // (bugs 20/12: never a bind pose or a frozen half-act for a name the map does not know: she stands at rest instead)
      const entry = actEntry(name) || (console.warn(`[actor] no act "${name}": idle`), { clip: 'idle', unknown: true });
      // (brain-decide) a sticker over her head: her act goes on
      if (entry.sticker) { nana.sticker?.(entry.sticker); return Promise.resolve(true); }
      // a reaction act (home_nod): over what she is doing, her act goes on (brain-requests2)
      if (entry.react) {
        if (entry.look === 'camera') { const cam = (nana.interests?.() || []).find((p) => p.kind === 'camera'); if (cam && nana.lookFor) nana.lookFor(cam, 1.6); }
        return this.react(entry.react);
      }
      const alts = (entry.alt || []).filter((c) => CLIPS[c]);
      const lib = nana.useLibrary !== false;
      const inSeat = seatedAct(name, nana); // (over her seat: the hand-made clip with its mask, no variant that would get her up)
      let clip = inSeat ? entry.clip : preferClip(variant && alts.length && rand() < 0.35 ? pick(alts) : entry.clip, lib);
      if (!CLIPS[clip]) clip = 'idle'; // (a library clip that did not load: the hand-made rest)
      // thing in hand: the brain's hold first, then the entry's, then the clip's own
      const prop = hold !== undefined ? (hold == null ? null : HOLD_MAP[hold] || hold) : entry.prop;
      nana.hold(prop === undefined ? undefined : prop, entry.hand || 'Right');
      if (prop === undefined) nana.explicitProps[entry.hand || 'Right'] = undefined;
      // (two-handed acts: the entry's thing in one hand, the clip's in the other; an older act's thing there goes)
      if (entry.hand === 'Left') { nana.explicitProps.Right = undefined; nana.syncAuto(); }
      // (owner 20/12) a right-handed act lets go of what the left hand held for the act before (the dipper's bucket stayed in her
      // left hand through fishing and reading, the chopping's vegetable through cooking and tea)
      else if (nana.explicitProps.Left) { nana.explicitProps.Left = undefined; nana.syncAuto(); }
      nana.face(entry.face || MOOD_FACE[mood] || null);
      nana.layer(entry.layer || null); seatLayer = null;
      run = { name, entry, clip, nextSprinkle: entry.sprinkle ? between(entry.sprinkle.everySec) : Infinity };
      const now = nana.motion;
      if (now === clip) return Promise.resolve(true);
      const target = CLIPS[clip];
      // sitting and the act is a standing hand motion (a wave): only the arms move, she stays seated
      if (pose(now) === 'sit' && pose(clip) === 'stand' && target.layerable) {
        if (!entry.face && target.face) nana.face(target.face); // (her face is the seat's clip's else: a yawn with wide eyes)
        if (!target.loop) return nana.layer(clip, { once: true });
        seatLayer = clip; nana.layer(clip); return Promise.resolve(true); // (humming, folding…: on until the next act, or until she gets up)
      }
      // a one-shot act (wave, cheer…) comes back to rest in its own pose, not to an older act's loop
      if (!target.loop) nana.anim.lastLoop = preferClip(REST_LOOP[pose(clip)], lib);
      // the way into the act's pose: get up first, lie down first, sit down first (not again if already there)
      const steps = [];
      // stage-night: a bed: in by its edge (the hat off, the blanket up: bed.js); out the same way (the hat on); a lying
      // act while she is still getting in waits for that
      const bed = pose(clip) === 'lie' ? bedHere(nana) : null;
      if (pose(clip) === 'lie' && nana.bedRun?.into) return nana.bedRun.p.then(() => (run?.clip === clip ? nana.play(clip, { fade: 0.4 }) : false));
      if (bed && pose(now) !== 'lie') steps.push(() => intoBed(nana));
      else if (nana.bed && pose(clip) !== 'lie') steps.push(() => outOfBed(nana, { stand: pose(clip) !== 'sit' && pose(clip) !== 'floor', stretch: !!entry.wake }), ...(pose(clip) === 'stand' && !entry.start ? [stepOut] : []));
      else if (pose(now) === 'lie' && pose(clip) !== 'lie') steps.push('sit_up_bed', ...(pose(clip) === 'floor' ? [] : ['stand_up_floor']));
      else if (pose(now) === 'floor' && pose(clip) !== 'floor' && pose(clip) !== 'lie') steps.push('stand_up_floor');
      else if (pose(now) === 'sit' && pose(clip) !== 'sit') steps.push('stand_up', ...(pose(clip) === 'stand' && !entry.start ? [stepOut] : []));
      // down to the floor or to lie from standing (or from a chair, once up): a knee down and the seat first
      const low = (p) => p === 'floor' || p === 'lie';
      if (!bed && low(pose(clip)) && !low(pose(now)) && pose(entry.start) !== 'floor' && (!entry.start || pose(entry.start) !== 'stand')) steps.push('sit_floor_down');
      if (!bed && entry.start && pose(now) !== pose(clip)) steps.push(entry.start);
      // (stage-night: the curtains: she turns to the nearest window first, where she stands)
      if (entry.turn === 'window' && nana.nearWindow && !nana.bed) {
        const w = nana.nearWindow();
        if (w) steps.push(() => nana.walkTo({ x: nana.hipPoint ? nana.hipPoint().x : nana.position.x, z: nana.hipPoint ? nana.hipPoint().z : nana.position.z, facing: w.facing }, { speed: 0.35 }));
      }
      let p = Promise.resolve();
      for (const st of steps.map((x) => (typeof x === 'function' ? x : preferClip(x, lib))).filter((x) => typeof x === 'function' || CLIPS[x])) {
        p = p.then(() => (run?.clip !== clip ? undefined : typeof st === 'function' ? st() : nana.play(st, { fade: 0.3 })));
      }
      return p.then(() => (run?.clip === clip ? nana.play(clip, { fade: steps.length ? 0.3 : 0.4 }) : false));
    },

    // (fix-routes) the body walks her somewhere else: what is left of this act's way in (getting up out of bed, a
    // turn to the window, the act's own clip at the end) must not play over the walk and stop it
    cancel() { run = null; if (seatLayer) { seatLayer = null; nana.layer(null); } },

    react(kind) {
      const c = REACTIONS[kind] || (CLIPS[kind] ? kind : null);
      if (!c) return Promise.resolve(false);
      return CLIPS[c].mask ? nana.layer(c, { once: true }) : nana.play(c);
    },

    update(dt) {
      if (!run || !run.entry.sprinkle) return;
      if (nana.walk) return;
      run.nextSprinkle -= dt;
      if (run.nextSprinkle > 0) return;
      const sp = run.entry.sprinkle;
      run.nextSprinkle = between(sp.everySec);
      if (nana.motion !== run.clip) return; // still sitting down / not there yet
      const c = pick(sp.clips);
      if (CLIPS[c].mask) nana.layer(c, { once: true });
      else if (sp.body) nana.play(c); // a one-shot body motion, back to the loop after (then: 'back')
    },
  };
  return actor;
}
