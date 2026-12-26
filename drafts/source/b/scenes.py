import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from flora import *
import numpy as np
ease=lambda t:(lambda t:t*t*(3-2*t))(max(0.,min(1.,t)))
def cam_orbit(tg,az,el,D,lens,fstop=None):
    a,e=math.radians(az),math.radians(el); c=bpy.context.scene.camera or camera((0,0,0),(0,0,1),lens=lens); tg=Vector(tg)
    c.location=(tg[0]-D*math.sin(a)*math.cos(e),tg[1]-D*math.cos(a)*math.cos(e),tg[2]+D*math.sin(e)); look(c,tg); c.data.lens=lens
    if fstop: c.data.dof.use_dof=True; c.data.dof.aperture_fstop=fstop; c.data.dof.focus_distance=D
def plate_box(name,w,d,h,mat,r=.12,bev=.012):
    o=slab(name,w,d,h,mat,r=r,bev=bev); o.rotation_euler=(math.radians(-90),0,0); o.location=(0,0,h/2); return o
def boolean(o,cut):
    m=o.modifiers.new('b','BOOLEAN'); m.object=cut; m.operation='DIFFERENCE'; m.solver='EXACT'; cut.hide_render=True; cut.display_type='WIRE'
# ---------------------------------------------------------------- customers
def scene_cust(M):
    R=.098; cnt=[24,22,10,8]; cen=[(-.92,.56),(.92,.56),(-.92,-.56),(.92,-.56)]
    pl=plate_box('tray',4.1,2.62,.17,M['alu'],r=.16,bev=.016)
    cutters=[]
    dish=[]
    for (x,y),n in zip(cen,cnt):
        # spiral hex packing
        P=[(i*2.04*R+j*1.02*R,j*1.767*R) for i in range(-5,6) for j in range(-5,6)]; off=(0,0) if n in(7,19) else ((1.02*R,.589*R) if n%3==0 else (1.02*R,0)); P=sorted(((a-off[0],b-off[1]) for a,b in P),key=lambda q:q[0]**2+q[1]**2)[:n]
        rad=max(math.hypot(*q) for q in P)+R*1.28; rad=max(rad,.40); dish.append((x,y,rad,P))
    # the plate top is a lathe-cut surface: build it as one mesh with four shallow bowls
    for x,y,rad,_ in dish:
        d=.085
        c=lathe('cut',[(0,-d,0),(rad-.035,-d,.03),(rad,-d+.05,.02),(rad+.012,.012,0),(rad+.012,.2,0),(0,.2,0)],M['turned'],n=160,closed=False,r=.0); c.location=(x,y,.17)
        boolean(pl,c)
    bpy.context.view_layer.objects.active=pl; pl.select_set(True)
    for m in list(pl.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    for f in pl.data.polygons: f.use_smooth=f.area<.02
    pl.select_set(False); pl.data.materials[0]=bump_noise(principled('blast',(.62,.62,.615),1,.40),scale=420,strength=.10,dist=.0014)
    for (x,y,rad,_) in dish:
        lip=lathe('lip',[(rad+.004,.166),(rad+.026,.166),(rad+.024,.1735),(rad+.008,.1735)],M['turned'],n=200,r=.0015); lip.location=(x,y,0)
    # index mark on the plate edge
    for i,(x,y,rad,_) in enumerate(dish): pass
    mk=slab('mark',.018,.09,.002,M['acc'],r=.002,bev=.0004); mk.rotation_euler=(math.radians(-90),0,0); mk.location=(0,-1.20,.171)
    steel=principled('steel',(.74,.74,.735),1,.045); black=principled('black',(.010,.010,.011),0,.16); verm=principled('verm',ACC,0,.24,Coat_Weight=.5,Coat_Roughness=.05); clear=glass('clear',1.50)
    mats_=[steel,clear,black,verm]
    rng=np.random.default_rng(11); start=[];target=[];kind=[]
    for k,(x,y,rad,P) in enumerate(dish):
        for q in P: target.append((x+q[0],y+q[1])); kind.append(k)
    n=len(target); T=np.array(target); K=np.array(kind)
    # loose scatter over the whole plate: blue-noise points, each sent to the free slot nearest to it, with some of the groups overlapping
    pts=[]
    while len(pts)<n:
        c=max(((rng.uniform(-1.88,1.88),rng.uniform(-1.14,1.14)) for _ in range(60)),key=lambda c:min([math.hypot(c[0]-a[0],c[1]-a[1]) for a in pts] or [9])); pts.append(c)
    pts=np.array(pts); free=list(range(n)); assign=[-1]*n
    D=((pts[:,None]-T[None])**2).sum(-1); 
    import itertools
    order=np.dstack(np.unravel_index(np.argsort((D+rng.uniform(0,.35,D.shape)).ravel()),D.shape))[0]; ups=set();us=set()
    for a,b in order:
        if a in ups or b in us: continue
        assign[b]=a; ups.add(a); us.add(b)
    S=pts[assign]
    # relax along the way so spheres never pass through each other
    F=60; X=np.zeros((F+1,n,2)); p=S.copy(); X[0]=p; delay=rng.uniform(0,.22,n)
    for f in range(1,F+1):
        t=f/F
        for _ in range(4):
            e=np.array([ease((t-delay[i])/(1-.24)) for i in range(n)])[:,None]; want=S*(1-e)+T*e; p=p+(want-p)*.5
            for _ in range(12):
                d=p[:,None]-p[None]; L=np.sqrt((d**2).sum(-1))+np.eye(n)*9; o=np.clip(2.0*R-L,0,None); p=p+(d/L[...,None]*o[...,None]*.5).sum(1)*.9
        X[f]=p
    X[F]=T*.0+T; X[F-1]=(X[F-1]+T)/2
    def hgt(p):
        z=.17
        for x,y,rad,_ in dish:
            q=math.hypot(p[0]-x,p[1]-y); z=min(z,.17-.085*ease((rad+.02-q)/(R*1.25)))
        return z
    base=None; obs=[]
    for i in range(n):
        if base is None:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=R); o=bpy.context.object; bpy.ops.object.shade_smooth(); base=o.data
        me=base.copy(); me.materials.clear(); me.materials.append(mats_[K[i]]); o=bpy.data.objects.new(f'ball{i}',me); bpy.context.scene.collection.objects.link(o); obs.append(o)
    bpy.data.objects.remove(bpy.context.object) if bpy.context.object and bpy.context.object.name.startswith('Sphere') else None
    world(.20); make_page(); pagesun(1.55)
    softbox('key',(-4.6,3.4,7.6),(0,0,.1),2.4,2.4,46,edge=.3); c=softbox('card',(2.6,6.2,5.4),(0,0,.1),7.5,4.4,4.6,grad=(0,.6),edge=.09); r=softbox('rim',(6.4,-1.8,3.6),(0,0,.1),1.8,5.5,4.0,edge=.3); link('nopage',('page',),c,r)
    def pose(t):
        f=t*F; i=min(F-1,int(f)); a=f-i; P=X[i]*(1-a)+X[i+1]*a
        for o,q in zip(obs,P): o.location=(q[0],q[1],hgt(q)+R)
        e=ease(t); cam_orbit((0,-.02,.10),-16+30*e,34+14*e,14.5,95)
    return pose
# ---------------------------------------------------------------- health
def scene_health(M):
    rod=principled('rod',(.80,.80,.79),1,.10)
    sun=Vector((.30,-1.05,-.86)).normalized() # travels toward the camera, so the shadow lies in front of the object
    g=lambda x,m,s,a:a*math.exp(-((x-m)/s)**2)
    def beat(u): # one heartbeat on u in 0..1
        return g(u,.20,.045,.13)+g(u,.385,.014,-.12)+g(u,.425,.019,1.0)+g(u,.468,.016,-.26)+g(u,.68,.062,.25)
    W_=3.5; nb=3; N=900; pts=[]
    for i in range(N+1):
        u=i/N; X=(u-.5)*W_; Y=beat((u*nb)%1)*.66 if .02<u<.98 else 0
        h=1.18+.52*math.sin(u*math.pi*2*1.0-.6)+.26*math.sin(u*math.pi*2*2.0+1.1); pts.append((X,Y,h))
    # shadow target on the page, then lift each point back up the light ray
    oy=-1.42; P=[]
    for X,Y,h in pts:
        s=Vector((X+.10,Y+oy,0)); P.append(s-sun*(h/abs(sun.z)))
    piv=Vector((sum(p.x for p in P)/len(P),sum(p.y for p in P)/len(P),0)); root=empty('turn'); root.location=piv
    cu=bpy.data.curves.new('rod','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.021; cu.bevel_resolution=8; cu.use_fill_caps=True; sp=cu.splines.new('POLY'); sp.points.add(len(P)-1)
    for q,p in zip(sp.points,P): q.co=(p.x-piv.x,p.y-piv.y,p.z,1)
    cu.materials.append(rod); ro=bpy.data.objects.new('rodline',cu); bpy.context.scene.collection.objects.link(ro); ro.parent=root; sp.use_smooth=True
    # stand: turned disc and one post reaching the lowest point of the line near the axis
    b=lathe('base',[(0,0,0),(.50,0),(.50,.050),(.482,.068),(.08,.068),(.06,.085),(0,.085,0)],M['turned'],n=200,closed=False,r=.004); b.parent=root
    dk=lathe('baser',[(.486,.018),(.503,.018),(.503,.030),(.486,.030)],M['acc'],n=200,r=.001); dk.parent=root
    near=min(P,key=lambda p:(p.x-piv.x)**2+(p.y-piv.y)**2+.02*p.z); 
    i0=P.index(near); q=near-piv
    # post leans from the centre of the base to the line
    c2=bpy.data.curves.new('post','CURVE'); c2.dimensions='3D'; c2.bevel_depth=.024; c2.bevel_resolution=8; c2.use_fill_caps=True; s2=c2.splines.new('BEZIER'); s2.bezier_points.add(1)
    a,b_=s2.bezier_points; a.co=(0,0,.06); a.handle_left=(0,0,-.2); a.handle_right=(0,0,q.z*.6); b_.co=(q.x,q.y,q.z); b_.handle_left=(q.x,q.y,q.z*.55); b_.handle_right=(q.x,q.y,q.z*1.2)
    c2.materials.append(M['pol']); po=bpy.data.objects.new('postline',c2); bpy.context.scene.collection.objects.link(po); po.parent=root
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=.036,location=(0,0,0)); j=bpy.context.object; j.name='joint'; bpy.ops.object.shade_smooth(); j.data.materials.append(M['blk']); j.parent=root; j.location=q
    world(.24); make_page(); pagesun(.72)
    d=bpy.data.lights.new('sun','SUN'); d.energy=2.15; d.angle=math.radians(1.0); so=bpy.data.objects.new('sun',d); bpy.context.scene.collection.objects.link(so); so.rotation_euler=sun.to_track_quat('-Z','Y').to_euler()
    cc=softbox('card',(-3.6,-3.4,6.4),(0,.6,.9),5.5,4.5,3.6,grad=(.4,.4),edge=.12); r=softbox('rim',(5.0,4.2,3.6),(0,.6,1.0),2.0,5.0,6.0,edge=.3); link('nopage',('page',),cc,r)
    def pose(t):
        e=ease(t); root.rotation_euler=(0,0,math.radians(-58*(1-e))); cam_orbit((.05,-.05,.42),-10+10*e,33+6*e,15.5,92)
    return pose
# ---------------------------------------------------------------- air
def scene_air(M):
    H=3.10; R=.66
    g=glass('tube',1.49)
    add=lambda *a,**k:lathe(*a,**k)
    add('bodyb',[(0,0,0),(.86,0),(.86,.055),(.845,.07),(.80,.07),(.80,.24),(.785,.255),(.0,.255,0)],M['blk'],n=256,closed=False,r=.006)
    N=150; tri=lambda x:abs((x%1)*2-1)
    add('gripb',[(.78,.085),(.818,.085),(.826,.093),(.826,.217),(.818,.225),(.78,.225)],M['grip'],r=.004,n=N*8,mod=lambda t,r,z:r+(.013*tri(t*N/2/math.pi)-.0065 if r>.80 else 0),smooth_angle=50)
    add('collb',[(.60,.255),(.745,.255),(.745,.33),(.735,.342),(.672,.342),(.672,.30),(.60,.30)],M['turned'],n=256,r=.005)
    tb=add('tubeg',[(R-.035,.302),(R,.302),(R,.30+H),(R-.035,.30+H)],g,n=256,r=.004)
    z=.30+H
    add('collt',[(.60,z),(.672,z),(.672,z-.042),(.735,z-.042),(.745,z-.03),(.745,z+.045),(.60,z+.045)],M['turned'],n=256,r=.005)
    add('acct',[(.60,z+.046),(.748,z+.046),(.748,z+.075),(.60,z+.075)],M['acc'],n=256,r=.004)
    add('capt',[(0,z+.076,0),(.79,z+.076),(.80,z+.086),(.80,z+.20),(.785,z+.215),(.30,z+.215),(.29,z+.205),(0,z+.205,0)],M['blk'],n=256,closed=False,r=.006)
    add('gript',[(.78,z+.10),(.808,z+.10),(.816,z+.107),(.816,z+.178),(.808,z+.185),(.78,z+.185)],M['grip'],r=.004,n=N*8,mod=lambda t,r,zz:r+(.013*tri(t*N/2/math.pi)-.0065 if r>.80 else 0),smooth_angle=50)
    # etched scale: four long marks, finer ones between
    V=[];F=[]
    for i in range(0,41):
        zz=.30+.10+(H-.2)*i/40; L=.20 if i%10==0 else (.11 if i%5==0 else .07); a0=math.radians(-90-38); m=8; b=len(V)
        for k in range(m+1):
            a=a0+L/R*k/m
            for q in(-.004,.004): V.append(((R+.0012)*math.cos(a),(R+.0012)*math.sin(a),zz+q))
        for k in range(m): F.append((b+2*k,b+2*k+2,b+2*k+3,b+2*k+1))
    mesh_obj('scale',V,F,M['blkin'],smooth=False)
    world(.24); make_page(); pagesun(1.55)
    softbox('key',(-4.6,2.2,8.0),(0,0,.8),2.2,2.2,48,edge=.3); c=softbox('card',(-5.2,-3.6,3.2),(0,0,1.9),2.6,6.5,4.2,grad=(.35,0),edge=.12); r=softbox('rim',(5.4,1.6,3.0),(0,0,1.9),1.2,6.5,6.5,edge=.25); link('nopage',('page',),c,r)
    def pose(t): cam_orbit((0,0,1.78),0,8,22,100)
    return pose
def bead(M):
    pass
SC=dict(cust=scene_cust,health=scene_health,air=scene_air)
def flora_scene(M):
    G=build_flora(M); rail(M,-.25,3.95); studio_flora(); return lambda t:flora_pose(G,t)
SC['flora']=flora_scene
if __name__=='__main__':
    name,out,w,h,spp,secs,ts=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),float(sys.argv[6]),sys.argv[7]
    T0=time.time(); s=reset(); M=mats(); pose=SC[name](M); os.makedirs(out,exist_ok=True); 
    B=dict(flora=18,air=16).get(name,10)
    if ts=='clean':
        for o in bpy.data.objects:
            if o.type in('MESH','CURVE','FONT') and not o.name.startswith(('page','key','card','rim')): o.hide_render=True
        c=camera((0,0,40),(0,0,0)); c.data.type='ORTHO'; c.data.ortho_scale=40; s.camera=c; render(f'{out}/clean.exr',256,256,200,thr=.004); sys.exit()
    ts=[float(x) for x in ts.split(',')] if ':' not in ts else [i/(int(ts[1:])-1) for i in range(int(ts[1:]))]
    for t in ts:
        f=f'{out}/{int(round(t*10000)):05d}.exr'
        if os.path.exists(f): continue
        if time.time()-T0>secs: print('TIME',t); sys.exit()
        pose(t); c=s.camera; bpy.context.view_layer.update(); json.dump(dict(t=t,M=[list(r) for r in c.matrix_world],lens=c.data.lens,w=w,h=h),open(f[:-4]+'.json','w')); render(f,w,h,spp,bounces=B)
