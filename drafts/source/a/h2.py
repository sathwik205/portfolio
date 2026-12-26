from rend import *; from PIL import Image; import sys
w=World('d8');g=w.g;px,pz,pk=14400.,11664.,3018.
patch(w,'t8.npy',1.35,px-4300,pz-1500,8192,4096,'p8')
cx,cz=px-600,pz+7600
pos=(cx,1900,cz);o,_=w.view(pos,(px+100,2330,pz),30,1600,900,64,ss=1,nray=24);np.save('h2o.npy',o)
Image.fromarray(quick(o,5,haze=42000,skyc=(.13,.19,.32),sunc=(2.6,1.5,.85),ex=.95,top=(.05,.09,.18),hor=(.62,.42,.36),mist=(750,150,.0006))).save('h2.png')
