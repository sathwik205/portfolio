import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b/py')
import numpy as np, cv2
import OpenEXR
def rexr(p,ch=None):
    with OpenEXR.File(p) as f:
        if ch: return {k:np.asarray(v.pixels,np.float32) for i in range(len(f.parts)) for k,v in f.channels(i).items()}
        c=f.channels()
        if 'RGB' in c: return np.asarray(c['RGB'].pixels,np.float32)
        return np.stack([np.asarray(c[k].pixels,np.float32) for k in 'RGB'],-1)
def srgb(x): x=np.clip(x,0,1); return np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)
def lin(v): v=np.asarray(v,np.float32); return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
PAGE=np.array([232,232,230],np.float32)/255; PL=lin(PAGE)
def tone(x,k=.80):
    # identity up to k, then a smooth shoulder to 1
    return np.where(x<=k,x,k+(1-k)*(1-np.exp(-(np.maximum(x,k)-k)/(1-k))))
def save(p,x): cv2.imwrite(p,(np.clip(x,0,1)*255+.5).astype(np.uint8)[...,::-1])
