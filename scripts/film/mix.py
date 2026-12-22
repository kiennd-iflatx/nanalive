import sys,os,json,numpy as np,scipy.io.wavfile as W,scipy.signal as S,scipy.ndimage as ND,subprocess,re
from fractions import Fraction
name=sys.argv[1]; W0,SFX=sys.argv[2],sys.argv[3]; A=json.load(open(f'{W0}/{name}-audio.json')); a,dur=A['a'],A['d']; R=48000; N=int(dur*R); rng=np.random.default_rng(3)
def load(f):
    r,x=W.read(f); x=x.astype(np.float64)/32768; return x if x.ndim==2 else np.stack([x,x],1)
def rs(x,k): # play k times faster (k>1 higher pitch): band-limited polyphase resample (no aliasing), highs above ~14 kHz rolled off when sped up
    fr=Fraction(float(k)).limit_denominator(48); y=S.resample_poly(x,fr.denominator,fr.numerator,axis=0,window=('kaiser',8.0))
    if k>1.05: y=S.sosfilt(S.butter(2,14000/(R/2),output='sos'),y,axis=0)
    return y
def bp(x,lo,hi): return S.sosfilt(S.butter(2,[lo/(R/2),hi/(R/2)],'band',output='sos'),x)
def lp(x,f): return S.sosfilt(S.butter(2,f/(R/2),output='sos'),x)
def verb(x,sec=1.2,wet=.35):
    n=int(sec*R); ir=lp(rng.standard_normal(n)*np.exp(-np.arange(n)/R*5.5/sec),3500); ir/=np.sqrt((ir**2).sum()); y=S.fftconvolve(x,ir); y[:len(x)]=y[:len(x)]*wet+x; y[len(x):]*=wet; return y
def limit(x,thr=.89,look=.006): # soft look-ahead limiter: the gain dips smoothly before a peak (no clipping, no tanh buzz)
    pk=np.abs(x).max(1); g=np.minimum(1,thr/np.maximum(pk,1e-9)); k=int(look*R)|1; g=ND.minimum_filter1d(g,k*2+1); g=np.convolve(g,np.hanning(k*2+1)/np.hanning(k*2+1).sum(),'same'); return x*np.minimum(g,np.minimum(1,thr/np.maximum(pk,1e-9)))[:,None]
def T(d): return np.arange(int(d*R))/R
def sweep(f0,f1,d,p=1.): t=T(d); f=f0*(f1/f0)**((t/d)**p); return np.sin(2*np.pi*np.cumsum(f)/R)
def synth_code(n): # OLD code-made sounds (buzzy): only a fallback when the recorded file is missing
    if n=='BOOM':
        t=T(1.4); x=np.tanh(3*sweep(120,30,1.4,.4)*np.exp(-t*3.2))*.8+lp(rng.standard_normal(len(t)),1800)*np.exp(-t*9)*.7+bp(rng.standard_normal(len(t)),60,400)*np.exp(-t*3)*.9; return verb(np.tanh(x*1.3),1.6,.4)
    if n=='DUN':
        t=T(1.1); x=np.tanh(4*sweep(105,46,1.1,.25)*np.exp(-t*4.2))+lp(rng.standard_normal(len(t)),700)*np.exp(-t*40)*1.2; return verb(x*.9,1.7,.5)
    if n=='INHALE':
        d=.8; t=T(d); f=170*(1+.55*(t/d)**1.5)*(1+.02*np.sin(2*np.pi*13*t)); saw=2*((np.cumsum(f)/R)%1)-1; v=bp(saw,650,1000)+.7*bp(saw,1100,1500)+.25*bp(saw,2300,2900); br=bp(rng.standard_normal(len(t)),1500,6000)*.35; e=np.clip(t/.12,0,1)*np.clip((d-t)/.06,0,1); return (v*1.5+br*(t/d))*e*(.45+.55*t/d)
    if n=='WIND':
        d=1.5; t=T(d); return bp(rng.standard_normal(len(t)),300,1100)*(.6+.4*np.sin(2*np.pi*1.7*t))*np.clip(t/.1,0,1)*np.clip((d-t)/.3,0,1)*1.2
    if n=='FALL':
        d=.45; t=T(d); return sweep(1900,620,d,1.2)*np.clip(t/.05,0,1)*np.clip((d-t)/.03,0,1)*(.4+.6*t/d)*.6
    if n=='CRICKET':
        d=1.4; t=T(d); return np.sin(2*np.pi*4300*t)*(np.sin(2*np.pi*28*t)>0)*((t%.7)<.28)*.5
    if n=='SCRATCH':
        d=.26; t=T(d); f=np.abs(np.sin(2*np.pi*4.2*t))*2600+300; saw=2*((np.cumsum(f)/R)%1)-1; return (bp(saw,500,5000)*.7+bp(rng.standard_normal(len(t)),800,6000)*.6)*np.clip((d-t)/.03,0,1)
    if n.startswith('TORNADO'):
        d=float(n[7:]); t=T(d); x=bp(rng.standard_normal(len(t)),180,900)*(.55+.45*np.sin(2*np.pi*3*t))+.5*bp(rng.standard_normal(len(t)),900,3000)*(.5+.5*np.sin(2*np.pi*3*t+1.5))+.6*lp(rng.standard_normal(len(t)),140); return x*np.clip((d-t)/.08,0,1)*np.clip(t/.01,0,1)
    if n=='THUNDER':
        d=3.2; t=T(d); w=rng.standard_normal(len(t)); cr=bp(w,700,6000)*(np.exp(-t*16)+.55*np.exp(-np.clip(t-.09,0,9)*20)*(t>.09)+.35*np.exp(-np.clip(t-.21,0,9)*14)*(t>.21)); rm=lp(rng.standard_normal(len(t)),150)*np.exp(-t*1.25)*(1+.6*np.sin(2*np.pi*2.7*t)+.4*np.sin(2*np.pi*4.3*t+1))*7; sb=np.sin(2*np.pi*np.cumsum(70*np.exp(-t*1.5)+28)/R)*np.exp(-t*2.6)*1.2; return verb(np.tanh((cr*2+rm+sb)*1.2),1.8,.35)
    if n=='RUMBLE':
        d=3.; t=T(d); return lp(rng.standard_normal(len(t)),130)*np.clip(t/.25,0,1)*np.exp(-t*1.1)*(1+.6*np.sin(2*np.pi*2.3*t))
    if n.startswith('RAIN'):
        d=float(n[4:]); t=T(d); x=bp(rng.standard_normal(len(t)),900,7000)*.35+bp(rng.standard_normal(len(t)),200,900)*.25
        for _ in range(int(d*26)):
            o=rng.integers(0,len(t)-2400); q=np.arange(2400)/R; x[o:o+2400]+=np.sin(2*np.pi*rng.uniform(900,2600)*q)*np.exp(-q*140)*rng.uniform(.1,.55)
        return x*np.clip(t/.03,0,1)*np.clip((d-t)/.05,0,1)
    if n.startswith('PURR'):
        d=float(n[4:]); t=T(d); return lp(rng.standard_normal(len(t)),420)*(.25+.75*(np.sin(2*np.pi*24*t)>0))*(.55+.45*np.sin(2*np.pi*.6*t))*np.clip(t/.3,0,1)*np.clip((d-t)/.3,0,1)
    if n=='PFFT':
        d=.75; t=T(d); f=118-30*(t/d)+14*np.sin(2*np.pi*9*t); s=2*((np.cumsum(f)/R)%1)-1; return bp(s,150,1500)*(.5+.5*np.sign(np.sin(2*np.pi*31*t)))*np.clip(t/.02,0,1)*np.clip((d-t)/.12,0,1)+.12*bp(rng.standard_normal(len(t)),800,3000)*np.clip((d-t)/.2,0,1)
    if n=='SCREAM':
        d=1.5; t=T(d); f=(760+260*np.sin(np.clip(t/.5,0,1)*1.57)-120*(t/d))*(1+.035*np.sin(2*np.pi*8.5*t)); s=2*((np.cumsum(f)/R)%1)-1; x=bp(s,850,1500)*1.2+bp(s,2200,3400)*.6+bp(s,500,1000)*.5+.06*bp(rng.standard_normal(len(t)),2000,7000); return x*np.clip(t/.02,0,1)*np.clip((d-t)/.25,0,1)
    if n.startswith('GALLOP'):
        d=float(n[6:]); t=T(d); x=np.zeros(len(t)); k=0; q=np.arange(3000)/R
        while k*.075+.08<d:
            if k%4!=3: o=int(k*.075*R); x[o:o+3000]+=(np.sin(2*np.pi*(95+20*(k%3))*q)*np.exp(-q*55)+.4*bp(rng.standard_normal(3000),400,2500)*np.exp(-q*90))*(.7+.3*(k%2))
            k+=1
        return x
    if n=='SCREECH':
        d=.6; t=T(d); f=1750-500*(t/d)+60*np.sin(2*np.pi*37*t); s=np.sign(np.sin(2*np.pi*np.cumsum(f)/R)); return (bp(s,1000,4500)*.6+bp(rng.standard_normal(len(t)),900,5000)*.6)*np.clip(t/.01,0,1)*np.clip((d-t)/.15,0,1)
    if n=='TICK2':
        t=T(.06); return np.sin(2*np.pi*2100*t)*np.exp(-t*120)
    return None

# the old UPPER names (+ length suffix) -> recorded files (ElevenLabs, scripts/film/sfx-make.mjs); cut or loop to the old length, 30 ms fades
DEFLEN={'WIND':1.5,'CRICKET':1.4,'THUNDER':3.2,'RUMBLE':3.,'BOOM':1.4,'DUN':1.1,'INHALE':.8,'FALL':.45,'SCRATCH':.26,'PFFT':.75,'SCREAM':1.5,'SCREECH':.6,'TICK2':.06}
_mc=re.compile(r'^([A-Z]+[A-Z2]?)([0-9.]*)$')
def fit(x,d,fade=None):
    fade=fade or min(.03,d*.15)
    n=int(d*R)
    if len(x)<n: # loop with a short crossfade
        cf=min(int(.08*R),len(x)//3); y=x.copy()
        while len(y)<n+cf: w=np.linspace(0,1,cf); y=np.concatenate([y[:-cf],y[-cf:]*(1-w)+x[:cf]*w,x[cf:]])
        x=y
    x=x[:n].copy(); f=min(int(fade*R),n//2); x[:f]*=np.linspace(0,1,f); x[-f:]*=np.linspace(1,0,f); return x
def synth(n):
    if n in('RISER','HUSH'): return np.zeros(10)
    m=_mc.match(n)
    if m and m.group(1).isupper() and os.path.exists(f'{SFX}/{m.group(1).lower()}.wav'):
        base,suf=m.group(1),m.group(2); x=load(f'{SFX}/{base.lower()}.wav')[:,0]
        d=float(suf) if suf and suf!='.' else DEFLEN.get(base)
        return fit(x,d) if d else x
    if n.isupper() or (m and m.group(1)):
        y=synth_code(n)
        if y is not None: print(f'WARNING: no recorded file for {n}: using the old code synth (buzzy)',file=sys.stderr); return y
    return load(f'{SFX}/{n}.wav')[:,0]
mix=np.zeros((N+R*3,2)); mus=np.zeros_like(mix)
for m in a['music']:
    x=load(f"{W0}/mus-{m['file']}.wav")[int(m['from']*R):]; n=int((m['t1']-m['t0'])*R); y=x[:n].copy(); st=m.get('stop',0)
    if st: # the record is stopped: slower and slower
        k=int(st*R); sp=np.linspace(1,0,k)**.8; pos=(n-k)+np.cumsum(sp); i=pos.astype(int); y[n-k:n]=x[i]*(np.linspace(1,.6,k)[:,None])
    f=int(.02*R); y[:f]*=np.linspace(0,1,f)[:,None]; y[-f:]*=np.linspace(1,0,f)[:,None]; o=int(m['t0']*R); mus[o:o+n]+=y*m['gain']
for e in a['fx']:
    t,n,g=e[:3]; k=e[3] if len(e)>3 else 1; pan=e[4] if len(e)>4 else 0; x=synth(n)
    if g==0: continue
    x=x/ (np.abs(x).max()+1e-9)*.55; x=np.stack([x,x],1)
    if k!=1: x=rs(x,k)
    x=x*g*np.array([1-max(0,pan),1+min(0,pan)]); o=int(t*R); x=x[:len(mix)-o]; mix[o:o+len(x)]+=x
# the music steps aside under a loud effect
env=S.lfilter([1],[1,-np.exp(-1/(R*.12))],np.abs(mix).max(1))*(1-np.exp(-1/(R*.12))); duck=1/(1+4*np.clip(env*3-.15,0,1)); out=(mus*duck[:,None]+mix)[:N]; f=int(.012*R); out[-f:]*=np.linspace(1,0,f)[:,None]
out=limit(out*1.07); W.write(f'{W0}/{name}.wav',R,(out*32767).astype(np.int16))
