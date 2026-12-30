import numpy as np, subprocess
from scipy.signal import butter, sosfilt
def load(f, sr=24000): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True,check=True).stdout,'f4').astype('f8')
def f(x,k,fc,n=4,sr=24000): return sosfilt(butter(n,fc,k,fs=sr,output='sos'),x)
def level(x,thr=.18,ratio=3,sr=24000):  # a compressor: fast to clamp, slow to let go, so quiet words stay clear and shouts keep their punch
    e=0.;g=np.empty(len(x));a,r=np.exp(-1/(.004*sr)),np.exp(-1/(.12*sr))
    for i,v in enumerate(np.abs(x)): c=a if v>e else r; e=c*e+(1-c)*v; g[i]=1 if e<thr else (e/thr)**(1/ratio-1)
    return x*g
def trim(x,sr=24000):  # cut the silence at the ends, and shorten any pause that would sound like a fault
    n=int(.01*sr);r=np.sqrt(np.convolve(x**2,np.ones(n)/n,'same'));on=np.where(r>.045*r.max())[0]
    x,r=[v[max(0,on[0]-int(.05*sr)):on[-1]+int(.16*sr)].copy() for v in (x,r)];keep=np.ones(len(x),bool);quiet=r<.03*r.max();i=0
    while i<len(x):
        j=i
        while j<len(x) and quiet[j]: j+=1
        if j-i>.65*sr: keep[i+int(.3*sr):j-int(.3*sr)]=False
        i=j+1
    x=x[keep];a=int(.008*sr);b=min(len(x)//3,int(.09*sr));x[:a]*=np.linspace(0,1,a);x[-b:]*=np.linspace(1,0,b)**2;return x
def loud(x,to):
    r=np.abs(x)>.03*np.abs(x).max();return x*to/np.sqrt((x[r]**2).mean())
def room(x): return np.tanh(loud(level(loud(f(trim(x),'highpass',75,2),.16)),.15)/.9)*.9
def radio(x,seed=0):
    x=loud(f(trim(x),'highpass',90,2),.2);x=level(x,.15,4)
    x=np.tanh(f(f(x,'highpass',430,4),'lowpass',2700,3)*2.6)/2.0    # a small speaker: no bottom, no top, driven a little hard
    x=f(f(x,'highpass',380,2),'lowpass',2800,3)
    rng=np.random.default_rng(seed);n=f(f(rng.standard_normal(len(x)),'highpass',600,2),'lowpass',2600,2);e=np.minimum(1,np.arange(len(x))/480)*np.minimum(1,np.arange(len(x))[::-1]/1200)
    return loud(x,.14)+n*e*.0035
def angry(x):  # a man screaming at you: squeezed hard, louder, with an edge of overload and more bite
    x=loud(level(loud(f(trim(x),'highpass',85,2),.2),.13,4),.2);x=x+.55*f(f(x,'highpass',1500,2),'lowpass',5500,2)
    return np.tanh(loud(x,.2)*1.5)/1.5*1.35
