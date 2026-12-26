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
    a=random.choice(snd[name]); r={'shot':.74,'shell':.8,'back':.86,'forth':.86,'magIn':.86}.get(name,1); a=np.interp(np.arange(0,len(a)-1,r),np.arange(len(a)),a)*((o or {}).get('gain') or 1)*0.75; i=int(t*SR); mix[i:i+len(a)]+=a[:len(mix)-i]; n+=1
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
for i,m in enumerate([74,81,77,76,74,69,72,73,74,81,77,84,82,81,76,74]):
    k=np.arange(int(2.4*SR))/SR; f=hz(m); put(1.2+i*1.92,.034*np.exp(-k*2.2)*(np.sin(2*np.pi*f*k)+.4*np.exp(-k*4)*np.sin(2*np.pi*f*2.76*k))*np.minimum(1,k*300))
mix=mix[:L]; mix[-int(.6*SR):]*=np.linspace(1,0,int(.6*SR)); mix=np.tanh(mix*1.25)*.85
w=wave.open(OUT,'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes()); print('sounds',n,'peak',abs(mix).max())
