import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as E
def fbm(h,w,beta,seed,ax=1,ay=1,lo=0):
    r=np.random.default_rng(seed); fy=np.fft.fftfreq(h)[:,None]*h*ay; fx=np.fft.rfftfreq(w)[None]*w*ax
    f=np.sqrt(fx*fx+fy*fy); f[0,0]=1; a=f**(-beta/2); a[f<lo]=0; a[0,0]=0
    n=np.fft.irfft2(np.fft.rfft2(r.standard_normal((h,w)))*a,s=(h,w)); return (n-n.mean())/n.std()
def save(a,p): Image.fromarray(np.clip(a*255+.5,0,255).astype('uint8')).save(p)
def save16(a,p): Image.fromarray((np.clip(a,0,1)*65535).astype('uint16')).save(p)
# WALL 60 x 30 m, 4096x2048 : panels 1.8 x 0.9, joints, tie holes, streaks, air holes
def wall():
    W,H=4096,2048; k=W/60; y,x=np.mgrid[0:H,0:W]/k; r=np.random.default_rng(4)
    px,py=1.875,.9375; u=(x/px)%1; v=(y/py)%1; ix=(x/px).astype(int); iy=(y/py).astype(int)
    tone=r.normal(0,1,(40,40))[iy%40,ix%40]
    a=.43+.030*fbm(H,W,2.2,1)+.020*fbm(H,W,1.2,2)+.017*tone+.018*fbm(H,W,1.9,3,ax=.12*1,ay=1.0*.02+.0)*0
    streak=fbm(H,W,1.7,5,ax=1,ay=14); a+=.022*streak
    big=fbm(H,W,3.2,8); a+=.03*big
    jx=np.minimum(u,1-u)*px; jy=np.minimum(v,1-v)*py; j=np.minimum(jx,jy)
    joint=np.exp(-(j/.016)**2); a*=1-.42*joint; a+=.02*np.exp(-(j/.07)**2)*fbm(H,W,1.5,9)
    hx=np.minimum(abs(u-.2),abs(u-.8))*px; hy=abs(v-.5)*py; d=np.hypot(hx,hy)
    hole=1/(1+np.exp((d-.034)/.006)); a*=1-.72*hole
    n=fbm(H,W,.9,11); bug=np.clip((n-2.75)*3,0,1); bug=G(bug,.6); a*=1-.45*bug
    save(np.clip(a,.03,.9)**(1/2.2),'tex/wall_a.png')
    h=.5+.02*fbm(H,W,2.4,12)+.012*fbm(H,W,1.1,13)-.30*joint-.42*hole-.2*bug+.018*tone
    save16(np.clip(h,0,1),'tex/wall_h.png')
def floor():
    W,H=4096,3072; k=W/64; y,x=np.mgrid[0:H,0:W]/k
    a=.30+.028*fbm(H,W,2.6,21)+.016*fbm(H,W,1.3,22)
    s=4.0; jx=np.minimum(x%s,s-x%s); jy=np.minimum(y%s,s-y%s); j=np.minimum(jx,jy); joint=np.exp(-(j/.018)**2)
    a*=1-.6*joint
    wet=fbm(H,W,3.0,31,ax=1,ay=1.0)+.25*fbm(H,W,1.8,32); wet=1/(1+np.exp(-(wet-.25)*3.2))
    a*=1-.38*wet
    save(np.clip(a,.02,.9)**(1/2.2),'tex/floor_a.png')
    rough=.42-.33*wet+.035*fbm(H,W,1.5,33); save(np.clip(rough,.045,.7),'tex/floor_r.png')
    h=.5+(1-wet)*(.05*fbm(H,W,1.6,34))-.35*joint+.02*fbm(H,W,2.6,35); save16(np.clip(h,0,1),'tex/floor_h.png')
if __name__=="__main__": wall(); floor()
