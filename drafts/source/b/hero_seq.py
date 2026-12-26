# hero frames. usage: hero_seq.py outdir size spp secs p0,p1,...[;card list]
import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from loupe import *
out,size,spp,secs,ps=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),[float(x) for x in sys.argv[5].split(',')]
cards=[int(c) for c in sys.argv[6].split(',')] if len(sys.argv)>6 else []
CARD=lambda i:(-4.6+ (i-2)*1.15, 5.0-(i-2)*.25, 6.0+(i-2)*.12)
T0=time.time(); os.makedirs(out,exist_ok=True)
s=reset(); M=mats(); P=build(M); S=studio(); pg=S['page']
vl=s.view_layers[0]; av=vl.aovs.add(); av.name='pg'; av.type='VALUE'
nt=pg.data.materials[0].node_tree; ao=nt.nodes.new('ShaderNodeOutputAOV'); ao.aov_name='pg'; ao.inputs['Value'].default_value=1
page_black(pg,False)
cam=camera((0,0,10),(0,0,0),lens=85)
def frame(p):
    pt,tg,k,D=pose(p); a=math.radians(pt); C=np.array(cam_pose(pt,D,tg))
    f=np.array([0,math.sin(a),-math.cos(a)]); u=np.array([0,math.cos(a),math.sin(a)]); r=np.array([1.,0,0])
    pr=lambda q:(lambda d:((d@r)/(d@f),(d@u)/(d@f)))(np.array(q)-C)
    # film-plane box that holds the loupe and its shadow
    cx,cy=pr((.10,-.10-.16*k,.33+k*1.05)); h=2.02/D*(1+.42*k)
    return dict(p=p,pitch=pt,t=tg,k=k,D=D,C=C.tolist(),cx=cx,cy=cy,h=h)
def setcam(F):
    cam.location=F['C']; cam.rotation_euler=(math.radians(F['pitch']),0,0)
    # sensor of the square render = 2h in film units (f=1)
    cam.data.lens=36/(2*F['h']); cam.data.shift_x=F['cx']/(2*F['h']); cam.data.shift_y=F['cy']/(2*F['h'])
def rend(path,spp,crop=None,ml=False):
    s.render.image_settings.media_type='MULTI_LAYER_IMAGE' if ml else 'IMAGE'
    render_(path,spp,crop,ml)
def render_(path,spp,crop,ml):
    c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.adaptive_min_samples=10; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='ACCURATE'
    c.max_bounces=14; c.transmission_bounces=14; c.glossy_bounces=6; c.diffuse_bounces=3; c.sample_clamp_indirect=6; c.blur_glossy=.4
    r=s.render; r.resolution_x=r.resolution_y=size; r.resolution_percentage=100; r.use_border=r.use_crop_to_border=bool(crop)
    if crop: r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=crop
    im=r.image_settings; im.file_format='OPEN_EXR_MULTILAYER' if ml else 'OPEN_EXR'; im.color_depth='16'; im.exr_codec='ZIP'; 
    if not ml: im.color_mode='RGB'
    r.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',os.path.basename(path),round(time.time()-t,1),'s',flush=True)
def lensbox(F):
    k=F['k']; C=np.array(F['C']); a=math.radians(F['pitch']); f=np.array([0,math.sin(a),-math.cos(a)]); u=np.array([0,math.cos(a),math.sin(a)])
    X=[];Y=[]
    for z in(.63+2.75*k,.69+2.75*k,1.16+2.75*k*1,.62+2.75*k):
        for i in range(48):
            t=i/48*2*math.pi; R=1.18 if z<1.0+2.75*k else .6
            d=np.array([R*math.cos(t),R*math.sin(t),z])-C; X.append(((d[0]/(d@f))-F['cx'])/(2*F['h'])+.5); Y.append((((d@u)/(d@f))-F['cy'])/(2*F['h'])+.5)
    q=lambda v,fn:fn(v*size)/size
    return max(0,q(min(X)-.01,math.floor)),min(1,q(max(X)+.01,math.ceil)),max(0,q(min(Y)-.01,math.floor)),min(1,q(max(Y)+.01,math.ceil))
for p in ps:
    n=f'{out}/{int(round(p*1000)):04d}'; F=frame(p); 
    if time.time()-T0>secs: print('TIME',p); break
    explode(P,F['k']); setcam(F); F['box']=lensbox(F); json.dump(F,open(n+'.json','w'))
    if not os.path.exists(n+'.A.exr'): page_black(pg,False); rend(n+'.A.exr',spp,ml=True)
    if cards:
        o=S['card']
        for i in cards:
            if os.path.exists(f'{n}.S{i}.exr') or time.time()-T0>secs: continue
            page_black(pg,True); o=S['card']; o.location=CARD(i); look(o,(0,0,.5)); rend(f'{n}.S{i}.exr',spp)
        o.location=CARD(2); look(o,(0,0,.5))
    elif not os.path.exists(n+'.B.exr'): page_black(pg,True); rend(n+'.B.exr',max(12,int(spp*.75)),crop=F['box'])
