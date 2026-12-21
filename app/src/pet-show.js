// The pets' show on the page (owner 20/12): the cat-and-dog squabble drawn with the game's Cà khịa dust cloud (game-copy
// brawl-fx: the Tom & Jerry cloud, limbs, stars and pop words, its synth bops from ca-khia/sounds.js), the camera cut to
// it as it starts, and the dog's panting while it lies flat after a ride. The animals' moves are the stage's (stage animals.js
// startFight / dogRide); this file only draws, sounds and cuts.
//   const show = createPetShow({ stage, scene, Sound, cut })   show.update(dt) once a frame (after stage.update)
import { createBrawlFx } from '../game-copy/client/src/game/brawl-fx/index.js';
import { brawlSound } from '../game-copy/client/src/game/ca-khia/sounds.js';
import { kit } from '../game-copy/client/src/engine/kit.js';
import { Group } from 'three';

/** The cloud for two small pets (the game's is sized for its beasts): words in it, smaller, the limbs shorter. */
export const PET_CLOUD = { minR: 0.6, perMember: 0.12, maxR: 0.9, limbLen: [0.3, 0.5] };
export const POP_WORDS = ['BOP!', 'POW!', 'BONK!', 'BAM!']; // (owner 21/12: big words on the picture are English)

export function createPetShow({ stage, scene, Sound = null, cut = () => {}, seen = null }) {
  const Z = stage.animals;
  if (!Z || !Z.startFight) return { update() {}, fx: null };
  // (owner 20/12, live: the "BỐP!" words show through the house's walls: the game draws them over everything) the cloud and
  // its words in their own group, hidden while the cloud is not in sight of the lens (seen(point): the page's sight test)
  const root = new Group(); root.name = 'petCloud'; scene.add(root);
  const fx = createBrawlFx({
    root, toonMat: kit.toonMat, quality: 'medium', look: { cloud: PET_CLOUD, word: { size: [1.3, 0.65] } },
    onSound: (name, info) => { const s = brawlSound(name); if (!s || !Sound) return; if (info && Number.isFinite(info.x)) Sound.at(s, info.x, info.z); else Sound.play(s); },
  });
  Sound?.define?.('dog_pant', (d) => { const { noise } = Sound.voice; noise(d, { dur: 0.12, vol: 0.05, type: 'bandpass', freq: 1300, q: 1.2 }); noise(d, { at: 0.17, dur: 0.1, vol: 0.04, type: 'bandpass', freq: 1000, q: 1.2 }); });
  // the pug's sneeze (stage home/pets/bits.js: one of its little comedies): a breath in, a wet puff
  Sound?.define?.('pug_sneeze', (d) => { const { noise } = Sound.voice; noise(d, { dur: 0.1, vol: 0.09, type: 'bandpass', freq: 2600, q: 0.8 }); noise(d, { at: 0.05, dur: 0.16, vol: 0.05, type: 'lowpass', freq: 900, q: 0.7 }); });
  Z.onSay = (kind, what, at) => { if (what === 'sneeze') Sound?.at?.('pug_sneeze', at.x, at.z); };
  const cat = { g: Z.cat.object3d }; const dog = { g: Z.dog.object3d };
  let cloud = null; let barkFor = null; let cutFor = null; let pinUntil = -1; let hidT = 0; let lastAt = null; let cut2For = null; let t = 0; let pantAt = 0; let until = -1;
  function update(dt) {
    t += dt;
    const f = Z.fight;
    // (owner 20/12, live: the director did not hold the cloud) ONE world beat from the stare-down, cut at once, pinned while the
    // squabble lasts (stare, chase, cloud, thrown apart) + 1.5 s: the stare spot and the dog's run spot (where the cloud comes) in
    // the picture; again on the cloud if that first beat was refused (the brawl's own place)
    const pin = () => !!Z.fight || t < pinUntil;
    if (f) pinUntil = t + 1.5;
    if (f && cutFor !== f) { cutFor = f; cut({ x: f.x, z: f.z }, 3, f.run ? { x: f.run.x, z: f.run.z } : null, pin); }
    if (f && f.phase === 'brawl' && cut2For !== f) { cut2For = f; if (!cut.holding || !cut.holding()) cut({ x: f.x, z: f.z }, 3, null, pin); }
    if (f && f !== barkFor) { barkFor = f; try { Sound?.bark?.('dog', 'angry'); setTimeout(() => { try { Sound?.bark?.('cat', 'angry'); } catch { /* (no call) */ } }, 600); } catch { /* (no call for it) */ } }
    if (f && f.phase === 'brawl' && !cloud) { cloud = fx.cloud([cat, dog], { x: f.x, z: f.z, words: POP_WORDS }); }
    if (cloud && (!f || f.phase !== 'brawl')) { cloud.leave(cat); cloud.leave(dog); cloud = null; } // (they fly out: the stage throws them; the empty cloud bursts)
    if (f) until = t + 3; // (the cloud's last puffs and words fade for 3 s after it)
    if (t < until) { fx.update(dt); fx.apply(); if (!f && t + dt >= until) { fx.release(cat); fx.release(dog); } }
    // in sight of the lens? (two of its three points: its foot, middle, top; checked 10 times a second)
    if (seen && t >= hidT) {
      hidT = t + 0.1; const q = f || lastAt;
      if (q) { lastAt = { x: q.x, z: q.z }; const hit = [0.2, 0.6, 1.1].filter((y) => !seen({ x: q.x, y, z: q.z })).length; root.visible = hit < 2; }
    }
    const D = Z.dog;
    if (D.flop && Sound && t >= pantAt) { pantAt = t + 0.42; Sound.at('dog_pant', D.object3d.position.x, D.object3d.position.z); }
  }
  return { update, fx, root };
}
