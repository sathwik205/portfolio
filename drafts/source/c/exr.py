import OpenEXR,numpy as np
def read(p):
    f=OpenEXR.File(p); ch={}
    for part in f.parts:
        for k,v in part.channels.items(): ch[k]=np.asarray(v.pixels,dtype='float32')
    return ch
