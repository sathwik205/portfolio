"""Fast heightfield preview renderer (numba): sun with horizon shadows, sky AO, snow, haze."""
import numpy as np, math
from numba import njit, prange
from scipy.ndimage import gaussian_filter
from PIL import Image
L=24576.0
COL=np.array([[.80,.82,.86],[.12,.11,.10],[.32,.42,.62],[3.2,2.1,1.3],[.42,.47,.60],[.62,.58,.60],[.18,.26,.42]])
@njit(cache=True,fastmath=True)
def samp(h,x,z,dx):
    n=h.shape[0]; u=x/dx; v=z/dx
    if u<1 or v<1 or u>n-3 or v>n-3: return -1e3
    i=int(v);j=int(u);a=u-j;b=v-i
    return (h[i,j]*(1-a)+h[i,j+1]*a)*(1-b)+(h[i+1,j]*(1-a)+h[i+1,j+1]*a)*b
@njit(parallel=True,cache=True,fastmath=True)
def render(h,snow,ao,dx,cam,fwd,right,up,tanh,W,H,sun,far,C):
    img=np.zeros((H,W,3),np.float32); dep=np.zeros((H,W),np.float32); hm=h.max()
    for py in prange(H):
        for px in range(W):
            sx=(2*(px+.5)/W-1)*tanh*W/H; sy=(1-2*(py+.5)/H)*tanh
            d=fwd+right*sx+up*sy; d=d/np.sqrt((d*d).sum())
            t=30.0;hit=False;pt=t
            while t<far:
                x=cam[0]+d[0]*t;y=cam[1]+d[1]*t;z=cam[2]+d[2]*t
                if y>hm and d[1]>=0: break
                g=samp(h,x,z,dx)
                if g<-500: 
                    if t>2000: break
                if y<g: hit=True;break
                pt=t; t+=max(2.0,.35*(y-g),t*.0012)
            if hit:
                lo=pt;hi=t
                for k in range(8):
                    m=.5*(lo+hi)
                    if cam[1]+d[1]*m<samp(h,cam[0]+d[0]*m,cam[2]+d[2]*m,dx): hi=m
                    else: lo=m
                t=hi;x=cam[0]+d[0]*t;z=cam[2]+d[2]*t;y=samp(h,x,z,dx)
                e=max(dx*.6,t*.0008)
                nx=samp(h,x-e,z,dx)-samp(h,x+e,z,dx);nz=samp(h,x,z-e,dx)-samp(h,x,z+e,dx);ny=2*e
                q=1/math.sqrt(nx*nx+ny*ny+nz*nz);nx*=q;ny*=q;nz*=q
                s=samp(snow,x,z,dx);o=samp(ao,x,z,dx)
                ndl=max(0.0,nx*sun[0]+ny*sun[1]+nz*sun[2]);lit=1.0
                if ndl>0:
                    r=20.0
                    while r<9000:
                        yy=y+sun[1]*r+3
                        if yy>hm: break
                        c=samp(h,x+sun[0]*r,z+sun[2]*r,dx)
                        if yy<c: lit=0.0;break
                        r+=max(6.0,.4*(yy-c))
                f=1-math.exp(-t/26000)
                for q3 in range(3):
                    al=C[0,q3]*s+C[1,q3]*(1-s); cc=al*(C[2,q3]*o*(.5+.5*ny)+C[3,q3]*ndl*lit)
                    img[py,px,q3]=cc*(1-f)+C[4,q3]*f
                dep[py,px]=t
            else:
                v=max(0,d[1])
                for q3 in range(3): img[py,px,q3]=C[5,q3]*math.exp(-v*7)+C[6,q3]*(1-math.exp(-v*7))
    return img,dep
def fields2(h,sn):
    dx=L/h.shape[0]; ao=np.ones_like(h)
    for s,k in ((12,.022),(40,.008),(160,.0022)): ao*=np.exp(-np.clip((gaussian_filter(h,s/dx*3)-h)*k,-.15,2))
    x=np.clip((sn-.25)/.7,0,1); return (x*x*(3-2*x)).astype(np.float32),ao.astype(np.float32),None
def fields(h):
    dx=L/h.shape[0]; gy,gx=np.gradient(h,dx); sl=np.hypot(gx,gy)
    lap=gaussian_filter(h,2)-h
    snow=1/(1+np.exp((sl-1.02-.02*lap+np.clip((900-h)/900,0,1)*.9)*9))
    ao=np.ones_like(h)
    for s,k in ((3,.022),(10,.008),(40,.0022)): ao*=np.exp(-np.clip((gaussian_filter(h,s)-h)*k,-.15,2))
    return snow.astype(np.float32),ao.astype(np.float32),sl
def cam(pos,look):
    p=np.array(pos,float);f=np.array(look,float)-p;f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,f);return p,f,r,u
def sunv(az,el):
    a,e=math.radians(az),math.radians(el);return np.array([math.sin(a)*math.cos(e),math.sin(e),math.cos(a)*math.cos(e)])
def tone(i,ex=1.0):
    i=np.clip(i*ex,0,None); i=(i*(2.51*i+.03))/(i*(2.43*i+.59)+.14); return (np.clip(i,0,1)**(1/2.2)*255).astype(np.uint8)
def shot(h,F,pos,look,fov,sun,W=960,H=540,out=None,far=40000):
    snow,ao,_=F; p,f,r,u=cam(pos,look); img,dep=render(h,snow,ao,L/h.shape[0],p,f,r,u,math.tan(math.radians(fov/2)),W,H,sunv(*sun),far,COL)
    im=Image.fromarray(tone(img,.75))
    if out: im.save(out)
    return im,dep
def sheet(ims,cols,out):
    w,h=ims[0].size;rows=-(-len(ims)//cols);s=Image.new('RGB',(w*cols,h*rows))
    for i,m in enumerate(ims): s.paste(m,((i%cols)*w,(i//cols)*h))
    s.save(out)
