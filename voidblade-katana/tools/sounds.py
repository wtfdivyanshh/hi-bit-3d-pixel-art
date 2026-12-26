# The katana's own sounds, made here from noise and ringing tones: a cut, the ring of the steel, and the fire catching.  python tools/sounds.py src/gun/sounds   (needs numpy)
import sys,wave
import numpy as np
SR=32000; rng=np.random.default_rng(5); D=sys.argv[1]
def save(n,a):
    a=a/abs(a).max()*.8; a[-400:]*=np.linspace(1,0,400); w=wave.open(f'{D}/{n}.wav','w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype(np.int16).tobytes())
def sweep(L,f,q): # noise through a band that moves
    x=rng.normal(size=L); y=np.zeros(L); lo=bd=0.
    for i in range(L):
        g=2*np.sin(np.pi*min(f[i],7500)/SR); lo+=g*bd; hi=x[i]-lo-q*bd; bd+=g*hi; y[i]=bd
    return y/abs(y).max()
def steel(L,f,fall): k=np.arange(L)/SR; return sum(a*np.exp(-k*fall*(1+.5*n))*np.sin(2*np.pi*f*r*k+n) for n,(r,a) in enumerate([(1,1),(2.71,.7),(2.74,.5),(5.2,.45),(8.4,.25)]))
def low(a,k): 
    y=np.zeros(len(a)); s=0.
    for i,v in enumerate(a): s+=(v-s)*k; y[i]=s
    return y
for n,(p,f) in enumerate([(1,1450),(1.12,1610),(.9,1330)]):
    L=int(.95*SR); k=np.arange(L)/SR; e=np.exp(-((k-.19)/.06)**2); whoosh=sweep(L,600*p+4200*p*e,.35)*(e+.12*np.exp(-((k-.4)/.2)**2)); fire=low(rng.normal(size=L),.09)*np.exp(-np.maximum(0,k-.2)*4.5)*np.minimum(1,np.maximum(0,k-.12)*12); r=np.zeros(L); i=int(.2*SR); r[i:]=steel(L-i,f,6); save(f'slash-{n}',whoosh+fire/abs(fire).max()*.55+r*.09)
for n,f in enumerate([1520,1700]): save(f'ring-{n}',steel(int(1.5*SR),f,3.6)+.25*sweep(int(1.5*SR),np.full(int(1.5*SR),5200.),.2)*np.exp(-np.arange(int(1.5*SR))/SR*40))
for n in range(2):
    L=int(1.5*SR); k=np.arange(L)/SR; e=np.minimum(1,k/.16)*np.exp(-np.maximum(0,k-.16)*2.6); crackle=np.zeros(L); crackle[rng.integers(3000,L,60)]=rng.normal(size=60); save(f'blaze-{n}',sweep(L,250+900*e,.7)*e+.6*low(rng.normal(size=L),.05)/.35*e+low(crackle,.4)*1.2*e)
