import re,json,base64,numpy as np
s=open('/home/user/portfolio/live-data/customers.js').read();J=json.loads(s[s.index('{'):s.rindex('}')+1])
print(J['n'],[ (c['key'],len(c['v'])) for c in J['cols']],[k for k in J if k!='cols'])
X=[]
for c in J['cols']:
    b=base64.b64decode(c['v']);a=np.frombuffer(b,np.uint16 if len(b)==2*J['n'] else np.uint8).astype(float);a=c['lo']+a/a.max()*(c['hi']-c['lo']);print(c['key'],a.mean(),c['mean']);X.append(a)
X=np.stack(X,1);Z=np.log1p(X);Z=(Z-Z.mean(0))/Z.std(0)
def km(Z,k,seed):
    r=np.random.default_rng(seed);C=Z[r.choice(len(Z),k,False)]
    for i in range(80):
        l=((Z[:,None]-C[None])**2).sum(-1).argmin(1);C=np.stack([Z[l==j].mean(0) if (l==j).any() else C[j] for j in range(k)])
    return l,C,((Z-C[l])**2).sum()
for nm,Q in(('log',Z),('raw',(X-X.mean(0))/X.std(0))):
    l,C,e=min((km(Q,4,s) for s in range(6)),key=lambda t:t[2]);print(nm,np.bincount(l),e)
    for j in range(4): print('  ',np.median(X[l==j],0).round(1))
    U,S,V=np.linalg.svd(Q-Q.mean(0),full_matrices=False);P=(Q-Q.mean(0))@V[:2].T;print('  pca var',(S**2/(S**2).sum()).round(2),[P[l==j].mean(0).round(2).tolist() for j in range(4)],[P[l==j].std(0).round(2).tolist() for j in range(4)])
    np.savez('cust_'+nm+'.npz',P=P,l=l,X=X)
