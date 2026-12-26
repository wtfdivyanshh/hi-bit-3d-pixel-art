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
# the music: a low drone in D minor that opens slowly, a heartbeat under it, and a few bells high above
def tone(f,long,g,rise,fall,parts=(1,.5,.33,.2)):
    k=np.arange(int(long*SR))/SR; e=np.minimum(1,k/rise)*np.minimum(1,(long-k)/fall); return g*e*sum(a*np.sin(2*np.pi*f*(n+1)*k*(1+.0008*n)+.6*np.sin(2*np.pi*.13*k+n)) for n,a in enumerate(parts))
def put(t,a):
    i=int(t*SR)
    if i<len(mix): a=a[:len(mix)-i]; mix[i:i+len(a)]+=a
hz=lambda m:440*2**((m-69)/12)
for i,c in enumerate([(38,45,53),(34,41,53),(36,43,52),(38,45,57),(34,41,50),(33,40,49),(38,45,53),(38,45,50)]):
    for n in c: put(i*4,tone(hz(n),4.6,.045 if n<40 else .026,1.0,1.1))
for q in range(40):
    k=np.arange(int(.32*SR))/SR
    for d,g in((0,.2),(.17,.12)): put(1.2+q*.8+d,g*np.exp(-k*17)*np.sin(2*np.pi*(46+34*np.exp(-k*30))*k))
# plucked strings in an old Japanese scale (D, Eb, G, A, Bb)
def pluck(f,long=2.6):
    n=int(SR/f); b=random_noise(n); out=np.zeros(int(long*SR))
    for i in range(len(out)): out[i]=b[i%n]; b[i%n]=.4985*(b[i%n]+b[(i+1)%n])
    return out*np.linspace(1,0,len(out))
def random_noise(n): return np.random.default_rng(n).uniform(-1,1,n)
for t,m in [(1.2,74),(1.6,75),(2.0,79),(3.6,81),(4.4,82),(4.8,81),(5.2,79),(6.8,74),(7.6,70),(8.4,69),(9.2,74),(10.0,75),(10.8,79),(11.6,75),(12.4,74),(13.2,69),(16.4,86),(16.8,82),(17.2,81),(18.0,79),(19.6,75),(20.4,74),(21.2,81),(22.8,74),(23.2,75),(24.0,79),(24.4,81),(25.2,82),(25.6,86),(26.4,81),(27.2,79),(28.0,75),(28.8,74)]: put(t,.12*pluck(hz(m-12))); put(t+.01,.05*pluck(hz(m)))
mix=mix[:L]; mix[-int(.6*SR):]*=np.linspace(1,0,int(.6*SR)); mix=np.tanh(mix*1.25)*.85
w=wave.open(OUT,'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes()); print('sounds',n,'peak',abs(mix).max())
