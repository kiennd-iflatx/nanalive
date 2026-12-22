#!/usr/bin/env python3
"""sound-check.py <wav|mp4|folder> [...]: per-file sound report + flags (owner 22/12: sounds must not be harsh / "rẹt rẹt").
Columns: peak dBFS, clipped samples, true peak dBTP (4x oversampled), LUFS, harsh = share of energy 2-8 kHz, flat = spectral flatness in 2-8 kHz
(noise-like buzz is flat, 0..1), hf = share of energy above 8 kHz, DC, lead/tail silence (ms). Flags use the THRESH below (calibrated on the 50
ElevenLabs files = good reference: none of them flagged except by silence; the old code-made ones: RAIN, SCRATCH, CRICKET, TICK2 flagged). Exit code 1 when anything is flagged."""
import sys,os,subprocess,tempfile,glob,re,numpy as np,scipy.io.wavfile as W,scipy.signal as S
from concurrent.futures import ThreadPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.abspath(os.path.join(HERE,'..','..'))
FF=sorted(glob.glob(f'{ROOT}/bin/ffmpeg-n8.1/*/bin/ffmpeg'))[0]
THRESH=dict(clip=0, tp=-0.5, harsh=.60, flat=.50, hf=.40, rough=.04, crest=5, dc=.01)  # see calibration in docs/QUAY-PHIM.md
def load(f):
    if f.lower().endswith('.wav'):
        try: r,x=W.read(f); x=x.astype(np.float64)/(32768 if x.dtype==np.int16 else 1); return r,(x.mean(1) if x.ndim==2 else x)
        except Exception: pass
    t=tempfile.mktemp(suffix='.wav'); subprocess.run([FF,'-v','error','-y','-i',f,'-vn','-ac','1','-ar','48000','-c:a','pcm_s16le',t],check=True)
    r,x=W.read(t); os.unlink(t); return r,x.astype(np.float64)/32768
def lufs(f):
    o=subprocess.run([FF,'-hide_banner','-i',f,'-vn','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    m=re.findall(r'^\s+I:\s+(-?[\d.]+) LUFS',o,re.M); return float(m[-1]) if m else float('nan')
def db(v): return 20*np.log10(max(v,1e-9))
def analyse(f):
    r,x=load(f); pk=np.abs(x).max(); clip=int((np.abs(x)>=.999).sum()); tp=db(np.abs(S.resample_poly(x,4,1)).max()) if len(x)<r*40 else db(pk)
    fq,P=S.welch(x,r,nperseg=min(4096,len(x))); tot=P.sum()+1e-20; b=(fq>=2000)&(fq<=8000); harsh=P[b].sum()/tot; hf=P[fq>8000].sum()/tot
    flat=float(np.exp(np.mean(np.log(P[b]+1e-20)))/(P[b].mean()+1e-20))
    sos=S.butter(4,[2000/(r/2),min(8000,r/2-1)/(r/2)],'band',output='sos'); e=np.abs(S.hilbert(S.sosfilt(sos,x))) if len(x)<r*40 else np.abs(S.sosfilt(sos,x))
    ef=np.abs(np.fft.rfft(e-e.mean()))**2; ff=np.fft.rfftfreq(len(e),1/r); rough=float(ef[(ff>=30)&(ff<=150)].sum()/(ef[(ff>=1)].sum()+1e-20))*float(e.mean()/(np.abs(x).max()+1e-9))
    rms=np.sqrt(np.mean(x**2)); crest=db(pk)-db(rms)
    th=10**(-50/20); idx=np.where(np.abs(x)>th)[0]; lead=idx[0]/r*1000 if len(idx) else 0; tail=(len(x)-1-idx[-1])/r*1000 if len(idx) else 0
    return dict(file=os.path.basename(f),peak=db(pk),clip=clip,tp=tp,lufs=lufs(f),harsh=harsh,flat=flat,hf=hf,dc=abs(float(x.mean())),rough=rough,crest=crest,lead=lead,tail=tail,dur=len(x)/r)
def flags(a,film):
    t=THRESH; o=[]
    if a['clip']>t['clip']: o.append('CLIP')
    if a['tp']>t['tp']: o.append('TP>%.1f'%t['tp'])
    if a['harsh']>t['harsh'] and a['flat']>t['flat']: o.append('HARSH')
    if a['hf']>t['hf']: o.append('HF')
    if a['rough']>t['rough']: o.append('ROUGH')
    if a['crest']<t['crest']: o.append('SQUASHED')
    if a['dc']>t['dc']: o.append('DC')
    if not film and (a['lead']>150 or a['tail']>250): o.append('SILENCE')
    return o
def main():
    args=[a for a in sys.argv[1:] if not a.startswith('--')]; files=[]
    for a in args: files+=sorted(glob.glob(a+'/*.wav')) if os.path.isdir(a) else [a]
    film=any(not f.lower().endswith('.wav') for f in files)or len(files)<4
    with ThreadPoolExecutor(8) as ex: res=list(ex.map(analyse,files))
    print(f"{'file':32} {'peak':>6} {'clip':>5} {'tp':>6} {'LUFS':>6} {'harsh':>6} {'flat':>5} {'hf':>5} {'rough':>6} {'crest':>5} {'dc':>6} {'lead':>5} {'tail':>5}  flags")
    n=0
    for a in res:
        fl=flags(a,film); n+=bool(fl)
        print(f"{a['file'][:32]:32} {a['peak']:6.1f} {a['clip']:5d} {a['tp']:6.1f} {a['lufs']:6.1f} {a['harsh']:6.2f} {a['flat']:5.2f} {a['hf']:5.2f} {a['rough']:6.3f} {a['crest']:5.1f} {a['dc']:6.3f} {a['lead']:5.0f} {a['tail']:5.0f}  {' '.join(fl)}")
    print(f'{n} flagged of {len(res)}'); sys.exit(1 if n else 0)
main()
