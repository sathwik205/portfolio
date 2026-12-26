import bpy,sys,math,random,time,os
import numpy as np
D=os.path.dirname(os.path.abspath(__file__));a=sys.argv
which,out,W,H,sam=a[1],a[2],int(a[3]),int(a[4]),int(a[5]); crop=[float(x) for x in a[6].split(',')] if len(a)>6 else None
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
h=np.load(D+'/leaf/h.npy')
NX,NY=760,1100
us=np.linspace(-.36,.36,NX);vs=np.linspace(.02,1.0,NY);U,V=np.meshgrid(us,vs)
ix=np.clip(((U+.5)*4096).astype(int),0,4095);iy=np.clip(((1-V)*4096).astype(int),0,4095);hh=h[iy,ix]
mid=.012*np.sin(V*5);x=U-mid
Z=-.16*np.sqrt(x*x+.0016)-.26*(V-.45)**2+.022*np.sin(V*13+x*9)*np.abs(x)*3+.016*np.sin(V*21-x*14+1)*np.abs(x)*3-.10*np.clip(np.abs(x)-.18,0,1)
from PIL import Image as PI
hs=np.asarray(PI.fromarray(h).resize((512,512),PI.BOX).resize((4096,4096),PI.BICUBIC));Z=Z+hs[iy,ix]*1.1
co=np.stack([U,V,Z],-1).reshape(-1,3)
idx=np.arange(NX*NY).reshape(NY,NX);q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4)
me=bpy.data.meshes.new('leaf');me.from_pydata(co.tolist(),[],q.tolist());uv=me.uv_layers.new(name='uv');li=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',li)
uvc=np.stack([U.ravel()+.5,V.ravel()],-1)[li];uv.data.foreach_set('uv',uvc.ravel().astype(np.float32));me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool));me.update()
ob=bpy.data.objects.new('leaf',me);s.collection.objects.link(ob)
def img(n,cs):
    i=bpy.data.images.load(D+'/leaf/'+n+'.png');i.colorspace_settings.name=cs;return i
m=bpy.data.materials.new('leaf');m.use_nodes=True;nt=m.node_tree;N=nt.nodes;K=nt.links;N.clear()
def tex(n,cs):
    t=N.new('ShaderNodeTexImage');t.image=img(n,cs);t.interpolation='Cubic';return t
ref,tra,mk,ht=tex('ref','sRGB'),tex('tra','sRGB'),tex('mask','Non-Color'),tex('h','Non-Color')
b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.9;b.inputs['Distance'].default_value=.0089;K.new(ht.outputs['Color'],b.inputs['Height'])
p=N.new('ShaderNodeBsdfPrincipled');K.new(ref.outputs['Color'],p.inputs['Base Color']);p.inputs['Roughness'].default_value=.46;p.inputs['Specular IOR Level'].default_value=.42;K.new(b.outputs['Normal'],p.inputs['Normal'])
t=N.new('ShaderNodeBsdfTranslucent');K.new(tra.outputs['Color'],t.inputs['Color']);K.new(b.outputs['Normal'],t.inputs['Normal'])
ad=N.new('ShaderNodeAddShader');K.new(p.outputs[0],ad.inputs[0]);K.new(t.outputs[0],ad.inputs[1])
tp=N.new('ShaderNodeBsdfTransparent');mx=N.new('ShaderNodeMixShader');K.new(mk.outputs['Color'],mx.inputs[0]);K.new(tp.outputs[0],mx.inputs[1]);K.new(ad.outputs[0],mx.inputs[2])
o=N.new('ShaderNodeOutputMaterial');K.new(mx.outputs[0],o.inputs['Surface']);me.materials.append(m)
# petiole
c=bpy.data.curves.new('st','CURVE');c.dimensions='3D';sp=c.splines.new('BEZIER');sp.bezier_points.add(2);z0=float(Z[0,NX//2])
for bp,P,r in zip(sp.bezier_points,((.006,.075,-.036),(-.01,-.10,-.10),(-.09,-.34,-.26)),(.8,1,1.25)): bp.co=P;bp.radius=r;bp.handle_left_type=bp.handle_right_type='AUTO'
c.bevel_depth=.0075;c.bevel_resolution=6;so=bpy.data.objects.new('st',c);s.collection.objects.link(so)
ms=bpy.data.materials.new('st');ms.use_nodes=True;pb=ms.node_tree.nodes['Principled BSDF'];pb.inputs['Base Color'].default_value=(.20,.26,.07,1);pb.inputs['Roughness'].default_value=.4;pb.inputs['Subsurface Weight'].default_value=.6;pb.inputs['Subsurface Radius'].default_value=(.02,.02,.005);c.materials.append(ms)
# dew
mw=bpy.data.materials.new('dew');mw.use_nodes=True;pw=mw.node_tree.nodes['Principled BSDF'];pw.inputs['Transmission Weight'].default_value=1;pw.inputs['IOR'].default_value=1.33;pw.inputs['Roughness'].default_value=0;pw.inputs['Base Color'].default_value=(1,1,1,1)
random.seed(5);rng=np.random.default_rng(4)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1);sph=bpy.context.object;bpy.ops.object.shade_smooth();sph.data.materials.append(mw);dm=sph.data;bpy.data.objects.remove(sph)
pts=[]
def put(uu,vv,r):
    j=int(np.clip((uu+.36)/.72*(NX-1),0,NX-1));i=int(np.clip((vv-.02)/.98*(NY-1),0,NY-1))
    mm=h[int((1-vv)*4096),int((uu+.5)*4096)]
    d=bpy.data.objects.new('d',dm);d.location=(uu,vv,float(Z[i,j])+r*.34);d.scale=(r,r*random.uniform(.92,1.1),r*.66);s.collection.objects.link(d)
import itertools
for k in range(0):
    uu=float(rng.normal()*.13);vv=float(rng.uniform(.12,.93));r=float(np.exp(rng.normal(-5.95,.55)));r=min(r,.0105)
    if abs(uu)>.24*math.sin(math.pi*min(1,max(0,(vv-.085)/.9))**.8)+.0 or any((uu-a)**2+(vv-b)**2<(r+c)**2*1.6 for a,b,c in pts):continue
    if math.hypot(uu-.115,vv-.555)<.05: continue
    pts.append((uu,vv,r));put(uu,vv,r)
# light: 'sky' = soft shade on the near face, 'sun' = low sun behind the leaf
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;wn=w.node_tree;bg=wn.nodes['Background']
if which=='sky':
    g=wn.nodes.new('ShaderNodeTexCoord');sx=wn.nodes.new('ShaderNodeSeparateXYZ');wn.links.new(g.outputs['Generated'],sx.inputs[0]);r=wn.nodes.new('ShaderNodeValToRGB');mp=wn.nodes.new('ShaderNodeMapRange');mp.inputs['From Min'].default_value=-1;wn.links.new(sx.outputs['Y'],mp.inputs['Value']);wn.links.new(mp.outputs[0],r.inputs[0])
    e=r.color_ramp.elements;e[0].position=.25;e[0].color=(.05,.06,.05,1);e[1].position=.95;e[1].color=(1.1,1.2,1.35,1);wn.links.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1
    l=bpy.data.lights.new('soft','AREA');l.energy=16;l.size=1.6;l.color=(.9,.96,1);lo=bpy.data.objects.new('soft',l);lo.location=(-1.6,1.9,1.5);s.collection.objects.link(lo);lo.rotation_euler=(__import__('mathutils').Vector((.0,.5,0))-lo.location).to_track_quat('-Z','Y').to_euler()
else:
    bg.inputs[0].default_value=(1,.92,.8,1);bg.inputs[1].default_value=.03
    l=bpy.data.lights.new('sun','SUN');l.energy=6;l.angle=.03;l.color=(1,.93,.80);lo=bpy.data.objects.new('sun',l);s.collection.objects.link(lo);lo.rotation_euler=(__import__('mathutils').Vector((-.55,-.62,1.0))).to_track_quat('-Z','Y').to_euler()
from mathutils import Vector,Matrix
cam=bpy.data.cameras.new('c');co_=bpy.data.objects.new('c',cam);s.collection.objects.link(co_);s.camera=co_
tgt=Vector((-.085,.50,-.03));pos=Vector((.42,-.62,1.55));co_.location=pos;d=(tgt-pos).normalized()
qq=d.to_track_quat('-Z','Y').to_matrix().to_4x4();co_.matrix_world=Matrix.Translation(pos)@qq@Matrix.Rotation(math.radians(float(os.environ.get('ROLL',222))),4,'Z')
cam.lens=float(os.environ.get('LENS',76));cam.shift_x=float(os.environ.get('SX',-.17));cam.shift_y=float(os.environ.get('SY',.03));cam.dof.use_dof=True;cam.dof.focus_distance=(Vector((.115,.55,-.05))-pos).length;cam.dof.aperture_fstop=22 if not crop else 40;cam.clip_start=.01
if len(a)>7: cam.shift_x=float(a[7])
s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=sam;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=8;c.transmission_bounces=8;c.transparent_max_bounces=8;c.sample_clamp_indirect=3;c.sample_clamp_direct=12;c.caustics_refractive=False;c.use_adaptive_sampling=True;c.adaptive_threshold=.02
s.render.film_transparent=True;s.render.resolution_x,s.render.resolution_y=W,H
if crop:
    k=crop[2];s.render.resolution_x,s.render.resolution_y=int(W*k),int(H*k);s.render.use_border=True;s.render.use_crop_to_border=True
    s.render.border_min_x=crop[0]-.5/k;s.render.border_max_x=crop[0]+.5/k;s.render.border_min_y=crop[1]-.5/k;s.render.border_max_y=crop[1]+.5/k
s.view_layers[0].use_pass_z=True
i=s.render.image_settings
try: i.media_type='MULTI_LAYER_IMAGE'
except Exception: pass
i.file_format='OPEN_EXR_MULTILAYER';i.color_depth='16';i.exr_codec='ZIP'
s.render.filepath=out;t0=time.time();bpy.ops.render.render(write_still=True);print('RENDER',which,round(time.time()-t0,1),'s',flush=True)
from bpy_extras.object_utils import world_to_camera_view as wc
for P in ((.118,.560),(.006,.08),(0,.98)): 
    j=int((P[0]+.36)/.72*(NX-1));i_=int((P[1]-.02)/.98*(NY-1)); s.render.use_border=False;print('at',P,[round(v,4) for v in wc(s,co_,Vector((P[0],P[1],float(Z[i_,j]))))],flush=True)
