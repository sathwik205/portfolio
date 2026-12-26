"""python air.py KIND(air|airT) MODE(sky|sun) OUT W SPP : concrete room with a round opening in the ceiling"""
import bpy,sys,math,time,os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); os.chdir(HERE)
from aircam import AIR,ROOM,OC,DIR
kind,mode,out,W,spp=sys.argv[1:6]; W,spp=int(W),int(spp); C=AIR[kind]; H=round(W/C['asp'])
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
def flat(c):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); o=n.new('ShaderNodeOutputMaterial'); d=n.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value=(c,c,c,1); m.node_tree.links.new(d.outputs[0],o.inputs[0]); return m
mw=flat(.42); mf=flat(.30); x,y,z=ROOM; T=1.2
def quad(vs,m):
    me=bpy.data.meshes.new('q'); me.from_pydata([(a,-c,b) for a,b,c in vs],[],[(0,1,2,3)]); me.materials.append(m); o=bpy.data.objects.new('q',me); s.collection.objects.link(o); return o
quad([(-x,0,-z),(x,0,-z),(x,0,z),(-x,0,z)],mf); quad([(-x,0,-z),(x,0,-z),(x,y+T,-z),(-x,y+T,-z)],mw); quad([(-x,0,z),(x,0,z),(x,y+T,z),(-x,y+T,z)],mw)
quad([(-x,0,-z),(-x,0,z),(-x,y+T,z),(-x,y+T,-z)],mw); quad([(x,0,-z),(x,0,z),(x,y+T,z),(x,y+T,-z)],mw)
c=bpy.data.curves.new('ceil','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=T/2; 
for lp in ([(-x,-z),(x,-z),(x,z),(-x,z)],[(OC[0]+OC[2]*math.cos(i/96*2*math.pi),-OC[1]+OC[2]*math.sin(i/96*2*math.pi)) for i in range(96)]):
    sp=c.splines.new('POLY'); sp.points.add(len(lp)-1); sp.use_cyclic_u=True
    for p,(a,b) in zip(sp.points,lp): p.co=(a,b,0,1)
o=bpy.data.objects.new('ceil',c); s.collection.objects.link(o); c.materials.append(mw); o.location=(0,0,y+T/2)
s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; bg=s.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1 if mode=='sky' else 0
if mode=='sun':
    l=bpy.data.lights.new('s','SUN'); l.energy=math.pi; l.angle=math.radians(1); lo=bpy.data.objects.new('s',l); s.collection.objects.link(lo)
    from mathutils import Vector
    lo.rotation_euler=Vector((DIR[0],-DIR[2],DIR[1])).to_track_quat('-Z','Y').to_euler(); lo.location=(0,0,40)
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); s.collection.objects.link(cam); s.camera=cam; p=C['pos']
cam.location=(p[0],-p[2],p[1]); cam.rotation_euler=(math.pi/2,0,0); cd.sensor_fit='HORIZONTAL'; cd.sensor_width=36; cd.lens=18/C['tx']; cd.shift_x=C['sx']; cd.shift_y=C['sy']
s.render.engine='CYCLES'; k=s.cycles; k.device='CPU'; k.samples=spp; k.use_denoising=mode=='sky'; k.denoiser='OPENIMAGEDENOISE'; k.max_bounces=8; k.diffuse_bounces=8; k.sample_clamp_indirect=0
s.render.resolution_x,s.render.resolution_y=W,H; s.view_settings.view_transform='Raw'; f=s.render.image_settings
if mode=='sun': s.view_layers[0].use_pass_diffuse_indirect=True; f.media_type='MULTI_LAYER_IMAGE'; f.file_format='OPEN_EXR_MULTILAYER'
else: f.file_format='OPEN_EXR'
f.color_depth='32'; s.render.filepath=out; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',kind,mode,W,H,round(time.time()-t,1),'s')
