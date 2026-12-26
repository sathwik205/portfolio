import numpy as np;from PIL import Image,ImageDraw
h=np.load('d8.npy');n=h.shape[0];g=h[::4,::4];dx=24576/1024
gy,gx=np.gradient(g,dx);s=1/np.sqrt(gx*gx+gy*gy+1);sh=(np.clip((gx*.5-gy*.5+.7)*s,0,1))
c=np.stack([sh*170+g/g.max()*80]*3,-1);lv=(g//100)%2;
for t,col in ((60,(20,60,160)),(100,(40,100,180)),(160,(70,140,170)),(250,(90,150,110))):
    pass
low=g<90;c[low]=c[low]*.4+np.array([20,70,160])*.6
m=(g>=90)&(g<200);c[m]=c[m]*.6+np.array([60,130,60])*.4
im=Image.fromarray(np.clip(c,0,255).astype(np.uint8));d=ImageDraw.Draw(im)
for k in range(0,1024,128): d.line((k,0,k,1023),fill=(120,40,40));d.line((0,k,1023,k),fill=(120,40,40));d.text((k+2,2),str(int(k*dx)),fill=(255,60,60));d.text((2,k+2),str(int(k*dx)),fill=(255,60,60))
im.save('map8.png')
