# tiling concrete: wall tile 15 x 15 m (8 x 16 panels), floor tile 16 x 16 m (4 x 4 slabs). 2048 px.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
from tex import fbm,save,save16
N=2048
def wall():
    k=N/15; y,x=(np.mgrid[0:N,0:N]+.5)/k; r=np.random.default_rng(4); px,py=1.875,.9375
    u=(x/px)%1; v=(y/py)%1; ix=(x/px).astype(int); iy=(y/py).astype(int); tone=r.normal(0,1,(16,8))[iy,ix]; tone=np.clip(tone,-1.8,1.8)
    a=.43+.026*fbm(N,N,2.0,1)+.016*fbm(N,N,.9,2)+.020*tone+.022*fbm(N,N,1.6,5,ax=1,ay=14)+.022*fbm(N,N,3.0,8)+.010*fbm(N,N,1.2,6,ax=12,ay=1)
    jx=np.minimum(u,1-u)*px; jy=np.minimum(v,1-v)*py; j=np.minimum(jx,jy); joint=np.exp(-(j/.011)**2); a*=1-.45*joint
    a+=.018*np.exp(-(j/.06)**2)*fbm(N,N,1.5,9)
    hx=np.minimum(abs(u-.2),abs(u-.8))*px; hy=abs(v-.5)*py; d=np.hypot(hx,hy); hole=1/(1+np.exp((d-.030)/.004)); a*=1-.75*hole
    # rust-free water marks below tie holes
    dy=(v-.5)*py; run=np.exp(-(hx/.02)**2)*np.exp(-np.clip(dy,0,9)/.18)*(dy>0); a*=1-.10*run
    n=fbm(N,N,.8,11); bug=G(np.clip((n-2.9)*3,0,1),.6,mode='wrap'); a*=1-.5*bug
    save(np.clip(a,.03,.95),'tex/w_a.png'); h=.5+.02*fbm(N,N,2.2,12)+.012*fbm(N,N,.9,13)-.30*joint-.42*hole-.2*bug+.018*tone; save16(np.clip(h,0,1),'tex/w_h.png')
def floor():
    k=N/16; y,x=(np.mgrid[0:N,0:N]+.5)/k; s=4.
    a=.30+.030*fbm(N,N,2.4,21)+.018*fbm(N,N,1.1,22)+.01*fbm(N,N,.4,23)
    jx=np.minimum(x%s,s-x%s); jy=np.minimum(y%s,s-y%s); joint=np.exp(-(np.minimum(jx,jy)/.012)**2); a*=1-.6*joint
    wet=fbm(N,N,2.7,31)+.22*fbm(N,N,1.5,32); wet=1/(1+np.exp(-(wet-.15)*3.0)); a*=1-.40*wet
    save(np.clip(a,.02,.95),'tex/floor_a.png'); save(np.clip(.44-.35*wet+.03*fbm(N,N,1.3,33),.045,.7),'tex/floor_r.png')
    save16(np.clip(.5+(1-wet)*(.05*fbm(N,N,1.5,34))-.3*joint+.02*fbm(N,N,2.6,35),0,1),'tex/floor_h.png')
wall(); floor()
