import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from post import *
def show(a,b):
    x=rexr(a); m=np.median(np.concatenate([x[:8].reshape(-1,3),x[:,:8].reshape(-1,3)]),0); print('bg',m,'max',x.max(),'corners',x[2,2,0],x[2,-3,0],x[-3,2,0],x[-3,-3,0])
    save(b,srgb(tone(x*(PL/m))))
if __name__=='__main__': show(sys.argv[1],sys.argv[2])
