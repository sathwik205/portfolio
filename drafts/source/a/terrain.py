"""Eroded mountain range: stream-power (FastScape style) erosion, multi-resolution, then thermal limiting."""
import numpy as np, sys, time, heapq
from numba import njit, prange
from scipy.ndimage import zoom, gaussian_filter, map_coordinates
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 3
OUT=sys.argv[2] if len(sys.argv)>2 else 'terr.npy'
FINAL=int(sys.argv[3]) if len(sys.argv)>3 else 2048
L=24576.0
UP=float(sys.argv[4]) if len(sys.argv)>4 else 240
rng=np.random.default_rng(SEED)

def vnoise(n,freq,seed):
    r=np.random.default_rng(seed); g=r.normal(size=(freq+3,freq+3)); y=np.linspace(0,freq,n,endpoint=False)+1
    yy,xx=np.meshgrid(y,y,indexing='ij'); return map_coordinates(g,[yy,xx],order=3,mode='nearest')
def fbm(n,f0,oct,seed,gain=.5):
    o=np.zeros((n,n)); a=1; f=f0
    for i in range(oct):
        if f>n//2: break
        o+=a*vnoise(n,f,seed+i*17); a*=gain; f*=2
    return o

D=np.array([[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]])
@njit(cache=True)
def fill(h,eps):
    n=h.shape[0]; f=h.copy(); seen=np.zeros((n,n),np.uint8); q=[(0.0,0)]; q.pop()
    for i in range(n):
        for a,b in ((0,i),(n-1,i),(i,0),(i,n-1)):
            if not seen[a,b]: seen[a,b]=1; heapq.heappush(q,(f[a,b],a*n+b))
    while q:
        z,k=heapq.heappop(q); i=k//n; j=k%n
        for di in (-1,0,1):
            for dj in (-1,0,1):
                a=i+di;b=j+dj
                if a<0 or b<0 or a>=n or b>=n or seen[a,b]: continue
                seen[a,b]=1
                if f[a,b]<=z: f[a,b]=z+eps
                heapq.heappush(q,(f[a,b],a*n+b))
    return f
@njit(cache=True)
def receivers(f,dx):
    n=f.shape[0]; rec=np.arange(n*n); dist=np.ones(n*n)*dx
    for i in range(1,n-1):
        for j in range(1,n-1):
            best=0.0;r=i*n+j;dd=dx
            for di in (-1,0,1):
                for dj in (-1,0,1):
                    if di==0 and dj==0: continue
                    d=dx*(1.41421356 if di and dj else 1.0)
                    s=(f[i,j]-f[i+di,j+dj])/d
                    if s>best: best=s;r=(i+di)*n+j+dj;dd=d
            rec[i*n+j]=r;dist[i*n+j]=dd
    return rec,dist
@njit(cache=True)
def step(h,f,U,K,dt,m,dx,rec,dist,order,smax):
    n=h.shape[0]; N=n*n; A=np.ones(N)*dx*dx; hf=h.ravel(); Uf=U.ravel(); Kf=K.ravel(); sm=smax.ravel()
    for k in range(N-1,-1,-1):
        c=order[k]
        if rec[c]!=c: A[rec[c]]+=A[c]
    for k in range(N):
        c=order[k]; r=rec[c]
        if r==c: continue
        F=Kf[c]*dt*A[c]**m/dist[c]
        v=(hf[c]+Uf[c]*dt+F*hf[r])/(1+F)
        lim=hf[r]+sm[c]*dist[c]
        if v>lim: v=lim
        hf[c]=v
    return A
@njit(cache=True)
def order_of(rec):
    N=rec.size; cnt=np.zeros(N+1,np.int64)
    for i in range(N):
        cnt[rec[i]+1]+=1
    for i in range(N): cnt[i+1]+=cnt[i]
    don=np.zeros(N,np.int64); pos=cnt.copy()
    for i in range(N): don[pos[rec[i]]]=i; pos[rec[i]]+=1
    out=np.zeros(N,np.int64); k=0; st=np.zeros(N,np.int64)
    for i in range(N):
        if rec[i]==i:
            sp=0; st[0]=i; sp=1
            while sp>0:
                sp-=1; c=st[sp]; out[k]=c;k+=1
                for q in range(cnt[c],cnt[c+1]):
                    if don[q]!=c: st[sp]=don[q]; sp+=1
    return out
@njit(cache=True)
def thermal(h,smax,dx,it):
    n=h.shape[0]
    for t in range(it):
        g=h.copy()
        for i in range(1,n-1):
            for j in range(1,n-1):
                for di,dj in ((0,1),(1,0),(1,1),(1,-1)):
                    a=i+di;b=j+dj; d=dx*(1.41421356 if di and dj else 1.0)
                    s=h[i,j]-h[a,b]; lim=.5*(smax[i,j]+smax[a,b])*d
                    if s>lim: e=.18*(s-lim); g[i,j]-=e; g[a,b]+=e
                    elif -s>lim: e=.18*(-s-lim); g[i,j]+=e; g[a,b]-=e
        h[:]=g
    return h

def uplift(n):
    y,x=np.mgrid[0:n,0:n]/n
    # warped main range running roughly east-west with one dominant massif
    wx=x+.06*fbm(n,3,4,SEED*100+1); wy=y+.06*fbm(n,3,4,SEED*100+2)
    band=np.exp(-((wy-.50)/.17)**2)
    massif=np.exp(-(((wx-.55)/.10)**2+((wy-.52)/.09)**2))
    second=np.exp(-(((wx-.28)/.09)**2+((wy-.62)/.08)**2))
    u=.30+.55*band+.95*massif+.35*second
    u*=1+.22*fbm(n,5,4,SEED*100+3)
    edge=np.clip(np.minimum(np.minimum(x,1-x),np.minimum(y,1-y))/.05,0,1)
    return np.clip(u,.05,None)*edge
t0=time.time()
h=None
for n,iters,dt in ((256,70,1.0),(512,26,.8),(1024,12,.5),(FINAL,7,.3)):
    dx=L/n
    if h is None: h=40*fbm(n,4,7,SEED*100+7)+40; h-=h.min()
    else:
        h=zoom(h,n/h.shape[0],order=3)
        h+=dx*.10*fbm(n,n//8,3,SEED*100+int(n))
    U=uplift(n)*UP; K=np.exp(.45*fbm(n,6,5,SEED*100+11))*3.3*(1.0)
    str_=fbm(n,18,6,SEED*100+13,.62); REL=UP*6.6
    # border at base level
    for it in range(iters):
        f=fill(h,1e-3*dx); rec,dist=receivers(f,dx); od=order_of(rec)
        # pits: lift to filled surface so that flow continues
        h=np.maximum(h,f-0.0)
        e=np.clip(h/REL,0,1.2); smax=np.clip(.62+1.05*e**1.25+.40*str_*(.35+e),.42,2.9)
        A=step(h,f,U,K,dt,.45,dx,rec,dist,od,smax)
    h=thermal(h,smax*.95,dx,14)
    lo=np.clip(1-h/(REL*.42),0,1); g=gaussian_filter(h,90/dx); h=h*(1-.75*lo)+g*.75*lo
    print(n,'relief',h.min(),h.max(),round(time.time()-t0,1),flush=True)
A=A.reshape(h.shape)
np.save(OUT,h.astype(np.float32)); np.save(OUT.replace('.npy','_A.npy'),A.astype(np.float32))
