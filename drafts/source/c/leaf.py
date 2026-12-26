"""Leaf maps: a hierarchical vein network grown from nested cells, 4096 x 2048 (leaf length = 1, y in -.25..+.25)."""
import numpy as np,os
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates
from scipy.spatial import cKDTree
from tex import fbm
W,H=4096,2048; r=np.random.default_rng(12)
y,x=(np.mgrid[0:H,0:W]+.5)/W; y=y-.25; x=x.astype('float32'); y=y.astype('float32')
n1=fbm(H,W,3.4,1).astype('float32'); n2=fbm(H,W,3.4,2).astype('float32'); n3=fbm(H,W,3.7,3).astype('float32'); n4=fbm(H,W,3.7,4).astype('float32'); n5=fbm(H,W,2.9,15).astype('float32'); n6=fbm(H,W,2.9,16).astype('float32')
X=x+.0035*n1; Y=y+.0030*n2
# midrib, gently curved
mid=lambda t:.016*np.sin(t*2.7+.2)-.008
ym=Y-mid(X); s=np.where(ym>0,1,-1); ay=np.abs(ym)
# outline with fine serration
t=np.clip((x-.055)/.90,1e-6,1-1e-6); hw=.208*np.clip(np.sin(np.pi*t**.74),1e-6,1)**.72*(1-t**5*.55)*(1-.22*t)+1e-4
tt=t*40+.3*n1; teeth=.0042*(((tt)%1)**1.3)*np.sin(np.pi*t)*np.clip((1-(tt%1))/.12,0,1)
edge=(hw+teeth)-np.abs(y-mid(x))-.002*n2; edge=np.where((x>.055)&(x<.955),edge,-.05); stem=.0052*(1-.25*x/.055)-ay; edge=np.where(x<.075,np.maximum(edge,np.where(x>.0,stem,-1)),edge)
# secondaries: x = xi + f(|y|), alternate on both sides
f=lambda q:.62*q+1.35*q*q; c=X-f(ay)*(1.12-.35*X)
off=np.where(s>0,.0,.031); k0=np.arange(-6,16)
xi=.085+.066*k0+.004*r.normal(size=len(k0)); 
d2=np.full(x.shape,9.,'float32'); reg=np.zeros(x.shape,'int32')
for i,v in enumerate(xi):
    dd=c-(v+off); d2=np.minimum(d2,np.abs(dd)*.80); reg+=(dd>0)
reg=reg*2+(s>0)
rel=np.clip(ay/np.maximum(hw,.02),0,1.1)
def line(d,w,soft=.0004): return 1/(1+np.exp((d-w)/soft))
wm=.0082*(1-.86*np.clip(x,0,1)); w2=(.0030*(1-.72*rel)*(1-.35*x))
v1=line(ay,wm*.5+.0006,.0006); v2=line(d2,w2*.5+.0002,.00035)
def cells(n,aniso,warp,seed):
    q=np.random.default_rng(seed); P=np.c_[q.uniform(-.02,1.02,n),q.uniform(-.26,.26,n)]
    ix=np.clip((P[:,0]*W).astype(int),0,W-1); iy=np.clip(((P[:,1]+.25)*W).astype(int),0,H-1); R=reg[iy,ix]
    # local frame: secondaries run at about 45 degrees; stretch cells across them
    def fr(px,py,ss): u=(px*.74+ss*py*-.67); w=(px*.67+ss*py*.74); return u,w
    sP=np.where(P[:,1]>0,1,-1); u,w=fr(P[:,0],P[:,1],sP); T=cKDTree(np.c_[u*aniso[0],w*aniso[1],R*5.])
    xx=x+warp*(2.2*n3+.45*n5); yy=y+warp*(2.2*n4+.45*n6); u,w=fr(xx,yy,s); Q=np.c_[(u*aniso[0]).ravel(),(w*aniso[1]).ravel(),(reg*5.).ravel()]
    D,I=T.query(Q,k=2,workers=4); pp=T.data[I]; sep=np.linalg.norm(pp[:,0]-pp[:,1],axis=1); e=(D[:,1]**2-D[:,0]**2)/(2*sep+1e-9); e[sep>2]=9
    return e.reshape(x.shape).astype('float32'),I[:,0].reshape(x.shape)
e3,i3=cells(1500,(.62,1.35),.0022,5); e4,i4=cells(13000,(.9,1.1),.0012,6); e5,i5=cells(90000,(1,1),.0006,7)
v3=line(e3,.00062,.00022); v4=line(e4,.00034,.00016); v5=line(e5,.00014,.00013)
rr=np.random.default_rng(3); t3=rr.uniform(.55,1,2000)[i3%2000]; t4=rr.uniform(.4,1,20000)[i4]; t5=rr.uniform(.25,1,100000)[i5]
V=np.maximum.reduce([v1,v2*.95,v3*.80*(.75+.25*t3),v4*.56*(.6+.4*t4),v5*.34*t5])
# light spreads inside the leaf: a faint glow around the larger veins
glow=G(np.maximum(v1,v2),7)*.22+G(np.maximum(v3,v2),2.5)*.10
cell=(rr.normal(0,1,100000)[i5]*.022+rr.normal(0,1,20000)[i4]*.02+.03*n3*.6)
grain=fbm(H,W,.7,9)*.022
v=np.clip(.16+(.84*V+glow)*(1)+cell*(1-V)+grain*(1-V),0,1)
Image.fromarray((v*255).astype('uint8')).save('tex/leaf_v.png')
# relief
bulge=(1-np.exp(-d2/.010))*.55+(1-np.exp(-e3/.0028))*.28+(1-np.exp(-e4/.0011))*.12+(1-np.exp(-e5/.0004))*.05
h=bulge*(1-v1)-.0*v2; h=np.clip(G(h,1.2)*.8+.1+.05*n1,0,1); Image.fromarray((h*255).astype('uint8')).resize((2048,1024),Image.LANCZOS).save('tex/leaf_h.png')
# the patch that stops the light: necrotic core with rings, yellow margin, held back by veins
def spot(cx,cy,R,seed):
    m=fbm(H,W,2.7,seed); d=np.hypot((x-cx),(y-cy)*1.18)/R*(1+.0*m)+.20*m*min(1,R/.02)+.16*(i3%7/7-.5)+.10*(i4%5/5-.5); return d
S=[(.668,.074,.034,21),(.722,.112,.0085,22),(.612,.124,.0065,23),(.708,.047,.0045,24),(.640,.026,.0035,25)]
core=np.zeros(x.shape); halo=np.zeros(x.shape); ring=np.zeros(x.shape)
for a in S:
    d=spot(*a); core=np.maximum(core,1/(1+np.exp((d-1)/.045))); halo=np.maximum(halo,np.exp(-np.clip(d-1,0,9)**2/.55)*(d>.0)); ring+=np.where(d<1.05,.5+.5*np.cos(d*24+a[3]),0)
out=np.stack([np.clip(edge/.02*.5+.5,0,1),core,np.clip(halo,0,1)],-1); Image.fromarray((out*255).astype('uint8')).resize((2048,1024),Image.LANCZOS).save('tex/leaf_m.png')
Image.fromarray((np.clip(ring,0,1)*255).astype('uint8')).resize((1024,512)).save('tex/leaf_r.png')
# quick look, light behind
E=1/(1+((x-.5)**2+(y-.02)**2)/.05)**1.5*2.2; dens=(1-v)*1.75+.22; ab=np.array([1.75,.82,3.1]); kk=(halo*(1-core))[...,None]; c=(np.exp(-dens[...,None]*(ab*(1-kk*np.array([.72,.45,.25])))))*E[...,None]*(1-core[...,None]*(1-np.array([.10,.035,.008])*(1+ring[...,None]*1.6))); c[edge<0]=0
Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype('uint8')).resize((2048,1024),Image.LANCZOS).save('l.png')
