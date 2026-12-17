"""V8.1 common ground coordinates (metres, north up). No external modules."""
from math import sin,cos,atan2
a=atan2(34.36,116)
c,s=cos(a),sin(a)
def J(x,y):return 547.37+c*x-s*y,365.55+s*x+c*y
def T(u,v):return 190.72+.95844*u-.2853*v,110.30+.2853*u+.95844*v
canopy=(6,15,24,39,48,57)

