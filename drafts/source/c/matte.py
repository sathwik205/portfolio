"""The portrait file has a painted near-white backdrop. Find it from the borders and turn it into a soft matte. The drawing itself is untouched."""
import numpy as np
from PIL import Image
from scipy.ndimage import label,binary_dilation,gaussian_filter as G,distance_transform_edt as E,binary_opening
a=np.array(Image.open('../portrait.png').convert('RGB')).astype('float32')/255.; L=a.min(-1); H,W=L.shape
flat=(L>.905); lab,n=label(flat); edge=set(lab[0])|set(lab[:int(H*.60),0])|set(lab[:int(H*.60),-1]); edge.discard(0); bg=np.isin(lab,list(edge)); print('bg',bg.mean(), bg[int(H*.8):].mean())
from scipy.ndimage import find_objects,center_of_mass,sum as nsum
sz=nsum(np.ones_like(lab),lab,range(n+1))
for i,o in enumerate(find_objects(lab)):
    if o is None: continue
    y=o[0].start; x0,x1=o[1].start,o[1].stop
    if o[0].stop<345 and sz[i+1]<900 and (x1<452 or x0>790 or o[0].stop<120): bg|=lab==i+1
near=binary_dilation(bg,iterations=4)&~bg; bl=.968; alpha=np.where(bg,0,1.).astype('float32'); soft=np.clip((bl-L)/(bl-.30),0,1); alpha=np.where(near,np.maximum(soft,0),alpha)
F=np.clip((L-(1-alpha)*bl)/np.maximum(alpha,.05),0,1); lum=a@np.array([.42,.40,.18],'float32'); lum=np.where(near,np.minimum(lum,F),lum); lum=np.where(bg,.05,lum); np.save('tex/lum.npy',lum)
alpha=np.where(bg,np.clip((bl-L)/(bl-.30),0,1)*0,alpha); alpha=G(alpha,.6)
Image.fromarray((alpha*255).astype('uint8')).save('tex/matte.png'); 
c=a*alpha[...,None]+(1-alpha[...,None])*np.array([.5,.1,.1]); Image.fromarray((c*255).astype('uint8')).save('l.png')
