import sys,numpy as np; from preview import *
nm=sys.argv[1];h=np.load(nm+'.npy').astype(np.float64); F=fields2(h,np.load(nm+'_s.npy').astype(np.float64)); n=h.shape[0]; dx=L/n
from scipy.ndimage import maximum_filter
m=maximum_filter(h,61)==h; pk=sorted([(h[i,j],j*dx,i*dx) for i,j in zip(*np.nonzero(m)) if 3000<j*dx<L-3000 and 3000<i*dx<L-3000],reverse=True)[:6]
for p in pk: print([round(v) for v in p])
Y,px,pz=pk[int(sys.argv[3]) if len(sys.argv)>3 else 0]; ims=[]
D=float(sys.argv[4]) if len(sys.argv)>4 else 7500
for az in range(0,360,30):
    a=math.radians(az); cx,cz=px+math.sin(a)*D,pz+math.cos(a)*D
    cx=min(max(cx,300),L-300);cz=min(max(cz,300),L-300)
    y=max(samp(h,cx,cz,dx)+160,Y*.60)
    ims.append(shot(h,F,(cx,y,cz),(px,Y*.72,pz),32,(az+62,11),640,360)[0])
sheet(ims,3,sys.argv[2])
