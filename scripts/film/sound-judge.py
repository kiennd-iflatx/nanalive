#!/usr/bin/env python3
"""sound-judge.py [name|file.wav ...] [--all] [--json out.json]: does each sound sound like what it is meant to be? (owner 22/12: the baby
dragon's sneeze sounded like a fart, nobody had listened). Nobody here can listen, so a model does: CLAP (laion/larger_clap_general, cached,
local only, no download) scores the sound against its intended words and against words it could be mistaken for (a fart, a cough, a burp,
white noise...). A sound PASSES when its intended words win: softmax share >= .5 and >= .2 over the best confusable.
Run it with the CLAP python: /home/kiennd/FLATX_proj/stable-audio-tools/.venv/bin/python3 scripts/film/sound-judge.py dragon_sneeze_fire
Names are files of youtube/shorts/src/sfx (no .wav); a path to a wav works too (--as name, or path.wav=name, judges it as that name).
--hits name ... : only print {name: hit seconds} as JSON (no model; the film kit uses it).
Exit code 1 when anything fails. Also: hit(file) = the moment of its main burst (s), used by the film kit to put a sound's hit on its mark."""
import sys, os, json, glob, warnings
import numpy as np
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); SFX = os.path.join(ROOT, 'youtube', 'shorts', 'src', 'sfx')
BAD = ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a car engine', 'an explosion']
# name -> (intended words, words it must not be mistaken for). The film sounds of sketch 1 + the beasts' marks.
WANT = {
  'beast_sniff': ('a tiny cute creature sniffing its ticklish nose, sniff sniff', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a sneeze', 'a kiss']),
  'beast_ah': ('a tiny cute voice gasping "ah" before a sneeze', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a scream', 'a sneeze']),
  'beast_ahh': ('a tiny cute voice with a long rising "aaah" before a sneeze', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a scream', 'a sneeze']),
  'dragon_sneeze_fire': ('a cute cartoon sneeze "achoo" with a whoosh of fire', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'an explosion', 'a scream']),
  'dragon_choo': ('a cute cartoon sneeze "achoo"', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'an explosion', 'a scream']),
  'dragon_pff': ('a tiny weak puff of breath blowing out, pff', ['a fart', 'a cough', 'a burp', 'a sneeze', 'an explosion', 'a raspberry']),
  'dragon_happy_chirp': ('a cute little creature chirping happily', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a scream', 'a dog barking']),
  'dragon_sad_whimper': ('a cute little creature whimpering sadly', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'laughing', 'a dog barking']),
  'dragon_hiccup': ('a cute little hiccup "hic"', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a sneeze', 'a kiss']),
  'inhale': ('a big breath in through the nose', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a sneeze', 'wind blowing']),
  'fire_puff': ('a whoosh of fire', ['a fart', 'a cough', 'a burp', 'a gunshot', 'water splashing', 'an explosion']),
  'fire_roar': ('a big whoosh and roar of fire', ['a fart', 'a cough', 'a burp', 'a car engine', 'water splashing', 'wind blowing']),
  'pfft': ('a cartoon raspberry pfft', ['a fart', 'a cough', 'a burp', 'white noise hiss']),
  'boom': ('a cartoon explosion boom', ['a fart', 'a cough', 'a burp', 'a door slam', 'thunder']),
  'blink': ('a tiny soft plink', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a gunshot']),
  'chomp': ('a crunchy bite, chomp', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'footsteps']),
  'gulp': ('a cartoon gulp swallowing', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'water splashing']),
  'giggle': ('a woman laughing softly', ['a fart', 'a cough', 'a burp', 'a scream', 'crying']),
  'crunch': ('crunching food', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'footsteps on gravel']),
  'cat_meow_annoyed': ('a cat meowing', ['a fart', 'a cough', 'a burp', 'a dog barking', 'a baby crying']),
  'pug_snort': ('a small dog snorting through its nose', ['a fart', 'a cough', 'a burp', 'a pig oinking', 'white noise hiss']),
  'bonk_head': ('a hollow cartoon bonk', ['a fart', 'a cough', 'a burp', 'a gunshot', 'white noise hiss']),
  'match_strike': ('a match being struck', ['a fart', 'a cough', 'a burp', 'a gunshot', 'paper tearing']),
  'match_snap': ('a small wooden stick snapping', ['a fart', 'a cough', 'a burp', 'a gunshot', 'a door slam']),
  'pop_a': ('a popcorn pop', ['a fart', 'a cough', 'a burp', 'a gunshot', 'white noise hiss']),
  'pop_b': ('a popcorn pop', ['a fart', 'a cough', 'a burp', 'a gunshot', 'white noise hiss']),
  'pop_c': ('a popcorn pop', ['a fart', 'a cough', 'a burp', 'a gunshot', 'white noise hiss']),
  'popcorn_burst': ('popcorn popping fast', ['a fart', 'a cough', 'a burp', 'rain', 'applause', 'gunfire']),
  'twinkle': ('a sparkle chime', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a phone ringing']),
  'sad_trombone': ('a sad trombone wah wah', ['a fart', 'a cough', 'a burp', 'a car horn', 'a cow mooing']),
  'tiptoe': ('cartoon tiptoe sneaking pizzicato', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a clock ticking']),
  'slide_up': ('a cartoon slide whistle going up', ['a fart', 'a cough', 'a burp', 'a scream', 'a siren']),
  'cricket': ('crickets chirping', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'birds singing']),
  'boing': ('a cartoon spring boing', ['a fart', 'a cough', 'a burp', 'a gunshot', 'a door slam']),
  'corn_pour': ('dry corn kernels pouring into a metal pot', ['a fart', 'a cough', 'a burp', 'rain', 'applause']),
  'ha': ('a girl laughing', ['a fart', 'a cough', 'a burp', 'a scream', 'crying']),
  'dragon_roar_baby': ('a cute baby animal tiny roar', ['a fart', 'a cough', 'a burp', 'a lion roaring', 'a scream']),
  'idea_ding': ('a bright bell ding', ['a fart', 'a cough', 'a burp', 'a phone ringing', 'a gunshot']),
  'tweet': ('a little bird chirping', ['a fart', 'a cough', 'a burp', 'a scream', 'a squeaky toy']),
  'whoosh': ('a whoosh', ['a fart', 'a cough', 'a burp', 'a gunshot', 'white noise hiss']),
  'clang': ('a metal lid clang', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a bell']),
  # sketch 2 (Cerberus and the pug, 22/12)
  'pug_bark_happy': ('a small dog barking happily', ['a fart', 'a cough', 'a burp', 'a cat meowing', 'a squeaky toy', 'a baby crying']),
  'pug_whine': ('a small dog whining', ['a fart', 'a cough', 'a burp', 'a baby crying', 'a door creaking']),
  'pug_pant': ('a small dog panting happily', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'wind blowing', 'a saw cutting wood']),
  'pug_growl': ('a small dog growling', ['a fart', 'a cough', 'a burp', 'a cat purring', 'a car engine']),
  'cerberus_bark_triple': ('little puppies yipping', ['a fart', 'a cough', 'a burp', 'a bird chirping', 'a squeaky toy', 'a baby crying']),
  'cerberus_whine': ('a puppy whining', ['a fart', 'a cough', 'a burp', 'a baby crying', 'a door creaking']),
  'puppy_yip': ('a puppy yipping', ['a fart', 'a cough', 'a burp', 'a bird chirping', 'a squeaky toy', 'a baby crying']),
  'puppy_bark_grumpy': ('a small puppy barking grumpily', ['a fart', 'a cough', 'a burp', 'a bird chirping', 'a squeaky toy', 'a baby crying']),
  'ball_bounce': ('a rubber ball bouncing', ['a fart', 'a cough', 'a burp', 'footsteps', 'knocking on a door', 'a gunshot']),
  'ball_boing': ('a rubber ball bouncing once', ['a fart', 'a cough', 'a burp', 'footsteps', 'knocking on a door', 'a gunshot']),
  'squeak_toy': ('a squeaky dog toy squeaking', ['a fart', 'a cough', 'a burp', 'a bird chirping', 'a door creaking']),
  'stretch': ('a cartoon rubber band stretching creak', ['a fart', 'a cough', 'a burp', 'a door creaking', 'a violin']),
  'scramble': ('cartoon feet scrambling fast', ['a fart', 'a cough', 'a burp', 'drums', 'applause']),
  'whirl': ('a fast spinning whoosh', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a car engine']),
  'hay_crash': ('crashing into a pile of hay, a thump and rustling straw', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'rain', 'an explosion']),
  'dizzy_birds': ('cartoon birds tweeting', ['a fart', 'a cough', 'a burp', 'a scream', 'a whistle']),
  'lick_slurp': ('a big wet slurping lick', ['a fart', 'a cough', 'a burp', 'a kiss', 'water splashing', 'a sneeze']),
  'kiss': ('a kiss smack', ['a fart', 'a cough', 'a burp', 'a slap', 'water dripping']),
  'heavy_thud_b': ('a heavy thud', ['a fart', 'a cough', 'a burp', 'an explosion', 'a door knock']),
  'thud_b': ('a thud', ['a fart', 'a cough', 'a burp', 'an explosion', 'a door knock']),
  'spring_boing': ('a cartoon spring boing', ['a fart', 'a cough', 'a burp', 'a gunshot', 'a door slam']),
  'crowd_aww': ('a crowd going aww', ['a fart', 'a cough', 'a burp', 'crying', 'a scream']),
  'squeak_ball': ('a squeaky dog toy squeaking', ['a fart', 'a cough', 'a burp', 'a bird chirping', 'a door creaking']),
  'tick_a': ('a short soft tick click', ['a fart', 'a cough', 'a burp', 'a gunshot', 'a door knock']),
  'tick_b': ('a short soft tick click', ['a fart', 'a cough', 'a burp', 'a gunshot', 'a door knock']),
  'spin_whoosh': ('a fast spinning whoosh', ['a fart', 'a cough', 'a burp', 'white noise hiss', 'a car engine']),
}
def load(f, R=48000):
    import scipy.io.wavfile as W, scipy.signal as S
    r, x = W.read(f); x = x.astype(np.float64) / (32768 if x.dtype == np.int16 else 1); x = x.mean(1) if x.ndim == 2 else x
    if r != R: x = S.resample_poly(x, R, r)
    return x
def hit(f):
    """The moment of the sound's main burst (s): the start of the loudest 40 ms window's rise (where the energy first reaches half of it)."""
    x = load(f); R = 48000; w = int(.01 * R); e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')); k = int(np.argmax(np.convolve(e, np.ones(4) / 4, 'same')))
    i = k
    while i > 0 and e[i] > e[k] * .5: i -= w // 2
    return round(max(0, i) / R, 3)
_M = None
def model():
    global _M
    if _M is None:
        import torch; from transformers import ClapModel, ClapProcessor
        p = 'laion/larger_clap_general'; m = ClapModel.from_pretrained(p, local_files_only=True).to('cuda' if torch.cuda.is_available() else 'cpu').eval(); pr = ClapProcessor.from_pretrained(p, local_files_only=True); _M = (m, pr, torch)
    return _M
def judge(f, name):
    want, bad = WANT.get(name, (name.replace('_', ' '), BAD)); m, pr, torch = model(); x = load(f)
    if len(x) < 48000: x = np.concatenate([x, np.zeros(48000 - len(x))])  # (short sounds padded with silence to 1 s)
    texts = [want] + bad
    with torch.no_grad():
        i = pr(text=texts, audios=[x], sampling_rate=48000, return_tensors='pt', padding=True).to(m.device); o = m(**i)
        p = o.logits_per_audio.softmax(-1)[0].cpu().numpy()
    best = int(np.argmax(p[1:])) + 1; ok = p[0] >= .5 and p[0] - p[best] >= .2
    return dict(name=name, file=os.path.relpath(f, ROOT) if f.startswith(ROOT) else f, want=want, p=round(float(p[0]), 3), worst=bad[best - 1], pw=round(float(p[best]), 3), ok=bool(ok), hit=hit(f), all={t: round(float(q), 3) for t, q in zip(texts, p)})
def main():
    a = sys.argv[1:]
    if a[:1] == ['--hits']: print(json.dumps({n: hit(f'{SFX}/{n}.wav') for n in a[1:] if os.path.exists(f'{SFX}/{n}.wav')})); return
    out = a[a.index('--json') + 1] if '--json' in a else None; asn = a[a.index('--as') + 1] if '--as' in a else None
    names = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] not in ('--json', '--as'))]
    if '--all' in a: names += [k for k in WANT if os.path.exists(f'{SFX}/{k}.wav') and k not in names]
    res = []
    for n in names:
        n, _, nm = n.partition('=')  # (file.wav=name: that file judged as that name)
        f = n if n.endswith('.wav') else f'{SFX}/{n}.wav'
        if not os.path.exists(f): print(f'{n:22} MISSING'); res.append(dict(name=n, ok=False, missing=True)); continue
        r = judge(f, nm or asn or os.path.basename(f)[:-4]); res.append(r)
        print(f"{r['name'][:22]:22} {'PASS' if r['ok'] else 'FAIL'}  want {r['p']:.2f}  vs {r['worst']!r} {r['pw']:.2f}  hit {r['hit']:.2f}s  {os.path.basename(f)}")
    if out: json.dump(res, open(out, 'w'), indent=1)
    bad = [r for r in res if not r['ok']]; print(f'{len(res) - len(bad)} pass, {len(bad)} fail'); sys.exit(1 if bad else 0)
if __name__ == '__main__': main()
