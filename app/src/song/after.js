/** After the song (owner 21/12: "hát xong là cắt nhảy cảnh mới liền"): the lens that filmed her last stays where it is, on her, while she thanks
 * them, and turns after her as she walks off; only then the film goes on with a shot of its own. A lens on a tripod: it only turns, so it can go
 * through nothing. A function of what it is given: the test runs it without a page (app/test/song-after.test.js). */
export const AFTER = { stillSec: 14, walkSec: 4.5, nearM: 1.3, farM: 9, moveM: 0.45 };

/** from: { pos, target, fov } the show's last picture; her: { x, y, z } where she stood. -> (dt, her) => { pos, target, fov } | null (over). */
export function afterLens(from, her, o = AFTER) {
  const pos = { ...from.pos }; const target = { ...from.target }; const rel = { x: target.x - her.x, y: target.y - her.y, z: target.z - her.z }; const at = { ...her }; let t = 0; let gone = 0; let v = 0;
  return (dt, now) => {
    t += dt; if (gone || Math.hypot(now.x - her.x, now.z - her.z) > o.moveM) gone += dt; const d = Math.hypot(now.x - pos.x, now.z - pos.z);
    if (t > o.stillSec + (gone ? o.walkSec : 0) || gone > o.walkSec || d < o.nearM || d > o.farM) return null;
    v += ((gone ? 1 : 0.4) - v) * (1 - Math.exp(-dt * 2)); const k = 1 - Math.exp(-dt * 4 * v); for (const a of ['x', 'y', 'z']) at[a] += (now[a] - at[a]) * k; // (eased into the turn, never a jerk)
    const c = Math.min(1, gone / 2.5); const s = 1 - c * c * (3 - 2 * c); // (what it looked at beside her in the last shot comes to her own middle as she goes)
    target.x = at.x + rel.x * s; target.z = at.z + rel.z * s; target.y = at.y + rel.y * s + 0.8 * (1 - s); return { pos, target, fov: from.fov };
  };
}
