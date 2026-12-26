import sys
from PIL import Image
o,c,w,*f=sys.argv[1:]; c=int(c); w=int(w); I=[Image.open(x).convert('RGB') for x in f]; I=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in I]; h=max(i.height for i in I); r=(len(I)+c-1)//c
S=Image.new('RGB',(c*(w+8),r*(h+8)),(90,20,20)); [S.paste(i,((k%c)*(w+8),(k//c)*(h+8))) for k,i in enumerate(I)]; S.save(o)
