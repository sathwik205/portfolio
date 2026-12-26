"""python bake.py KIND MODE OUT W SPP [i]   MODE: diff (skylight, plain diffuse) | gloss (skylight mirrored in the wet floor) | sun (indirect only, light i)"""
import bpy,sys,json,math,time,os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); os.chdir(HERE)
import cams
kind,mode,out,W,spp=sys.argv[1:6]; W,spp=int(W),int(spp); C=cams.CAM[kind]; T=C['T']; H=round(W/C['asp'])
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
def flat(name,c,gl=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); o=n.new('ShaderNodeOutputMaterial')
    if not gl:
        d=n.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value=(c,c,c,1); m.node_tree.links.new(d.outputs[0],o.inputs[0]); return m
    L=m.node_tree.links; b=n.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0],o.inputs[0]); b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['IOR'].default_value=1.55
    g=n.new('ShaderNodeNewGeometry'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/16,1/16,1); L.new(g.outputs['Position'],mp.inputs['Vector'])
    def tex(p):
        t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(HERE+'/'+p); t.image.colorspace_settings.name='Non-Color'; t.interpolation='Cubic'; L.new(mp.outputs[0],t.inputs[0]); return t.outputs[0]
    L.new(tex('tex/floor_r.png'),b.inputs['Roughness'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.02; L.new(tex('tex/floor_h.png'),bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    return m
mw=flat('wall',.42); mf=flat('floor',.30,mode=='gloss'); dk=flat('dark',.22)
def curve(name,loops,depth,bevel,mat):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=depth/2-bevel; c.bevel_depth=bevel; c.bevel_resolution=2; c.offset=-bevel
    for lp in loops:
        sp=c.splines.new('POLY'); sp.points.add(len(lp)-1); sp.use_cyclic_u=True
        for p,(x,y) in zip(sp.points,lp): p.co=(x,y,0,1)
    o=bpy.data.objects.new(name,c); s.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); c.materials.append(mat); return o
def quad(name,vs,mat):
    m=bpy.data.meshes.new(name); m.from_pydata(vs,[],[(0,1,2,3)]); m.materials.append(mat); o=bpy.data.objects.new(name,m); s.collection.objects.link(o); return o
J=json.load(open(f'{kind}.json')); X=30 if kind.startswith('heart') else 36; Zt=34
ob=curve('wall',[[(-X,-1),(X,-1),(X,Zt),(-X,Zt)]]+J['loops'],T,.03,mw); ob.location=(0,T/2,0)
quad('floor',[(-X,-60,0),(X,-60,0),(X,60,0),(-X,60,0)],mf)
quad('l',[(-X,-60,0),(-X,T,0),(-X,T,Zt),(-X,-60,Zt)],dk); quad('r',[(X,-60,0),(X,T,0),(X,T,Zt),(X,-60,Zt)],dk)
quad('b',[(-X,-60,0),(X,-60,0),(X,-60,Zt),(-X,-60,Zt)],dk); quad('t',[(-X,-60,Zt),(X,-60,Zt),(X,T,Zt),(-X,T,Zt)],dk)
s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; s.world.node_tree.nodes['Background'].inputs[1].default_value=0
if mode!='sun':
    e=bpy.data.materials.new('sky'); e.use_nodes=True; n=e.node_tree.nodes; n.clear(); em=n.new('ShaderNodeEmission'); o=n.new('ShaderNodeOutputMaterial'); e.node_tree.links.new(em.outputs[0],o.inputs[0]); em.inputs[1].default_value=1
    quad('sky',[(-90,16,-2),(90,16,-2),(90,16,70),(-90,16,70)],e)
else:
    i=int(sys.argv[6]); x=cams.LX[0]+(cams.LX[1]-cams.LX[0])*i/(cams.NL-1)
    if 'LX' in C: x=C['LX'][0]+(C['LX'][1]-C['LX'][0])*i/(cams.NL-1)
    ld=bpy.data.lights.new('sun','POINT'); ld.energy=4*math.pi*1000; ld.shadow_soft_size=.7; lo=bpy.data.objects.new('sun',ld); lo.location=(x,-cams.LZ,C.get('LY',cams.LY)); s.collection.objects.link(lo)
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); s.collection.objects.link(cam); s.camera=cam
cam.location=(C['pos'][0],-C['pos'][2],C['pos'][1]); cam.rotation_euler=(math.pi/2,0,0); cd.sensor_fit='HORIZONTAL'; cd.sensor_width=36; cd.lens=18/C['tx']; k=max(1,1/C['asp']) if 0 else 1; cd.shift_x=C['sx']; cd.shift_y=C['sy']; cd.clip_end=500
s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=mode!='sun'; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.diffuse_bounces=5; c.glossy_bounces=2; c.sample_clamp_indirect=8 if mode!='sun' else 40; c.use_adaptive_sampling=False
s.render.resolution_x,s.render.resolution_y=W,H; s.view_settings.view_transform='Raw'; f=s.render.image_settings
if mode=='sun': s.view_layers[0].use_pass_diffuse_indirect=True; f.media_type='MULTI_LAYER_IMAGE' if hasattr(f,'media_type') else f.media_type; f.file_format='OPEN_EXR_MULTILAYER'
else: f.file_format='OPEN_EXR'
f.color_depth='32'; f.exr_codec='ZIP'
s.render.filepath=out; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',kind,mode,W,H,round(time.time()-t,1),'s')
