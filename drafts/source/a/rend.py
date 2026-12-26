"""Heightfield path tracer: splits a view into neutral sky light, unshadowed sun, sun-horizon angle, depth, height, bounce."""
import numpy as np, math, time
from numba import njit, prange
from preview import cam, sunv, L
from detail import vn
@njit(cache=True,fastmath=True,inline='always')
def bil(h,x,z,dx,ox,oz):
    n=h.shape[0];u=(x-ox)/dx;v=(z-oz)/dx
    j=int(u);i=int(v)
    if u<0 or v<0 or j>=n-1 or i>=n-1: return -1e4
    a=u-j;b=v-i
    return (h[i,j]*(1-a)+h[i,j+1]*a)*(1-b)+(h[i+1,j]*(1-a)+h[i+1,j+1]*a)*b
@njit(cache=True,fastmath=True)
def H(g,p,x,z,dx,pdx,pox,poz):
    # fine patch near the camera where there is one
    if p.shape[0]>8:
        y=bil(p,x,z,pdx,pox,poz)
        if y>-5e3: return y
    return bil(g,x,z,dx,0.0,0.0)
@njit(cache=True,fastmath=True)
def rnd(a,b,c):
    q=(a*73856093^b*19349663^c*83492791)&0xffffffff
    q=((q^(q>>13))*1274126177)&0xffffffff;q^=q>>16;q=(q*2246822519)&0xffffffff;q^=q>>15
    return (q&0xffffff)/16777216.0
@njit(parallel=True,cache=True,fastmath=True)
def trace(g,s,ao,sunl,p,ps,pr,cam_,f,r,u,th,W,HH,sun,sunref,nray,far,pp,mt):
    # out: 0-2 sky-lit rgb, 3 sun lum, 4 dist, 5 horizon angle deg, 6 height, 7 bounce lum, 8 alpha
    out=np.zeros((HH,W,9),np.float32);dx,pdx,pox,poz=pr
    hm=max(g.max(),p.max() if p.shape[0]>8 else 0.0);sl=math.hypot(sun[0],sun[2]);ax=sun[0]/sl;az=sun[2]/sl
    for y in prange(HH):
        for x in range(W):
            sx=(2*(x+.5)/W-1-pp[0])*th*W/HH;sy=(1-2*(y+.5)/HH-pp[1])*th
            d0=f[0]+r[0]*sx+u[0]*sy;d1=f[1]+r[1]*sx+u[1]*sy;d2=f[2]+r[2]*sx+u[2]*sy
            q=1/math.sqrt(d0*d0+d1*d1+d2*d2);d0*=q;d1*=q;d2*=q
            t=8.0;pt=t;hit=False
            while t<far:
                yy=cam_[1]+d1*t
                if yy>hm and d1>=0: break
                h=H(g,p,cam_[0]+d0*t,cam_[2]+d2*t,dx,pdx,pox,poz)
                if h<-5e3:
                    if t>3000: break
                    h=-500.0
                if yy<h: hit=True;break
                pt=t;t+=max(.4,.3*(yy-h),t*.0006)
            if not hit: continue
            lo=pt;hi=t
            for k in range(9):
                m=.5*(lo+hi)
                if cam_[1]+d1*m<H(g,p,cam_[0]+d0*m,cam_[2]+d2*m,dx,pdx,pox,poz): hi=m
                else: lo=m
            t=hi;X=cam_[0]+d0*t;Z=cam_[2]+d2*t;Y=H(g,p,X,Z,dx,pdx,pox,poz)
            near=p.shape[0]>8 and bil(p,X,Z,pdx,pox,poz)>-5e3
            cell=pdx if near else dx
            e=max(cell*.75,t*th*2/HH*.7)
            nx=H(g,p,X-e,Z,dx,pdx,pox,poz)-H(g,p,X+e,Z,dx,pdx,pox,poz)
            nz=H(g,p,X,Z-e,dx,pdx,pox,poz)-H(g,p,X,Z+e,dx,pdx,pox,poz);ny=2*e
            sn=bil(ps,X,Z,pdx,pox,poz) if near else bil(s,X,Z,dx,0.0,0.0)
            sl_=math.hypot(nx,nz)/ny
            # rock grain finer than the mesh, stretched along the bedding
            q1=.5*vn(X/9,Y/4.5+Z/9,31)+.35*vn(X/3.5+Y/3,Z/3.5+Y/2,32);
            br=vn(X/23,Z/23+Y/17,33)
            sm=(sn-.16+.40*br)/.70;sm=min(1.0,max(0.0,sm));sm=sm*sm*(3-2*sm)
            rk=1-sm;tr=min(1.0,max(0.0,-sn*2.2)) if sn<0 else 0.0
            if tr>0: rk=0.0;sm=0.0
            nx+=rk*ny*.55*(vn(X/5,Y/3.2+Z/5,41)+.6*vn(X/2,Y/1.6+Z/2,42));nz+=rk*ny*.55*(vn(X/5+9,Y/3.2+Z/5,43)+.6*vn(X/2+5,Y/1.6+Z/2,44))
            q=1/math.sqrt(nx*nx+ny*ny+nz*nz);nx*=q;ny*=q;nz*=q
            dp=Y+.24*X-.15*Z+38*vn(X/210,Z/210,56);band=vn(dp/64,X/1400+Z/1400,51)+.45*vn(dp/21,X/700-Z/700,57)*(1 if t<9000 else 9000/t);tone=(.155+.05*band+.055*q1)*(1+.55*vn(X/310,Z/310,52)+.3*vn(X/75,Z/75+Y/60,58))
            tone=max(.05,tone)
            # below the snow: heath and grass (mt = green amount, tree line)
            gr=mt[0]*min(1.0,max(0.0,(1.25-sl_)/.5))*min(1.0,max(0.0,(mt[1]-Y)/mt[2]))
            tx=.55+.45*vn(X/18,Z/18,53)+.5*vn(X/160,Z/160,54)+.3*vn(X/4,Z/4,55)
            ar=tone*1.03*(1-gr)+gr*(mt[3]+mt[6]*tx);ag=tone*(1-gr)+gr*(mt[4]+mt[7]*tx);ab=tone*.97*(1-gr)+gr*(mt[5]+mt[8]*tx)
            if tr>0:
                kv=-sn;ar=ar*(1-tr)+tr*(.020+.022*kv);ag=ag*(1-tr)+tr*(.034+.030*kv);ab=ab*(1-tr)+tr*(.016+.012*kv);rk=1.0
            ar=ar*rk+.86*sm;ag=ag*rk+.88*sm;ab=ab*rk+.91*sm
            ndl=nx*sun[0]+ny*sun[1]+nz*sun[2];wrap=.10*sm
            ndl=max(0.0,(ndl+wrap)/(1+wrap))
            # sky dome
            if abs(ny)<.99: bx=nz;bz=-nx;q=1/math.sqrt(bx*bx+bz*bz);bx*=q;bz*=q
            else: bx=1.0;bz=0.0
            # tangent b=(bx,0,bz), c=n x b
            cx=ny*bz-0.0;cy=nz*bx-nx*bz;cz=-ny*bx
            sr=0.0;bo=0.0;j1=rnd(x,y,1);j2=rnd(x,y,2)
            for k in range(nray):
                u1=(k+j1)/nray;ph=6.2831853*((k*.61803398875+j2)%1.0)
                rr=math.sqrt(u1);a=rr*math.cos(ph);b=rr*math.sin(ph);c=math.sqrt(1-u1)
                e0=bx*a+cx*b+nx*c;e1=cy*b+ny*c;e2=bz*a+cz*b+nz*c
                w=cell*1.2+t*.0006;blocked=False;X2=X+nx*w;Y2=Y+ny*w;Z2=Z+nz*w
                while w<3500:
                    yy=Y2+e1*w
                    if yy>hm: break
                    h=H(g,p,X2+e0*w,Z2+e2*w,dx,pdx,pox,poz)
                    if h<-5e3: break
                    if yy<h: blocked=True;break
                    w+=max(cell*1.2,.45*(yy-h),w*.14)
                if blocked:
                    X3=X2+e0*w;Z3=Z2+e2*w;q3=bil(s,X3,Z3,dx,0.0,0.0);al=.80*min(1.0,max(.12,q3));al=max(al,.13) if q3>=0 else .05
                    sr+=al*bil(ao,X3,Z3,dx,0.0,0.0)*.9;bo+=al*bil(sunl,X3,Z3,dx,0.0,0.0)
                elif e1>-.02: sr+=.78+.5*math.exp(-max(e1,0.0)*4.0)
                else: sr+=.45
            sr/=nray;bo/=nray
            # horizon angle toward the sun
            ha=-6.0;w=cell*2.5+t*.0012
            while w<15000:
                h=H(g,p,X+ax*w,Z+az*w,dx,pdx,pox,poz)
                if h<-5e3: break
                v=(h-Y-.6-w*.004)/w
                if v>ha: ha=v
                w*=1.035;w+=cell*.6
            lum=.3*ar+.59*ag+.11*ab
            o=out[y,x]
            o[0]=ar*sr;o[1]=ag*sr;o[2]=ab*sr;o[3]=lum*ndl;o[4]=t;o[5]=math.degrees(math.atan(ha));o[6]=Y;o[7]=lum*bo;o[8]=1
    return out
@njit(parallel=True,cache=True,fastmath=True)
def sunmap(g,dx,sun):
    n=g.shape[0];o=np.zeros((n,n),np.float32);hm=g.max()
    for i in prange(1,n-1):
        for j in range(1,n-1):
            nx=g[i,j-1]-g[i,j+1];nz=g[i-1,j]-g[i+1,j];ny=2*dx;q=1/math.sqrt(nx*nx+ny*ny+nz*nz)
            d=(nx*sun[0]+ny*sun[1]+nz*sun[2])*q
            if d<=0: continue
            w=dx*3;lit=1.0
            while w<9000:
                yy=g[i,j]+sun[1]*w
                if yy>hm: break
                h=bil(g,j*dx+sun[0]*w,i*dx+sun[2]*w,dx,0.0,0.0)
                if yy<h: lit=0.0;break
                w+=max(dx*1.5,.5*(yy-h))
            o[i,j]=d*lit
    return o
class World:
    def __init__(s,name):
        from scipy.ndimage import gaussian_filter,zoom
        s.g=np.load(name+'.npy').astype(np.float32);s.s=np.load(name+'_s.npy').astype(np.float32);s.dx=L/s.g.shape[0]
        a=np.ones_like(s.g)
        for m,k in ((30,.010),(120,.0030),(400,.0010)): a*=np.exp(-np.clip((gaussian_filter(s.g,m/s.dx)-s.g)*k,-.15,2))
        s.ao=np.clip(a,0,1.15).astype(np.float32)
        s.p=np.zeros((2,2),np.float32);s.ps=s.p;s.pr=(s.dx,1.0,0.0,0.0)
    def y(s,x,z): return bil(s.g,x,z,s.dx,0.0,0.0)
    def view(s,pos,look,fov,W,H,saz,sel=13,ss=1.0,nray=24,far=45000,pp=(0,0),mt=(0,900,400)):
        from PIL import Image
        t=time.time();c,f,r,u=cam(pos,look);sv=sunv(saz,sel);sm=sunmap(s.g[::2,::2].copy(),s.dx*2,sunv(saz,8))
        w,h=int(W*ss),int(H*ss)
        o=trace(s.g,s.s,s.ao,np.repeat(np.repeat(sm,2,0),2,1),s.p,s.ps,s.pr,c,f,r,u,math.tan(math.radians(fov/2)),w,h,sv,sv,nray,far,np.array(pp,float),np.array(tuple(mt)+((.075,.105,.045,.035,.045,.012) if len(mt)==3 else ()),float))
        if ss!=1:
            # area downsample, colours weighted by coverage so no dark fringe
            a=o[...,8:9];o[...,:8]*=a
            o=np.stack([np.asarray(Image.fromarray(o[...,k]).resize((W,H),Image.BOX if float(ss).is_integer() else Image.LANCZOS)) for k in range(9)],-1)
            o=np.clip(o,None if False else -1e9,1e9);a=np.clip(o[...,8:9],1e-4,1);o=np.concatenate([o[...,:8]/a,np.clip(o[...,8:9],0,1)],-1)
        print('view',W,H,ss,nray,round(time.time()-t,1),'s',flush=True)
        return o,dict(pos=list(map(float,pos)),look=list(map(float,look)),fov=fov,saz=saz)
def quick(o,el,haze=26000,skyc=(.30,.42,.66),sunc=(3.0,2.0,1.25),ex=.9,top=(.16,.25,.42),hor=(.66,.56,.55),mist=None):
    """stand-in for the page shader, to judge a frame"""
    from preview import tone
    a=o[...,8:9];A=np.clip(o[...,:3],0,None);lum=A@np.array([.3,.59,.11])+1e-5
    lit=np.clip((el-o[...,5])/1.0+.5,0,1);lit=lit*lit*(3-2*lit)
    chroma=A/lum[...,None];su=(o[...,3]*lit)[...,None]*chroma*np.array(sunc);bo=o[...,7:8]*np.array(sunc)*.8*chroma
    c=A*np.array(skyc)+su+bo
    f=1-np.exp(-o[...,4:5]/haze);yv=np.linspace(0,1,o.shape[0])[:,None,None]
    hz=np.array(hor)
    if mist: 
        y0,sc,dn=mist;m=1-np.exp(-np.clip(np.exp(-(o[...,6:7]-y0)/sc),0,60)*o[...,4:5]*dn);f=1-(1-f)*(1-m)
    c=c*(1-f)+hz*.9*f
    sky=np.array(top)+(hz-np.array(top))*np.clip(yv*1.7,0,1)**2.2
    return tone(c*a+sky*(1-a),ex)
def patch(w,src,vex,ox,oz,size,N,cache=None,**k):
    import os
    from detail import build
    if cache and os.path.exists(cache+'.npy'): w.p=np.load(cache+'.npy');w.ps=np.load(cache+'_s.npy')
    else:
        w.p,w.ps=build(src,vex,ox,oz,size,N,top=float(np.load(src).max()*vex),**k)
        if cache: np.save(cache+'.npy',w.p);np.save(cache+'_s.npy',w.ps)
    w.pr=(w.dx,size/N,float(ox),float(oz));return w
@njit(parallel=True,cache=True,fastmath=True)
def forest(g,s,gx,gz,dx,ox,oz,sp,hmin,hmax,line,band,lake,dens):
    """conifers as small cones on a jittered grid; stored as negative snow so the tracer colours them"""
    n=g.shape[0];c=np.zeros((n,n),np.float32);id_=np.zeros((n,n),np.float32)
    for i in prange(n):
        z=oz+i*dx
        for j in range(n):
            x=ox+j*dx;ci=int(math.floor(z/sp));cj=int(math.floor(x/sp));best=0.0;bk=0.0
            for a in range(-1,2):
                for b in range(-1,2):
                    r1=rnd(ci+a+50000,cj+b+50000,7);r2=rnd(ci+a+50000,cj+b+50000,8);r3=rnd(ci+a+50000,cj+b+50000,9)
                    tx=(cj+b+.15+.7*r1)*sp;tz=(ci+a+.15+.7*r2)*sp
                    u=int((tx-ox)/dx);v=int((tz-oz)/dx)
                    if u<1 or v<1 or u>=n-1 or v>=n-1: continue
                    y=g[v,u]
                    if y<lake+3: continue
                    sl=math.hypot(gx[v,u],gz[v,u])
                    big=vn(tx/520,tz/520,61)+.55*vn(tx/170,tz/170,62)+.25*vn(tx/60,tz/60,63)
                    ln=line+band*(big*.9+.3*vn(tx/90,tz/90,64))
                    p=dens+1.25*big-max(0.0,sl-.75)*1.6-max(0.0,(y-ln)/70.0)
                    if r3>p: continue
                    ht=(hmin+(hmax-hmin)*(.35*r3/max(p,.01)+.65*rnd(ci+a+50000,cj+b+50000,10)))*(1-.45*min(1.0,max(0.0,(y-ln+140)/160.0)))
                    R=ht*.27+dx*.35;d=math.hypot(x-tx,z-tz)
                    q=1-d/R
                    if q>0:
                        q=q**.85;q+=.10*vn(x/1.1,z/1.1,66)*(1 if dx<1 else 0)
                        if ht*q>best: best=ht*q;bk=.55+.45*r1
            c[i,j]=best;id_[i,j]=bk
    return c,id_
def plant(w,line=620.,band=130.,lake=-1.,dens=.55,patch_only=False):
    from scipy.ndimage import gaussian_filter
    for which in ('p','g'):
        g,s,dx,ox,oz=(w.p,w.ps,w.pr[1],w.pr[2],w.pr[3]) if which=='p' else (w.g,w.s,w.dx,0.,0.)
        if g.shape[0]<8 or (patch_only and which=='g'): continue
        a=gaussian_filter(g,18/dx);gz,gx=np.gradient(a,dx)
        sp,h0,h1=(7.5,8.,17.) if dx<2 else (10.5,11.,20.)
        c,k=forest(g,s,gx.astype(np.float32),gz.astype(np.float32),dx,ox,oz,sp,h0,h1,line,band,lake,dens)
        g=g+c;s=np.where(c>.6,-k,s).astype(np.float32)
        if which=='p': w.p,w.ps=g.astype(np.float32),s
        else: w.g,w.s=g.astype(np.float32),s
    return w
