import sys,numpy as np; from preview import *
h=np.load('d8.npy').astype(np.float64);sn=np.load('d8_s.npy').astype(np.float64)
COL[1]=[.075,.095,.045];COL[2]=[.30,.38,.50];COL[3]=[3.0,2.5,1.9];COL[4]=[.55,.58,.62]
sn=sn*np.clip((h-800)/500,0,1);F=fields2(h,sn);n=h.shape[0];dx=L/n;ims=[]
import preview
rng=np.random.default_rng(int(sys.argv[2]));k=0
while len(ims)<12 and k<4000:
    k+=1;x,z=rng.uniform(4000,L-4000,2);g=samp(h,x,z,dx);a=rng.uniform(0,2*math.pi)
    if not 700<g<1500: continue
    # ground must fall away ahead
    if any(samp(h,x+math.sin(a)*w,z+math.cos(a)*w,dx)>g-120 for w in (500,900,1500,2500,4000)): continue
    ds=[samp(h,x+math.sin(a)*w,z+math.cos(a)*w,dx) for w in (6000,9000)]
    if min(ds)<0: continue
    y=g+60;im,_=shot(h,F,(x,y,z),(x+math.sin(a)*6000,y-520,z+math.cos(a)*6000),30,(math.degrees(a)+55,14),640,360);ims.append(im);print(len(ims),round(x),round(y),round(z),round(math.degrees(a)),flush=True)
sheet(ims,3,sys.argv[1])
