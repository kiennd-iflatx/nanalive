/**
 * Who comes to watch: the visitors in the yard walk to a loose arc before her (the middle left open for the lens), turn to her, sway or dance on the
 * beat, clap at the end; the one she sings for in the front row; the cat and the dog beside her. They are borrowed (visitors.js `busy`: nobody
 * else moves them meanwhile) and all given back by end().
 */
import { DANCE_CLIPS } from '../../../stage/src/nana/dances.js';

/**
 * The places of the crowd (pure): { x, z, facing (to her), row }. Mostly on ONE side of her (side), in a loose quarter round, so the other side and the
 * middle are the lens's; a big crowd closes the circle behind that, from the far side in. The first ones are the best: the front row, near the middle.
 */
export function arcSlots(at, front, n, free = () => true, r0 = 2.45, side = 1) {
  const out = []; const S = [];
  const row = (r, degs, k) => degs.forEach((d) => S.push([r, d * k])); // (angles from her front)
  row(0, [44, 62, 80, 98], 1); row(0.85, [40, 53, 66, 79, 92], 1); row(1.7, [38, 49, 60, 71, 82], 1); row(0.2, [96, 112], -1); row(1.0, [84, 97, 110], -1); row(1.85, [76, 87, 98, 109], -1); row(2.5, [40, 50, 60, 70, 80, 90], 1); row(2.6, [58, 67, 104, 115], -1);
  S.forEach(([dr, deg], i) => {
    if (out.length >= n) return; const j = ((i * 37) % 10) / 10 - 0.45; const a = front + side * (deg + j * 5) * Math.PI / 180; const d = r0 + dr + j * 0.24; const x = at.x + Math.sin(a) * d; const z = at.z + Math.cos(a) * d;
    if (free(x, z)) out.push({ x, z, facing: Math.atan2(at.x - x, at.z - z), row: Math.round(dr / 0.85), side: Math.sign(deg) * side });
  });
  return out;
}

const STICK = { name: 'dance_arms_wave' }; // (a light stick: the arm up, from side to side on the beat)
export function createAudience({ stage, visitors, now = () => performance.now() }) {
  const S = { list: [], pets: [], on: false, at: null };
  const place = (v, s) => { v.busy = true; v.tok += 1; v.nana.stopWalk(); v.acting = 'song'; v.danceUntil = 0; v.song = { slot: s, there: false, clip: null }; };
  const goTo = (v, s) => { place(v, s); v.nana.walkTo({ x: s.x, z: s.z, facing: s.facing }, { speed: 1.25 }).then(() => { if (v.song && v.song.slot === s) v.song.there = true; }).catch(() => {}); };
  // who came in at the gate after the call (owner's TEST 21/12: the one who asked was still on the path, got no place and stood behind her): the free places,
  // the best one for the one she sings for; once she sings only that one still comes (nobody else walks through the picture)
  const join = (singing) => {
    if (!visitors || !S.slots || S.list.length >= S.max) return;
    const late = visitors.list.filter((v) => v.phase === 'stay' && !v.busy && !v.carried && !v.song && (!singing || v.id === S.forId)); if (!late.length) return;
    late.sort((a, b) => (b.id === S.forId) - (a.id === S.forId)); const open = S.slots().filter((s) => !S.list.some((v) => v.song && Math.hypot(v.song.slot.x - s.x, v.song.slot.z - s.z) < 0.5));
    for (const v of late) { if (!open.length || S.list.length >= S.max) return; S.list.push(v); goTo(v, open.shift()); }
  };
  return {
    get list() { return S.list; }, get pets() { return S.pets.map((a) => a.songAt || a.pos); }, get on() { return S.on; }, get side() { return S.side || 0; },
    /** at: { x, z, front }; forId: their visitor in the front row; settle: put at once (the offline render). */
    gather(at, { forId = null, max = 12, settle = false, pets = true, r0 = 2.45, side = 1 } = {}) {
      S.at = at; S.on = true; const all = visitors ? visitors.list.filter((v) => v.phase === 'stay' && !v.busy && !v.carried) : [];
      const d = (v) => Math.hypot(v.nana.position.x - at.x, v.nana.position.z - at.z); all.sort((a, b) => (b.id === forId) - (a.id === forId) || d(a) - d(b));
      const H = (stage.data || {}).house || {}; const inside = (x, z) => x > H.x0 + 0.3 && x < H.x1 - 0.3 && z > H.z0 + 0.3 && z < H.z1 - 0.3; const indoor = inside(at.x, at.z);
      const free = (x, z) => !stage.nav || (!stage.nav.blocked(x, z) && inside(x, z) === indoor && [0.3, -0.3].every((q) => !stage.nav.blocked(x + q, z) && !stage.nav.blocked(x, z + q)));
      const room = (k) => { const L = arcSlots(at, at.front, 14, free, r0, k); return L.filter((q) => q.side === k).length; }; const sd = room(side) < Math.min(5, all.length) && room(-side) > room(side) ? -side : side; S.side = sd; // (the side that has the ground for them)
      S.forId = forId; S.max = max; S.joinAt = 0; S.slots = () => arcSlots(at, at.front, max, free, r0, sd);
      const slots = arcSlots(at, at.front, Math.min(max, all.length), free, r0, sd);
      slots.forEach((s, i) => { const v = all[i]; S.list.push(v); if (!settle) { goTo(v, s); return; } place(v, s); const n = v.nana; const arrive = () => { if (v.song) v.song.there = true; };
        { n.play('idle', { fade: 0 }).catch(() => {}); n.position.set(s.x, stage.groundAt ? stage.groundAt(s.x, s.z) || 0 : 0, s.z); if (stage.home?.heightAt) n.position.y = stage.home.heightAt(s.x, s.z); n.heading = s.facing; n.atSpot = null; arrive(); } });
      if (pets && stage.animals && !stage.animals.fight) [stage.animals.dog, stage.animals.cat].forEach((a, i) => { // (as perform-v2.js petsCome)
        if (!a || a.object3d.visible === false || a.ride || a.ridden || a.flop || a.perch) return; const s = i ? -1 : 1; let x = null; let z = null; const y0 = stage.home?.heightAt ? stage.home.heightAt(at.x, at.z) : 0;
        // (beside her and a little behind, on the ground she stands on: never in the water, never between her and the lens; no such place: it stays where it is)
        for (const r of [1.45, 1.2, 1.75, 2.1]) { for (const g0 of [1.85, 2.2, 1.6, 2.5, -1.85, -2.2]) { const g = at.front + s * g0; const X = at.x + Math.sin(g) * r; const Z = at.z + Math.cos(g) * r; if (stage.nav && [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]].some(([u, w]) => stage.nav.blocked(X + u, Z + w))) continue; if (Math.abs((stage.home?.heightAt ? stage.home.heightAt(X, Z) : 0) - y0) > 0.12) continue; if (S.pets.some((q) => Math.hypot(q.songAt.x - X, q.songAt.z - Z) < 0.9)) continue; x = X; z = Z; break; } if (x != null) break; }
        if (x == null) return;
        if (Math.hypot(a.pos.x - x, a.pos.z - z) > 26 && !settle) return; S.pets.push(a); a.songAt = { x, z }; a.hold = false; a.decideAt = a.t + 5; /* (its own mind waits from now on: the pug went home between the call and the song) */ const sit = () => { a.object3d.rotation.y = Math.atan2(at.x - a.pos.x, at.z - a.pos.z) - s * 0.5; a.rest(90); a.hold = true; a.concert = { beat: 0, lively: 0, clap: false }; };
        if (settle) { a.pos.x = x; a.pos.z = z; a.object3d.position.set(x, a.object3d.position.y, z); sit(); } else { a.goTo(x, z); a.onArrive = sit; }
      });
      return S.list.length;
    },
    /** The chat lights up the crowd: v (its light stick for sec seconds), and one or two next to them a moment later: it runs on like a wave. */
    lift(v, sec, t) { if (!v.song) return; v.song.stick = Math.max(v.song.stick || 0, t + sec); const near = S.list.filter((q) => q !== v && q.song).sort((a, b) => Math.hypot(a.nana.position.x - v.nana.position.x, a.nana.position.z - v.nana.position.z) - Math.hypot(b.nana.position.x - v.nana.position.x, b.nana.position.z - v.nana.position.z)).slice(0, 2); near.forEach((q, i) => { q.song.stickFrom = Math.max(q.song.stickFrom || 0, 0) > t ? q.song.stickFrom : t + 0.35 + 0.3 * i; q.song.stick = Math.max(q.song.stick || 0, t + sec * 0.75); }); },
    /** A pet's moment (the song's script): a step of bits.js ({ t, pose, face, look, c, osc, up, bump, still }) or a bit's name; it keeps it for its time, then listens again. */
    cue(kind, step) { const a = S.pets.find((q) => q.kind === kind); if (!a || !a.concert || !a.hold) return false; a.concert.cue = step; return true; },
    pet: (kind) => S.pets.find((q) => q.kind === kind) || null,
    guest(forId) { const v = S.list.find((x) => x.id === forId) || S.list.find((x) => x.song && x.song.slot.row === 0) || null; return v; },
    /** Each frame while she sings: beat (the song's beat count), lively 0..1, clap: the end. */
    tick(dt, { beat = 0, lively = 0.5, clap = false, singing = false, t = 0, all = false } = {}) {
      if (!S.on) return;
      if (now() > S.joinAt) { S.joinAt = now() + 1000; join(singing); }
      S.list.forEach((v, i) => {
        if (!v.song || !v.song.there || v.phase !== 'stay') return; const n = v.nana; if (n.walk) return; const lit = singing && (all || ((v.song.stick || 0) > t && !((v.song.stickFrom || 0) > t))); v.song.lit = (v.song.lit || 0) + ((lit ? 1 : 0) - (v.song.lit || 0)) * Math.min(1, dt * 4); const want = clap ? 'clap' : !singing ? 'idle' : lit ? STICK : lively > 0.6 ? DANCE_CLIPS[(v.look + (Math.floor(beat / 32) + i)) % DANCE_CLIPS.length] : 'sway'; const name = want === 'sway' ? 'idle' : want.name || want;
        if (v.song.clip !== name) { v.song.clip = name; n.play(name, { fade: 0.5 + (i % 3) * 0.15 }).catch(() => {}); }
        // (slow songs: the crowd sways together on the beat: a lean of the body, over what it stands in)
        const k = want === 'sway' ? 1 : 0; v.song.k = (v.song.k || 0) + (k - (v.song.k || 0)) * Math.min(1, dt * 2); n.object3d.rotation.z = 0.075 * v.song.k * Math.sin(Math.PI * beat / 2 + (i % 2) * 0.35);
        const e = Math.atan2(S.at.x - n.position.x, S.at.z - n.position.z) - n.heading; n.heading += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 3);
      });
      // (the pets have ideas of their own: one that got up goes back to its place; never a walk before the lens)
      for (const a of S.pets) a.decideAt = a.t + 5;
      for (const a of S.pets) if (a.hold && a.songAt && Math.hypot(a.pos.x - a.songAt.x, a.pos.z - a.songAt.z) > 0.8) a.hold = false;
      for (const a of S.pets) if (a.songAt && !a.hold && a.state !== 'jump') { const d = Math.hypot(a.pos.x - a.songAt.x, a.pos.z - a.songAt.z); if (d < 0.5) { a.onArrive = null; a.rest(90); a.hold = true; a.concert ||= { beat, lively, clap }; } else if (a.state === 'rest' || (a.target && Math.hypot(a.target.x - a.songAt.x, a.target.z - a.songAt.z) > 0.6)) a.goTo(a.songAt.x, a.songAt.z); }
      for (const a of S.pets) if (a.hold && a.concert) { a.concert.beat = beat; a.concert.lively = singing ? lively : 0; a.concert.clap = clap; }
    },
    end() {
      for (const v of S.list) { v.song = null; v.busy = false; v.acting = null; v.nana.object3d.rotation.z = 0; if (!v.nana.walk) v.nana.play('idle', { fade: 0.5 }).catch(() => {}); else v.nana.stopWalk(); v.wanderAt = now() * 0 + 0; v.base = null; }
      for (const a of S.pets) { a.hold = false; a.onArrive = null; delete a.songAt; delete a.concert; } S.list.length = 0; S.pets.length = 0; S.on = false; S.at = null; S.slots = null;
    },
  };
}
