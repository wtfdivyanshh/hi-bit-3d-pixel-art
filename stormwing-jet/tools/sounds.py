# The jet's own sounds, made here from noise: a missile leaving, a roll through the air, the afterburner catching.  python tools/sounds.py src/gun/sounds   (needs numpy)
import sys,wave
import numpy as np
SR=32000; rng=np.random.default_rng(9); D=sys.argv[1]
def save(n,a):
    a=np.tanh(a/abs(a).max()*1.6); a=a/abs(a).max()*.8; a[-1600:]*=np.linspace(1,0,1600); w=wave.open(f'{D}/{n}.wav','w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype(np.int16).tobytes())
def band(L,f,q): # noise through a band that moves
    x=rng.normal(size=L); y=np.zeros(L); lo=bd=0.
    for i in range(L):
        g=2*np.sin(np.pi*min(f[i],6500)/SR); lo+=g*bd; hi=x[i]-lo-q*bd; bd+=g*hi; y[i]=bd
    return y/abs(y).max()
def low(a,k):
    y=np.zeros(len(a)); s=0.
    for i,v in enumerate(a): s+=(v-s)*k; y[i]=s
    return y/abs(y).max()
for n,p in enumerate([1,1.13,.9]):
    L=int(1.15*SR); k=np.arange(L)/SR; q=np.maximum(0,k-.14); on=np.minimum(1,q/.03); click=np.exp(-k*90)*np.sin(2*np.pi*190*k)*.6
    save(f'launch-{n}',click+on*np.exp(-q*3.2)*(band(L,3600*p*np.exp(-q*2.1)+260,.5)+.9*low(rng.normal(size=L),.05))+on*np.exp(-q*14)*np.sin(2*np.pi*(52+70*np.exp(-q*28))*q)*1.3)
for n,p in enumerate([1,1.1]):
    L=int(1.5*SR); k=np.arange(L)/SR; e=np.exp(-((k-.62)/.28)**2); save(f'roll-{n}',band(L,350+2300*p*e,.45)*(e+.05)+.7*low(rng.normal(size=L),.04)*np.exp(-((k-.7)/.36)**2))
for n in range(2):
    L=int(2.0*SR); k=np.arange(L)/SR; e=np.minimum(1,k/.09)*np.exp(-np.maximum(0,k-.09)*1.7); save(f'blaze-{n}',low(rng.normal(size=L),.05)*e+.45*band(L,300+1500*np.exp(-((k-.12)/.2)**2),.6)*e+np.exp(-k*9)*np.sin(2*np.pi*(44+60*np.exp(-k*20))*k)*1.1)
for n in range(2): # flares: a run of small pops with a fizz over them
    L=int(1.3*SR); k=np.arange(L)/SR; y=.35*band(L,3000-1500*k/1.3,.7)*np.minimum(1,k/.04)*np.exp(-k*2.6)
    for j in range(9): i=int((.02+j*.042+rng.uniform(0,.012))*SR); q=np.arange(L-i)/SR; y[i:]+=np.exp(-q*38)*(np.sin(2*np.pi*(120+30*rng.uniform())*q)+.5*rng.normal(size=L-i)*np.exp(-q*60))*.8
    save(f'flare-{n}',y)
