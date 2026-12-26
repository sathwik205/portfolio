from rend import *; from PIL import Image; import sys
w=World(sys.argv[1]);px,pz=14604.,11778.
V=[((px-7600,1500,pz+300),(px,2080,pz-100),31,350),((px-6200,1250,pz-300),(px,1950,pz-300),36,350),((px+6400,1500,pz-3700),(px,1950,pz),32,190),((px+3500,1500,pz-6000),(px-100,1950,pz),32,230)]
ims=[]
for pos,look,fov,saz in V:
    gy=w.y(pos[0],pos[2]);pos=(pos[0],max(pos[1],gy+120),pos[2]);print(gy)
    o,_=w.view(pos,look,fov,960,540,saz,ss=1,nray=16)
    ims.append(Image.fromarray(quick(o,5,haze=42000,skyc=(.12,.18,.32),sunc=(2.8,1.45,.8),ex=.95,top=(.05,.09,.18),hor=(.55,.42,.40),mist=(700,150,.0006))))
S=Image.new('RGB',(1920,1080))
for k,m in enumerate(ims): S.paste(m,(k%2*960,k//2*540))
S.save('h3.png')
