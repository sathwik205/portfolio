import sys; sys.path.insert(0,'/tmp/claude-0/s/033905966916/scratchpad/kit/work-b')
from loupe import *
s=reset(); M=mats(); P=build(M); S=studio()
for o in bpy.data.objects:
    if o.type in('MESH','FONT','CURVE') and o.name.split('.')[0] not in('page','key','card','strip','front','top','pagefill'): o.hide_render=True
c=camera((0,0,30),(0,0,0)); c.data.type='ORTHO'; c.data.ortho_scale=14
render(W+'out/clean.exr',128,128,256,thr=.004)
