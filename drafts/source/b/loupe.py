import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from lib import *
sys.path.insert(0,W+'py')
ACC=(.80,.085,.018)  # signal vermilion, linear
def mats():
    M={}
    M['alu']=bump_noise(principled('alu',(.50,.50,.495),1,.30,Anisotropic=.0),scale=260,strength=.08,dist=.0015)
    M['grip']=bump_noise(principled('grip',(.40,.40,.395),1,.32),scale=260,strength=.06,dist=.0015)
    M['turned']=bump_noise(principled('turned',(.66,.66,.655),1,.15),scale=60,strength=.05,dist=.002,stretch=(.2,.2,30))
    M['pol']=principled('pol',(.88,.88,.87),1,.06)
    M['blk']=bump_noise(principled('blk',(.012,.012,.013),0,.38,Coat_Weight=.0),scale=420,strength=.06,dist=.0012)
    M['blkin']=principled('blkin',(.006,.006,.006),0,.7)
    M['acc']=principled('acc',ACC,.0,.34,Coat_Weight=.25,Coat_Roughness=.2)
    M['wht']=principled('wht',(.86,.86,.84),0,.5)
    M['gl1']=glass('gl1',1.52,coat=0); M['gl2']=glass('gl2',1.52,coat=0)
    return M
def ring_text(s,font,size,r,z,mat,parent,start=math.pi/2,track=.06,flip=False):
    from fontTools.ttLib import TTFont
    f=TTFont(W+font); cm=f.getBestCmap(); hm=f['hmtx']; upm=f['head'].unitsPerEm
    adv=[hm[cm[ord(c)]][0]/upm*size+track*size for c in s]; tot=sum(adv); a=start+tot/2/r
    for c,w in zip(s,adv):
        a-=w/2/r
        if c!=' ':
            o=text(c,font,size,(r*math.cos(a),r*math.sin(a),z),mat,align='CENTER',rot=(0,0,a-math.pi/2)); o.parent=parent; o.data.offset=0
        a-=w/2/r
    return tot/r
def ticks(n,r0,r1,z0,z1,w,mat,parent,a0=0,a1=2*math.pi,skip=lambda i:False,name='tk'):
    V=[];F=[]
    for i in range(n):
        if skip(i): continue
        a=a0+(a1-a0)*i/n; c,s=math.cos(a),math.sin(a); b=len(V)
        for (r,z) in ((r0,z0),(r1,z1)):
            for q in(-w/2,w/2): V.append((r*c-q*s,r*s+q*c,z))
        F.append((b,b+1,b+3,b+2))
    o=mesh_obj(name,V,F,mat,smooth=False); o.parent=parent; return o
def empty(n):
    e=bpy.data.objects.new(n,None); bpy.context.scene.collection.objects.link(e); return e
# lens constants shared with the page shader
E1=dict(r=1.16,R1=1.62,R2=5.0,edge=.06,z=.50)
E2=dict(r=1.08,R1=-9.0,R2=-9.0,edge=.20,z=.265)
RO=1.36; FILL=.6
def build(M):
    P={k:empty(k) for k in('base','cell','acc','barrel','front')}
    def add(o,p): o.parent=P[p]; return o
    add(lathe('foot',[(1.17,0),(1.33,0),(1.33,.035),(1.31,.050),(1.19,.050),(1.17,.035)],M['turned'],r=.006),'base')
    for a in (90,210,330):
        t=math.radians(a)
        o=add(lathe('post',[(0,.03),(.04,.03),(.04,.20),(0,.20)],M['pol'],n=32,closed=False,r=0),'base'); o.location=(1.25*math.cos(t),1.25*math.sin(t),0)
    add(lathe('cell',[(1.10,.17),(1.295,.17),(1.312,.187),(1.312,.345),(1.297,.36),(1.085,.36),(1.085,.23),(1.10,.22)],M['blk'],r=.006,n=256),'cell')
    ticks(180,1.3135,1.3135,.285,.335,.0060,M['wht'],P['cell'],skip=lambda i:i%5==0)
    ticks(36,1.3135,1.3135,.250,.335,.0080,M['wht'],P['cell'])
    add(lens_mesh('L2',E2['r'],E2['R1'],E2['R2'],E2['edge'],M['gl2'],z=E2['z']),'cell')
    d=mesh_obj('fill',[(1.10*math.cos(i*math.pi/32),1.10*math.sin(i*math.pi/32),.165) for i in range(64)],[tuple(reversed(range(64)))],emit('fill',strength=FILL),smooth=False); d.parent=P['base']
    d.visible_camera=d.visible_glossy=d.visible_transmission=d.visible_shadow=False
    add(lathe('accent',[(1.18,.366),(1.338,.366),(1.338,.402),(1.18,.402)],M['acc'],r=.005,n=256),'acc')
    add(lathe('barrel',[(1.175,.408),(1.325,.408),(1.352,.424),(1.352,.462),(1.335,.470),(1.335,.612),(1.352,.620),(1.352,.648),(1.345,.655),(1.175,.655)],M['alu'],r=.005,n=360),'barrel')
    N=190; tri=lambda x:abs((x%1)*2-1)
    def fl(t,R,z): return R+(.020*(tri(t*N/2/math.pi)**.8)-.010 if R>1.33 else 0)
    add(lathe('grip',[(1.30,.476),(1.346,.476),(1.360,.488),(1.360,.594),(1.346,.606),(1.30,.606)],M['grip'],r=.004,n=N*8,mod=fl,smooth_angle=50),'barrel')
    ob=mesh_obj('index',[(-.016,-1.3545,.424),(.016,-1.3545,.424),(.016,-1.3545,.458),(-.016,-1.3545,.458)],[(0,1,2,3)],M['acc'],smooth=False); ob.parent=P['barrel']
    add(lathe('bezel',[(1.285,.662),(1.352,.662),(1.352,.690),(1.322,.735),(1.302,.738),(1.285,.725)],M['turned'],r=.004,n=360),'front')
    add(lathe('namering',[(1.162,.60),(1.286,.60),(1.286,.722),(1.278,.727),(1.172,.690),(1.162,.682)],M['blk'],r=.003,n=256),'front')
    slope=math.atan2(.037,.106)
    add(lens_mesh('L1',E1['r'],E1['R1'],E1['R2'],E1['edge'],M['gl1'],z=E1['z']+.13),'front')
    e=empty('eng'); e.parent=P['front']
    from fontTools.ttLib import TTFont
    f=TTFont(W+'archivo-med.ttf'); cm=f.getBestCmap(); hm=f['hmtx']; upm=f['head'].unitsPerEm; size=.066
    def eng(s,start,rm=1.203):
        z=.690+(rm-1.172)*(.037/.106)+.0018
        adv=[hm[cm[ord(c)]][0]/upm*size*1.10 for c in s]; a=start+sum(adv)/2/rm
        for c,w in zip(s,adv):
            a-=w/2/rm
            if c!=' ':
                o=text(c,'archivo-med.ttf',size,(0,0,0),M['wht'],align='CENTER'); o.parent=e
                o.matrix_local=Matrix.Translation((rm*math.cos(a),rm*math.sin(a),z))@Matrix.Rotation(a-math.pi/2,4,'Z')@Matrix.Rotation(slope,4,'X')
            a-=w/2/rm
    eng('SATHWIK SAI VEERAPUNENI',math.pi/2); eng('PUNJAB INDIA',-math.pi/2-1.0)
    return P
def explode(P,k):
    """k 0 = closed. offsets along the axis in lens units"""
    off=dict(base=0,cell=.55,acc=1.15,barrel=1.75,front=2.75)
    for n,o in off.items(): P[n].location=(0,0,o*k)
def studio(card=(-4.6,5.0,6.0),fill=.80):
    world(.16)
    m=principled('page',(.80,.80,.80),0,.9); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.0
    pg=mesh_obj('page',[(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)],[(0,1,2,3)],m,smooth=False)
    k=softbox('key',(-5.6,6.4,9.5),(0,0,.4),2.6,2.6,60.0,edge=.3)
    c=softbox('card',card,(0,0,.5),8.5,6.0,5.0,grad=(-.55,.35),edge=.07)
    st=softbox('strip',(7.5,.8,4.6),(0,0,.4),1.5,7.5,6.0,edge=.45)
    fr=softbox('front',(-1.5,-9,3.2),(0,0,.4),7,1.6,3.5,edge=.3)
    tp=softbox('top',(0,0,15),(0,0,0),14,14,1.2,edge=.35)
    pf=softbox('pagefill',(-1.5,2,14),(0,0,0),18,18,3.6,edge=.3); only('pf',('page',),pf)
    link('noglass',('L1','L2'),k,st,fr,tp); link('nopage',('page',),c,st,fr)
    for n in('fill',):
        bpy.data.materials['fill'].node_tree.nodes['Emission'].inputs[1].default_value=fill
    return dict(page=pg,card=c,key=k)
def only(name,prefixes,l):
    col=bpy.data.collections.new(name); l.light_linking.receiver_collection=col
    for o in bpy.data.objects:
        if o.name.startswith(prefixes) and o.type=='MESH': col.objects.link(o)
def link(name,prefixes,*ls):
    for l in ls:
        col=l.light_linking.receiver_collection
        if not col: col=bpy.data.collections.new(name+l.name); l.light_linking.receiver_collection=col
        for o in bpy.data.objects:
            if o.name.startswith(prefixes) and o.type=='MESH': col.objects.link(o)
        for x in col.collection_objects: x.light_linking.link_state='EXCLUDE'
def page_black(pg,on):
    """on: the page is black to the camera, directly or through glass, but still white to everything it lights"""
    nt=pg.data.materials[0].node_tree; b=nt.nodes['Principled BSDF']; o=nt.nodes['Material Output']
    if 'mixb' not in nt.nodes:
        N=nt.nodes.new; L=nt.links.new; lp=N('ShaderNodeLightPath'); mx=N('ShaderNodeMath'); mx.operation='MAXIMUM'; L(lp.outputs['Is Camera Ray'],mx.inputs[0]); L(lp.outputs['Is Transmission Ray'],mx.inputs[1])
        k=N('ShaderNodeMath'); k.name='amt'; k.operation='MULTIPLY'; L(mx.outputs[0],k.inputs[0]); m=N('ShaderNodeMixShader'); m.name='mixb'; h=N('ShaderNodeEmission'); h.inputs[1].default_value=0
        L(k.outputs[0],m.inputs[0]); L(b.outputs[0],m.inputs[1]); L(h.outputs[0],m.inputs[2]); L(m.outputs[0],o.inputs[0])
    nt.nodes['amt'].inputs[1].default_value=1.0 if on else 0.0
LENS=85/36
# camera path, shared with the page: loupe sits at the origin, the camera looks at `t`
def pose(p):
    """p 0 rest view, 1 straight down. returns pitch(deg), target, explode"""
    e=p*p*p*(p*(p*6-15)+10)
    x=max(0,min(1,(p-.0)/1.0)); k=math.sin(math.pi*x)**2*.62
    return 34*(1-e),(-1.0*(1-e),.62*(1-e),0),k,15.5+(11.9-15.5)*e
def cam_pose(pitch,dist,target):
    a=math.radians(pitch); return (target[0],target[1]-dist*math.sin(a),target[2]+dist*math.cos(a))
if __name__=='__main__':
    a=sys.argv; out=a[1]; k=float(a[2]); pitch=float(a[3]); w=int(a[4]); spp=int(a[5]); pos=eval(a[6]) if len(a)>6 else (1.1,-.1)
    s=reset(); M=mats(); P=build(M); 
    pt,tg,ke,DIST=pose(pitch); explode(P,ke if k<0 else k); S=studio()
    ink=principled('ink',(.012,.012,.013),0,.8); ink.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
    ox,oy=tg[0],tg[1]
    text('Sathwik Sai','archivo-disp.ttf',1.32,(-2.95-1.0,.72+.62,.002),ink,spacing=.965); text('Veerapuneni','archivo-disp.ttf',1.32,(-2.95-1.0,-.50+.62,.002),ink,spacing=.965)
    camera(cam_pose(pt,DIST,tg),tg,lens=85)
    render(out,w,int(w*.625),spp)
