import json,os
from aircam import AIR,ROOM,OC
import cams
R={}
for k in ('wide','tall','heart','heartT'):
    p=f'r/{k}-k.json'
    if os.path.exists(p): R[k]=json.load(open(p))
for k,man in (('air',[2.75,0,-2.4,1]),('airT',[2.75,0,-2.4,1])):
    p=f'r/{k}-k.json'
    if os.path.exists(p):
        C=AIR[k]; tx=C['tx']; R[k]=dict(max=json.load(open(p))['max'],pos=C['pos'],tan=[tx,tx/C['asp']],shift=[C['sx']*2*tx,C['sy']*2*tx],room=ROOM,hole=OC,man=man)
def rd(o): return {k:rd(v) for k,v in o.items()} if isinstance(o,dict) else [rd(v) for v in o] if isinstance(o,(list,tuple)) else float(f'{o:.6g}') if isinstance(o,float) else o
open('/tmp/claude-0/s/033905966916/scratchpad/options/c/js/rooms.js','w').write('/* Camera and scale of each baked room, in metres. */\nwindow.ROOMS='+json.dumps(rd(R))+';\n'); print(list(R))
