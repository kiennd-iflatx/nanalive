/**
 * The Zoo home's farm animals alive on the live (owner 20/12: "Thú Zoo nó đẹp, mang vào. Nó cũng ngủ như Zoo"): the yard
 * (./zoo-yard.js) spawns homestead.animals with the game's own world.spawnAnimal; what makes them live is the game's main
 * loop (ZooOnline game/app.js frame: step + poseAll + updateSleepBubbles), not copied here, so this does the same with the
 * game's own code: AnimalAI.update (walk, graze, eat, rest, sleep by night/weather: ambience.js sleepChance/adjustBehavior),
 * nav.js separate/pushOut, AnimalAI.pose, the 💤 bubbles (ui/sleep-bubbles.js). Not wired: updateAnimalBatch (a draw-call
 * saving for crowds), updateFlair (people's looks). No spirit (linh) animals: the data has none, the pen is dropped.
 *
 *   const life = startYardAnimals(yard.animals, () => app.player);  life.update(dt, camera)   life.summary()
 */
import './zoo-animals.css';
import { AnimalAI } from '../game-copy/client/src/game/ai.js';
import { pushOut, separate } from '../game-copy/client/src/game/nav.js';
import { updateSleepBubbles } from '../game-copy/client/src/ui/sleep-bubbles.js';

export function startYardAnimals(animals, me) {
  const list = (animals || []).filter((a) => a && a.g && !a.def?.isSpirit);
  const spaces = [...new Set(list.map((a) => a.sp))];
  const fake = { animals: list };
  let t = 0; let settled = false; let n = 0;
  // Nana stands in every space as the game's player does (nav.js separate: a fixed agent -- state 'rest' -- is never pushed, the
  // animals make way): they no longer walk through her (owner 20/12)
  let herAgent = null;
  const addHer = () => {
    const p = me(); if (!p || !p.g || herAgent) return;
    herAgent = { g: p.g, r: 0.55, state: 'rest', controlled: true, isNana: true };
    for (const sp of spaces) if (sp.agents && !sp.agents.includes(herAgent)) sp.agents.push(herAgent);
  };
  return {
    list,
    update(dt, camera, phaseReady = true) {
      t += dt;
      // the first frame the sky knows the hour: a pen at midnight is already asleep, at noon not (ai.js resume)
      if (!settled && phaseReady) { settled = true; for (const a of list) AnimalAI.resume(a); }
      addHer();
      for (const a of list) AnimalAI.update(a, dt);
      for (const sp of spaces) separate(sp);
      n++;
      for (const a of list) if (((n + (a.stride | 0)) & 1) === 0) pushOut(a);
      for (const a of list) AnimalAI.pose(a, dt, t);
      if (camera) updateSleepBubbles(fake, me(), camera);
    },
    summary() {
      const out = {};
      for (const a of list) { const k = out[a.type] || (out[a.type] = { n: 0, asleep: 0 }); k.n++; if (a.state === 'sleep') k.asleep++; }
      return out;
    },
  };
}
