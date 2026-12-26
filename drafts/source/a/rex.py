import sys,numpy as np;from export import export
px,pz=14604.,11778.
V={'summit':((px+6400,1500,pz-3700),(px-150,2060,pz),37,190),'summit-m':((px+6400,1500,pz-3700),(px-50,2150,pz),46,190)}
for n in sys.argv[1:]:
    p,l,f,s=V[n];export(np.load('o_'+n+'.npy'),dict(pos=p,look=l,fov=f,saz=s),n)
