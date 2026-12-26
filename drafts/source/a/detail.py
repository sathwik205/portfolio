"""Amplify the eroded base: slope-aligned gullies, buttresses, bedding ledges, crags. Then settle snow. Works on any window."""
import numpy as np, sys, time, math
from numba import njit, prange
from scipy.ndimage import zoom, gaussian_filter, map_coordinates
L=24576.0
@njit(cache=True,inline='always')
def h2(i,j,s):
    a=(i*374761393+j*668265263+s*1274126177)&0xffffffff
    a=((a^(a>>13))*1274126177)&0xffffffff; a=a^(a>>16)
    b=(a*2246822519+3266489917)&0xffffffff; b^=b>>15
    return (a&0xffff)/65536.0,(b&0xffff)/65536.0
@njit(cache=True,fastmath=True)
def gully(x,z,dx_,dz_,s):
    ix=int(math.floor(x));iz=int(math.floor(z));fx=x-ix;fz=z-iz;v=0.0;gx=0.0;gz=0.0;w=0.0;T=6.2831853
    for i in range(-1,3):
        for j in range(-1,3):
            a,b=h2(ix+i,iz+j,s); px=fx-i-a*.8+.4;pz=fz-j-b*.8+.4
            d=px*px+pz*pz;q=math.exp(-d*2.2);w+=q
            m=(px*dx_+pz*dz_)*T; c=math.cos(m);sn=math.sin(m)
            v+=c*q;gx-=sn*dx_*T*q;gz-=sn*dz_*T*q
    return v/w,gx/w,gz/w
@njit(cache=True,fastmath=True)
def vn(x,z,s):
    ix=int(math.floor(x));iz=int(math.floor(z));fx=x-ix;fz=z-iz
    u=fx*fx*fx*(fx*(fx*6-15)+10);v=fz*fz*fz*(fz*(fz*6-15)+10)
    a=0.0
    for i in range(2):
        for j in range(2):
            p,q=h2(ix+i,iz+j,s);g=(fx-i)*(p*2-1)+(fz-j)*(q*2-1)
            a+=g*(u if i else 1-u)*(v if j else 1-v)
    return a*1.6
@njit(cache=True,fastmath=True,inline='always')
def ledge(q,sharp):
    f=q-math.floor(q)
    t=f*f*(3-2*f); t=t*t*(3-2*t)*sharp+t*(1-sharp)
    return t-f
@njit(parallel=True,cache=True,fastmath=True)
def amplify(h,gx0,gz0,dx,ox,oz,lam0,octv,amp):
    n=h.shape[0];o=h.copy()
    for i in prange(n):
        for j in range(n):
            x=ox+j*dx;z=oz+i*dx;gx=float(gx0[i,j]);gz=float(gz0[i,j]);sl=math.hypot(gx,gz)
            rock=min(1.0,max(0.0,(sl-.62)/.6));rock=rock*rock*(3-2*rock)
            cliff=min(1.0,max(0.0,(sl-1.0)/.5))
            lam=lam0;add=0.0
            wx=x+40*vn(x/240,z/240,70)+18*vn(x/110,z/110,71)+6*vn(x/37,z/37,72);wz=z+40*vn(x/240,z/240,75)+18*vn(x/110,z/110,73)+6*vn(x/37,z/37,74)
            for k in range(octv):
                if lam<2.2*dx: break
                m=math.hypot(gx,gz)+1e-4; ux=-gz/m;uz=gx/m
                v,a,b=gully(wx/lam,wz/lam,ux,uz,k+5)
                A=amp*lam*min(m,1.7)*(.20+.80*rock)*(1+.5*cliff)
                r=math.sqrt(max(0.0,.5-.5*v));s=1-r; ds=.25/max(.18,r)
                add+=A*(s-.4);gx+=A*ds*a/lam*.8;gz+=A*ds*b/lam*.8
                lam*=.5
            y=h[i,j]+add; dip=.24*x-.15*z
            q=(y+dip+120*vn(x/420,z/420,81)+34*vn(x/90,z/90,82))/38.0
            q2=(y+dip+80*vn(x/300,z/300,84)+17*vn(x/45,z/45,86))/12.0
            q3=(y+dip+14*vn(x/60,z/60,87)+5*vn(x/14,z/14,88))/4.1
            pt=min(1.0,max(0.0,vn(x/260,z/260,85)*1.7+.55));p2=min(1.0,max(0.0,vn(x/90,z/90,89)*1.8+.6))
            add+=rock*(pt*ledge(q,.7)*24+p2*ledge(q2,.6)*7.0*(.5+.5*cliff)+(ledge(q3,.4)*1.9 if dx<4 else 0.0))
            r=0.0;a=1.0;fr=1/46.0
            for k in range(6):
                if 1/fr<2.5*dx: break
                r+=a*(abs(vn(x*fr+y*fr*.5,z*fr-y*fr*.3,90+k))-.3);a*=.52;fr*=2.07
            add+=rock*r*(11+9*cliff)
            o[i,j]=h[i,j]+add
    return o
@njit(cache=True,fastmath=True,parallel=True)
def settle(h,sn,dx,it,lim):
    n=h.shape[0]
    for t in range(it):
        for c0 in range(3):
            for i in prange(0,(n-2)//3):
                i3=1+i*3+c0
                if i3>=n-1: continue
                for j in range(1,n-1):
                    if sn[i3,j]<=.01: continue
                    c=h[i3,j]+sn[i3,j];b=0.0;bi=0;bj=0
                    for di in (-1,0,1):
                        for dj in (-1,0,1):
                            if di==0 and dj==0: continue
                            d=dx*(1.4142 if di and dj else 1.0);s=(c-h[i3+di,j+dj]-sn[i3+di,j+dj])/d
                            if s>b: b=s;bi=di;bj=dj
                    if b>lim[i3,j]:
                        m=min(sn[i3,j],.35*(b-lim[i3,j])*dx);sn[i3,j]-=m;sn[i3+bi,j+bj]+=m
    return sn
@njit(parallel=True,cache=True,fastmath=True)
def noise2(n,dx,ox,oz,f,s):
    o=np.zeros((n,n),np.float32)
    for i in prange(n):
        for j in range(n): x=(ox+j*dx)/f;z=(oz+i*dx)/f;o[i,j]=vn(x,z,s)+.5*vn(x*2.1,z*2.1,s+1)+.25*vn(x*4.3,z*4.3,s+2)
    return o
def build(src,VEX,ox,oz,size,N,snowline=(.16,.22),depth=5.0,top=None,its=14):
    t=time.time();h=np.load(src).astype(np.float32)*VEX;n0=h.shape[0];d0=L/n0;dx=size/N;top=top or h.max()
    lo=(np.arange(N)*dx+oz)/d0;la=(np.arange(N)*dx+ox)/d0
    a0,a1=max(0,int(lo[0])-40),min(n0,int(lo[-1])+42);b0,b1=max(0,int(la[0])-40),min(n0,int(la[-1])+42);sub=h[a0:a1,b0:b1]
    from scipy.ndimage import spline_filter
    cf=spline_filter(sub.astype(np.float64),order=3,mode='nearest')
    H=np.empty((N,N),np.float32)
    for k in range(0,N,512):
        yy,xx=np.meshgrid(lo[k:k+512]-a0,la-b0,indexing='ij');H[k:k+512]=map_coordinates(cf,[yy,xx],order=3,mode='nearest',prefilter=False)
    gz,gx=np.gradient(gaussian_filter(H,12/dx),dx)
    o=amplify(H,gx.astype(np.float32),gz.astype(np.float32),dx,ox,oz,620.0,9,.105);print('amp',round(time.time()-t,1),flush=True)
    line=np.clip((o-top*snowline[0])/(top*snowline[1]),0,1)
    sn=(depth*line*line*(3-2*line)).astype(np.float32)
    c=gaussian_filter(o,14/dx)-o; sn*=np.clip(1+c*.05,.75,1.8)
    nz=noise2(N,dx,ox,oz,70.0,120)
    sn=settle(o,sn,dx,max(8,int(its*min(2.5,6/dx))),(1.06+.42*nz).astype(np.float32))
    # wind-plastered snow that sticks to rough ground above its resting angle
    gz,gx=np.gradient(gaussian_filter(o,4/dx),dx);sl=np.hypot(gx,gz);c2=gaussian_filter(o,7/dx)-o
    nf=noise2(N,dx,ox,oz,26.0,140)
    big=noise2(N,dx,ox,oz,330.0,160);c3=gaussian_filter(o,34/dx)-o;gz,gx=np.gradient(gaussian_filter(o,9/dx),dx);s9=np.hypot(gx,gz)
    pl=np.clip(.66+.95*np.maximum(np.tanh(c3/7.0),-.42-.5*np.clip(nz,0,1))+.24*nf+.30*nz+.60*big+np.clip(c2,-.5,2.0)*.16-(s9-1.22)*1.5-(sl-s9)*.32+np.clip(1.02-s9,0,.5)*1.5,0,1)*line; sn=np.maximum(sn,(pl*.95).astype(np.float32))*np.clip(1.25-np.clip(s9-1.5,0,2)*1.2-np.clip(-c3/12,0,1)*.8*np.clip(s9-.8,0,1)*np.clip(.2+1.6*nz,0,1),0,1).astype(np.float32);print('snow',round(time.time()-t,1),flush=True)
    s=o+sn; k=np.clip(sn/1.6,0,1); sm=gaussian_filter(s,3.2/dx); s=s*(1-k*.8)+sm*k*.8
    return s.astype(np.float32),sn.astype(np.float32)
if __name__=='__main__':
    src,out,N,VEX=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4])
    s,sn=build(src,VEX,0,0,L,N);np.save(out,s);np.save(out.replace('.npy','_s.npy'),sn)
