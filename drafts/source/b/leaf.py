import sys,subprocess; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from post import *
rng=np.random.default_rng(int(sys.argv[1]) if len(sys.argv)>1 else 4)
N=1536
y,x=np.mgrid[0:N,0:N].astype(np.float32)/N
def noise(sx,sy,seed,oct=4):
    r=np.random.default_rng(seed); o=0;a=1;t=0
    for k in range(oct):
        g=r.standard_normal((int(sy*2**k)+3,int(sx*2**k)+3)).astype(np.float32); o=o+a*cv2.resize(g,(N,N),interpolation=cv2.INTER_CUBIC); t+=a; a*=.5
    return o/t
# blade: long, tapering to the tip at the top; v runs 0 at the bottom to 1 at the tip
v=1-y; top=.955
bend=.030*np.sin(v*2.6+.4)+.012*np.sin(v*7)
half=.285*np.clip(1-(np.clip(v,0,top)/top)**2.3,0,1)**.78*(1-.16*(1-v)**1.5)
half=half*(1+.006*np.sin(v*17)+.004*np.sin(v*41+1))
u=(x-.5-bend)/np.maximum(half,1e-4)         # -1..1 across the blade
inside=(np.abs(u)<1)&(v<top)
d=(1-np.abs(u))*half
alpha=np.clip(d*N/2.0,0,1)*(v<top)
# parallel veins follow u, thinning towards the edge
vein=lambda n,w,ph:np.exp(-((((u*n/2+ph)%1)-.5)/w)**2)
major=vein(17,.05,.5); minor=vein(85,.13,0); 
cross=np.exp(-(((v*70+3*noise(6,2,3))%1-.5)/.05)**2)*(noise(60,60,9)>.2)
mid=np.exp(-(u*half/.0075)**2); midw=np.exp(-(u*half/.018)**2)
fold=np.tanh(u*half/.02)
g=np.array([.052,.165,.030],np.float32); hi=np.array([.15,.33,.055],np.float32); pale=np.array([.52,.62,.27],np.float32)
n1=noise(5,3,1); n2=noise(26,8,2); streak=noise(70,2.2,5,3)
t=np.clip(.42+.20*n1+.13*n2+.17*streak+.10*fold-.16*np.abs(u)**4,0,1)[...,None]
C=g*(1-t)+hi*t
C=C*(1-.0*minor[...,None])+minor[...,None]*.030*np.array([.8,1.1,.4])+major[...,None]*.055*np.array([1,1.15,.45])+cross[...,None]*.010
C=C*(1-midw[...,None]*.35)+midw[...,None]*.35*np.array([.22,.36,.10]); C=C*(1-mid[...,None]*.85)+pale*mid[...,None]*.85
H=.5*major+.25*minor-.9*np.exp(-(u*half/.010)**2)+.05*n2
# common rust: small elongated cinnamon pustules with a yellow halo, clustered
P=[];cl=[(rng.uniform(-.75,.75),rng.uniform(.18,.80),rng.uniform(.05,.13)) for _ in range(6)]
for i in range(250):
    if i<175: c=cl[rng.integers(len(cl))]; uu=c[0]+rng.normal(0,c[2]*2.1); vv=c[1]+rng.normal(0,c[2]*.95)
    else: uu=rng.uniform(-.9,.9); vv=rng.uniform(.05,.88)
    if abs(uu)>.93 or not .02<vv<.9 or abs(uu)<.05: continue
    P.append((uu,vv,rng.lognormal(-5.45,.40),rng.uniform(1.6,3.2)))
rust=np.zeros((N,N),np.float32); halo=rust.copy()
for uu,vv,r,e in P:
    iy=int((1-vv)*N); hh=half[min(iy,N-1),0]; cx=.5+bend[min(iy,N-1),0]+uu*hh; m=int(r*e*4.5*N)+4; ix=int(cx*N)
    ys=slice(max(0,iy-m),min(N,iy+m)); xs=slice(max(0,ix-m),min(N,ix+m)); q=np.sqrt(((x[ys,xs]-cx)/r)**2+((y[ys,xs]-(1-vv))/(r*e))**2)*(1+.12*n2[ys,xs])
    rust[ys,xs]=np.maximum(rust[ys,xs],1/(1+np.exp((q-1)*9))); halo[ys,xs]=np.maximum(halo[ys,xs],np.exp(-(q/2.0)**2))
C=C*(1-.55*halo[...,None])+.55*halo[...,None]*np.array([.42,.40,.06]); rc=np.array([.20,.058,.016])*(1+.35*noise(140,140,8)[...,None]); C=C*(1-rust[...,None])+rc*rust[...,None]
H=H+1.6*rust
rgb=srgb(np.clip(C,0,1)); np.savez_compressed('out/leaf.npz',H=H.astype(np.float16))
cv2.imwrite('out/leaf_rgba.png',np.dstack([(rgb[...,::-1]*255).astype(np.uint8),(alpha*255).astype(np.uint8)]))
Hn=(H-H.min())/(H.max()-H.min()); cv2.imwrite('out/leaf_h.png',(Hn*65535).astype(np.uint16)); cv2.imwrite('out/leaf_rust.png',(rust*255).astype(np.uint8))
# what the network is given: the leaf on a neutral grey card, 128 x 128
bg=np.array([.60,.60,.59])*(1+.02*noise(20,20,11)[...,None]); im=rgb*alpha[...,None]+bg*(1-alpha[...,None]); sm=cv2.resize(im.astype(np.float32),(128,128),interpolation=cv2.INTER_AREA)
(np.clip(sm,0,1)*255+.5).astype(np.uint8).tofile('out/leaf128.rgb'); save('out/leaf_view.png',im)
print(subprocess.run(['node','net.cjs','out/leaf128.rgb','out'],capture_output=True,text=True))
tiles=[]
for i,(s,c) in enumerate(((64,24),(32,48),(16,96),(8,128))):
    a=np.fromfile(f'out/act{i+1}.f32',np.float32).reshape(s,s,c); v_=a.std((0,1)); o=np.argsort(-v_)[:12]; row=[cv2.resize(a[...,k]/max(a[...,k].max(),1e-6),(130,130),interpolation=cv2.INTER_NEAREST) for k in o]; tiles.append(np.concatenate(row,1)); print(s,list(o))
save('out/acts.png',np.repeat(np.concatenate(tiles,0)[...,None],3,-1))
