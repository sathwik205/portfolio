"""Letter openings (metres). Produces polygons for the wall and signed distance fields for the shader."""
import json,sys,math,numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon,LineString,box,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
FD='fonts/node_modules/@fontsource-variable/'
def glyph(ch,H,sx=1.0,wght=740):
    f=TTFont(FD+'big-shoulders/files/big-shoulders-latin-standard-normal.woff2'); f=instantiateVariableFont(f,{'wght':wght,'opsz':72})
    gs=f.getGlyphSet(); pen=DecomposingRecordingPen(gs); gs[f.getBestCmap()[ord(ch)]].draw(pen)
    cs=[];c=[]
    for op,a in pen.value:
        if op=='moveTo': c=[a[0]]
        elif op=='lineTo': c.append(a[0])
        elif op=='qCurveTo':
            pts=list(a); p0=c[-1]
            on=[]
            for i in range(len(pts)-1):
                q=pts[i]; e=pts[i+1] if i==len(pts)-2 else ((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
                for t in np.linspace(0,1,14)[1:]:
                    c.append(((1-t)**2*p0[0]+2*t*(1-t)*q[0]+t*t*e[0],(1-t)**2*p0[1]+2*t*(1-t)*q[1]+t*t*e[1]))
                p0=e
        elif op=='closePath': cs.append(c)
    p=Polygon(cs[0]).buffer(0); x0,y0,x1,y1=p.bounds; k=H/(y1-y0)
    return affinity.scale(affinity.translate(p,-x0,-y0),k*sx,k,origin=(0,0))
def poly(*p): return Polygon(p)
def word(chars,H,s,gap,Sx=1.0):
    d=s*1.02 # diagonal horizontal thickness
    out=[];x=0
    for ch in chars:
        if ch=='S': g=glyph('S',H,Sx); w=g.bounds[2]
        elif ch=='A':
            w=s*3.35; m=w/2; t=s*.72
            outer=poly((0,0),(m-t,H),(m+t,H),(w,0))
            # legs of constant horizontal width d
            inner=poly((d,0),(m,H*1.0-s*1.15),(w-d,0))
            bar=box(0,H*.20,w,H*.20+s*.92)
            g=unary_union([outer.difference(inner),bar.intersection(outer)])
            g=g.difference(box(m-s*.16,0,m+s*.16,H*.5)) # the bridge that holds the counter
        elif ch=='T': w=s*2.75; g=unary_union([box(0,H-s*.98,w,H),box(w/2-s/2,0,w/2+s/2,H)])
        elif ch=='H': w=s*2.95; g=unary_union([box(0,0,s,H),box(w-s,0,w,H),box(0,H*.5-s*.46,w,H*.5+s*.46)])
        elif ch=='I': w=s; g=box(0,0,s,H)
        elif ch=='W':
            w=s*4.7; m=w/2; a=s*.98; t=s*.62; f=s*1.12  # f: foot centre
            f1=w*.285; f2=w-f1
            L=[poly((0,H),(a,H),(f1+t*.72,0),(f1-t*.72,0)),poly((m-t*.72,H),(m+t*.72,H),(f1+t*.72,0),(f1-t*.72,0))]
            R=[affinity.scale(p,-1,1,origin=(m,0)) for p in L]; g=unary_union(L+R)
        elif ch=='K':
            w=s*3.05; g=unary_union([box(0,0,s,H),
              poly((s*.9,H*.30),(s*.9,H*.30+s*1.9),(w-s*1.1,H),(w,H)),
              poly((s*1.32,H*.52),(s*1.95,H*.70),(w+s*.1,0),(w-s*1.02,0))]); 
        out.append(affinity.translate(g,x,0)); x+=w+gap
    return unary_union(out),x-gap
def make(kind):
    if kind=='wide':
        H=11.2; g,w=word('SATHWIK',H,1.5,1.0,.98); g=affinity.translate(g,-w/2,.45)

        return g,dict(w=w,H=H)
    if kind=='tall':
        H=9.4; a,wa=word('SATH',H,1.3,.85,.98); b,wb=word('WIK',H,1.3*1.0,.85,.98)
        k=wa/wb; b=affinity.scale(b,k,1,origin=(0,0))
        g=unary_union([affinity.translate(a,-wa/2,.45+H+1.5),affinity.translate(b,-wa/2,.45)])
        return g,dict(w=wa,H=2*H+1.5)
    if kind.startswith('heart'):
        b=4.4; c=3.0; import numpy as np
        bump=lambda x0,w,h:[(x0+w*t,h*math.sin(math.pi*t)**2) for t in np.linspace(0,1,17)]
        P=[(-31,0)]+bump(-7.0,2.1,.95)+[(-3.2,0),(-2.45,-1.0),(-1.1,8.4),(.45,-2.9),(1.35,0)]+bump(3.6,3.3,1.7)+[(31,0)]
        l=LineString([(x+c,y+b) for x,y in P]); g=l.buffer(.21,cap_style='flat',join_style='mitre',mitre_limit=9)
        return MultiPolygon([g]) if g.geom_type=='Polygon' else g,dict(w=62,H=9)
def loops(g):
    o=[]
    for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
        o.append(list(p.exterior.coords)[:-1]); o+= [list(i.coords)[:-1] for i in p.interiors]
    return o
def sdf(g,x0,x1,y0,y1,W,clamp,path,ss=4):
    from PIL import Image,ImageDraw; from scipy.ndimage import distance_transform_edt as E
    HH=round(W*(y1-y0)/(x1-x0)); im=Image.new('L',(W*ss,HH*ss),0); d=ImageDraw.Draw(im); k=W*ss/(x1-x0)
    for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
        d.polygon([((x-x0)*k,(y1-y)*k) for x,y in p.exterior.coords],fill=1)
        for i in p.interiors: d.polygon([((x-x0)*k,(y1-y)*k) for x,y in i.coords],fill=0)
    a=np.array(im)>0; s=(E(a)-E(~a))/k; s=s.reshape(HH,ss,W,ss).mean((1,3))
    v=np.clip(s/clamp*.5+.5,0,1)*255
    Image.fromarray(np.round(v).astype('uint8')).save(path); print(path,W,HH)
if __name__=='__main__':
    from PIL import Image,ImageDraw
    for kind in ('wide','tall','heart','heartT'):
        g,m=make(kind); json.dump(dict(loops=loops(g),**m),open(f'{kind}.json','w')); print(kind,m,g.geom_type,g.bounds)
        b=g.bounds; k=30; im=Image.new('L',(int((b[2]-b[0]+4)*k),int((b[3]+3)*k)),30); d=ImageDraw.Draw(im)
        for p in g.geoms:
            d.polygon([((x-b[0]+2)*k,(b[3]+1-y)*k) for x,y in p.exterior.coords],fill=235)
            for i in p.interiors: d.polygon([((x-b[0]+2)*k,(b[3]+1-y)*k) for x,y in i.coords],fill=30)
        im.save(f'{kind}-letters.png')
