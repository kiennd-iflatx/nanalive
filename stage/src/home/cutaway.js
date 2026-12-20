// The house as a film set: the walls between the camera and what it looks at go away (unless the camera looks through
// a window or the door: then the wall stays, with its glass), and the roof goes when the camera is inside or above.
import * as THREE from 'three';

const _v = new THREE.Vector3();

// walls: build.js walls; house: { x0, z0, x1, z1, wallH }; -> { hidden: [names], roof: bool }
export function cutaway(walls, house, camera, target) {
  const C = camera; const T = target;
  const inside = (p, m = 0) => p.x > house.x0 + m && p.x < house.x1 - m && p.z > house.z0 + m && p.z < house.z1 - m;
  const camIn = inside(C); const tgtIn = inside(T);
  const hidden = [];
  if (camIn || tgtIn) {
    for (const w of walls) {
      // the wall's plane: n·(p - pos) = 0; where the line C->T crosses it
      const n = w.normal; const dc = _v.copy(C).sub(w.pos).dot(n); const dt = new THREE.Vector3().copy(T).sub(w.pos).dot(n);
      if (dc * dt > 0 || Math.abs(dc - dt) < 1e-6) continue; // both on one side: the wall is not in the way
      const t = dc / (dc - dt);
      const P = new THREE.Vector3().copy(C).lerp(T, t);
      const along = w.axis === 'x' ? P.x - w.pos.x : P.z - w.pos.z;
      if (Math.abs(along) > w.len / 2 + 0.2) continue;
      if (P.y > w.height + 0.1 && !(w.name === 'left' || w.name === 'right')) continue; // over the wall (gables are on the left and right walls)
      // through an opening (a window, the door)? then keep the wall: the shot looks through the glass
      const u = w.axis === 'x' ? P.x : P.z;
      const through = w.openings.some((o) => Math.abs(u - o.at) < o.w / 2 - 0.05 && P.y > (o.sill ?? 0) + 0.03 && P.y < (o.sill ?? 0) + o.h - 0.03);
      if (!through) hidden.push(w.name);
    }
  }
  // the roof (the ceiling seen from inside) goes only for a lens up at the eaves or above (the game's high view looking down in).
  // At eye level inside the room keeps its roof: take it away and the room reads roofless, sky and trees over the walls
  // (owner 20/12). What stands between the lens and her is still faded one by one (roofs.js).
  const high = C.y > house.wallH - 0.3;
  const roof = (camIn && high) || (tgtIn && high) || (C.y > house.wallH + 0.2 && inside(C, -1.5));
  return { hidden, roof, camIn, tgtIn };
}
