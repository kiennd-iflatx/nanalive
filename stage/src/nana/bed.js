// Getting into bed and out of it (stage-night). The actor (act-map.js) plays these for a lying act at the bed and for
// any other act once she is in it; the app's own way up (nana.play('sit_up_bed') in bed) comes here too (nana.js).
//
//   into bed: she sits on the bed's edge (sit_down: her feet stay, her hips go back onto it), the blanket is folded
//   back; in the dark she leans over and switches the bed lamp on (the other lamps go out); she takes her hat off and
//   puts it on the nightstand; the lamp off again; she lies back, turning round onto the bed (lie_in while her place
//   slides over to the bed's spot: nana.driveTo); she pulls the blanket up to her chest.
//   out of bed: the blanket pushed down; up and round to sit on the edge (bed_out, the slide back); a stretch (waking);
//   in the dark the lamp on; the hat from the nightstand back on her head; up off the edge (stand_up) or, for the app,
//   left sitting there (it stands her up next: nana.js).
// Each step: a motion (clips.js), a hand to a thing (nana.reach: the lamp's switch, the hat, the nightstand; it gives
// up after REACH_MAX s), the hat moving (nana.hatTo), a beat the stage answers (nana.beat: bedLamp, lamps, blanket).
// Another act or a walk in between stops the rest (nana.bedTok).
import { CLIPS } from './clips.js';

const REACH_MAX = 0.5; // s (after the blend: as close as her short arms get, the rest the hat travels by itself)
const SWITCH = 'bedLamp.switch'; const PLACE = 'nightstand.hat';

// the bed she is at: { name (its lying spot), lie, edge (the spot she sits on) } or null
export function bedHere(nana) {
  const S = nana.spots || {}; const here = nana.atSpot && S[nana.atSpot];
  if (!here) return null;
  if (here.lie && here.sitAt && S[here.sitAt]) return { name: nana.atSpot, lie: here, edge: S[here.sitAt] };
  if (here.seat) for (const [name, s] of Object.entries(S)) if (s.lie && s.sitAt && S[s.sitAt] === here) return { name, lie: s, edge: here };
  return null;
}

const reachFor = (nana, hand, target, blend = 0.45) => Promise.race([nana.reach(hand, target, { blend }).catch(() => false), nana.wait(blend + REACH_MAX)]);
const hook = (nana, name) => (nana.hooks && nana.hooks[name]) || null;
// the point her fist goes to so that the hat in her hand sits on the nightstand: where its rim's grab point will be
// once it is put down (the hook: the middle of its rim, upright)
function placePoint(nana) {
  const h = hook(nana, PLACE); const hat = nana.model.hat;
  if (!h || !hat) return null;
  const o = h.isObject3D ? h : null;
  const d = hat.userData.grab.clone().sub(hat.userData.bottom);
  if (o) { o.updateWorldMatrix(true, false); return o.localToWorld(d); }
  return { x: h.x + d.x, y: (h.y ?? 0) + d.y, z: h.z + d.z };
}

async function lean(nana, live, clip = 'sit_bed_lean') { nana.play(clip, { fade: 0.4, raw: true }); await nana.wait(0.35); return live(); }
async function settle(nana, live) { nana.reach('Left', null, { blend: 0.4 }); nana.play('sit_bed', { fade: 0.45, raw: true }); await nana.wait(0.5); return live(); }
async function lampSwitch(nana, live, on) {
  if (!hook(nana, SWITCH)) { nana.beat('bedLamp', on ? 1 : 0); return live(); }
  if (!(await lean(nana, live))) return false;
  await reachFor(nana, 'Left', SWITCH); if (!live()) return false;
  nana.beat('bedLamp', on ? 1 : 0);
  await nana.wait(0.25);
  return live();
}

// -> true once she lies in bed with the blanket up (false: stopped, or no bed here)
export async function intoBed(nana) {
  const b = bedHere(nana);
  if (!b) return false;
  const tok = ++nana.bedTok; const live = () => nana.bedTok === tok;
  let done; nana.bedRun = { into: true, p: new Promise((r) => { done = r; }) };
  const end = (ok) => { if (nana.bedRun?.p) { nana.bedRun = null; done(ok); } return ok; };
  const seated = /^(sit|ual_sit)/.test(nana.motion || '') && !nana.walk; // (already on the edge: reading there first)
  nana.atSpot = b.name; nana.bed = { spot: b.name, phase: 'edge' };
  nana.placeAt(b.lie.x, b.lie.z); // (her place: the bed's spot, her body where it is)
  nana.beat('blanket', 0);
  if (!seated) { await nana.play('sit_down', { fade: 0.3, raw: true }); if (!live()) return end(false); }
  nana.play('sit_bed', { fade: 0.35, raw: true });
  await nana.wait(0.6); if (!live()) return end(false);
  const dark = !!nana.isDark?.();
  if (dark) { if (!(await lampSwitch(nana, live, true))) return end(false); nana.beat('lamps', 0); if (!(await settle(nana, live))) return end(false); }
  // the hat off and onto the nightstand
  const place = placePoint(nana);
  if (nana.hatAt === 'head' && place) {
    if (!(await lean(nana, live, 'sit_bed_hat'))) return end(false);
    await reachFor(nana, 'Left', nana.model.hat.userData.grabObj); if (!live()) return end(false);
    nana.hatTo('Left', { dur: 0.15 });
    await nana.wait(0.2); if (!live()) return end(false);
    nana.play('sit_bed_lean', { fade: 0.5, raw: true });
    await reachFor(nana, 'Left', placePoint(nana), 0.8); if (!live()) return end(false);
    await nana.wait(0.15); if (!live()) return end(false);
    nana.hatTo(PLACE, { dur: 0.22 });
    await nana.wait(0.25); if (!live()) return end(false);
  }
  if (dark && !(await lampSwitch(nana, live, false))) return end(false);
  if (!(await settle(nana, live))) return end(false);
  // lying back, turning round onto the bed
  nana.play('lie_in', { fade: 0.3, raw: true });
  const ok = await nana.driveTo({ x: b.lie.x, z: b.lie.z, y: b.lie.y, heading: b.lie.facing ?? nana.heading }, CLIPS.lie_in.dur, { onEnd: () => { if (nana.bed) nana.bed.phase = 'in'; } });
  if (!ok || !live()) return end(false);
  await nana.play('pull_blanket', { fade: 0.25, raw: true });
  return end(live());
}

// stand: up off the edge at the end (the actor), or left sitting on it (the app stands her up next); stretch: a
// stretch on the edge (waking up)
export async function outOfBed(nana, { stand = true, stretch = false } = {}) {
  const S = nana.spots || {}; const lie = nana.bed && S[nana.bed.spot]; const edge = lie?.sitAt && S[lie.sitAt];
  if (!nana.bed || !edge) { nana.bed = null; return false; }
  const tok = ++nana.bedTok; const live = () => nana.bedTok === tok;
  nana.bedRun = null;
  nana.placeAt(lie.x, lie.z);
  if (nana.bed.phase === 'in') {
    await nana.play('push_blanket', { fade: 0.3, raw: true }); if (!live()) return false;
    nana.play('bed_out', { fade: 0.25, raw: true });
    const ok = await nana.driveTo({ x: edge.x, z: edge.z, y: edge.y, heading: edge.facing ?? 0 }, CLIPS.bed_out.dur, { onEnd: () => { if (nana.bed) nana.bed.phase = 'edge'; } });
    if (!ok || !live()) return false;
    nana.play('sit_bed', { fade: 0.4, raw: true });
    await nana.wait(0.3); if (!live()) return false;
  }
  if (stretch) { await nana.play('stretch_sit', { fade: 0.35, raw: true }); if (!live()) return false; nana.play('sit_bed', { fade: 0.4, raw: true }); }
  const dark = !!nana.isDark?.();
  if (dark) { if (!(await lampSwitch(nana, live, true))) return false; if (!(await settle(nana, live))) return false; }
  nana.beat('lamps', 'auto');
  // the hat back on
  if (nana.hatAt === 'put') {
    if (!(await lean(nana, live))) return false;
    await reachFor(nana, 'Left', nana.model.hat.userData.grabObj, 0.6); if (!live()) return false;
    nana.hatTo('Left', { dur: 0.15, toward: 'head' });
    await nana.wait(0.2); if (!live()) return false;
    nana.play('sit_bed_hat', { fade: 0.5, raw: true });
    await reachFor(nana, 'Left', nana.model.hat.userData.seatObj, 0.8); if (!live()) return false;
    await nana.wait(0.15); if (!live()) return false;
    nana.hatTo('head', { dur: 0.25 });
    await nana.wait(0.3); if (!live()) return false;
  }
  if (!(await settle(nana, live))) return false;
  if (!stand) return true;
  nana.bed = null; nana.beat('bedLamp', 'auto');
  return nana.play('stand_up', { fade: 0.3 }).then((r) => (live() ? r !== false : false));
}

// a walk or a plain motion while she is in bed or putting her hat away: whatever is half done is put right at once
// (the hat back on her head, out of the bed state)
export function leaveBedNow(nana) {
  nana.bedTok += 1; nana.bedRun = null;
  if (nana.hatAt === 'Left' || nana.hatAt === 'Right') nana.hatTo('head', { dur: 0.3 });
  if (nana.bed) { nana.bed = null; nana.beat('bedLamp', 'auto'); nana.beat('lamps', 'auto'); }
  nana.drive?.resolve(false); nana.drive = null;
}
