from rend import *; from PIL import Image; import sys
which=sys.argv[1];W,H,ss,nr=int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5]);world=sys.argv[6]
w=World(world)
if which.startswith('haze'):
    x,z=11004.,8897.;a=math.radians(234);dx_,dz_=math.sin(a),math.cos(a);sd=(math.cos(a),-math.sin(a));pos=(x+dx_*420-sd[0]*-160,1120.,z+dz_*420-sd[1]*-160);look=(x+dx_*6000,440.,z+dz_*6000);fov=33 if which=='haze' else 46;saz=234+68
    w.s=np.where(w.g<900,np.minimum(w.s,.0),w.s*np.clip((w.g-900)/260,0,1)).astype(np.float32)
    patch(w,'t8.npy',1.35,x+dx_*1900-2048,z+dz_*1900-2048,4096,4096,'ph');w.ps=np.where(w.p<900,np.minimum(w.ps,.0),w.ps*np.clip((w.p-900)/260,0,1)).astype(np.float32)
    plant(w,line=760,band=170,dens=.62);mt=(1.0,1350.,420.)
if which.startswith('lake'):
    lv=420.;x,z=18857.,8018.;px,pz=14604.,11778.;d=math.hypot(px-x,pz-z);ux,uz=(px-x)/d,(pz-z)/d
    low=lambda g,s:np.where(g<1000,np.minimum(s,.0),s*np.clip((g-1000)/300,0,1)).astype(np.float32)
    w.s=low(w.g,w.s);patch(w,'t8.npy',1.35,x+ux*2600-2048,z+uz*2600-2048,4096,4096,'pl');w.ps=low(w.p,w.ps)
    plant(w,line=820,band=170,lake=lv,dens=.72);w.g=np.maximum(w.g,lv);w.p=np.maximum(w.p,lv);w.s[w.g<=lv]=0;mt=(1.0,1450.,450.)
    pos=(x,lv+26.,z);look=(px-400*uz*0,lv+640.,pz);fov=40 if which=='lake' else 56;saz=math.degrees(math.atan2(-ux,-uz))+66
o,m=w.view(pos,look,fov,W,H,saz,sel=18,ss=ss,nray=nr,mt=mt);np.save('o_'+which+'.npy',o)
import json;json.dump(m,open('m_'+which+'.json','w'))
Image.fromarray(quick(o,16,haze=16000,skyc=(.20,.26,.36),sunc=(2.9,2.4,1.8),ex=1.0,top=(.12,.22,.40),hor=(.60,.66,.70),mist=(330,90,.0005))).save('v_'+which+'.png')
