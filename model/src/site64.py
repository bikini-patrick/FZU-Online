"""Local frame of the east (lake) facade. All lengths in metres."""
from math import cos,sin,radians
a64=radians(6.1)
E=(-498.25,-682.7)
def W(u,v):
    return E[0]+cos(a64)*u-sin(a64)*v,E[1]+sin(a64)*u+cos(a64)*v

def footprint():
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    def box(x,y,X,Y):
        return Polygon([W(x,y),W(X,y),W(X,Y),W(x,Y)])
    return unary_union([
        box(-56.4,-42.55,0,-24.25),box(-42.3,24.25,0,42.55),
        box(-42.3,-18.5,-24,10.3),box(-35,-24.25,-31.6,24.25),
        box(-11.1,-24.25,0,24.25)])
