"""Pack a traced view into web textures: a.webp (sky-lit colour + coverage), s.jpg (sun), d.jpg (2x2 atlas: disparity, horizon / height, bounce)."""
import numpy as np,json,math,os
from PIL import Image
from preview import cam
from scipy.ndimage import distance_transform_edt,gaussian_filter
OUT='/tmp/claude-0/s/033905966916/scratchpad/options/a/img/'
def dilate(a,mask):
    i=distance_transform_edt(~mask,return_distances=False,return_indices=True);return a[tuple(i)]
def export(o,meta,name,ha=.7,q=(78,80,88),scaleA=None):
    os.makedirs(OUT,exist_ok=True);H,W=o.shape[:2];a=np.clip(o[...,8],0,1);m=a>.35
    rng=np.random.default_rng(1)
    A=dilate(np.clip(o[...,:3],0,None),m);S=dilate(np.clip(o[...,3],0,None),m);B=dilate(np.clip(o[...,7],0,None),m)
    sA=float(np.percentile(A,99.8));sS=float(np.percentile(S,99.8));sB=max(1e-3,float(np.percentile(B,99.8)))
    rgb=np.sqrt(np.clip(A/sA,0,1))*255
    im=np.concatenate([rgb,a[...,None]*255],-1);Image.fromarray(np.clip(im+.5,0,255).astype(np.uint8),'RGBA').save(OUT+name+'-a.webp',quality=q[0],method=6,alpha_quality=90,exact=True)
    Image.fromarray(np.clip(np.sqrt(np.clip(S/sS,0,1))*255+.5,0,255).astype(np.uint8),'L').save(OUT+name+'-s.jpg',quality=q[1],optimize=True,progressive=True)
    # view-space depth
    f=meta['fov'];th=math.tan(math.radians(f/2));yy,xx=np.mgrid[0:H,0:W];sx=(2*(xx+.5)/W-1)*th*W/H;sy=(1-2*(yy+.5)/H)*th
    z=o[...,4]/np.sqrt(1+sx*sx+sy*sy);near=float(np.percentile(z[m],.05))*.98
    disp=np.where(m,np.clip(near/np.maximum(z,1),0,1),0)**.6
    # country beyond the map: a far range that keeps low ground in shade a little longer
    flo=np.degrees(np.arctan((meta.get('farY',1650.)-o[...,6])/meta.get('farD',13500.)))+meta.get('farA',0.)
    hz=dilate(np.clip(np.maximum(o[...,5],flo),-4,40),m);hv=np.sqrt((hz+4)/44)
    yv=dilate(o[...,6],m);y0,y1=float(yv[m].min()),float(yv[m].max());yn=(yv-y0)/(y1-y0)
    from scipy.ndimage import maximum_filter
    # let near ground overlap its own outline a little, so the picture's own edge decides the silhouette
    disp=np.maximum(disp,maximum_filter(disp,9)*(~m)) if True else disp
    disp=maximum_filter(disp,5)
    def half(x): return np.asarray(Image.fromarray(x.astype(np.float32)).resize((W//2,H//2),Image.BOX))
    P=[half(disp),half(hv),half(yn),half(np.sqrt(np.clip(B/sB,0,1)))]
    at=np.concatenate([np.concatenate(P[:2],1),np.concatenate(P[2:],1)],0)*255
    Image.fromarray(np.clip(at+rng.random(at.shape),0,255).astype(np.uint8),'L').save(OUT+name+'-d.jpg',quality=q[2],optimize=True)
    c,fw,r,u=cam(meta['pos'],meta['look'])
    M=dict(w=W,h=H,th=th,near=near,y0=y0,y1=y1,sA=sA,sS=sS,sB=sB,saz=meta['saz'],c=[round(float(v),2) for v in c],f=[round(float(v),5) for v in fw],r=[round(float(v),5) for v in r],u=[round(float(v),5) for v in u])
    p=OUT+'../js/shots.json';os.makedirs(os.path.dirname(p),exist_ok=True)
    J=json.load(open(p)) if os.path.exists(p) else {};J[name]=M;json.dump(J,open(p,'w'))
    print(name,[os.path.getsize(OUT+name+e)//1024 for e in('-a.webp','-s.jpg','-d.jpg')],'KB near',round(near),flush=True)
