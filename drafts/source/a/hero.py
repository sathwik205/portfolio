from rend import *; from export import export; import sys,numpy as np
name,world,W,H,ss,nray=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),float(sys.argv[5]),int(sys.argv[6])
w=World(world);px,pz=14604.,11778.
V={'summit':((px+6400,1500,pz-3700),(px-150,2060,pz),37,190),'summit-m':((px+6400,1500,pz-3700),(px-50,2150,pz),46,190)}
pos,look,fov,saz=V[name]
if "x" in sys.argv: pass
o,m=w.view(pos,look,fov,W,H,saz,ss=ss,nray=nray);np.save('o_'+name+'.npy',o);export(o,m,name)
