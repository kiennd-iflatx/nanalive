#!/usr/bin/env python3
"""How late or early is the mouth? Against the sound itself, at the clearest beginnings of the voice (after a silence of it).
  python3 lag.py <audio.wav> <score.json> [--video clip.mp4 --t0 179.07 [--box x,y,w,h]]
Without a video: the score's mouth curve. With one: the mouth as it is DRAWN (its inside's dark red, counted in every picture of the clip): so the renderer, the
capture and the mux are measured too. Negative = the mouth is early (wanted: -80 .. -40 ms), positive = late."""
import argparse, json, subprocess, sys
import numpy as np, librosa
from scipy.ndimage import gaussian_filter1d
SR = 22050; HOP = 64  # (3 ms)

def onsets(wav, sc):
    """[(time the voice begins)] at the phrases that start out of a rest: the voice band of the centre, short windows, 20 % of the way up."""
    y, _ = librosa.load(wav, sr=SR, mono=False); m = y.mean(0) if y.ndim > 1 else y; s = (y[0] - y[1]) / 2 if y.ndim > 1 else 0 * m
    f = lambda x: np.abs(librosa.stft(x, n_fft=512, hop_length=HOP, win_length=384)); F = librosa.fft_frequencies(sr=SR, n_fft=512); b = (F > 250) & (F < 3400)
    e = np.sqrt((np.clip(f(m)[b] - 1.2 * f(s)[b], 0, None) ** 2).sum(0)); e = gaussian_filter1d(e, 2.0); t = np.arange(len(e)) * HOP / SR; out = []
    for i, (a, z) in enumerate(sc['phrases']):
        if i and a - sc['phrases'][i - 1][1] < 0.35: continue
        w = (t > a - 0.45) & (t < a + 0.45); lo = np.percentile(e[(t > a - 0.45) & (t < a - 0.1)], 60) if a > 0.5 else 0; hi = e[w].max()
        if hi < 2.2 * lo: continue
        k = np.where(w)[0]; thr = lo + 0.2 * (hi - lo); top = k[np.argmax(e[k])]; j = top
        while j > k[0] and e[j] > thr: j -= 1
        out.append((float(t[j]), float(hi / (lo + 1e-6))))
    out.sort(key=lambda x: -x[1]); return sorted(x[0] for x in out[:24])

def lag(on, tt, o, thr=0.12):
    L = []
    for a in on:
        w = np.where((tt > a - 0.6) & (tt < a + 0.6))[0]
        if len(w) < 5: continue
        j = w[np.argmin(np.abs(tt[w] - (a + 0.22)))]
        if o[j] < thr:
            up = [i for i in w if o[i] >= thr and tt[i] > a - 0.2]
            if not up: continue
            j = up[0]
        while j > w[0] and o[j - 1] >= thr: j -= 1
        if j == w[0]: continue
        L.append(tt[j] - a)
    return np.array(L) * 1000

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('wav'); ap.add_argument('score'); ap.add_argument('--video'); ap.add_argument('--t0', type=float, default=0); ap.add_argument('--box'); a = ap.parse_args()
    sc = json.load(open(a.score)); on = onsets(a.wav, sc)
    if a.video:
        w, h = [int(v) for v in subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', a.video]).decode().strip().split(',')[:2]]
        fps = (lambda q: q[0] / q[1])([float(v) for v in subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', a.video]).decode().strip().strip(',').split('/')])
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.video, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE).stdout; V = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3).astype(int)
        if a.box: x, y, bw, bh = map(int, a.box.split(',')); V = V[:, y:y + bh, x:x + bw]
        red = (V[..., 0] > 85) & (V[..., 1] < 0.48 * V[..., 0]) & (V[..., 2] < 0.62 * V[..., 0]) & (V[..., 2] > 0.25 * V[..., 0]); o = red.reshape(len(V), -1).sum(1).astype(float); o = o / (np.percentile(o, 95) + 1e-9); tt = a.t0 + np.arange(len(V)) / fps; on = [x for x in on if tt[0] + 0.3 < x < tt[-1] - 0.3]
        curve = np.array([ord(c) - 48 for c in sc['mouth']['open']]) / 9; ct = np.arange(len(curve)) / 25; c = np.interp(tt, ct, curve); g = np.arange(tt[0] + 0.5, tt[-1] - 0.5, 0.005); O = np.interp(g, tt, o); best = max(range(-50, 51), key=lambda k: np.corrcoef(O, np.interp(g - k * 0.005, ct, curve))[0, 1]); print(f'drawn mouth against the curve: {best * 5:+.0f} ms (cross-correlation)')
        t3 = np.arange(tt[0], tt[-1], 0.005); L = lag(on, t3, np.interp(t3, tt, o), 0.3)  # (0.3: her small open breath before a phrase is not the word yet)
        # the sound inside the clip against the song itself (what the muxer and the codec did to it)
        ref, _ = librosa.load(a.wav, sr=SR, mono=True, offset=a.t0, duration=12); import tempfile, os; f = tempfile.mktemp('.wav'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.video, '-ac', '1', '-ar', str(SR), f], check=True); got, _ = librosa.load(f, sr=SR, duration=12); os.unlink(f)
        n = min(len(ref), len(got)); x = np.correlate(got[SR * 2:SR * 6], ref[SR * 2 - 2205:SR * 6 + 2205], 'valid') if n > SR * 7 else [0]; print(f'the sound in the clip: {(2205 - int(np.argmax(x))) * 1000 / SR:+.0f} ms against the song')
    else:
        o = np.array([ord(c) - 48 for c in sc['mouth']['open']]) / 9; tt = np.arange(len(o)) / 25; tt2 = np.arange(0, tt[-1], 0.005); L = lag(on, tt2, np.interp(tt2, tt, o))
    print(f'{len(L)} beginnings: median {np.median(L):+.0f} ms, middle half {np.percentile(L, 25):+.0f} .. {np.percentile(L, 75):+.0f} ms' if len(L) else 'no clear beginnings')
