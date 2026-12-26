# x right, y up, z towards viewer (wall face at z=0). tx = tan(half horizontal fov); horizon offset via sy (fraction of width)
CAM=dict(
 wide=dict(T=1.6,pos=(-3.5,3.4,31),tx=.78,sx=.072,sy=.024,asp=1.4,box=(-21,21,-1,13)),
 tall=dict(T=1.4,pos=(-1.2,4.2,31),tx=.48,sx=.025,sy=.13,asp=.6,box=(-12,12,-1,23),sw=1200),
 heart=dict(T=1.1,pos=(-1.5,2.6,27),tx=.80,sx=.0,sy=.03,asp=1.4,box=(-28,28,0,15)),
 heartT=dict(T=1.1,pos=(-.8,3.2,24),tx=.48,sx=.0,sy=.13,asp=.6,box=(-28,28,0,15)),
)
LZ=-26.; LY=16.; LX=(-21.,21.); NL=7
