import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from loupe import *
CH=[None,(1,64,24,5),(2,32,48,42),(3,16,96,8),(4,8,128,121)]
def mapimg(i):
    l,s,c,k=CH[i]; a=np.fromfile(f'{W}out/act{l}.f32',np.float32).reshape(s,s,c)[...,k]
    lo,hi=np.percentile(a[1:-1,1:-1],[1,99.5]); v=np.clip((a-lo)/(hi-lo),0,1); return v
def rrect(w,h,r,n=8):
    P=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for k in range(n+1): a=math.radians(a0+90*k/n); P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return P
def slab(name,w,h,t,mat,r=.035,bev=.006,segs=2):
    """rounded glass plate standing in x-z, thickness along y"""
    P=rrect(w,h,r); n=len(P); V=[]; 
    prof=[(-t/2,bev),(-t/2+bev*.3,bev*.3),(-t/2+bev,0),(t/2-bev,0),(t/2-bev*.3,bev*.3),(t/2,bev)]
    for y,inset in prof:
        q=rrect(w-2*inset,h-2*inset,max(r-inset,.001)); V+=[(a,y,b) for a,b in q]
    F=[tuple(range(n))]+[tuple(reversed(range((len(prof)-1)*n,len(prof)*n)))]
    for j in range(len(prof)-1):
        for i in range(n): k=(i+1)%n; F.append((j*n+i,(j+1)*n+i,(j+1)*n+k,j*n+k))
    ob=mesh_obj(name,V,F,mat); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(25)); ob.select_set(False); return ob
def imgmat(name,path,interp='Linear',colorspace='sRGB'):
    m=bpy.data.materials.new(name); nt=nodes(m); im=bpy.data.images.load(path); im.colorspace_settings.name=colorspace; t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; t.interpolation=interp; t.extension='CLIP'; return m,nt,t
def quad(name,w,h,y,mat,z=0):
    o=mesh_obj(name,[(-w/2,y,-h/2+z),(w/2,y,-h/2+z),(w/2,y,h/2+z),(-w/2,y,h/2+z)],[(0,1,2,3)],mat,smooth=False); uv=o.data.uv_layers.new(name='UV')
    for l,c in zip(uv.data,((0,0),(1,0),(1,1),(0,1))): l.uv=c
    return o
PW,PH,PT=1.30,1.46,.034; IM=1.14; ZC=.07+PH/2+.055
def build_flora(M):
    import subprocess
    sys.path.insert(0,W+'py'); import cv2
    G=[]
    glassm=glass('plate',1.50,color=(.985,.995,.99))
    for i in range(5):
        e=empty(f'P{i}'); G.append(e)
        g=slab(f'plate{i}',PW,PH,PT,glassm); g.parent=e; g.location=(0,0,ZC)
        if i==0:
            m,nt,t=imgmat('leaf',W+'out/leaf_rgba.png'); b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.42; b.inputs['Specular IOR Level'].default_value=.35
            gm=nt.nodes.new('ShaderNodeHueSaturation'); gm.inputs['Value'].default_value=1.45; gm.inputs['Saturation'].default_value=1.08; nt.links.new(t.outputs[0],gm.inputs['Color']); nt.links.new(gm.outputs[0],b.inputs['Base Color']); 
            h=nt.nodes.new('ShaderNodeTexImage'); h.image=bpy.data.images.load(W+'out/leaf_h.png'); h.image.colorspace_settings.name='Non-Color'; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.5; bp.inputs['Distance'].default_value=.006
            nt.links.new(h.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
            # a little light passes through the blade
            tr=nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(gm.outputs[0],tr.inputs[0]); ms=nt.nodes.new('ShaderNodeMixShader'); ms.inputs[0].default_value=.32; tp=nt.nodes.new('ShaderNodeBsdfTransparent'); ma=nt.nodes.new('ShaderNodeMixShader')
            nt.links.new(b.outputs[0],ms.inputs[1]); nt.links.new(tr.outputs[0],ms.inputs[2]); nt.links.new(t.outputs['Alpha'],ma.inputs[0]); nt.links.new(tp.outputs[0],ma.inputs[1]); nt.links.new(ms.outputs[0],ma.inputs[2]); nt.links.new(ma.outputs[0],nt.nodes['Material Output'].inputs[0])
            q=quad('leafq',IM*1.12,IM*1.12,-PT/2-.004,m,z=ZC); q.parent=e
            c=slab('cover',PW,PH,.016,glassm,bev=.004); c.parent=e; c.location=(0,-PT/2-.008-.008,ZC)
        else:
            v=mapimg(i); s=v.shape[0]; k=max(8,1024//s); big=np.kron(v,np.ones((k,k),np.float32)); g_=np.arange(s*k)%k; gap=max(1,round(k*.045)); line=((g_<gap)|(g_>=k-gap)); a=(1-big)**.85*.985; a[line,:]=0; a[:,line]=0
            pk=np.zeros((*a.shape,4),np.uint8); pk[...,3]=(a*255).astype(np.uint8); cv2.imwrite(f'{W}out/map{i}.png',pk)
            m,nt,t=imgmat(f'map{i}',f'{W}out/map{i}.png'); b=nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.014,.016,.015,1); b.inputs['Roughness'].default_value=.5
            tp=nt.nodes.new('ShaderNodeBsdfTransparent'); ma=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(t.outputs['Alpha'],ma.inputs[0]); nt.links.new(tp.outputs[0],ma.inputs[1]); nt.links.new(b.outputs[0],ma.inputs[2]); nt.links.new(ma.outputs[0],nt.nodes['Material Output'].inputs[0])
            q=quad(f'mapq{i}',IM,IM,-PT/2-.0015,m,z=ZC+.03); q.parent=e
        # machined shoe that holds the plate and rides the rail
        sh=slab(f'shoe{i}',PW*.60,.13,.105,M['alu'] ,r=.02,bev=.008); sh.parent=e; sh.location=(0,0,.075+.065)
        for sx in(-1,1):
            c=lathe(f'screw',[(0,0),(.022,0),(.022,.012),(.018,.016),(0,.016)],M['pol'],n=32,closed=False,r=0); c.parent=e; c.rotation_euler=(math.radians(90),0,0); c.location=(sx*PW*.24,-.0525,.14)
        if i==0:
            ix=slab('mark',.012,.05,.004,M['acc'],r=.002,bev=.0005); ix.parent=e; ix.location=(0,-.0545,.14)
    return G
def rail(M,y0,y1):
    L=y1-y0
    for sx in(-1,1):
        o=lathe('rod',[(0,0),(.030,0),(.034,.004),(.034,L-.004),(.030,L),(0,L)],M['pol'],n=48,closed=False,r=0); o.rotation_euler=(math.radians(-90),0,0); o.location=(sx*.24,y0,.058)
    for y in (y0+.03,y1-.03):
        b=slab('foot',.86,.11,.10,M['blk'],r=.02,bev=.006); b.location=(0,y,.055)
def pagesun(e=1.55,angle=100):
    d=bpy.data.lights.new('pagesun','SUN'); d.energy=e; d.angle=math.radians(angle); o=bpy.data.objects.new('pagesun',d); bpy.context.scene.collection.objects.link(o); o.rotation_euler=(math.radians(8),math.radians(-10),0); only('ps',('page',),o); return o
def make_page():
    m=principled('page',(.80,.80,.80),0,.9); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.0
    return mesh_obj('page',[(-90,-90,0),(90,-90,0),(90,90,0),(-90,90,0)],[(0,1,2,3)],m,smooth=False)
def studio_flora(cx=0,cy=1.4):
    world(.42); make_page(); pagesun()
    k=softbox('key',(cx-4.2,cy-3.0,8.5),(cx,cy,.5),2.2,2.2,48.0,edge=.3)
    c=softbox('card',(cx+6.5,cy-5.4,4.6),(cx,cy,.7),6.5,4.6,3.6,grad=(.5,.0),edge=.10)
    r=softbox('rim',(cx-5.5,cy+4.8,4.0),(cx,cy,.7),2.4,5.0,6.0,edge=.3)
    link('nopage',('page',),c,r)
def backdrop(value):
    """camera and glass see an even wall at the page value above the horizon"""
    w=bpy.context.scene.world; nt=w.node_tree; lp=nt.nodes.new('ShaderNodeLightPath'); b2=nt.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value=(value,value,value,1); mx=nt.nodes.new('ShaderNodeMixShader'); mm=nt.nodes.new('ShaderNodeMath'); mm.operation='MAXIMUM'
    nt.links.new(lp.outputs['Is Camera Ray'],mm.inputs[0]); nt.links.new(lp.outputs['Is Transmission Ray'],mm.inputs[1]); nt.links.new(mm.outputs[0],mx.inputs[0]); nt.links.new(nt.nodes['Background'].outputs[0],mx.inputs[1]); nt.links.new(b2.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],nt.nodes['World Output'].inputs[0])
def flora_pose(G,e):
    gap=.125+(.92-.125)*e; mid=2*gap
    for i,g in enumerate(G): g.location=(0,i*gap+1.84-mid,0)
    az=math.radians(-(22+36*e)); el=math.radians(9+5*e); D=15.5-1.2*(1-e); tg=Vector((0,1.84,.74))
    c=bpy.context.scene.camera or camera((0,0,0),(0,0,1),lens=100)
    c.location=(tg[0]-D*math.sin(az)*math.cos(el),tg[1]-D*math.cos(az)*math.cos(el),tg[2]+D*math.sin(el)); look(c,tg)
if __name__=='__main__':
    out,e,w,spp=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
    s=reset(); M=mats(); G=build_flora(M); rail(M,-.25,3.95); studio_flora()
    flora_pose(G,e)
    render(out,w,int(w*.5),spp,bounces=18)
