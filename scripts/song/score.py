#!/usr/bin/env python3
"""A song -> score.json: what Nana's performance is written from (scripts/song-add.js calls this).

  python3 score.py <audio.wav> <out.json> [--lyrics lyrics.txt] [--parts '{"v1":[12.3,60.1]}'] [--whisper MODEL_FILE_OR_NAME]

Everything is measured on the sound itself (librosa): the beat and the bars, the energy, the hits, where a voice sings
(the centre channel, its foreground against the repeating backing, 200-3500 Hz, voiced), her breaths, the long notes, a mouth
curve at 25 pictures a second and three parts of 45-60 s cut on phrase borders. A whisper model is used for the lyric lines'
times only when one is already on this machine (never downloaded); a separated voice only when demucs and its model are."""
import argparse, json, os, sys, glob
import numpy as np
import librosa
from scipy.ndimage import median_filter, gaussian_filter1d, maximum_filter1d, minimum_filter1d

SR, HOP, NFFT, FPS = 22050, 512, 2048, 25
r3 = lambda v: round(float(v), 3)


def voice_of(y):
    """The voice's share of the stereo sound: |STFT| of the centre, its non-repeating foreground (librosa's vocal separation), 200-3500 Hz."""
    st = [librosa.stft(c, n_fft=NFFT, hop_length=HOP) for c in (y if y.ndim > 1 else np.stack([y, y]))]
    mid, side = (st[0] + st[1]) / 2, (st[0] - st[1]) / 2
    M, S = np.abs(mid), np.abs(side)
    centre = np.clip(1 - 1.4 * S / (M + 1e-6), 0, 1)
    H = librosa.decompose.hpss(M, kernel_size=(31, 17), margin=1.0)[0]
    if M.shape[1] > 400:
        back = librosa.decompose.nn_filter(H, aggregate=np.median, metric='cosine', width=int(librosa.time_to_frames(2, sr=SR, hop_length=HOP)))
        back = np.minimum(H, back)
        fore = librosa.util.softmask(H - back, 3 * back + 1e-6, power=2)
    else:
        fore = 1.0
    V = H * centre * (0.12 + 0.88 * fore)  # (a chorus sung again repeats too: never taken out altogether)
    f = librosa.fft_frequencies(sr=SR, n_fft=NFFT)
    V[(f < 200) | (f > 3500)] = 0
    return V, f, M


def separated(path):
    """A demucs voice track, only when the package AND a model are already here."""
    try:
        import demucs.separate  # noqa: F401
        if not glob.glob(os.path.expanduser('~/.cache/torch/hub/checkpoints') + '/*.th'): return None
        import tempfile, subprocess
        out = tempfile.mkdtemp(prefix='song-voice-')
        subprocess.run([sys.executable, '-m', 'demucs', '--two-stems', 'vocals', '-o', out, path], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        f = glob.glob(out + '/**/vocals.wav', recursive=True)
        return librosa.load(f[0], sr=SR, mono=True)[0] if f else None
    except Exception:
        return None


def whisper_lines(path, name):
    """([(t0, t1, text)], language) from a whisper model already on this machine, else None (never a download)."""
    have = sorted(glob.glob(os.path.expanduser('~/.cache/whisper') + '/*.pt'), key=os.path.getsize)
    file = name if name and os.path.isfile(name) else next((p for p in have if name and name in os.path.basename(p)), have[-1] if have else None)
    if not file: return None
    try:
        import whisper
        out = whisper.load_model(file).transcribe(path, word_timestamps=False)
        return [(s['start'], s['end'], s['text'].strip()) for s in out['segments'] if s['text'].strip()], out.get('language')
    except Exception as e:
        print('[song] whisper:', e, file=sys.stderr); return None


def runs(mask, t, min_len=0.0, join=0.0):
    out = []; i = 0; n = len(mask)
    while i < n:
        if not mask[i]: i += 1; continue
        j = i
        while j < n and mask[j]: j += 1
        out.append([float(t[i]), float(t[min(j, n - 1)])]); i = j
    joined = []
    for a in out:
        if joined and a[0] - joined[-1][1] < join: joined[-1][1] = a[1]
        else: joined.append(a)
    return [a for a in joined if a[1] - a[0] >= min_len]


def beats_of(mono, M, f):
    env = librosa.onset.onset_strength(y=mono, sr=SR, hop_length=HOP)
    tempo, b = librosa.beat.beat_track(onset_envelope=env, sr=SR, hop_length=HOP, units='time')
    bpm = float(np.atleast_1d(tempo)[0])
    if len(b) < 8:
        bpm = 90.0; b = np.arange(0, len(mono) / SR, 60 / bpm)
    period = float(np.median(np.diff(b)))
    while b[0] - period > 0: b = np.insert(b, 0, b[0] - period)
    while b[-1] + period < len(mono) / SR: b = np.append(b, b[-1] + period)
    b = gaussian_filter1d(b, 1.2, mode='nearest') if len(b) > 12 else b  # (the tracker sits on 23 ms frames: smoothed)
    bpm = 60 * (len(b) - 1) / (b[-1] - b[0])
    # the bar's first beat: where the bass hits and the harmony changes
    low = M[f < 150].sum(0); lowon = np.maximum(0, np.diff(low, prepend=low[0]))
    chroma = librosa.feature.chroma_stft(S=M ** 2, sr=SR)
    fr = np.clip(librosa.time_to_frames(b, sr=SR, hop_length=HOP), 0, M.shape[1] - 1)
    sc = np.zeros(len(b))
    for i, k in enumerate(fr):
        sc[i] += lowon[max(0, k - 2):k + 3].max(initial=0) / (lowon.max() + 1e-9)
        a, c = chroma[:, max(0, k - 16):max(1, k)].mean(1), chroma[:, k:k + 16].mean(1)
        sc[i] += 0.8 * (1 - np.dot(a, c) / (np.linalg.norm(a) * np.linalg.norm(c) + 1e-9))
    phase = int(np.argmax([sc[p::4].mean() for p in range(4)]))
    return bpm, b, b[phase::4], env


LEAD = 0.065  # s: the mouth starts to open this long before the voice (as singers do; the eye forgives early, never late)


def fine_voice(y, f0=250, f1=3400):
    """The voice band of the centre at 3 ms (short windows): where a phrase really begins and ends."""
    m = y.mean(0) if y.ndim > 1 else y; s = (y[0] - y[1]) / 2 if y.ndim > 1 else 0 * m
    g = lambda x: np.abs(librosa.stft(x, n_fft=512, hop_length=64, win_length=384)); F = librosa.fft_frequencies(sr=SR, n_fft=512); b = (F > f0) & (F < f1)
    e = gaussian_filter1d(np.sqrt((np.clip(g(m)[b] - 1.2 * g(s)[b], 0, None) ** 2).sum(0)), 2.0)
    return e, np.arange(len(e)) * 64 / SR


def refine(phrases, e, t):
    """Each phrase's ends moved to where the voice crosses 20 % of the way up (the start) and down (the end), looked for within 0.45 s."""
    out = []
    for i, (a, b) in enumerate(phrases):
        lo_a = max(a - 0.45, phrases[i - 1][1] + 0.02 if i else 0); w = np.where((t > lo_a) & (t < a + 0.45))[0]
        if len(w) > 20 and (i == 0 or a - phrases[i - 1][1] > 0.12):
            base = np.percentile(e[w[: max(8, len(w) // 3)]], 40); top = e[w].max()
            if top > 1.7 * base:
                j = w[np.argmax(e[w])]; thr = base + 0.2 * (top - base)
                while j > w[0] and e[j] > thr: j -= 1
                a = float(t[j])
        hi_b = min(b + 0.4, phrases[i + 1][0] - 0.02 if i + 1 < len(phrases) else t[-1]); w = np.where((t > max(a + 0.3, b - 0.4)) & (t < hi_b))[0]
        if len(w) > 20:
            base = np.percentile(e[w[-max(8, len(w) // 4):]], 40); top = np.percentile(e[w], 92)
            if top > 1.7 * base:
                j = w[-1]; thr = base + 0.25 * (top - base)
                while j > w[0] and e[j] < thr: j -= 1
                b = float(t[j])
        out.append([a, max(b, a + 0.3)])
    return out


def score(path, lyrics=None, parts=None, model=None):
    y, _ = librosa.load(path, sr=SR, mono=False)
    mono = y.mean(0) if y.ndim > 1 else y
    dur = len(mono) / SR
    V, f, M = voice_of(y)
    sep = separated(path)
    if sep is not None: V = np.abs(librosa.stft(sep, n_fft=NFFT, hop_length=HOP))[:, :M.shape[1]]; V[(f < 150) | (f > 4500)] = 0
    T = librosa.frames_to_time(np.arange(M.shape[1]), sr=SR, hop_length=HOP)
    bpm, beats, downs, env = beats_of(mono, M, f)

    # ---- the voice: loudness against its own level and against the band, held through short gaps
    v = np.sqrt((V ** 2).sum(0)); band = np.sqrt((M[(f >= 200) & (f <= 3500)] ** 2).sum(0)) + 1e-6
    vs = gaussian_filter1d(v, 1.5); ref = np.percentile(vs, 92) + 1e-9
    share = gaussian_filter1d(v / band, 8)
    lev = vs / ref
    slow = gaussian_filter1d(lev, 10)
    quiet = band < 0.03 * np.percentile(band, 95)
    on = (slow > 0.2) & (share > 0.12) & ~quiet
    sung = runs(on, T, min_len=0.35, join=0.28)
    voiced = np.zeros(len(T), bool)
    for a, b in sung: voiced |= (T >= a) & (T <= b)
    # phrases: sung stretches between breaths (a gap or a clear dip), up to ~7 s
    dip = minimum_filter1d(gaussian_filter1d(lev, 2.5), 7)
    phrases = []
    for a, b in sung:
        cuts = [a]
        while b - cuts[-1] > 7:
            w = np.where((T > cuts[-1] + 2.0) & (T < min(b - 1.2, cuts[-1] + 7)))[0]
            if not len(w): break
            cuts.append(float(T[w[np.argmin(dip[w])]]))
        cuts.append(b)
        phrases += [[p, q] for p, q in zip(cuts, cuts[1:])]
    merged = []
    for p in phrases:
        if merged and (p[1] - p[0] < 1.0 or merged[-1][1] - merged[-1][0] < 1.0) and p[0] - merged[-1][1] < 0.6 and p[1] - merged[-1][0] < 9: merged[-1][1] = p[1]
        else: merged.append(p[:])
    phrases = refine([p for p in merged if p[1] - p[0] > 0.6], *fine_voice(y))
    breaths = [r3(max(0, p[0] - 0.35)) for i, p in enumerate(phrases) if i == 0 or p[0] - phrases[i - 1][1] > 0.12 or p[1] - p[0] > 2]

    # ---- the mouth: 25 a second. Opening = the voice's loudness against its own local level, shut at the syllables' onsets
    N = int(dur * FPS) + 1; mt = np.arange(N) / FPS
    local = maximum_filter1d(gaussian_filter1d(lev, 3), int(3 * SR / HOP)) + 0.12
    openf = np.clip(lev / local, 0, 1.2)
    von = librosa.onset.onset_strength(S=librosa.power_to_db(V ** 2 + 1e-9, ref=np.max), sr=SR, hop_length=HOP)
    von = von / (np.percentile(von, 98) + 1e-9)
    onset = librosa.util.peak_pick(np.clip(von, 0, 1.5), pre_max=4, post_max=4, pre_avg=8, post_avg=8, delta=0.12, wait=5)
    syll = [float(T[k]) for k in onset if k < len(voiced) and voiced[k]]
    # (in singing the vowel is HELD: the slow level carries the mouth; only a clear consonant, not every syllable, narrows it)
    o = np.interp(mt, T, 0.35 * gaussian_filter1d(openf, 1.5) + 0.65 * gaussian_filter1d(openf, 5)); o = np.clip((o - 0.2) / 0.62, 0, 1) ** 0.8
    last = -9.0
    for s in syll:
        k = von[min(len(von) - 1, int(s * SR / HOP))]
        if k < 0.75 or s - last < 0.32: continue
        last = s; o *= 1 - min(0.6, 0.55 * k) * np.exp(-((mt - (s - 0.03)) / 0.045) ** 2)
    # the phrases carry it: shut outside them; it opens LEAD before the voice and is well open as the voice is there; it closes with the end of the note
    env_, talk = np.zeros(N), np.zeros(N)
    for i, (pa, pb) in enumerate(phrases):
        sm = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1)); first = i == 0 or pa - phrases[i - 1][1] > 0.1
        up = sm((mt - (pa - LEAD - 0.02)) / 0.15) if first else (mt >= pa).astype(float); down = 1 - sm((mt - (pb - 0.0)) / 0.14)
        env_ = np.maximum(env_, up * down); w = (mt > pa - 0.1) & (mt < pa + 0.4)
        if first and w.any(): talk = np.maximum(talk, np.clip(max(0.42, o[w].max() * 0.8), 0, 1) * up * (1 - sm((mt - pa - 0.18) / 0.25)))
    o = np.maximum(o, talk) * env_
    m = gaussian_filter1d(o, 0.65); m *= (env_ > 0.02); m[m < 0.05] = 0  # (smoothed to both sides alike: no delay)
    # the vowel, roughly: where the voice's middle band sits (o: dark, e: a high second formant, a: open)
    P = V ** 2; bd = lambda a, b: gaussian_filter1d(P[(f >= a) & (f < b)].sum(0), 3)
    lo, md, hi = bd(250, 650), bd(650, 1300), bd(1700, 3000)
    q_o, q_e = lo / (md + 1e-9), hi / (md + lo + 1e-9)
    vo, ve = (np.percentile(q_o[voiced], 66), np.percentile(q_e[voiced], 72)) if voiced.any() else (1, 1)
    sh = np.where(q_e > ve, 'e', np.where(q_o > vo, 'o', 'a'))
    out = []; hold = 0
    for i in range(N):  # (a vowel holds at least 6 pictures; one long note is one vowel)
        c = sh[min(len(sh) - 1, int(mt[i] * SR / HOP))]
        if m[i] == 0: out.append('-'); hold = 0; continue
        if out and out[-1] != '-' and hold < 6: out.append(out[-1]); hold += 1; continue
        hold = hold + 1 if out and out[-1] == c else 1
        out.append(str(c))

    # ---- long notes: the pitch stands still and the voice goes on, > 0.8 s
    pf = median_filter(f[np.argmax(V, 0)], 5); logp = 12 * np.log2(np.maximum(pf, 60) / 60)
    still = (np.abs(np.diff(logp, prepend=logp[0])) < 0.9) & voiced & (lev > 0.25)
    longs = [[r3(a), r3(b)] for a, b in runs(still, T, min_len=0.8, join=0.09)
             if not any(a + 0.15 < s < b - 0.25 and von[min(len(von) - 1, int(s * SR / HOP))] > 0.8 for s in syll)]

    for a, b in longs:
        i, j = int(a * FPS), min(N, int(b * FPS)); w = [c for c in out[i:j] if c != '-']
        if w: c = max('aeo', key=w.count); out[i:j] = [c if x != '-' else x for x in out[i:j]]
    # the melody's height, 5 a second (0 low … 9 high in her own range; '-' silent): her chin and her reach follow it
    pv = gaussian_filter1d(np.where(voiced, logp, np.median(logp[voiced]) if voiced.any() else 0), 9)
    pl, ph = (np.percentile(pv[voiced], [8, 92]) if voiced.any() else (0, 1))
    pitch = ''.join(str(int(round(9 * np.clip((np.interp(k / 5, T, pv) - pl) / (ph - pl + 1e-6), 0, 1)))) if voiced[min(len(voiced) - 1, int(k / 5 * SR / HOP))] else '-' for k in range(int(dur * 5) + 1))

    # ---- energy (2 a second), hits
    rms = librosa.feature.rms(S=M, frame_length=NFFT)[0]; db = gaussian_filter1d(librosa.amplitude_to_db(rms + 1e-6), 20)
    lo_, hi_ = np.percentile(db[db > db.max() - 45], [8, 97]); e = np.clip((db - lo_) / (hi_ - lo_ + 1e-6), 0, 1)
    energy = [r3(np.interp(k / 2, T, e)) for k in range(int(dur * 2) + 1)]
    ne = env / (np.percentile(env, 99) + 1e-9); fb = librosa.time_to_frames(beats, sr=SR, hop_length=HOP)
    top_ = [ne[max(0, k - 2):k + 3].max(initial=0) for k in fb]; hits = []
    for i, w in enumerate(top_):
        if w > 0.55 and w > np.median(top_[max(0, i - 8):i + 9]) * 1.35: hits.append([r3(beats[i]), r3(min(1, w))])

    # ---- sections: borders where the sound changes (on bars), named by voice and energy
    bf = np.unique(np.clip(librosa.time_to_frames(downs, sr=SR, hop_length=HOP), 1, M.shape[1] - 1))
    X = np.vstack([librosa.util.normalize(librosa.feature.chroma_cens(y=mono, sr=SR, hop_length=HOP), axis=0)[:, :M.shape[1]],
                   0.35 * librosa.util.normalize(librosa.feature.mfcc(S=librosa.power_to_db(librosa.feature.melspectrogram(S=M ** 2, sr=SR)), n_mfcc=13), axis=1)])
    Xb = librosa.util.sync(X, bf, aggregate=np.median)
    k = min(int(np.clip(round(dur / 22), 3, 12)), Xb.shape[1] - 1)
    bb = librosa.segment.agglomerative(Xb, k) if k >= 2 else []
    bt = sorted({0.0, r3(dur), *[r3(T[bf[i - 1]]) for i in bb if 0 < i <= len(bf)]})
    keep = [0.0]
    for x in bt[1:-1]:
        if x - keep[-1] > 6 and dur - x > 6: keep.append(x)
    bt = keep + [r3(dur)]
    emean = lambda a, b: float(e[(T >= a) & (T < b)].mean()) if b > a else 0.0
    vmean = lambda a, b: float(voiced[(T >= a) & (T < b)].mean()) if b > a else 0.0
    es = [emean(a, b) for a, b in zip(bt, bt[1:])]; top = max(es); secs = []
    for i, (a, b) in enumerate(zip(bt, bt[1:])):
        vo_ = vmean(a, b)
        kind = ('intro' if i == 0 else 'outro' if i == len(es) - 1 else 'break') if vo_ < 0.25 else 'chorus' if es[i] > top - 0.16 else 'verse'
        secs.append({'t0': r3(a), 't1': r3(b), 'kind': kind, 'energy': r3(es[i]), 'voice': r3(vo_)})
    P3 = pick_parts(phrases, downs, beats, emean, vmean, dur, parts or {})

    # ---- the lines: a whisper model here, else the lyrics spread over the sung phrases
    lines = []; how = 'none'; lang = None
    w = whisper_lines(path, model)
    text = [l.strip() for l in open(lyrics, encoding='utf8')] if lyrics else []
    text = [l for l in text if l and not (l[0] in '[(' and l[-1] in '])')]
    if w:
        segs, lang = w; how = 'whisper'
        lines = align(text, segs) if text else [{'t0': r3(a), 't1': r3(b), 'text': t} for a, b, t in segs]
    elif text and phrases:
        how = 'spread'; lines = spread(text, phrases)
    return {
        'v': 1, 'dur': r3(dur), 'bpm': round(bpm, 2), 'beats': [r3(b) for b in beats], 'downbeats': [r3(b) for b in downs],
        'sections': secs, 'parts': P3, 'energy': {'fps': 2, 'v': energy}, 'accents': hits, 'long': longs, 'pitch': {'fps': 5, 'v': pitch}, 'breaths': breaths,
        'phrases': [[r3(a), r3(b)] for a, b in phrases], 'lines': lines, 'linesFrom': how, 'voiceFrom': 'demucs' if sep is not None else 'centre', **({'langHeard': lang} if lang else {}),
        'mouth': {'fps': FPS, 'open': ''.join(chr(48 + int(round(x * 9))) for x in np.clip(m, 0, 1)), 'shape': ''.join(out)},
    }


def pick_parts(phrases, downs, beats, emean, vmean, dur, given, lo=45.0, hi=60.0):
    """Three shows of 45-60 s: each starts 0.4 s before a sung phrase (the hook: she sings at once) and ends after a phrase's end,
    on a bar. The chorus: the most alive window; the verses: the best others in the song's order, as little overlap as can be."""
    cand = []
    for i in range(len(phrases)):
        if i and phrases[i][0] - phrases[i - 1][1] <= 0.15: continue
        s0 = phrases[i][0]; start = max(0.0, s0 - 0.4)  # (she sings from the first pictures: a clip of it starts at once)
        for j in range(i, len(phrases)):
            e1 = phrases[j][1]; nxt = phrases[j + 1][0] if j + 1 < len(phrases) else dur
            if nxt - e1 < 0.15: continue
            d = [b for b in downs if e1 + 0.2 <= b <= e1 + 3.2]
            stop = min((d[0] if d else e1 + 1.2) + 0.9, max(e1 + 0.5, nxt - 0.02), dur)
            if stop - start > hi: break
            if stop - start >= lo: cand.append((start, stop, emean(start, stop), vmean(start, stop), min(nxt - e1, 3) / 3 + 1.8 * min(0.75, vmean(start, start + 6))))
    if not cand:  # (short, or without a clear voice: three equal windows)
        L = min(hi - 5, max(min(dur, lo), dur / 3)); st = [min(k * dur / 3, max(0, dur - L)) for k in range(3)]
        out = {n: [s, min(dur, s + L)] for n, s in zip(('v1', 'v2', 'chorus'), st)}
    else:
        over = lambda a, b: max(0, min(a[1], b[1]) - max(a[0], b[0])) / min(a[1] - a[0], b[1] - b[0])
        c = max(cand, key=lambda x: 1.6 * x[2] + 0.5 * x[3] + 0.25 * x[4])
        # (the two verses chosen together: the first good one alone may leave no room for the other)
        worth = lambda x: 0.7 * x[3] + 0.4 * x[4] + 0.3 * x[2] - 3.2 * over(x, c); C = sorted(cand, key=worth, reverse=True); C = C[:60] + C[60::max(1, len(C) // 160)]
        W = [worth(x) for x in C]; taken = [c, C[0], C[0]]; best = -1e9
        for i in range(len(C)):
            for j in range(i + 1, len(C)):
                q = W[i] + W[j] - 3.2 * over(C[i], C[j])
                if q > best: best = q; taken = [c, C[i], C[j]]
        v = sorted(taken[1:], key=lambda x: x[0]); out = {'v1': v[0][:2], 'v2': v[1][:2], 'chorus': c[:2]}
    for n, r in given.items():
        if n in out and isinstance(r, list) and len(r) == 2 and r[1] > r[0]: out[n] = r
    return {n: {'t0': r3(a), 't1': r3(b), 'fadeIn': 0.35 if a > 0.4 else 0.05, 'fadeOut': 1.4, 'energy': r3(emean(a, b)), 'voice': r3(vmean(a, b))} for n, (a, b) in out.items()}


def spread(text, phrases):
    """The lines over the phrases in order: each takes a share of the sung time by its length, its start pulled to a phrase's start near it."""
    total = sum(b - a for a, b in phrases); weight = [max(6, len(t)) for t in text]; W = sum(weight)
    def at(s):  # sung seconds -> song time
        for a, b in phrases:
            if s <= b - a + 1e-6: return a + s
            s -= b - a
        return phrases[-1][1]
    pos = 0.0; out = []; starts = [p[0] for p in phrases]
    for t, w in zip(text, weight):
        a = at(pos); near = min(starts, key=lambda q: abs(q - a))
        if abs(near - a) < 1.4: a = near
        pos += total * w / W; out.append([a, at(pos), t])
    for i in range(len(out) - 1):
        if out[i + 1][0] > out[i][0] + 0.6: out[i][1] = min(out[i][1], out[i + 1][0] - 0.02)
    return [{'t0': r3(a), 't1': r3(max(b, a + 0.6)), 'text': t} for a, b, t in out]


def align(text, segs):
    """The owner's lines at the times whisper heard them (matched in order by common words)."""
    import re, difflib
    norm = lambda s: re.sub(r'[^\w ]', '', s.lower())
    words = [(w, a + (b - a) * i / max(1, len(t.split()))) for a, b, t in segs for i, w in enumerate(norm(t).split())]
    mine = [(w, i) for i, t in enumerate(text) for w in norm(t).split()]; hit = {}
    for a, b, n in difflib.SequenceMatcher(None, [w for w, _ in mine], [w for w, _ in words], autojunk=False).get_matching_blocks():
        for k in range(n): hit.setdefault(mine[a + k][1], []).append(words[b + k][1])
    return [{'t0': r3(min(hit[i])), 't1': r3(max(hit[i]) + 0.6), 'text': t} for i, t in enumerate(text) if i in hit]


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('audio'); ap.add_argument('out'); ap.add_argument('--lyrics'); ap.add_argument('--parts'); ap.add_argument('--whisper')
    a = ap.parse_args()
    s = score(a.audio, a.lyrics, json.loads(a.parts) if a.parts else None, a.whisper)
    json.dump(s, open(a.out, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'dur': s['dur'], 'bpm': s['bpm'], 'parts': s['parts'], 'sections': len(s['sections']), 'phrases': len(s['phrases']), 'lines': len(s['lines']), 'linesFrom': s['linesFrom'], 'voiceFrom': s['voiceFrom']}))
