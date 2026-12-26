import bpy, math, sys, time, json, os
import numpy as np
from mathutils import Vector, Matrix
W='/tmp/claude-0/s/033905966916/scratchpad/kit/work-b/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'
    s.render.use_persistent_data=True
    return s
def nodes(m):
    m.use_nodes=True; return m.node_tree
def principled(name,color=(.8,.8,.8),metal=0,rough=.4,**kw):
    m=bpy.data.materials.new(name); nt=nodes(m); b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    for k,v in kw.items():
        b.inputs[k.replace('_',' ')].default_value=v
    return m
def bump_noise(m,scale=400,strength=.05,dist=.002,stretch=(1,1,1),coord='Object'):
    nt=m.node_tree; b=nt.nodes['Principled BSDF']
    tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); n=nt.nodes.new('ShaderNodeTexNoise'); bp=nt.nodes.new('ShaderNodeBump')
    mp.inputs['Scale'].default_value=stretch; n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=2
    bp.inputs['Strength'].default_value=strength; bp.inputs['Distance'].default_value=dist
    nt.links.new(tc.outputs[coord],mp.inputs[0]); nt.links.new(mp.outputs[0],n.inputs['Vector']); nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def glass(name,ior=1.52,color=(1,1,1),rough=0,coat=0):
    m=bpy.data.materials.new(name); nt=nodes(m); b=nt.nodes['Principled BSDF']
    b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=rough; b.inputs['IOR'].default_value=ior; b.inputs['Base Color'].default_value=(*color,1)
    if coat: b.inputs['Thin Film Thickness'].default_value=coat; b.inputs['Thin Film IOR'].default_value=1.38
    return m
def emit(name,color=(1,1,1),strength=1):
    m=bpy.data.materials.new(name); nt=nodes(m); nt.nodes.clear()
    o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*color,1); e.inputs[1].default_value=strength
    nt.links.new(e.outputs[0],o.inputs[0]); return m
def mesh_obj(name,verts,faces,mat=None,smooth=True,uvs=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces); me.update()
    ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    if smooth: me.shade_smooth()
    return ob
def fillet(prof,r=.012,seg=4,closed=True):
    """round the corners of a 2D polygon profile; points may be (x,y) or (x,y,radius)"""
    P=[(p[0],p[1],p[2] if len(p)>2 else r) for p in prof]; out=[]; n=len(P)
    for i in range(n):
        p=np.array(P[i][:2]); 
        if not closed and i in(0,n-1): out.append(tuple(p)); continue
        a=np.array(P[i-1][:2]); b=np.array(P[(i+1)%n][:2]); u=a-p; v=b-p; lu=np.linalg.norm(u); lv=np.linalg.norm(v); u/=lu; v/=lv
        c=np.clip(u@v,-1,1); ang=math.acos(c); R=P[i][2]
        if R<=0 or ang>math.pi-.02: out.append(tuple(p)); continue
        d=min(R/math.tan(ang/2),lu*.45,lv*.45); R2=d*math.tan(ang/2)
        p0=p+u*d; p1=p+v*d; bis=(u+v)/np.linalg.norm(u+v); cen=p+bis*(R2/math.sin(ang/2))
        a0=math.atan2(*(p0-cen)[::-1]); a1=math.atan2(*(p1-cen)[::-1]); da=(a1-a0+math.pi)%(2*math.pi)-math.pi
        for k in range(seg+1): t=a0+da*k/seg; out.append((cen[0]+R2*math.cos(t),cen[1]+R2*math.sin(t)))
    return out
def lathe(name,prof,mat,n=256,closed=True,r=.012,smooth_angle=35,mod=None):
    """prof: list of (radius,z). mod(theta,radius,z)->radius lets us cut flutes."""
    pr=fillet(prof,r,closed=closed) if r else [p[:2] for p in prof]
    m=len(pr); V=[]; F=[]
    for i in range(n):
        t=2*math.pi*i/n; c,s=math.cos(t),math.sin(t)
        for (R,z) in pr:
            q=mod(t,R,z) if mod else R
            V.append((q*c,q*s,z))
    L=m if closed else m-1
    for i in range(n):
        j=(i+1)%n
        for k in range(L):
            l=(k+1)%m; F.append((i*m+k,j*m+k,j*m+l,i*m+l))
    ob=mesh_obj(name,V,F,mat)
    # orientation
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth_angle)); ob.select_set(False)
    return ob
def lens_mesh(name,r,R1,R2,edge,mat,z=0,n=192,rings=64):
    """biconvex lens (R>0 bulges outward), centred on z, edge thickness `edge`"""
    prof=[]; s=lambda R,q:(math.copysign(1,R)*(abs(R)-math.sqrt(R*R-q*q))) if R else 0
    top=edge/2+s(R1,r); bot=-edge/2-s(R2,r)
    V=[(0,0,z+top)];F=[]
    qs=[r*(k/rings) for k in range(1,rings+1)]
    P=[(q,z+top-s(R1,q)) for q in qs]+[(q,z+bot+s(R2,q)) for q in reversed(qs)]
    m=len(P)
    for i in range(n):
        t=2*math.pi*i/n; V+= [(q*math.cos(t),q*math.sin(t),zz) for q,zz in P]
    V.append((0,0,z+bot)); e=len(V)-1
    for i in range(n):
        j=(i+1)%n; a=1+i*m; b=1+j*m
        F.append((0,a,b))
        for k in range(m-1): F.append((a+k,a+k+1,b+k+1,b+k))
        F.append((a+m-1,e,b+m-1))
    ob=mesh_obj(name,V,F,mat)
    bpy.context.view_layer.objects.active=ob; ob.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30)); ob.select_set(False)
    return ob
def softbox(name,loc,target,sx,sy,strength,color=(1,1,1),grad=(0,0),edge=.12,cam=False,group=None):
    """emissive card with soft edges and an optional linear gradient (gx,gy) so reflections have clean falloff"""
    m=bpy.data.materials.new(name); nt=nodes(m); nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
    o=N('ShaderNodeOutputMaterial'); e=N('ShaderNodeEmission'); e.inputs[0].default_value=(*color,1)
    uv=N('ShaderNodeTexCoord'); sep=N('ShaderNodeSeparateXYZ'); L(uv.outputs['UV'],sep.inputs[0])
    def M(op,a,b=None,c=None):
        x=N('ShaderNodeMath'); x.operation=op
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: L(v,x.inputs[i])
        return x.outputs[0]
    def edgef(u):
        d=M('MINIMUM',u,M('SUBTRACT',1,u)); q=N('ShaderNodeMapRange'); q.interpolation_type='SMOOTHSTEP'; L(d,q.inputs[0]); q.inputs[1].default_value=0; q.inputs[2].default_value=edge; return q.outputs[0]
    f=M('MULTIPLY',edgef(sep.outputs[0]),edgef(sep.outputs[1]))
    for ax,g in enumerate(grad):
        if g: 
            u=sep.outputs[ax]; u=u if g>0 else M('SUBTRACT',1,u); k=M('POWER',u,abs(g)); f=M('MULTIPLY',f,k)
    L(M('MULTIPLY',f,strength),e.inputs[1]); 
    # emit on front side only
    geo=N('ShaderNodeNewGeometry'); mix=N('ShaderNodeMixShader'); blk=N('ShaderNodeBsdfTransparent'); L(geo.outputs['Backfacing'],mix.inputs[0]); L(e.outputs[0],mix.inputs[1]); L(blk.outputs[0],mix.inputs[2]); L(mix.outputs[0],o.inputs[0])
    me=bpy.data.meshes.new(name); me.from_pydata([(-sx/2,-sy/2,0),(sx/2,-sy/2,0),(sx/2,sy/2,0),(-sx/2,sy/2,0)],[],[(3,2,1,0)]); me.uv_layers.new(name='UV')
    uvm={0:(0,0),1:(1,0),2:(1,1),3:(0,1)}
    for l in me.loops: me.uv_layers[0].data[l.index].uv=uvm[l.vertex_index]
    me.materials.append(m); ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob)
    ob.location=loc; ob.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); ob.visible_camera=cam
    if group: ob.lightgroup=group
    return ob
def world(c=.25):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(c,c,c,1) if not hasattr(c,'__len__') else (*c,1); return w
def camera(loc,target,lens=85,fstop=None,focus=None,up='Y'):
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o
    c.lens=lens; c.sensor_width=36; c.sensor_fit='HORIZONTAL'; o.location=loc; look(o,target,up)
    c.clip_end=500
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=focus
    return o
def look(o,target,up='Y'):
    d=Vector(target)-o.location; o.rotation_euler=d.to_track_quat('-Z',up).to_euler()
def render(path,w,h,spp,exr=True,thr=.02,crop=None,bounces=12,denoise=True):
    s=bpy.context.scene; c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=thr; c.adaptive_min_samples=min(spp,12)
    c.use_denoising=denoise; 
    if denoise: c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.denoising_prefilter='ACCURATE'
    c.max_bounces=bounces; c.transmission_bounces=bounces; c.glossy_bounces=6; c.diffuse_bounces=3; c.transparent_max_bounces=12
    c.sample_clamp_indirect=6; c.blur_glossy=.4; c.caustics_reflective=True; c.caustics_refractive=True
    r=s.render; r.resolution_x,r.resolution_y,r.resolution_percentage=w,h,100
    r.use_border=bool(crop); r.use_crop_to_border=bool(crop)
    if crop: r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=crop
    im=r.image_settings; 
    if exr: im.file_format='OPEN_EXR'; im.color_mode='RGB'; im.color_depth='16'; im.exr_codec='ZIP'
    else: im.file_format='PNG'; im.color_mode='RGB'; s.view_settings.view_transform='AgX'
    r.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',os.path.basename(path),f'{w}x{h}',round(time.time()-t,1),'s',flush=True)
def text(body,font,size,loc,mat,align='LEFT',spacing=1,extrude=0,rot=(0,0,0)):
    cu=bpy.data.curves.new('t','FONT'); cu.body=body; cu.font=bpy.data.fonts.load(W+font,check_existing=True); cu.size=size; cu.align_x=align; cu.space_character=spacing; cu.extrude=extrude
    o=bpy.data.objects.new('t',cu); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; cu.materials.append(mat); return o
