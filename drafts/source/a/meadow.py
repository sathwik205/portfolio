"""Four stands of conifers on a meadow. One tree per customer: K-Means (k=4) and PCA on the project's own sales data; height follows spend."""
from rend import *; from PIL import Image; import sys
W,H,ss,nr,name=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
S=1360.;N=4096;dx=S/N;rng=np.random.default_rng(12)
q=np.load('cust_raw.npz');P,l,X=q['P'],q['l'],q['X']
C=np.stack([P[l==j].mean(0) for j in range(4)]);take=np.concatenate([rng.permutation(np.nonzero(l==j)[0])[:int(round((l==j).sum()*1400/len(l)))] for j in range(4)])
th=math.radians(28);R=np.array([[math.cos(th),-math.sin(th)],[math.sin(th),math.cos(th)]])
def place(i): return C[l[i]]*np.array([178.,150.])+(P[i]-C[l[i]])*np.array([46.,44.])
T=np.array([place(i) for i in take])@R.T;T-=((T.max(0)+T.min(0))/2)
sp=X[take,2];rk=np.argsort(np.argsort(sp))/len(sp);HT=7+16*rk**1.3
# keep trunks apart
for it in range(60):
    from scipy.spatial import cKDTree
    k=cKDTree(T);pr=k.query_pairs(8.5,output_type='ndarray')
    if len(pr)==0:break
    d=T[pr[:,0]]-T[pr[:,1]];n=np.maximum(np.hypot(d[:,0],d[:,1]),1e-3)[:,None];mv=d/n*(8.5-n)*.3;np.add.at(T,pr[:,0],mv);np.add.at(T,pr[:,1],-mv)
T=T+S/2;print('trees',len(T),np.bincount(l[take]),flush=True)
from detail import noise2
g=noise2(N,dx,0,0,300.,5)*13+noise2(N,dx,0,0,62.,9)*1.7+noise2(N,dx,0,0,7.,11)*.16+noise2(N,dx,0,0,1.6,15)*.07+np.linspace(26,0,N)[:,None].astype(np.float32)
# a stream bed wandering through
yy,xx=np.mgrid[0:N,0:N]*dx;sx=S*.5+90*np.sin(yy/150)+46*np.sin(yy/61+1)+(yy-S/2)*.35
@njit(parallel=True,cache=True,fastmath=True)
def trees(g,T,HT,dx):
    n=g.shape[0];c=np.zeros((n,n),np.float32);k=np.zeros((n,n),np.float32)
    for m in range(len(T)):
        x,z,h=T[m,0],T[m,1],HT[m];R=1.0+h*.19;j0=int((x-R*1.4)/dx);j1=int((x+R*1.4)/dx)+1;i0=int((z-R*1.4)/dx);i1=int((z+R*1.4)/dx)+1;b=g[int(z/dx),int(x/dx)]
        tn=.45+.55*rnd(m,3,4)
        for i in range(max(0,i0),min(n,i1)):
            for j in range(max(0,j0),min(n,j1)):
                X=j*dx-x;Z=i*dx-z;d=math.sqrt(X*X+Z*Z);a=math.atan2(Z,X)
                # branches: ragged in angle, stepped in height
                f=1+.30*vn(a*2.6+m*7.7,d*.9+m,21)+.20*vn(a*6.1+m*3.3,d*1.7,22)
                q=1-d/(R*f)
                if q<=0: continue
                w=q*7.5+vn(a*1.9,m*1.3,23)*1.2;st=w-math.floor(w);y=h*(q**.92)+ (st-.5)*h*.05
                y=b+y-g[i,j]
                if y>c[i,j]: c[i,j]=y;k[i,j]=tn*(.65+.5*q)
    return c,k
c,k=trees(g.astype(np.float32),T,HT,dx)
w=World.__new__(World);w.dx=S*3/64;w.g=np.full((66,66),-300.,np.float32);w.s=np.zeros((66,66),np.float32);w.ao=np.ones((66,66),np.float32)
w.p=(g+c).astype(np.float32);w.ps=np.where(c>.35,-np.clip(k,.2,1),0).astype(np.float32);w.pr=(w.dx,dx,0.,0.)
cx=cz=S/2
if name.endswith('-m'): pos=(cx+40,470.,cz+430);look=(cx,8.,cz-20);fov=66
else: pos=(cx-60,360.,cz+640);look=(cx+10,8.,cz-5);fov=40
o,m=w.view(pos,look,fov,W,H,-62,sel=22,ss=ss,nray=nr,far=3000,mt=(1.0,9e3,100.,.200,.170,.092,.060,.045,.020))
np.save('o_'+name+'.npy',o);import json;json.dump(m,open('m_'+name+'.json','w'))
Image.fromarray(quick(o,12,haze=9000,skyc=(.17,.23,.36),sunc=(3.3,2.3,1.35),ex=1.0)).save('v_'+name+'.png')
