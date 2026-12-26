"""A standing person seen from behind in a long coat, 1.8 m, as one outline (metres). Only ever a backlit silhouette."""
import numpy as np
from scipy.interpolate import splprep,splev
from shapely.geometry import Point,Polygon
from shapely.ops import unary_union
from shapely import affinity
def smooth(pts,n=240):
    p=np.array(pts+[pts[0]],float); t,_=splprep(p.T,s=0.0004,per=True); x,y=splev(np.linspace(0,1,n),t); return Polygon(list(zip(x,y))).buffer(0)
def shape():
    head=affinity.scale(Point(.012,1.672).buffer(.1,64),.79,1.14); hair=affinity.scale(Point(.014,1.728).buffer(.1,64),.87,.95); ear=unary_union([affinity.scale(Point(s*.081+.012,1.665).buffer(.02),.6,1.2) for s in(-1,1)])
    neck=smooth([(-.052,1.62),(.066,1.62),(.07,1.55),(.12,1.505),(0,1.44),(-.12,1.51),(-.062,1.55)])
    coat=smooth([(-.10,1.515),(.0,1.525),(.11,1.51),(.175,1.478),(.222,1.43),(.243,1.33),(.262,1.18),(.278,1.05),(.272,.94),(.252,.845),(.236,.80),(.222,.83),(.224,.70),(.226,.56),(.215,.45),(.10,.43),(0,.44),(-.12,.425),(-.205,.44),(-.214,.56),(-.208,.70),(-.21,.80),(-.226,.765),(-.25,.80),(-.268,.92),(-.272,1.05),(-.255,1.18),(-.235,1.33),(-.215,1.43),(-.168,1.482)])
    legL=Polygon([(-.165,.5),(-.012,.5),(-.03,.28),(-.045,.075),(-.135,.075),(-.155,.28)]).buffer(.008); legR=Polygon([(.03,.5),(.18,.5),(.172,.28),(.158,.075),(.068,.075),(.05,.28)]).buffer(.008)
    shoe=lambda x,k:smooth([(x-.05,.09),(x+.05,.09),(x+.058+max(k,0)*.03,.03),(x+.05+max(k,0)*.03,.0),(x-.05+min(k,0)*.03,.0),(x-.058+min(k,0)*.03,.03)])
    return affinity.scale(unary_union([head,hair,ear,neck,coat,legL,legR,shoe(-.093,-1),shoe(.115,1)]),.9,1,origin=(0,0))
def woman():
    """long kurta and dupatta, hair tied back, 1.63 m"""
    head=affinity.scale(Point(.0,1.515).buffer(.1,64),.75,1.10); hair=affinity.scale(Point(0,1.545).buffer(.1,64),.84,.95); bun=affinity.scale(Point(.0,1.432).buffer(.05,48),1.15,.9)
    neck=smooth([(-.034,1.45),(.034,1.45),(.038,1.39),(.09,1.357),(0,1.30),(-.09,1.357),(-.038,1.39)]); hair=unary_union([hair,bun])
    body=smooth([(-.09,1.368),(0,1.378),(.09,1.368),(.15,1.34),(.188,1.29),(.205,1.18),(.216,1.05),(.232,.93),(.243,.82),(.232,.74),(.214,.70),(.20,.74),(.205,.60),(.225,.40),(.238,.26),(.10,.245),(0,.25),(-.12,.24),(-.232,.26),(-.215,.42),(-.198,.60),(-.196,.74),(-.214,.69),(-.232,.73),(-.24,.82),(-.228,.93),(-.21,1.05),(-.198,1.18),(-.182,1.29),(-.145,1.34)])
    legs=[Polygon([(-.13,.3),(-.02,.3),(-.035,.05),(-.115,.05)]),Polygon([(.02,.3),(.13,.3),(.115,.05),(.035,.05)])]
    shoes=[smooth([(x-.04,.06),(x+.04,.06),(x+.05,.02),(x+.04,0),(x-.04,0),(x-.05,.02)]) for x in(-.077,.077)]
    return unary_union([head,hair,neck,body]+legs+shoes)
def child():
    """about seven, 1.18 m, one arm up to hold a hand on the left side"""
    head=affinity.scale(Point(.0,1.05).buffer(.1,64),.82,1.08); hair=affinity.scale(Point(0,1.083).buffer(.1,64),.90,.95); neck=Polygon([(-.034,.98),(.034,.98),(.045,.92),(-.045,.92)])
    body=smooth([(-.05,.945),(.05,.945),(.115,.915),(.14,.84),(.158,.74),(.172,.64),(.162,.575),(.142,.585),(.135,.66),(.128,.60),(.135,.48),(0,.465),(-.135,.48),(-.128,.60),(-.135,.66),(-.146,.575),(-.168,.58),(-.174,.65),(-.158,.74),(-.14,.84),(-.112,.915)]); arm=neck
    legs=[Polygon([(-.112,.5),(-.012,.5),(-.03,.05),(-.095,.05)]),Polygon([(.012,.5),(.112,.5),(.095,.05),(.03,.05)])]
    shoes=[smooth([(x-.036,.055),(x+.036,.055),(x+.046,.02),(x+.036,0),(x-.036,0),(x-.046,.02)]) for x in(-.066,.066)]
    return unary_union([head,hair,neck,body,arm]+legs+shoes)
def family():
    a=affinity.translate(shape(),-.52,0); w=affinity.translate(woman(),.42,0); c=affinity.translate(child(),-.03,0)
    return unary_union([a,w,c])
