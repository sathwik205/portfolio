import numpy as np,json,os
from PIL import Image
from pack import webp,O
from exr import read
from scipy.ndimage import gaussian_filter as G
def leaf():
    a=Image.open('tex/leaf_v.png'); webp(np.array(a)/255.,'leaf-v.webp',58); webp(np.array(a.resize((2560,1280),Image.LANCZOS))/255.,'leaf-v-s.webp',52)
    h=Image.open('tex/leaf_h.png'); webp(np.array(h.resize((2048,1024)))/255.,'leaf-h.webp',60); webp(np.array(Image.open('tex/leaf_r.png'))/255.,'leaf-r.webp',70)
    Image.open('tex/leaf_m.png').save(O+'leaf-m.webp',quality=88,method=6); print('leaf-m',os.path.getsize(O+'leaf-m.webp')//1024)
def face():
    l=Image.fromarray(np.load('tex/lum.npy')).resize((1080,1080),Image.LANCZOS); m=Image.open('tex/matte.png').resize((1080,1080),Image.LANCZOS)
    webp(np.array(l),'face.webp',88); webp(np.array(m)/255.,'face-m.webp',80)
def air(k):
    a=read(f'r/{k}-sky.exr'); a=a[[q for q in a if 'RGB' in q][0]][...,0]; s=read(f'r/{k}-sun.exr'); s=s[[q for q in s if 'Indirect' in q][0]][...,0]; s=np.exp(G(np.log(s+1e-6),1.3)); 
    m=a>.95; a=np.where(m,np.median(a),a); t=a*.35+s*.9*.36; mx=float(np.percentile(t,99.8)); print(k,'sky',np.percentile(a,[5,50,95]),'sun',np.percentile(s,[5,50,95]),'max',mx); webp(np.clip(t/mx,0,1)**(1/2.6),f'{k}-d.webp',84)
    json.dump(dict(max=mx),open(f'r/{k}-k.json','w'))
if __name__=='__main__':
    import sys; [globals()[a.split(':')[0]](*a.split(':')[1:]) for a in sys.argv[1:]]
