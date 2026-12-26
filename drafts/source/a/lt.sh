# contact sheet at given sun heights: lt.sh "0,1,2" [scroll] [size]
cd /tmp/claude-0/s/033905966916/scratchpad/kit
i=0; for e in $(echo $1|tr , ' '); do INTRO=3500 WAIT=600 node shot.cjs "http://127.0.0.1:8101/?el=$e&t=9" work-a/shots/lt$i ${3:-1440x900} ${2:-0} >/dev/null; i=$((i+1)); done
work-a/venv/bin/python - $i <<'PY'
import sys;from PIL import Image
n=int(sys.argv[1]);d='/tmp/claude-0/s/033905966916/scratchpad/kit/work-a/shots/';I=[Image.open(f'{d}lt{k}-0.png').convert('RGB') for k in range(n)]
w,h=I[0].size;s=.66;w2,h2=int(w*s),int(h*s);S=Image.new('RGB',(w2*2,h2*-(-n//2)))
for k,m in enumerate(I): S.paste(m.resize((w2,h2),3),(k%2*w2,k//2*h2))
S.save(d+'lt.png')
PY
