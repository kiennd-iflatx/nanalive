// The pets' show on the page (owner 20/12): the cat-and-dog squabble drawn with the game's Cà khịa dust cloud (game-copy
// brawl-fx: the Tom & Jerry cloud, limbs, stars and pop words "BỐP!", its synth bops from ca-khia/sounds.js), the camera cut to
// it as it starts, and the dog's panting while it lies flat after a ride. The animals' moves are the stage's (stage animals.js
// startFight / dogRide); this file only draws, sounds and cuts.
//   const show = createPetShow({ stage, scene, Sound, cut })   show.update(dt) once a frame (after stage.update)
import { createBrawlFx } from '../game-copy/client/src/game/brawl-fx/index.js';
import { brawlSound } from '../game-copy/client/src/game/ca-khia/sounds.js';
import { kit } from '../game-copy/client/src/engine/kit.js';

/** The cloud for two small pets (the game's is sized for its beasts): words in it, smaller, the limbs shorter. */
export const PET_CLOUD = { minR: 0.6, perMember: 0.12, maxR: 0.9, limbLen: [0.3, 0.5] };
export const POP_WORDS = ['BỐP!', 'POW!', 'BỤP!', 'BAM!'];

export function createPetShow({ stage, scene, Sound = null, cut = () => {} }) {
  const Z = stage.animals;
  if (!Z || !Z.startFight) return { update() {}, fx: null };
  const fx = createBrawlFx({
    root: scene, toonMat: kit.toonMat, quality: 'medium', look: { cloud: PET_CLOUD, word: { size: [1.3, 0.65] } },
    onSound: (name, info) => { const s = brawlSound(name); if (!s || !Sound) return; if (info && Number.isFinite(info.x)) Sound.at(s, info.x, info.z); else Sound.play(s); },
  });
  Sound?.define?.('dog_pant', (d) => { const { noise } = Sound.voice; noise(d, { dur: 0.12, vol: 0.05, type: 'bandpass', freq: 1300, q: 1.2 }); noise(d, { at: 0.17, dur: 0.1, vol: 0.04, type: 'bandpass', freq: 1000, q: 1.2 }); });
  const cat = { g: Z.cat.object3d }; const dog = { g: Z.dog.object3d };
  let cloud = null; let seen = null; let cutFor = null; let cut2For = null; let t = 0; let pantAt = 0; let until = -1;
  function update(dt) {
    t += dt;
    const f = Z.fight;
    // (the director's world beat comes ~2 s after the event and holds ~5 s: from the chase's start, on where the dog stops and the cat catches it)
    // (two beats: the stare-down and chase at priority 2, the cloud itself at 3: the director takes the second even right after the first)
    if (f && cutFor !== f) { cutFor = f; cut({ x: f.run ? (f.x + f.run.x) / 2 : f.x, z: f.run ? (f.z + f.run.z) / 2 : f.z }, 2); }
    if (f && f.phase === 'brawl' && cut2For !== f) { cut2For = f; cut({ x: f.x, z: f.z }, 3); } // (the director's world beat lasts ~5 s and comes ~2 s after: from the chase it holds the cloud)
    if (f && f !== seen) { seen = f; try { Sound?.bark?.('dog', 'angry'); setTimeout(() => { try { Sound?.bark?.('cat', 'angry'); } catch { /* (no call) */ } }, 600); } catch { /* (no call for it) */ } }
    if (f && f.phase === 'brawl' && !cloud) { cloud = fx.cloud([cat, dog], { x: f.x, z: f.z, words: POP_WORDS }); }
    if (cloud && (!f || f.phase !== 'brawl')) { cloud.leave(cat); cloud.leave(dog); cloud = null; } // (they fly out: the stage throws them; the empty cloud bursts)
    if (f) until = t + 3; // (the cloud's last puffs and words fade for 3 s after it)
    if (t < until) { fx.update(dt); fx.apply(); if (!f && t + dt >= until) { fx.release(cat); fx.release(dog); } }
    const D = Z.dog;
    if (D.flop && Sound && t >= pantAt) { pantAt = t + 0.42; Sound.at('dog_pant', D.object3d.position.x, D.object3d.position.z); }
  }
  return { update, fx };
}
