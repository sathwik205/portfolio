import bpy,time,math,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
bpy.ops.mesh.primitive_plane_add(size=40)
bpy.ops.mesh.primitive_monkey_add(size=2,location=(0,0,1)); m=bpy.context.object
bpy.ops.object.shade_smooth(); mod=m.modifiers.new('s','SUBSURF'); mod.render_levels=2
mat=bpy.data.materials.new('g'); mat.use_nodes=True; b=mat.node_tree.nodes['Principled BSDF']
b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.05; m.data.materials.append(mat)
bpy.ops.object.light_add(type='AREA',location=(4,-3,6)); l=bpy.context.object; l.data.energy=900; l.data.size=3; l.rotation_euler=(.6,.5,0)
bpy.ops.object.camera_add(location=(0,-8,3),rotation=(1.25,0,0)); s.camera=bpy.context.object
s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=48; s.cycles.use_denoising=True
try: s.cycles.denoiser='OPENIMAGEDENOISE'
except Exception as e: print('oidn',e)
s.render.resolution_x,s.render.resolution_y=1280,720; s.render.filepath=sys.argv[1]
t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',round(time.time()-t,1),'s')
