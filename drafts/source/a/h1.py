from rend import *; from PIL import Image; import sys
w=World('d8');g=w.g;i=np.unravel_index(np.argmax(g),g.shape);px,pz=i[1]*w.dx,i[0]*w.dx;pk=g.max();print(px,pz,pk)
ims=[]
for az in (0,240):
    a=math.radians(az);D=9000;cx,cz=min(max(px+math.sin(a)*D,600),L-600),min(max(pz+math.cos(a)*D,600),L-600)
    pos=(cx,max(w.y(cx,cz)+250,pk*.62),cz);o,_=w.view(pos,(px,pk*.62,pz),26,1280,720,az+70,ss=1,nray=16)
    for el in (4,12): ims.append(Image.fromarray(quick(o,el)))
W,H=ims[0].size;S=Image.new('RGB',(W*2,H*2))
for k,m in enumerate(ims): S.paste(m,(k%2*W,k//2*H))
S.save('h1.png')
