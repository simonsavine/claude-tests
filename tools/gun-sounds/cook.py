# Builds the gun sounds from CC0 recordings. Usage: python3 cook.py <recordings folder> <output folder>
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, soundfile as sf
from scipy import signal as S
from shots import load
SRC,OUT=sys.argv[1],sys.argv[2]; os.makedirs(OUT,exist_ok=True); R=48000; rng=np.random.default_rng(7); C={}
LIB=SRC+'/lib/Prepared SFX Library/'; F={'X39':'Walther PPQ/X_39P','X31':'Walther PPQ/X_31P','A42':'1911/A_42P','D32':'AR-15/D_32P','D24':'AR-15/D_24P','C28':'AK-47/C_28P','C31':'AK-47/C_31P','O21':'Nova/O_21P','O17':'Nova/O_17P','N30':'Mossberg/N_30P','N26':'Mossberg/N_26P'}
def raw(k):
    if k not in C: C[k]=load(LIB+F[k]+'.wav' if k in F else f'{SRC}/fs/{k}.mp3')
    return C[k]
def flt(x,kind,f,o=2): return S.sosfilt(S.butter(o,f,kind,fs=R,output='sos'),x,axis=0)
def bell(x,f,db,q=1.): # peaking filter
    A=10**(db/40);w=2*np.pi*f/R;a=np.sin(w)/(2*q);b=[1+a*A,-2*np.cos(w),1-a*A];c=[1+a/A,-2*np.cos(w),1-a/A]; return S.lfilter(np.array(b)/c[0],np.array(c)/c[0],x,axis=0)
def shelf(x,f,db): lo=flt(x,'low',f,1); return lo+(x-lo)*10**(db/20)
def cut(k,t0,t1,fi=.002,fo=.02):
    x=raw(k)[int(t0*R):int(t1*R)].copy(); x=np.repeat(x,2,1) if x.shape[1]==1 else x[:,:2]; n=len(x); a=int(fi*R);b=int(fo*R)
    x[:a]*=np.linspace(0,1,a)[:,None]; x[-b:]*=(np.cos(np.linspace(0,np.pi,b))*.5+.5)[:,None]; return x
def blast(k,t,ln): # one shot, its onset found exactly, the open air after it faded away; peak 1
    x=raw(k); i=int((t-.02)*R); m=np.abs(x[i:i+int(.06*R)]).max(1); o=i+np.argmax(m>.12*m.max())-24; y=x[o:o+int(ln*R)].copy(); y=flt(y,'high',45); n=len(y); e=np.ones(n); h=int(.055*R); e[h:]=np.exp(-(np.arange(n-h)/R)/.022); y*=e[:,None]
    mid=y.mean(1,keepdims=True); y=mid+(y-mid)*.55; return y/np.abs(y).max()
def room(rt,first,bright,ln=.9,seed=0): # a furnished flat: early echoes off the near walls, then a dense, darkening tail
    g=np.random.default_rng(seed); n=int(ln*R); t=np.arange(n)/R; h=np.zeros((n,2))
    for c in(0,1):
        w=g.standard_normal(n); hi=w-flt(w,'low',bright,1); lo=flt(w,'low',bright,1); h[:,c]=(lo*np.exp(-6.9*t/rt)+hi*np.exp(-6.9*t/(rt*.45))*.8)*np.clip((t-first)/.012,0,1)*.05
        for j in range(11): ms=first*1000*(1+j*.62)+g.uniform(0,2.2); p=int(ms/1000*R); s=.5*.8**j*g.choice([-1,1]); h[p:p+3,c]+=np.array([.25,.5,.25])*s
    return flt(h,'high',170)
def conv(x,h): return np.stack([S.fftconvolve(x[:,c],h[:,c]) for c in(0,1)],1)
def thump(f0,f1,tau,ln,drive=1.): # weight. Its overtones are what a phone speaker can play
    t=np.arange(int(ln*R))/R; ph=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/.018))/R; y=np.tanh(np.sin(ph)*np.exp(-t/tau)*drive*1.6)/np.tanh(drive*1.6); return np.repeat((y*np.minimum(1,t/.0006)*np.minimum(1,(ln-t)/.01))[:,None],2,1)
def add(d,y,at,g):
    o=int(at*R); n=min(len(y),len(d)-o); d[o:o+n]+=y[:n]*g
def lid(x,g): # rounded clipping, worked at four times the rate so it adds no false tones
    u=S.resample_poly(x*g,4,1,axis=0); a=np.abs(u); k=.55; y=np.sign(u)*np.where(a<k,a,k+(1-k)*np.tanh((a-k)/(1-k))); return S.resample_poly(y,1,4,axis=0)
def crest(x,w=.1): m=x[:int(w*R)]; return 20*np.log10(np.abs(m).max()/np.sqrt((m**2).mean()))
def to(x,target,w=.1): # squeeze until the peak stands `target` dB over the first tenth of a second
    x=x/np.abs(x).max(); lo,hi=.5,40
    if crest(x,w)<=target: return x*.97
    for _ in range(18): g=(lo*hi)**.5; lo,hi=(g,hi) if crest(lid(x,g),w)>target else (lo,g)
    y=lid(x,g); return y*.97/np.abs(y).max()
META={}
def save(name,x,hit=None,mono=False):
    n=len(META.setdefault(name,[])); f=int(.012*R); x=x.copy(); x[-f:]*=np.linspace(1,0,f)[:,None]; x=x.mean(1,keepdims=True) if mono else x; x*=.97/np.abs(x).max(); pk=int(np.abs(x).max(1).argmax()); sf.write(f'{OUT}/{name}{n}.wav',x,R,subtype='FLOAT'); META[name].append({'pk':pk/R,'hit':pk/R if hit is None else hit})

# ---- shots. main and second: two real shots laid over each other; steel: the action; the rest is weight and the room
MECH={'pistol':('393734',10.905,11.05,.024,.10),'rifle':('393732',1.375,1.55,.034,.085)}
def shot(name,i,main,second,low,rm,ln,target,eq,steel=None,g2=.6,wet=.5,mono=False):
    d=np.zeros((int(ln*R),2)); add(d,blast(*main,.16),0,1); add(d,blast(*second,.16),.0002,g2); d=eq(d)
    f0,f1,tau,gl,dr=low; v=1+rng.uniform(-.05,.05); add(d,thump(f0*v,f1*v,tau,tau*6,dr),.0012,gl)
    w=conv(d[:int(.2*R)],room(*rm,seed=i+len(name)*13))[:len(d)]; d[:len(w)]+=w*wet
    if steel: k,a,b,at,gs=steel; s=flt(cut(k,a,b),'high',900); add(d,s/np.abs(s).max(),at*(1+rng.uniform(-.08,.08)),gs*1.6)
    save(name,to(d,target),mono=mono)
X=[1.406,6.444,10.66]; A=[.941,5.001]; D=[.699,5.643]; K=[.611,3.257,6.02,9.156]
for i in range(6): shot('pistol',i,('X39',X[i%3]),('A42',A[i%2]),(260,105,.03,.2,1.3),(.36,.0028,3600),.62,10.8,lambda d:bell(bell(d,230,2),2600,3),MECH['pistol'])
for i in range(8): shot('rifle',i,('D32',D[i%2]),('C28',K[i%4]) if i<4 else ('C28',K[(i+1)%4]),(215,88,.036,.24,1.4),(.4,.0026,3200),.72,9.3,lambda d:bell(bell(shelf(d,7000,-1.5),190,2),1800,3),MECH['rifle'],g2=.75)
O=[('O21',.425),('N30',1.695),('O21',3.46),('N30',4.96)]; O2=[('O17',.692),('N26',.785),('O17',3.707),('N26',4.574)]
for i in range(4): shot('shotgun',i,O[i],O2[i],(175,58,.065,.38,1.6),(.5,.0032,2600),1.0,8.2,lambda d:bell(bell(shelf(d,6500,-1),150,3),1700,3),None,g2=.8,wet=.62)
for i,(a,b) in enumerate([(('D24',.548),('C31',.337)),(('D24',3.909),('C31',4.401)),(('C31',.337),('D24',3.909)),(('C31',4.401),('D24',.548))]): shot('riflefar',i,a,b,(180,85,.03,.12,1.2),(.55,.0045,2200),.7,10.5,lambda d:shelf(bell(d,900,2),5000,-4),None,wet=.85,mono=True)
for i in range(2): shot('shotgunfar',i,O2[i],O2[i+2],(160,60,.05,.2,1.4),(.65,.005,1900),.85,9.5,lambda d:shelf(bell(d,500,2),4500,-4),None,wet=.9,mono=True)

# ---- handling. hit: when the parts meet, in seconds from the start of the recording's cut
SM=room(.22,.003,3500,.3,seed=99)
def part(name,layers,dur,hit,low=None,target=13,eq=None,wet=.18):
    d=np.zeros((int(dur*R),2))
    for k,a,b,at,g,*hp in layers: # `at`: where this piece's own loudest moment goes; g: its peak
        y=flt(cut(k,a,b),'high',hp[0] if hp else 90); p=np.abs(y).max(1).argmax(); o=int(at*R)-p
        if o<0: y=y[-o:]; o=0
        n=min(len(y),len(d)-o); d[o:o+n]+=y[:n]/np.abs(y).max()*g
    if low: f0,f1,tau,g,dr=low; add(d,thump(f0,f1,tau,tau*5,dr),hit-.001,g)
    if eq: d=eq(d)
    d+=conv(d,SM)[:len(d)]*wet; o=int(max(0,hit-.03)*R); q=np.abs(d).max(); y=d/q
    lo,hi=.5,30
    if crest(y[o:],.12)>target:
        for _ in range(16): g=(lo*hi)**.5; lo,hi=(g,hi) if crest(lid(y,g)[o:],.12)>target else (lo,g)
        y=lid(y,g)
    save(name,y,hit,mono=True)
warm=lambda d:bell(shelf(d,7000,-2.5),260,3)
part('magout',[('393734',5.85,6.05,.012,1),('393734',8.94,9.06,.05,.3)],.2,.012,(256,174,0.0096,0.075,1),14); part('magout',[('880542',.26,.52,.012,1)],.27,.012,(256,174,0.0096,0.075,1),14)
for a,b in((3.62,4.02),(7.14,7.6)): part('magin',[('393734',a,b,.13,1)],.34,.13,(230,119,0.024,0.15,1.2),12.5,warm)
part('slide',[('393734',15.66,15.95,.05,1),('393734',10.86,11.08,.05,.7)],.3,.05,(216,122,0.024,0.12,1.2),11.5,warm); part('slide',[('393734',10.86,11.1,.05,1),('442560',1.22,1.5,.056,.55)],.32,.05,(202,119,0.024,0.12,1.2),11.5,warm)
part('riflemagout',[('393732',3.045,3.2,.012,1),('393732',8.22,8.4,.09,.5)],.26,.012,(202,138,0.0144,0.105,1.1),14); part('riflemagout',[('393732',4.6,4.75,.012,1),('393732',8.22,8.42,.1,.5)],.27,.012,(216,142,0.0144,0.105,1.1),14)
for a,b in((5.4,5.8),(6.8,7.22)): part('riflemagin',[('393732',a,b,.14,1),('393732',9.12,9.4,.143,.5)],.42,.14,(202,98.6,0.032,0.195,1.3),11.5,warm)
part('riflepull',[('142893',2.0,2.44,.2,1),('393732',1.0,1.2,.2,.7)],.36,.2,(189,123,0.016,0.075,1),13,warm); part('riflepull',[('142893',6.8,7.06,.12,.35),('393732',1.0,1.22,.2,1)],.36,.2,(189,123,0.016,0.075,1),13,warm)
part('riflebolt',[('393732',1.33,1.62,.05,1),('142893',3.69,4.1,.05,.8)],.4,.05,(189,92.8,0.036,0.21,1.4),10.5,warm); part('riflebolt',[('393732',1.33,1.62,.05,.9),('142893',9.3,9.6,.05,.8)],.4,.05,(196,95.7,0.036,0.21,1.4),10.5,warm)
hard=lambda d:bell(bell(shelf(d,7500,-1.5),210,4.5),2400,2.5) # the pump: more body, more bite
B=[(.08,.31),(1.36,1.58),(2.29,2.52),(3.64,3.875)]; W=[(.315,.62),(1.585,1.9),(2.515,2.8),(3.875,4.2)]
for i,(a,b) in enumerate(B): part('pumpback',[('755495',a,b,.1,1),('508245',7.04,7.5,.1,.6)],.32,.1,(223,95.7,0.036,0.255,1.6),9.2,hard,.22)
for i,(a,b) in enumerate(W): part('pumpfwd',[('755495',a,b,.1,1),(('508245',7.98,8.5) if i%2 else ('171630',.22,.6))+(.1,.75)],.42,.1,(202,78.3,0.048,0.3,1.8),8.6,hard,.24)
for a,b,g in((6.62,6.85,.35),(7.05,7.2,.4),(7.22,7.4,.4)): part('shellin',[('884979',.12,.4,.09,1),('673317',a,b,.1,g)],.26,.09,(243,133,0.016,0.135,1.3),11.5,warm)
part('hull',[('773860',0,1.0,.01,.8)],1.,.01,None,15,lambda d:flt(d,'high',250)); part('hull',[('436070',1.58,2.7,.012,1)],1.,.012,None,15,lambda d:flt(d,'high',250))
for a,b in((2.31,3.0),(4.08,4.8),(7.61,8.2),(9.91,10.7)): part('shell',[('210102',a,b,.012,1,1500)],b-a-.02,.012,None,17,lambda d:shelf(d,7000,-5),.1)
part('magfall',[('393732',12.53,12.8,.012,1),('393732',10.77,11.0,.13,.4)],.36,.012,(284,174,0.016,0.15,1),14,warm); part('magfall',[('393732',11.04,11.4,.03,1)],.36,.03,(284,174,0.016,0.15,1),14,warm)
part('dry',[('842738',11.69,11.8,.01,1)],.12,.01,None,14); part('dry',[('842738',15.99,16.1,.01,1)],.12,.01,None,14)
# between the clicks: the sleeve and the pouch as the hand fetches the next magazine or shell, then the hand closing on the gun again
soft=lambda d:shelf(flt(d,'high',160),6500,-2)
for a,b,k in((1.75,2.4,.5),(4.6,5.1,.55),(14.65,15.15,.5)): part('reach',[('555307',a,b,.13,k,160),('736383',.18,.62,.27,1,120)],.46,.27,None,12.5,soft,.12)
for a,b,c in((.68,.86,(1.85,2.0)),(3.95,4.16,(5.3,5.44)),(.13,.3,(1.85,2.0))): part('grip',[('237047',a,b,.03,1,110),('486075',*c,.045,.22,500)],.24,.03,(235,150,.012,.3,1),12.5,soft,.12)
json.dump(META,open(OUT+'/meta.json','w'),indent=0); print({k:len(v) for k,v in META.items()})
