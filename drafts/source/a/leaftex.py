"""Leaf maps: outline, five orders of veins, lamina relief, colour for reflected and transmitted light, a few lesions."""
import numpy as np,math,time
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,distance_transform_edt,map_coordinates
from PIL import Image,ImageDraw
t0=time.time();N=4096;rng=np.random.default_rng(7)
# leaf space: u across (-.5...5), v along (0 base .. 1 tip), leaf length = 1
v,u=np.mgrid[0:N,0:N].astype(np.float32);u=(u+.5)/N-.5;v=1-(v+.5)/N
def fb(f,s,o=4):
    r=np.random.default_rng(s);out=np.zeros((N,N),np.float32);a=1.
    for k in range(o):
        g=r.normal(size=(f+4,f+4));y=np.linspace(0,f,N)+1;yy=np.repeat(y[:,None],1,1)
        from scipy.ndimage import zoom
        out+=a*zoom(g,(N/(f+4)),order=3)[:N,:N].astype(np.float32);a*=.5;f*=2
    return out/1.8
n1=fb(5,1);n2=fb(9,2)
vw=v+.010*n1
def half(t): # half width along the leaf
    t=np.clip((t-.085)/.90,0,1);return .30*np.power(np.clip(np.sin(np.pi*np.power(t,.80)),0,1),.80)*(1-.16*t)*(1-np.exp(-(1-t)*7)*.35)
hw=half(vw)
ser=.0065*(np.abs(((v*46+.25*n1)%1)-.5)*2-.5)*.8*np.clip(hw*9,0,1)
edge=hw+ser+.004*n2-np.abs(u-.012*np.sin(v*5))
mid=.012*np.sin(v*5)
U=u-mid
mask=np.clip(edge*N/1.2+.5,0,1)
# --- veins: midrib and secondaries as polylines with tapering width
def poly(lines,S=N):
    im=Image.new('L',(S,S),0);d=ImageDraw.Draw(im)
    for L,w0,w1 in lines:
        k=len(L)
        for i in range(k-1):
            w=w0+(w1-w0)*i/(k-1);p,q=L[i],L[i+1]
            xy=[((p[0]+.5)*S,(1-p[1])*S),((q[0]+.5)*S,(1-q[1])*S)];d.line(xy,fill=255,width=max(1,int(round(w*S))))
            r=w*S/2;d.ellipse((xy[1][0]-r,xy[1][1]-r,xy[1][0]+r,xy[1][1]+r),fill=255)
    return np.asarray(im)>127
mv=np.linspace(0,.985,160);ML=[(.012*math.sin(t*5),t) for t in mv];major=[(ML,.0105,.0012)];sec=[];seeds=[]
for side in(-1,1):
    k=0;t=.13+(.022 if side>0 else 0)
    while t<.93:
        L=[];x,y=.012*math.sin(t*5),t;a=math.radians(56-22*t+rng.normal()*2.5);wob=rng.normal()*2.6
        for i in range(120):
            L.append((x,y));h=float(half(np.array(y)));f=min(1,abs(x)/max(h,.02))
            if f>.965:break
            aa=a+(-.10+.95*f**1.7)+.09*math.sin(i*.10+wob)+.05*math.sin(i*.31+2*wob);x+=side*math.cos(aa)*.0042;y+=math.sin(aa)*.0042
        sec.append((L,.0046*(1-.55*t),.0009));seeds+=[p for p in L[::3]];k+=1;t+=.074-.030*t+rng.normal()*.004
major+=sec
m1=poly([major[0]]);m2=poly(sec)
d1=distance_transform_edt(~m1).astype(np.float32)/N;d2=distance_transform_edt(~m2).astype(np.float32)/N
print('major',time.time()-t0,flush=True)
# --- reticulate network: nested cells
def cells(n,seed,wx,wy,jit=1.0):
    r=np.random.default_rng(seed);k=int(math.sqrt(n*1.7));gx,gy=np.meshgrid(np.linspace(-.42,.42,int(k*.84)),np.linspace(.04,1.02,k));p=np.stack([gx.ravel(),gy.ravel()],1);p+=r.uniform(-.5,.5,p.shape)*jit*np.array([.84/(k*.84),.98/k])
    T=cKDTree(p);out=np.zeros((N,N),np.float32);idx=np.zeros((N,N),np.int32)
    for s in range(0,N,256):
        q=np.stack([(U[s:s+256]+wx[s:s+256]).ravel(),(v[s:s+256]+wy[s:s+256]).ravel()],1);D,I=T.query(q,k=2,workers=4)
        # distance to the wall between the two nearest seeds
        a,b=p[I[:,0]],p[I[:,1]];ab=b-a;dd=((q-(a+b)/2)*ab).sum(1)/np.maximum(np.hypot(ab[:,0],ab[:,1]),1e-6)
        out[s:s+256]=np.abs(dd).reshape(-1,N);idx[s:s+256]=I[:,0].reshape(-1,N)
    return out,idx,len(p)
w1x,w1y=.010*fb(10,11),.010*fb(10,12)
c3,i3,k3=cells(520,3,w1x,w1y);w2x,w2y=w1x+.0035*fb(40,13),w1y+.0035*fb(40,14)
c4,i4,k4=cells(6500,4,w2x,w2y);w3x,w3y=w2x+.0010*fb(140,15,2),w2y+.0010*fb(140,16,2)
c5,i5,k5=cells(62000,5,w3x,w3y);print('cells',time.time()-t0,flush=True)
g=lambda d,w:np.exp(-(d/w)**2)
V1=np.clip(1-d1/.0016,0,1);V2=np.clip(1-d2/.0011,0,1);V3=g(c3,.00115);V4=g(c4,.00062);V5=g(c5,.00034)
r5=np.random.default_rng(9);tone4=r5.normal(size=k4+1)[i4].astype(np.float32);tone5=r5.normal(size=k5+1)[i5].astype(np.float32)
# relief: lamina swells between veins, veins stand proud (as on the lower face)
near=np.minimum(d1,d2);h=.55*np.clip(near/.018,0,1)**.6*.0045+.0011*np.clip(c3/.010,0,1)**.7+.00042*np.clip(c4/.0032,0,1)**.7+.00012*np.clip(c5/.0011,0,1)**.8
h+=.0052*np.sqrt(np.clip(V1,0,1))+.0021*np.sqrt(V2)+.00042*V3
# --- lesions with rings and a yellow halo
les=np.zeros((N,N),np.float32);halo=les.copy();ring=les.copy()
# snap the spots to the small cells, the way real ones are held in by veins
nc=len(np.unique(i4));ys,xs=np.mgrid[0:N:4,0:N:4];id_=i4[::4,::4].ravel();cnt=np.bincount(id_,minlength=k4+1)+1e-6
cu=(np.bincount(id_,U[::4,::4].ravel(),k4+1)/cnt)[i4];cv=(np.bincount(id_,v[::4,::4].ravel(),k4+1)/cnt)[i4]
nl=fb(26,77);nm=fb(90,78,3)
for cx,cy,r in((.118,.560,.030),(.166,.503,.015),(.072,.505,.011),(.150,.622,.0085),(-.17,.70,.007),(.196,.575,.006),(.10,.627,.005),(-.09,.40,.0045)):
    f=lambda a,b:np.hypot(a-cx,(b-cy)*.86)/r
    dd=(.42*f(U,v)+.58*f(cu,cv))*(1+.26*nl)+.07*nm; ds=f(U,v)*(1+.30*nl)
    les=np.maximum(les,np.clip((1.0-dd)*4.5,0,1));halo=np.maximum(halo,np.exp(-np.clip(ds-.75,0,9)**1.4*(1.25+.3*nl)));ring+=np.where(dd<1.05,(np.cos(ds*9.5+nl)*.22+.35*nm+.35*np.clip(.55-ds,0,1)),0)
ring=np.clip(ring,-.32,.6)
# --- colour
def C(*c):return np.array(c,np.float32)
def mix(a,b,t):return a*(1-t[...,None])+b*t[...,None]
var=.5+.28*n2+.10*tone4+.10*tone5+.18*np.clip(near/.02,0,1)
ref=mix(C(.040,.100,.022),C(.085,.180,.040),np.clip(var,0,1));
vein=np.clip(.95*V1+.85*V2+.42*V3+.22*V4+.09*V5,0,1);ref=mix(ref,C(.27,.34,.13),vein*.8)
tra=mix(C(.060,.170,.014),C(.190,.360,.028),np.clip(var,0,1));tra=mix(tra,C(.50,.60,.13),np.clip(.80*V2+.60*V3+.46*V4+.24*V5,0,1));tra=mix(tra,C(.36,.40,.10),np.clip(V1*.95,0,1))
hb=np.clip(halo*.85,0,1);ref=mix(ref,C(.26,.23,.035),hb*.75);tra=mix(tra,C(.86,.66,.05),hb*.85)
lc=C(.115,.062,.030)*(1+1.1*ring[...,None]);ref=ref*(1-les[...,None])+lc*les[...,None];tra=tra*(1-les[...,None])+C(.105,.040,.012)*(1+1.5*ring[...,None])*(1+1.2*(V2+V3+.6*V4))[...,None]*les[...,None]
marg=np.clip(1-edge/.004,0,1);tra=mix(tra,C(.55,.62,.12),marg*.5)
sv=lambda a,n:Image.fromarray(np.clip(np.power(np.clip(a,0,1),1/2.2)*255+.5,0,255).astype(np.uint8)).save('leaf/'+n+'.png')
import os;os.makedirs('leaf',exist_ok=True);sv(ref,'ref');sv(tra,'tra');Image.fromarray((mask*255).astype(np.uint8)).save('leaf/mask.png')
hh=gaussian_filter(h,1.2);np.save('leaf/h.npy',hh.astype(np.float32));Image.fromarray(np.clip(hh/hh.max()*65535,0,65535).astype(np.uint16)).save('leaf/h.png');print('hmax',hh.max(),'done',time.time()-t0)
prev=np.power(np.clip(tra*mask[...,None],0,1),1/2.2)*255;Image.fromarray(prev.astype(np.uint8)).resize((1024,1024),3).save('leaf/prev.png');Image.fromarray(prev[1500:2500,1900:2900].astype(np.uint8)).save('leaf/prev2.png')
