import sys; sys.path.insert(0,'py')
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
src='npm/node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'
f=TTFont(src); print([(a.axisTag,a.minValue,a.defaultValue,a.maxValue) for a in f['fvar'].axes])
for n,w,wd in(('disp',560,100),('wide',560,118),('med',480,112)):
    f=TTFont(src); g=instantiateVariableFont(f,{'wght':w,'wdth':wd}); g.flavor=None; g.save(f'archivo-{n}.ttf')
