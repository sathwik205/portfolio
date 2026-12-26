"""python hero.py KIND MODE OUT W H SPP [lx ly lz]   MODE: ref (volume+sun) | sky | sun | aov"""
import bpy,sys,json,math,time,numpy as np
import os; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); os.chdir(HERE)
kind,mode,out,W,H,spp=sys.argv[1:7]; W,H,spp=int(W),int(H),int(spp)
L=[float(v) for v in sys.argv[7:10]] or [-6,24,30]
from cams import CAM
C=CAM[kind]; T=C['T']
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
def img(p,cs='Non-Color'):
    i=bpy.data.images.load(HERE+'/'+p); i.colorspace_settings.name=cs; return i
def concrete(name,al,ht,ro,sx,sy,ox,oy,axis,rough=.62,bump=.25,dist=.03,tint=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    g=n.new('ShaderNodeNewGeometry'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],sp.inputs[0]); cb=n.new('ShaderNodeCombineXYZ')
    def mad(src,k,o):
        q=n.new('ShaderNodeMath'); q.operation='MULTIPLY_ADD'; l.new(src,q.inputs[0]); q.inputs[1].default_value=k; q.inputs[2].default_value=o; return q.outputs[0]
    l.new(mad(sp.outputs[axis[0]],1/sx,ox),cb.inputs[0]); l.new(mad(sp.outputs[axis[1]],1/sy,oy),cb.inputs[1])
    def tex(p,cs='Non-Color'):
        t=n.new('ShaderNodeTexImage'); t.image=img(p,cs); t.interpolation='Cubic'; l.new(cb.outputs[0],t.inputs[0]); return t.outputs[0]
    l.new(tex(al,'sRGB'),b.inputs['Base Color'])
    if ro: l.new(tex(ro),b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value=rough
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=dist; l.new(tex(ht),bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m
mw=concrete('wall','tex/wall_a.png','tex/wall_h.png',None,60,30,.5,0,(0,2))
mr=concrete('reveal','tex/wall_a.png','tex/wall_h.png',None,60,30,.5,0,(1,2),bump=.15)
mf=concrete('floor','tex/floor_a.png','tex/floor_h.png','tex/floor_r.png',64,48,.5,0,(0,1),bump=.12,dist=.02)
def flat(name,c,rough=.8):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(c,c,c,1); b.inputs['Roughness'].default_value=rough; return m
def curve(name,loops,depth,bevel,mat):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=depth/2-bevel; c.bevel_depth=bevel; c.bevel_resolution=2; c.offset=-bevel
    for lp in loops:
        sp=c.splines.new('POLY'); sp.points.add(len(lp)-1); sp.use_cyclic_u=True
        for p,(x,y) in zip(sp.points,lp): p.co=(x,y,0,1)
    o=bpy.data.objects.new(name,c); s.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); c.materials.append(mat); return o
J=json.load(open(f'{kind}.json')); X=34; Zt=30
ob=curve('wall',[[(-X,-1),(X,-1),(X,Zt),(-X,Zt)]]+J['loops'],T,.035,mw); ob.location=(0,T/2,0)
def quad(name,vs,mat):
    m=bpy.data.meshes.new(name); m.from_pydata(vs,[],[(0,1,2,3)]); m.materials.append(mat); o=bpy.data.objects.new(name,m); s.collection.objects.link(o); return o
quad('floor',[(-X,-60,0),(X,-60,0),(X,60,0),(-X,60,0)],mf)
dk=flat('dark',.22)
quad('l',[(-X,-60,0),(-X,T,0),(-X,T,Zt),(-X,-60,Zt)],dk); quad('r',[(X,-60,0),(X,T,0),(X,T,Zt),(X,-60,Zt)],dk)
quad('b',[(-X,-60,0),(X,-60,0),(X,-60,Zt),(-X,-60,Zt)],dk); quad('t',[(-X,-60,Zt),(X,-60,Zt),(X,T,Zt),(-X,T,Zt)],dk)
from figure import loops as FL
fo=curve('fig',FL(),.24,.07,flat('coat',.02,.7)); fo.location=(C['fig'][0],-C['fig'][1],C['fig'][2])
# sky card behind the wall
def sky(strength):
    e=bpy.data.materials.new('sky'); e.use_nodes=True; n=e.node_tree.nodes; n.clear(); em=n.new('ShaderNodeEmission'); o=n.new('ShaderNodeOutputMaterial'); e.node_tree.links.new(em.outputs[0],o.inputs[0]); em.inputs[1].default_value=strength
    q=quad('sky',[(-70,14,-2),(70,14,-2),(70,14,55),(-70,14,55)],e); return q
s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; s.world.node_tree.nodes['Background'].inputs[1].default_value=0
if mode in('sky','ref','aov'): q=sky(1.0 if mode!='ref' else .6)
if mode=='ref': q.visible_diffuse=q.visible_glossy=q.visible_volume_scatter=True
if mode in('sun','ref'):
    ld=bpy.data.lights.new('sun','POINT'); ld.energy=C['P']; ld.shadow_soft_size=C['R']; lo=bpy.data.objects.new('sun',ld); lo.location=(L[0],L[2],L[1]); s.collection.objects.link(lo)
    if mode=='ref' : q.visible_shadow=False
if mode=='ref':
    v=bpy.data.materials.new('v'); v.use_nodes=True; n=v.node_tree.nodes; n.clear(); vs=n.new('ShaderNodeVolumeScatter'); o=n.new('ShaderNodeOutputMaterial'); vs.inputs['Density'].default_value=float(os.environ.get('D','.02')); vs.inputs['Anisotropy'].default_value=.45; v.node_tree.links.new(vs.outputs[0],o.inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-28,14)); o=bpy.context.object; o.scale=(66,58,30); o.data.materials.append(v)
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); s.collection.objects.link(cam); s.camera=cam
cam.location=(C['pos'][0],-C['pos'][2],C['pos'][1]); cam.rotation_euler=(math.pi/2,0,0); cd.sensor_fit='HORIZONTAL'; cd.sensor_width=36; cd.lens=18/C['tx']; cd.shift_x=C['sx']; cd.shift_y=C['sy']; cd.clip_end=500
s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=7; c.diffuse_bounces=5; c.glossy_bounces=3; c.volume_bounces=1; c.sample_clamp_indirect=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.015
s.render.resolution_x,s.render.resolution_y=W,H
t=time.time()
if mode=='ref':
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Punchy'; s.view_settings.exposure=C.get('ev',0); s.render.filepath=out; bpy.ops.render.render(write_still=True)
else:
    vl=s.view_layers[0]; s.render.image_settings.file_format='OPEN_EXR_MULTILAYER' if mode=='aov' else 'OPEN_EXR'; s.render.image_settings.color_depth='32' if mode=='aov' else '16'
    s.view_settings.view_transform='Raw'; s.render.filepath=out
    bpy.ops.render.render(write_still=True)
print('RENDER',kind,mode,round(time.time()-t,1),'s')
