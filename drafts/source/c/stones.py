"""2,560 floor cells, 1,400 customers from the project's own data. Red: height in log order. Green: height once grouped. Blue: small per-stone delay. Alpha unused."""
import re,json,base64,numpy as np
from PIL import Image
s=open('/home/user/portfolio/live-data/customers.js').read(); j=json.loads(s[s.index('=')+1:].strip().rstrip(';'))
C=np.array([c['lo']+np.frombuffer(base64.b64decode(c['v']),'<u2')/65535.*(c['hi']-c['lo']) for c in j['cols']]).T
print(C.shape,C.mean(0),C.max(0)); Z=(C-C.mean(0))/C.std(0); r=np.random.default_rng(2)
best=None
for t in range(8):
    M=Z[r.choice(len(Z),4,False)]
    for _ in range(60):
        L=((Z[:,None]-M[None])**2).sum(-1).argmin(1); M=np.array([Z[L==k].mean(0) for k in range(4)])
    I=((Z-M[L])**2).sum()
    if best is None or I<best[0]: best=(I,L,M)
I,L,M=best; print('groups',np.bincount(L)/len(L)); print(np.round(np.array([C[L==k].mean(0) for k in range(4)]),1))
GW,GH=64,40; N=1400; pick=r.choice(len(C),N,False); l=L[pick]; spend=C[pick,2]; cnt=np.bincount(l,minlength=4); print(cnt)
gy,gx=np.mgrid[0:GH,0:GW]; print(cnt); own=np.full(GW*GH,-1); G=np.zeros(GW*GH)
size=np.argsort(-cnt); cen=dict(zip(size,[(13.5,26),(50,13.5),(28.5,8),(35.5,31)]))
for k in range(4):
    cx,cy=cen[k]; q=np.hypot(gx-cx,gy-cy)+r.uniform(0,.5,(GH,GW)); idx=[i for i in np.argsort(q.ravel()) if own[i]<0][:cnt[k]]; own[idx]=k
    m=np.sort(spend[l==k])[::-1]; jit=np.arange(len(m))+r.normal(0,len(m)*.05,len(m)); G[idx]=m[np.argsort(jit)]
print({int(k):(cen[k],int(cnt[k]),np.round(M[k],2).tolist()) for k in cen})
R=np.zeros(GW*GH); R[r.choice(GW*GH,N,False)]=r.permutation(spend)
H=lambda v:np.where(v>0,.05+.95*np.clip(v/4384.7,0,1)**.85,0)
im=np.stack([H(R.reshape(GH,GW)),H(G.reshape(GH,GW)),r.random((GH,GW))],-1); Image.fromarray((im*255).round().astype('uint8')).save('/tmp/claude-0/s/033905966916/scratchpad/options/c/tex/stones.png',optimize=True)
Image.fromarray((np.concatenate([im[...,0],im[...,1]],1)*255).astype('uint8')).resize((1920,600),0).save('l.png')
a=open('/home/user/portfolio/live-data/air.js').read(); a=json.loads(a[a.index('=')+1:].strip().rstrip(';'))
c=np.frombuffer(base64.b64decode(a['c']),'u1'); px=np.frombuffer(base64.b64decode(a['px']),'<u2')/65535.*(a['x']['range'][1]-a['x']['range'][0])+a['x']['range'][0]; py=np.frombuffer(base64.b64decode(a['py']),'<u2')/65535.*17.5+2.5
for k in range(4): print(a['classes'][k],(c==k).sum(),px[c==k].mean().round(2),py[c==k].mean().round(1))
