# find and measure each strike in a file: time, peak, level before, decay
import sys,os,numpy as np,soundfile as sf
from scipy import signal as S
import subprocess,io
def load(p,sr=48000):
    if p.endswith('.mp3'):
        b=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','wav','-ar',str(sr),'-c:a','pcm_f32le','-'],capture_output=True).stdout
        x,r=sf.read(io.BytesIO(b),always_2d=True)
    else:
        x,r=sf.read(p,always_2d=True)
        if r!=sr: x=S.resample_poly(x,sr,r,axis=0)
    return x
def events(m,sr=48000,gap=.12,thr=18):
    m=S.sosfilt(S.butter(2,200,'high',fs=sr,output='sos'),m); h=48; e=np.sqrt(np.add.reduceat(m**2,np.arange(0,len(m)-h,h))/h)+1e-7; d=20*np.log10(e)
    fl=np.percentile(d,30); out=[]; last=-9
    for i in range(3,len(d)-1):
        if d[i]>fl+thr and d[i]-d[max(0,i-8):i].mean()>9 and (i*.001-last)>gap: out.append((i*.001,d[i:i+30].max(),np.abs(m[i*h:(i+60)*h]).max())); last=i*.001
        elif d[i]>fl+thr and out and i*.001-last<gap and False: pass
    return fl,out
if __name__=='__main__':
    thr=float(sys.argv[1]);gap=float(sys.argv[2])
    for p in sys.argv[3:]:
        x=load(p); fl,ev=events(x.mean(1),thr=thr,gap=gap); print(os.path.basename(p),'%.1fs clip%d floor%.0f'%(len(x)/48000,(np.abs(x)>.985).sum(),fl),' '.join('%.3f(%.0f,%.2f)'%e for e in ev[:40]))
