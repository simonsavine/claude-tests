import sys,glob,os,numpy as np,soundfile as sf
from scipy import signal as S
def kw(x,r):
    # K-weighting (BS.1770) approximated by its two published stages at 48k
    x=S.lfilter([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,0.73248077421585],x)
    return S.lfilter([1,-2,1],[1,-1.99004745483398,0.99007225036621],x)
def meas(p):
    x,r=sf.read(p,always_2d=True); 
    if r!=48000: x=S.resample_poly(x,48000,r,axis=0); r=48000
    m=x.mean(1); pk=np.abs(m).max(); on=np.argmax(np.abs(m)>.1*pk); m=m[max(0,on-48):]/pk
    e=np.cumsum(m**2); T=e[-1]; w=m[:int(.4*r)]
    F=np.abs(np.fft.rfft(w,65536))**2; f=np.fft.rfftfreq(65536,1/r); B=[(20,120),(120,400),(400,1500),(1500,5000),(5000,20000)]
    b=[10*np.log10(F[(f>=a)&(f<c)].sum()/F.sum()+1e-9) for a,c in B]
    env=np.sqrt(np.maximum(S.fftconvolve(m**2,np.ones(240)/240,'same'),1e-12)); i=env.argmax(); d=20*np.log10(env/env[i]+1e-9)
    def dt(l): 
        k=np.where(d[i:]>l)[0]; return (k[-1] if len(k) else 0)/r*1000
    cr=20*np.log10(1/np.sqrt((m[:int(.1*r)]**2).mean()))
    lk=-.691+10*np.log10((kw(m,r)[:int(.4*r)]**2).mean()+1e-12)
    ph=S.sosfilt(S.butter(4,[450,12000],'band',fs=r,output='sos'),m); lp=-.691+10*np.log10((kw(ph,r)[:int(.4*r)]**2).mean()+1e-12)
    cen=(f*F).sum()/F.sum()
    return b+[cr,dt(-10),dt(-20),dt(-40),lk,lp,cen]
if __name__=='__main__':
    print('%-34s'%'file',' <120 -400 -1.5k  -5k  >5k | crest | -10  -20  -40dB ms | LUFS phone | centroid')
    for p in sys.argv[1:]:
        v=meas(p); print('%-34s'%os.path.basename(p)[:34],' '.join('%5.0f'%a for a in v[:5]),'|%5.1f |%5.0f%5.0f%5.0f |%6.1f%6.1f |%6.0f'%tuple(v[5:]))
