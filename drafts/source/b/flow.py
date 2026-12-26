import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from post import *
def flow(a,b,mask=None):
    """a,b float srgb images; returns uv flow (n,m,2) with a(x)=b(x+F)"""
    ga=cv2.cvtColor((np.clip(a,0,1)*255).astype(np.uint8),cv2.COLOR_RGB2GRAY); gb=cv2.cvtColor((np.clip(b,0,1)*255).astype(np.uint8),cv2.COLOR_RGB2GRAY)
    cl=cv2.createCLAHE(2.0,(8,8)); 
    d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(1); d.setPatchSize(12); d.setPatchStride(4); d.setVariationalRefinementIterations(8); d.setVariationalRefinementAlpha(30)
    F=d.calc(cl.apply(ga),cl.apply(gb),None)
    if mask is not None: F=F*mask[...,None]
    F=cv2.GaussianBlur(F,(0,0),ga.shape[0]/160)
    F[...,0]/=ga.shape[1]; F[...,1]/=ga.shape[0]; return F
def atlas(flows,tw,th,cols,rng=.08):
    n=len(flows); rows=(n+cols-1)//cols; A=np.full((rows*th,cols*tw,3),128,np.uint8); T=[]
    for i,F in enumerate(flows):
        f=cv2.resize(F,(tw,th),interpolation=cv2.INTER_AREA); y,x=(i//cols)*th,(i%cols)*tw
        A[y:y+th,x:x+tw,:2]=np.clip(np.round(f/rng*127+128),0,255); T.append([x/(cols*tw),y/(rows*th),1/cols,1/rows])
    return A,T
def warp(a,b,F,t):
    h,w=a.shape[:2]; X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32)); fx,fy=F[...,0]*w,F[...,1]*h
    A=cv2.remap(a.astype(np.float32),(X-t*fx).astype(np.float32),(Y-t*fy).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); B=cv2.remap(b.astype(np.float32),(X+(1-t)*fx).astype(np.float32),(Y+(1-t)*fy).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    return A*(1-t)+B*t
