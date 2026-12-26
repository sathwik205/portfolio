from figure import family
from PIL import Image,ImageDraw
g=family(); im=Image.new('L',(900,900),225); d=ImageDraw.Draw(im)
for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
    d.polygon([(450+x*430,850-y*430) for x,y in p.exterior.coords],fill=15)
    for i in p.interiors: d.polygon([(450+x*430,850-y*430) for x,y in i.coords],fill=225)
im.save('l2.png'); print(g.geom_type,g.bounds)
