import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b/py')
from PIL import Image
o,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); I=[Image.open(f).convert('RGB') for f in sys.argv[4:]]
h=max(int(i.height*w/i.width) for i in I); S=Image.new('RGB',(cols*w,((len(I)+cols-1)//cols)*h),(255,255,255))
for k,i in enumerate(I): S.paste(i.resize((w,int(i.height*w/i.width)),Image.LANCZOS),((k%cols)*w,(k//cols)*h))
S.save(o)
