// Make the film kit's missing sounds with ElevenLabs sound generation (owner 22/12: "làm cả 3").
// node scripts/film/sfx-make.mjs [name ...]   -> youtube/shorts/src/sfx/<name>.wav (48 kHz, silence trimmed, peak -1 dB)
// A sound already there is skipped (delete it to make it again). The key: ELEVENLABS_API_KEY or .env.song, never logged.
// Takes (22/12, after the fart-like sneeze nobody had listened to): --takes N --to DIR name ... -> DIR/<name>-<i>.wav, N takes each, nothing
// in the library touched; then judge them with CLAP and keep the winner: scripts/film/sound-judge.py DIR/<name>-1.wav --as <name> (see QUAY-PHIM.md).
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { songKey } from '../song/words.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const OUT = path.join(ROOT, 'youtube/shorts/src/sfx');
const FF = (() => { const d = path.join(ROOT, 'bin/ffmpeg-n8.1'); const s = fs.readdirSync(d).find((x) => fs.existsSync(path.join(d, x, 'bin/ffmpeg'))); return path.join(d, s, 'bin/ffmpeg'); })();
// [name, seconds, words]. Cartoon, short, clean (no music, no voice).
export const SOUNDS = [
  ['pug_bark_happy', 1, 'small pug dog, two happy little barks, cartoon, clean, no background'],
  ['pug_bark_angry', 1, 'small pug dog, one grumpy angry bark, cartoon, clean'],
  ['pug_snort', 1, 'pug dog snorting through its nose, funny snuffle, close'],
  ['pug_whine', 1.5, 'small dog whining sadly, short whimper, cartoon'],
  ['pug_growl', 1.5, 'tiny dog growling, more cute than scary, cartoon'],
  ['pug_pant', 2, 'small dog panting happily with tongue out'],
  ['pug_yawn', 1.5, 'small dog big yawn with a little squeak at the end'],
  ['dog_sneeze', 0.7, 'small dog sneeze, funny, short'],
  ['cat_meow_annoyed', 1, 'cat annoyed short meow, flat and unimpressed'],
  ['cat_meow_cute', 0.8, 'kitten cute short meow'],
  ['cat_hiss', 1, 'cat hissing, cartoon, short'],
  ['cat_trill', 0.8, 'cat chirp trill, curious, short'],
  ['cat_yowl', 1.5, 'cat screech yowl, startled, cartoon'],
  ['cat_mrrp', 0.6, 'cat small mrrp sound, content'],
  ['cow_moo_surprised', 1.2, 'cow short surprised moo, funny'],
  ['cow_moo_lazy', 2, 'cow long lazy low moo'],
  ['hen_panic', 1.5, 'chicken panicking, fast frantic clucks and flapping wings'],
  ['rooster_crow', 2.5, 'rooster crowing, cartoon, clean'],
  ['duck_quack_angry', 1, 'duck angry quacks, three fast quacks'],
  ['duck_quack_many', 2, 'several ducks quacking together, funny'],
  ['pig_oink_happy', 1, 'small pig happy oinks'],
  ['sheep_baa_funny', 1, 'sheep funny wobbly baa'],
  ['slide_up', 1, 'cartoon slide whistle going up, short, comedic'],
  ['slide_down', 1, 'cartoon slide whistle going down, falling, comedic'],
  ['tiptoe', 2, 'cartoon tiptoe sneaking, pizzicato plucked strings, sneaky steps'],
  ['scramble', 1.2, 'cartoon feet scrambling fast on the spot before running off, bongo drum roll'],
  ['zip_off', 0.6, 'cartoon character zipping away fast, whoosh with a pop'],
  ['idea_ding', 0.8, 'cartoon idea ding, bright bell, lightbulb moment'],
  ['blink', 0.5, 'a tiny soft cartoon blink sound, a gentle high plink, clean'],
  ['rimshot', 1.5, 'drum rimshot ba dum tss, comedy'],
  ['gulp', 0.6, 'a cartoon gulp, the sound of swallowing a big mouthful, glug, clean'],
  ['chomp', 0.6, 'cartoon big bite chomp, crunchy'],
  ['crunch', 0.6, 'a crunchy bite into popcorn, crisp crunching chew, close, clean'],
  ['giggle', 1.2, 'a young woman softly chuckling, warm amused laugh, close, clean'],
  ['burp', 1, 'small funny cartoon burp'],
  ['toot', 1, 'small cartoon fart toot, comedic, short'],
  ['kiss', 0.5, 'cartoon kiss smack'],
  ['squeak_toy', 0.6, 'dog squeaky rubber toy squeezed once'],
  ['ball_bounce', 1.5, 'rubber ball bouncing three times on wooden floor'],
  ['spring_boing', 0.8, 'cartoon spring boing, wobbly'],
  ['bonk_head', 0.6, 'cartoon head bonk on wood, hollow'],
  ['stretch', 1.2, 'cartoon rubber stretch creak, elastic'],
  ['wobble', 1, 'cartoon jelly wobble'],
  ['dizzy_birds', 2, 'cartoon dizzy tweeting birds circling head'],
  ['tada_small', 1.5, 'small cartoon ta-da fanfare, two notes, toy trumpet'],
  ['sad_violin', 2.5, 'tiny sad violin, short phrase, comedic'],
  ['suspense_sting', 1.5, 'comedic suspense sting, plucked low strings, dun dun'],
  ['dragon_roar_baby', 1.2, 'baby dragon tiny cute roar, squeaky, cartoon'],
  ['fire_puff', 1, 'small burst of fire puff, whoosh of flame, short'],
  ['egg_wobble', 1.5, 'egg wobbling and tapping on table, then small crack'],
  ['magic_sparkle', 1.5, 'magic sparkle chime, twinkle, soft'],
  ['crowd_aww', 1.5, 'small crowd going aww, sweet'],
  // 22/12 replacements for the code-made sounds of mix.py (buzzy): mix.py synth(NAME) now reads these files
  ['dun', 1.5, 'comedic dramatic sting, low brass and timpani hit, dun dun, clean'],
  ['boom', 2, 'cartoon explosion boom, soft and round, no distortion, clean'],
  ['inhale', 1, 'cartoon big breath in through the nose before a sneeze, clean, close'], // (reads as a sneeze to CLAP: for a breath use dragon_inhale),
  ['wind', 5, 'soft steady wind blowing, gentle, no voices, clean'],
  ['fall', 1, 'cartoon falling whistle going down, short, comedic, clean'],
  ['cricket', 6, 'night crickets chirping softly, calm, clean, no other sounds'],
  ['scratch', 0.8, 'vinyl record scratch, short, comedic, clean'],
  ['tornado', 8, 'cartoon whirlwind swirling, windy whoosh, no voices, clean'],
  ['thunder', 4, 'distant thunder clap and rumble, clean'],
  ['rumble', 4, 'low distant rumble, deep, soft, clean'],
  ['rain', 10, 'gentle rain falling on a roof, steady, calm, clean'],
  ['purr', 8, 'cat purring close, soft, steady'],
  ['pfft', 1, 'cartoon raspberry pfft, short, comedic, clean'],
  ['scream', 1.5, 'cartoon girl short surprised scream, cute, not scary'],
  ['gallop', 6, 'cartoon hooves galloping fast on dirt, rhythmic, clean'],
  ['screech', 1, 'cartoon tyre brake screech, short, clean'],
  ['tick2', 1, 'single soft wooden clock tick, quiet, clean'],
  // 22/12 the baby beasts (kit actors dragon thaothiet nienthu kylan cerberus kraken): their sneeze (said 'choo') + a few voices; tickle/ah: beast_sniff, beast_ah
  // 22/12 evening: remade or new after the CLAP judge (sound-judge.py): the old beast_ah read as a scream, pfft as a fart, inhale as a sneeze,
  // gulp as a fart, crunch and giggle as a cough, the chirp as a scream; the old dragon_sneeze_fire had its CHOO 0.8 s in (late on the mark)
  ['beast_ahh', 0.8, 'a tiny cute cartoon baby creature voice, one long rising aaaah breath before a sneeze, building up, clean, no other sounds'],
  ['dragon_choo', 0.7, 'a cute baby cartoon creature single sharp squeaky sneeze CHOO, one sneeze only, clean, no other sounds'],
  ['fire_roar', 1.5, 'a big burst of fire whooshing out like a flamethrower, roaring flame whoosh, cartoon, clean'],
  ['dragon_pff', 0.6, 'a tiny cute creature blowing a weak little puff of air from its mouth, like blowing out a candle, soft breathy fff, cartoon, clean'],
  ['dragon_inhale', 1.2, 'a cute small creature taking a long deep breath in through the mouth, inhaling air, getting bigger, cartoon, clean'],
  ['dragon_hiccup', 0.5, 'one cute tiny cartoon hiccup, hic, a single hiccup, clean'],
  ['match_strike', 0.8, 'a single match strike on a matchbox, one quick dry scratch, close, clean'],
  ['match_snap', 0.5, 'a small wooden matchstick snapping in two, sharp tiny crack, close, clean'],
  ['popcorn_burst', 2, 'popcorn popping fast in a pot, many pops, cartoon, clean'],
  ['corn_pour', 1.2, 'dry corn kernels pouring into a metal pot, rattling, close, clean'],
  ['beast_sniff', 0.6, 'tiny cute cartoon creature sniffing twice, ticklish nose, close, clean'],
  ['beast_ah', 0.5, 'a tiny cute cartoon baby creature voice saying a soft short ah, with a little breath, about to sneeze, single syllable, clean, no other sounds'],
  ['dragon_sneeze_fire', 1.2, 'baby dragon cute squeaky sneeze achoo followed by a small whoosh of fire, cartoon, clean'],
  ['dragon_happy_chirp', 0.8, 'a baby dragon making a happy cooing purr and a soft little chirp, low and cute, cartoon, clean'],
  ['dragon_sad_whimper', 1, 'a cute baby creature sad soft whimper, small whine, cartoon, clean'],
  ['thaothiet_burp', 1, 'cute chubby baby creature big round funny burp, cartoon, clean'],
  ['thaothiet_gulp', 0.7, 'cartoon big gulp swallowing food in one go, funny, clean'],
  ['thaothiet_happy', 1, 'chubby baby creature happy belly giggle and grunt, cute, cartoon, clean'],
  ['nienthu_pop', 1, 'tiny cute sneeze followed by a small firecracker pop and crackle, cartoon, clean'],
  ['nienthu_growl_cute', 1, 'baby lion cub tiny cute growl, more funny than scary, cartoon, clean'],
  ['nienthu_happy', 0.8, 'baby lion cub happy little squeak and purr, cute, cartoon, clean'],
  ['kylan_sparkle', 1.2, 'tiny cute sneeze followed by a magical sparkle shimmer of chimes, cartoon, clean'],
  ['kylan_neigh_cute', 1, 'baby pony tiny cute high neigh, cartoon, clean'],
  ['kylan_whinny_sad', 1, 'baby pony small sad whinny, cute, cartoon, clean'],
  ['cerberus_bark_triple', 1, 'three tiny puppies barking one after another, yip yip yip, cute, cartoon, clean'],
  ['cerberus_whine', 1, 'tiny puppy whining softly, cute, short, clean'],
  ['cerberus_sneeze_flame', 1.2, 'tiny puppy sneeze followed by a soft whoosh of magic flame, cartoon, clean'],
  ['kraken_squish', 0.7, 'cartoon wet squish of a small soft octopus, cute, short, clean'],
  ['kraken_bubble', 1, 'cartoon underwater bubbles blub blub, cute, short, clean'],
  ['kraken_ink_squirt', 1, 'tiny cute sneeze followed by a wet squirt splat of ink, cartoon, clean'],
  // 22/12 sketch 2 (Cerberus and the pug): a yip per head (played at three speeds: three voices), the cross one's bark, the lick, the hay, the ball
  ['puppy_yip', 0.5, 'one single cute tiny puppy yip, high, short, cartoon, clean, no other sounds'],
  ['puppy_bark_grumpy', 0.6, 'one single small puppy grumpy bark, a little growly, cute, cartoon, clean, no other sounds'],
  ['lick_slurp', 1, 'a big wet sloppy slurping lick, a dog licking a face, cartoon, close, clean'],
  ['hay_crash', 1.5, 'a body crashing into a big pile of hay, soft thump and loud rustling straw, cartoon, clean'],
  ['ball_boing', 0.5, 'a single bounce of a rubber ball on grass, one soft bonk, clean'],
  ['squeak_ball', 0.5, 'a squeaky rubber dog toy squeezed once, one high squeak, clean'],
  ['spin_whoosh', 1.5, 'cartoon fast spinning whirl, whooshing round and round, getting faster, clean'],
];
const key = songKey(); if (!key) throw new Error('no ELEVENLABS_API_KEY (.env.song)');
const A = process.argv.slice(2); const opt = (k) => (A.includes(`--${k}`) ? A[A.indexOf(`--${k}`) + 1] : null); const takes = Number(opt('takes') || 0); const to = opt('to');
const want = A.filter((x, i) => !x.startsWith('--') && !['--takes', '--to'].includes(A[i - 1])); let made = 0, cost = 0;
if (takes && !to) throw new Error('--takes needs --to DIR'); if (to) fs.mkdirSync(to, { recursive: true });
const jobs = SOUNDS.filter(([n]) => !want.length || want.includes(n)).flatMap((s) => (takes ? Array.from({ length: takes }, (_, i) => [...s, path.join(to, `${s[0]}-${i + 1}.wav`)]) : [[...s, path.join(OUT, `${s[0]}.wav`)]]));
for (const [name, sec, text, wav] of jobs) {
  if (fs.existsSync(wav)) continue;
  const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text, duration_seconds: sec, prompt_influence: 0.6 }), signal: AbortSignal.timeout(90000) });
  if (!r.ok) { console.log(name, r.status, (await r.text()).split(key).join('***').slice(0, 160)); continue; }
  cost += Number(r.headers.get('character-cost') || 0); const mp3 = `${wav}.mp3`; fs.writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
  execFileSync(FF, ['-loglevel', 'error', '-y', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1', '-ar', '48000', '-ac', '2', wav]);
  fs.unlinkSync(mp3); made++; console.log('made', path.basename(wav));
}
console.log(`made ${made}, cost ${cost} credits`);
