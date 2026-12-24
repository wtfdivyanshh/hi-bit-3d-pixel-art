# The sound of the film: the sounds of the show at their moments, and Jingle Bells (1857, public domain) on a music box. Used after tools/film.mjs, see there.
import json,glob,random,wave,sys
import numpy as np
F,D,OUT=sys.argv[1:4]; SR=32000; L=int(29*SR); mix=np.zeros(L+SR*3); random.seed(3)
def load(f):
    w=wave.open(f); return np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768
snd={}
for f in sorted(glob.glob(D+'/*.wav')): snd.setdefault(f.split('/')[-1].split('-')[0],[]).append(load(f))
log=max((json.load(open(f)) for f in glob.glob(F+'/log-*.json')),key=len); last=-1; n=0
for t,name,o in sorted(log,key=lambda e:e[0]):
    if name not in snd or t<0 or t>29: continue
    if name in('part','home'):
        if t-last<0.03: continue
        last=t
    a=random.choice(snd[name])*((o or {}).get('gain') or 1)*0.75; i=int(t*SR); mix[i:i+len(a)]+=a[:len(mix)-i]; n+=1
# Jingle Bells (J. Pierpont, 1857, public domain) on a music box; starts when it dresses up
mel="E4 1 E4 1 E4 2 E4 1 E4 1 E4 2 E4 1 G4 1 C4 1.5 D4 .5 E4 4 F4 1 F4 1 F4 1.5 F4 .5 F4 1 E4 1 E4 1 E4 .5 E4 .5 E4 1 D4 1 D4 1 E4 1 D4 2 G4 2 E4 1 E4 1 E4 2 E4 1 E4 1 E4 2 E4 1 G4 1 C4 1.5 D4 .5 E4 4 F4 1 F4 1 F4 1.5 F4 .5 F4 1 E4 1 E4 1 E4 .5 E4 .5 G4 1 G4 1 F4 1 D4 1 C4 4".split()
base={'C':60,'D':62,'E':64,'F':65,'G':67}; beat=26.6/64; t0=1.9; t=t0
def box(m,long,g):
    k=np.arange(int(long*SR))/SR; f=440*2**((m-69)/12); return g*np.exp(-k*3.2)*(np.sin(2*np.pi*f*k)+.35*np.exp(-k*5)*np.sin(2*np.pi*f*3.0*k)+.18*np.exp(-k*12)*np.sin(2*np.pi*f*5.4*k))*np.minimum(1,k*400)
def put(t,a):
    i=int(t*SR)
    if i<len(mix): a=a[:len(mix)-i]; mix[i:i+len(a)]+=a
for p,d in zip(mel[::2],mel[1::2]):
    put(t,box(base[p[0]]+12,1.6,.085)); t+=float(d)*beat
chords=[48]*4+[53,48,50,55]+[48]*4+[53,48,55,48]
for i,c in enumerate(chords):
    for q in range(4): put(t0+(i*4+q)*beat,box(c+(0 if q%2==0 else 7)+12,1.0,.035))
rng=np.random.default_rng(1); k=np.arange(int(.12*SR))/SR
for q in range(128):  # sleigh bells
    put(t0+q*beat/2,(rng.standard_normal(len(k))*.25+sum(np.sin(2*np.pi*f*k) for f in(5210,6470,7830,9120)))*np.exp(-k*42)*(.012 if q%2 else .022))
mix=mix[:L]; mix[-int(.6*SR):]*=np.linspace(1,0,int(.6*SR)); mix=np.tanh(mix*1.25)*.85
w=wave.open(OUT,'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes()); print('sounds',n,'melody ends',round(t,1),'peak',abs(mix).max())
