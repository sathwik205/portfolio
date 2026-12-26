import sys,numpy as np;from exr import rd;from PIL import Image
from preview import tone
def get(p):
    c=rd(p);k=[x for x in c if 'ombined' in x];
    if len(k)==1: a=c[k[0]];return a[...,:3],a[...,3]
    g=lambda s:c[[x for x in k if x.endswith(s)][0]]
    return np.stack([g('.R'),g('.G'),g('.B')],-1),g('.A')
if __name__=='__main__':
    H=None;o=[]
    for p,e in zip(sys.argv[2::2],map(float,sys.argv[3::2])):
        r,a=get(p);r=r.astype(np.float32);a=a[...,None].astype(np.float32);bg=np.array([.10,.14,.12]);o.append(tone(r*e+bg*(1-a)))
    Image.fromarray(np.concatenate(o,1)).save(sys.argv[1])
