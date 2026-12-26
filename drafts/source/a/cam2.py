# hunt for lower views: valley looking up at the range, and a drowned valley (lake)
import sys,numpy as np; from preview import *
from scipy.ndimage import maximum_filter
h=np.load('d8.npy').astype(np.float64);sn=np.load('d8_s.npy').astype(np.float64);lake=float(sys.argv[2]);h=np.maximum(h,lake)
COL[1]=[.075,.095,.045];COL[2]=[.30,.38,.50];COL[3]=[3.0,2.7,2.2];COL[4]=[.50,.58,.66]
sn=np.where(h<=lake+.5,0,sn*np.clip((h-700)/500,0,1));F=fields2(h,sn);n=h.shape[0];dx=L/n;ims=[]
rng=np.random.default_rng(int(sys.argv[3]));k=0;P=[(14604,11778),(14070,11754),(13506,8634),(16230,12258)]
while len(ims)<12 and k<4000:
    k+=1;x,z=rng.uniform(2500,L-2500,2);g=samp(h,x,z,dx)
    if g>lake+.3: continue
    p=P[rng.integers(len(P))];d=math.hypot(p[0]-x,p[1]-z)
    if not 3500<d<10500: continue
    # open water ahead
    ux,uz=(p[0]-x)/d,(p[1]-z)/d; w=0
    while w<3500 and samp(h,x+ux*w,z+uz*w,dx)<=lake+.3: w+=20
    if w<float(sys.argv[4]): continue
    im,_=shot(h,F,(x,lake+40,z),(p[0],lake+520,p[1]),38,(math.degrees(math.atan2(-ux,-uz))+70,24),640,360);ims.append(im);print(len(ims),round(x),round(z),p,round(w),flush=True)
sheet(ims,3,sys.argv[1])
