import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from hero_post import *; from flow import *; from PIL import Image
OUT='/tmp/claude-0/s/033905966916/scratchpad/options/b/img/'
def wp(name,x,q): Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).save(OUT+name,'WEBP',quality=q,method=6); return os.path.getsize(OUT+name)
def fix(S,T):
    # metal: whatever little "page" the subtraction left there belongs to the object
    lo=np.clip((T-.05)/.07,0,1); lo=lo*lo*(3-2*lo); S=S+(T*(1-lo))[...,None]*PL; return S,T*lo
def comp(S,T): return srgb(tone(S+T[...,None]*PL))
s1=lambda v:np.sqrt(np.clip(v,0,4)/4); t1=lambda v:np.repeat(np.sqrt(np.clip(v,0,1.3)/1.3)[...,None],3,-1)
mode=sys.argv[1]; meta=json.load(open('hero_meta.json')) if os.path.exists('hero_meta.json') else {}
if mode=='rest':
    b=W+sys.argv[2]+'/0000'; imgs=[]; tot=0
    F,S2,T=split(b,b+'.S2.exr'); S2,T=fix(S2,T)
    tot+=wp('rest-t.webp',t1(T),84); small=lambda x:cv2.resize(x,(800,800),interpolation=cv2.INTER_AREA)
    wp('rest-t-m.webp',t1(small(T)),82)
    for i in range(5):
        p=f'{b}.S{i}.exr'
        if not os.path.exists(p): print('no',i); continue
        if i==2: S=S2
        else:
            _,S,Ti=split(b,p); S=S+(Ti*(Ti<.05))[...,None]*PL if False else S
        z=wp(f'rest-s{i}.webp',s1(S),80); wp(f'rest-s{i}-m.webp',s1(small(S)),78); tot+=z; print(i,z)
        imgs.append(cv2.resize(srgb(tone(S*1.6)),(620,620),interpolation=cv2.INTER_AREA))
    if len(imgs)==5:
        fl=[flow(imgs[i],imgs[i+1]) for i in range(4)]; meta['_sweep']=1; np.save(W+'out/sweepflow.npy',np.stack(fl).astype(np.float32))
        for i in range(4): print('flow',i,np.abs(fl[i]).max())
    print('total',tot)
if mode=='seq':
    d=W+sys.argv[2]; ps=sorted(f[:-5] for f in os.listdir(d) if f.endswith('.json')); frames=[];C=[];tot=0
    for i,p in enumerate(ps):
        F,S,T=split(d+'/'+p); S,T=fix(S,T); n=S.shape[0]; frames.append({k:round(F[k],6) for k in('p','cx','cy','h')}); C.append(comp(S,T))
        if i: tot+=wp(f'loupe-{i:02d}.webp',np.concatenate([s1(S),t1(T)],0),int(sys.argv[3]) if len(sys.argv)>3 else 74)
    fl=[flow(C[i],C[i+1]) for i in range(len(C)-1)]; sw=list(np.load(W+'out/sweepflow.npy')) if os.path.exists(W+'out/sweepflow.npy') else [np.zeros((n,n,2),np.float32)]*4
    print('maxflow',[round(float(np.abs(f).max()),3) for f in fl])
    A,T_=atlas(fl+sw,136,136,6); Image.fromarray(A).save(OUT+'loupe-flow.png',optimize=True)
    json.dump(dict(size=n,frames=frames,tiles=T_[:len(fl)],sweepTiles=T_[len(fl):]),open(W+'src/loupe.json','w')); print('frames',len(ps),'bytes',tot,'flow',os.path.getsize(OUT+'loupe-flow.png'))
    # quality check: predict every other frame from its neighbours
    e=[]
    for i in range(1,len(C)-1,3):
        F=flow(C[i-1],C[i+1]); P=warp(C[i-1],C[i+1],F,.5); e.append((round(float(np.abs(P-C[i]).mean()*255),2),round(float(np.abs((C[i-1]+C[i+1])/2-C[i]).mean()*255),2)))
        if i in(4,7,10): save(W+f'out/interp{i}.png',np.concatenate([C[i],P,(C[i-1]+C[i+1])/2],1))
    print('err warp/blend at double step',e)
if mode=='end':
    b=W+sys.argv[2]+'/1000'; F,S,T=split(b); S,T=fix(S,T); print(wp('end-s.webp',s1(S),80),wp('end-t.webp',t1(T),84))
