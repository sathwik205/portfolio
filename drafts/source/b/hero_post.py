import sys,json,glob,os; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from post import *
W='/tmp/claude-0/s/033905966916/scratchpad/kit/work-b/'
CL=rexr(W+'out/clean.exr'); CL=cv2.GaussianBlur(CL,(0,0),2).mean(-1)
def clean(F,n):
    j,i=np.meshgrid((np.arange(n)+.5)/n-.5,.5-(np.arange(n)+.5)/n); a=np.radians(F['pitch'])
    fx=F['cx']+j*2*F['h']; fy=F['cy']+i*2*F['h']
    d=np.stack([fx,np.sin(a)+fy*np.cos(a),-np.cos(a)+fy*np.sin(a)],-1); t=-F['C'][2]/d[...,2]
    x=F['C'][0]+t*d[...,0]; y=F['C'][1]+t*d[...,1]
    return cv2.remap(CL,((x/14+.5)*128-.5).astype(np.float32),((.5-y/14)*128-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def feather(n):
    # shadows fade out on a soft circle, never on the edge of a box
    j=(np.arange(n)+.5)/n*2-1; r=np.sqrt(j[:,None]**2+j[None]**2); a=np.clip((r-.60)/(.985-.60),0,1); return 1-a*a*a*(a*(a*6-15)+10)
def split(base,Sfile=None):
    F=json.load(open(base+'.json')); ch=rexr(base+'.A.exr',1)
    key=[k for k in ch if 'Combined' in k]; 
    A=ch[key[0]] if len(key)==1 else np.stack([ch[[k for k in key if k.endswith('.'+c)][0]] for c in 'RGB'],-1)
    A=A[...,:3]; pgk=[k for k in ch if '.pg' in k][0]; pg=ch[pgk]; pg=pg if pg.ndim==2 else pg[...,0]
    n=A.shape[0]; c=clean(F,n)[...,None]
    if Sfile: S=rexr(Sfile)
    else:
        S=A*(1-np.clip(pg,0,1))[...,None]; b=F['box']; B=rexr(base+'.B.exr'); x0=int(round(b[0]*n)); y1=int(round((1-b[2])*n)); y0=y1-B.shape[0]
        S[y0:y1,x0:x0+B.shape[1]]=B
    T=np.maximum(A-S,0).mean(-1)/c[...,0]; S=S/c*PL
    f=feather(n); page=np.clip(pg,0,1); T=1+(T-1)*(f*page+(1-page)); S=S
    return F,S,T
def enc(S,T):
    s=np.sqrt(np.clip(S,0,4)/4); t=np.sqrt(np.clip(T,0,1.3)/1.3); return np.concatenate([s,np.repeat(t[...,None],3,-1)],0)
if __name__=='__main__':
    for b in sys.argv[1:]:
        F,S,T=split(b); print(b,S.shape,'T edge',T[0,0],T[-1,-1],'Tmax',T.max())
        g=np.repeat(T[...,None],3,-1); save(b+'.v.png',np.concatenate([srgb(tone(S)),srgb(tone(g*PL)),srgb(tone(S+g*PL))],1))
