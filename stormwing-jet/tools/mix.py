# The sound of the film: the sounds of the show at their moments, over dark music made here. Used after tools/film.mjs, see there.
import json,glob,random,wave,sys
import numpy as np
F,D,OUT=sys.argv[1:4]; SR=32000; L=int(31*SR); mix=np.zeros(L+SR*3); random.seed(3)
def load(f):
    w=wave.open(f); return np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768
snd={}
for f in sorted(glob.glob(D+'/*.wav')): snd.setdefault(f.split('/')[-1].split('-')[0],[]).append(load(f))
log=max((json.load(open(f)) for f in glob.glob(F+'/log-*.json')),key=len); last=-1; n=0
for t,name,o in sorted(log,key=lambda e:e[0]):
    if name not in snd or t<0 or t>31: continue
    if name in('part','home'):
        if t-last<0.03: continue
        last=t
    a=random.choice(snd[name]); r={'magIn':.8}.get(name,1); a=np.interp(np.arange(0,len(a)-1,r),np.arange(len(a)),a)*((o or {}).get('gain') or 1)*0.75; i=int(t*SR); mix[i:i+len(a)]+=a[:len(mix)-i]; n+=1
# the music: night flight. A saw bass that runs in eighths, wide chords, drums and a lead that climbs; it holds its breath before the drop
hz=lambda m:440*2**((m-69)/12); rng=np.random.default_rng(4); B=60/124; bar=4*B
def put(t,a):
    i=int(t*SR)
    if 0<=i<len(mix): a=a[:len(mix)-i]; mix[i:i+len(a)]+=a
def saw(f,long,cut,g,rise=.004,fall=.05,wide=(-.006,0,.006)):
    k=np.arange(int(long*SR))/SR; e=np.minimum(1,k/rise)*np.minimum(1,(long-k)/fall); y=sum(np.sin(2*np.pi*f*(1+d)*n*k+n*d*900)/n*np.exp(-(f*n/cut)**2) for d in wide for n in range(1,min(28,int(SR/2/f)))); return g*e*y/len(wide)
def kick(): k=np.arange(int(.3*SR))/SR; return .42*np.exp(-k*13)*np.sin(2*np.pi*(47*k+3.2*(1-np.exp(-k*38))))
def snare(): k=np.arange(int(.22*SR))/SR; return .15*np.exp(-k*19)*rng.normal(size=len(k))*.6+.12*np.exp(-k*26)*np.sin(2*np.pi*185*k)
def hat(g): k=np.arange(int(.05*SR))/SR; n=rng.normal(size=len(k)); return g*np.exp(-k*90)*np.diff(n,prepend=0)
CH=[(33,57,60,64),(29,57,60,65),(36,55,60,64),(31,55,59,62)]
LEAD=[(0,76),(1.5,72),(2,74),(3,76),(4,77),(5.5,76),(6,72),(8,79),(9.5,76),(10,74),(11,72),(12,74),(13.5,71),(14,67)]
bars=int(31/bar)+1
for i in range(bars):
    c=CH[i%4]; t=i*bar; quiet=i in(9,) or i==0
    for m in c[1:]: put(t,saw(hz(m),bar*1.02,700+90*min(i,12),.03,.25,.3))
    for q in range(8):
        if i>0: put(t+q*B/2,saw(hz(c[0]+(12 if q%4==3 else 0)),B*.45,420 if quiet else 760,.13,wide=(0,.003)))
    if not quiet and i>1:
        for q in range(4): put(t+q*B,kick())
        for q in(1,3): put(t+q*B,snare())
        for q in range(8): put(t+q*B/2,hat(.05 if q%2 else .025))
    if i>1 and i!=9:
        for q in range(16): put(t+q*B/4,saw(hz(c[1+q%3]+12+(12 if q%8>4 else 0)),B*.22,1900,.022,wide=(0,)))
for s in(2,6,10,14):
    if s*bar<31:
        for b,m in LEAD: put(s*bar+b*B,saw(hz(m),B*1.35,2300,.05,.01,.25)); put(s*bar+b*B+B*.75,saw(hz(m),B*1.1,1300,.016,.01,.25))
wind=rng.normal(size=len(mix)); s=0.; y=np.zeros(len(mix))
for i,v in enumerate(wind): s+=(v-s)*.035; y[i]=s
mix+=.3*y*(.8+.2*np.sin(np.arange(len(mix))/SR*.9)) # the engines, far off
mix=mix[:L]; mix[-int(.6*SR):]*=np.linspace(1,0,int(.6*SR)); mix=np.tanh(mix*1.1)*.85
w=wave.open(OUT,'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes()); print('sounds',n,'peak',abs(mix).max())
