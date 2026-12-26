import sys,numpy as np; from preview import *
h=np.load(sys.argv[1]).astype(np.float64); F=fields(h); n=h.shape[0]; dx=L/n
i=np.unravel_index(np.argmax(h),h.shape); px,pz=i[1]*dx,i[0]*dx; print('peak',px,pz,h.max())
top=Image.fromarray((255*(h/h.max())).astype(np.uint8)).resize((960,960))
ims=[]
for az in range(0,360,60):
    a=math.radians(az); D=9500; cx,cz=px+math.sin(a)*D,pz+math.cos(a)*D
    cx=min(max(cx,800),L-800);cz=min(max(cz,800),L-800)
    g=samp(h,cx,cz,dx); y=max(g+300,h.max()*.62)
    ims.append(shot(h,F,(cx,y,cz),(px,h.max()*.62,pz),30,(az+70,9),640,360)[0])
sheet(ims,3,sys.argv[2])
