#!/usr/bin/env python3
"""How loud the singing itself is, 50 times a second, with the band taken away (demucs, on the processor: the graphics card is the live's).
  <a python with demucs> voice.py <song folder>/song.m4a <song folder> [--keep voice.wav]     -> words.json `voice`: '0'..'9' (0: she does not sing)
Her lips are written from the letters' times; this says how wide, and how long a last note is held (lips.mjs)."""
import argparse, json, os, subprocess, sys
import numpy as np, torch
from scipy.ndimage import gaussian_filter1d
FPS = 50

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('wav'); ap.add_argument('dir'); ap.add_argument('--keep'); o = ap.parse_args()
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS', 4)))
    m = get_model('htdemucs'); m.eval(); sr = m.samplerate
    raw = subprocess.run([os.environ.get('NANA_FFMPEG', 'ffmpeg'), '-v', 'error', '-i', o.wav, '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = torch.from_numpy(np.frombuffer(raw, np.float32).reshape(-1, 2).T.copy()); ref = x.mean(0); mix = (x - ref.mean()) / (ref.std() + 1e-8)
    with torch.no_grad(): v = apply_model(m, mix[None], device='cpu', shifts=0, split=True, overlap=0.1)[0][m.sources.index('vocals')].numpy()
    if o.keep:
        import soundfile as sf; sf.write(o.keep, (v * float(ref.std())).T, sr)
    h = sr // 100; y = v.mean(0); n = len(y) // h; e = 20 * np.log10(np.sqrt((y[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-6); e = gaussian_filter1d(e, 1.2)
    top = np.percentile(e, 92); lev = np.clip((e - (top - 24)) / 24, 0, 1)[::100 // FPS]
    p = os.path.join(o.dir, 'words.json'); w = json.load(open(p, encoding='utf8')); w['voice'] = ''.join(str(int(round(a * 9))) for a in lev)
    open(p, 'w', encoding='utf8').write(json.dumps(w, ensure_ascii=False, separators=(',', ':')) + '\n'); print(os.path.basename(o.dir.rstrip('/')), f'sings {np.mean(lev > 0.05):.0%} of the time')
main()
