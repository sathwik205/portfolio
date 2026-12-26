"""pack.py KIND  : baked EXR -> small grey webp files + a json of constants"""
import sys,json,os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as E, zoom
from exr import read
import cams,letters
O='/tmp/claude-0/s/033905966916/scratchpad/options/c/tex/'
def webp(a,p,q,ll=False): Image.fromarray(np.round(np.clip(a,0,1)*255).astype('uint8')).save(O+p,quality=q,method=6,lossless=ll); print(p,a.shape,os.path.getsize(O+p)//1024,'KB')
def fill(a,bad):
    idx=E(bad,return_distances=False,return_indices=True); return a[tuple(idx)]
def world(C,h,w):
    """for each pixel: is it seen through an opening (rough, by geometry)"""
    x=(np.arange(w)+.5)/w*2-1; y=1-(np.arange(h)+.5)/h*2
def pack(kind,gq=62,dq=80):
    C=cams.CAM[kind]; g,m=letters.make(kind)
    d=read(f'r/{kind}-diff.exr'); d=d[[k for k in d if 'RGB' in k][0]][...,0]; h,w=d.shape
    bad=d>.985; bad=E(~bad)<2.2; dd=fill(np.where(bad,0,d),bad); 
    enc=lambda v,mx,p:np.clip(v/mx,0,1)**(1/p)
    webp(enc(dd,.5,2.6),f'{kind}-d.webp',dq)
    gl=read(f'r/{kind}-gloss.exr'); gl=gl[[k for k in gl if 'RGB' in k][0]][...,0]; H,W=gl.shape
    # floor part only
    tx=C['tx']; ty=tx/C['asp']; oy=C['sy']*2*tx; base=(-C['pos'][1]/C['pos'][2]-oy)/ty; top=int((1-base)/2*H)-2; f=gl[top:]
    webp(enc(f,1.0,2.4),f'{kind}-g.webp',gq)
    n=cams.NL; tiles=[]
    for i in range(n):
        a=read(f'r/{kind}-sun{i}.exr'); a=a[[k for k in a if 'Indirect' in k][0]][...,0]/1000.
        b=d if d.shape==a.shape else np.array(Image.fromarray(d).resize((a.shape[1],a.shape[0]),Image.BILINEAR)); bd=E(~(b>.9))<1.6; a=np.minimum(a,np.percentile(a,99.7)); a=fill(np.where(bd,0,a),bd)
        a=np.exp(G(np.log(a+1e-7),1.1)); tiles.append(a)
    mx=max(np.percentile(t,99.5) for t in tiles); th,tw=tiles[0].shape; c=3; r=(n+c-1)//c; at=np.zeros((th*r,tw*c))
    for i,t in enumerate(tiles): at[i//c*th:(i//c+1)*th,i%c*tw:(i%c+1)*tw]=enc(t,mx,2.6)
    webp(at,f'{kind}-s.webp',82)
    x0,x1,y0,y1=C['box']; W=C.get('sw',2048); letters.sdf(g,x0,x1,y0,y1,W,1.0,'/tmp/x.png' if 0 else 'tex/_sdf.png'); a=np.array(Image.open('tex/_sdf.png'))/255.; webp(a,f'{kind}-m.webp',90,True)
    json.dump(dict(gtop=top/H,smax=float(mx),grid=[c,r],T=C['T'],pos=C['pos'],tan=[tx,ty],shift=[C['sx']*2*tx,oy],box=C['box'],lx=C.get('LX',cams.LX),ly=C.get('LY',cams.LY),lz=cams.LZ,n=n,tile=[tw,th],**bloom(kind)),open(f'r/{kind}-k.json','w')); print(open(f'r/{kind}-k.json').read())
def bloom(kind):
    C=cams.CAM[kind]; g,m=letters.make(kind); x0,x1,y0,y1=C['box']; P=14.; k=16. # px per metre
    from PIL import ImageDraw
    w,h=int((x1-x0+2*P)*k),int((y1-y0+2*P)*k); im=Image.new('L',(w,h),0); d=ImageDraw.Draw(im)
    for p in g.geoms:
        d.polygon([((x-x0+P)*k,(y1+P-y)*k) for x,y in p.exterior.coords],fill=255)
        for i in p.interiors: d.polygon([((x-x0+P)*k,(y1+P-y)*k) for x,y in i.coords],fill=0)
    a=np.array(im)/255.; n=.10*G(a,.45*k)+.34*G(a,1.3*k)+.62*G(a,3.6*k); b=Image.fromarray(n.astype('float32')).resize((w//4,h//4),Image.BOX); b=np.array(b); mx=float(b.max()); webp(np.sqrt(b/mx),f'{kind}-b.webp',92)
    return dict(bbox=[x0-P,x1+P,y0-P,y1+P],bmax=mx)
def common():
    for s,o,q in (('w_a','wall',50),('floor_a','floor',50),('floor_r','rough',55)):
        a=Image.open(f'tex/{s}.png'); 
        for px,suf in ((2048,''),(1024,'-s')): webp(np.array(a.resize((px,px),Image.LANCZOS))/255.,f'{o}{suf}.webp',q)
    from figure import shape
    from PIL import ImageDraw
    g=shape(); g=max(g.geoms,key=lambda p:p.area) if g.geom_type=='MultiPolygon' else g; letters.sdf(g,-.5,.5,-.05,1.95,256,.15,'tex/_f.png',8); webp(np.array(Image.open('tex/_f.png'))/255.,'person.webp',90,True)
    from tex import fbm
    webp(.5+fbm(256,256,2.4,77)*.17,'noise.webp',92)
if __name__=='__main__':
    for a in sys.argv[1:]: common() if a=='common' else pack(a)
