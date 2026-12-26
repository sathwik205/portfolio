import sys,numpy as np; from preview import *
h=np.load(sys.argv[1]).astype(np.float64); F=fields2(h,np.load(sys.argv[1].replace('.npy','_s.npy')).astype(np.float64)); n=h.shape[0]; dx=L/n
i=np.unravel_index(np.argmax(h),h.shape); px,pz=i[1]*dx,i[0]*dx; pk=h.max(); ims=[]
for az,D in ((0,8000),(120,9000),(180,9000),(240,9000)):
    a=math.radians(az); cx,cz=px+math.sin(a)*D,pz+math.cos(a)*D
    cx=min(max(cx,800),L-800);cz=min(max(cz,800),L-800)
    y=max(samp(h,cx,cz,dx)+250,pk*.62)
    ims.append(shot(h,F,(cx,y,cz),(px,pk*.62,pz),28,(az+70,12),960,540)[0])
sheet(ims,2,sys.argv[2])
