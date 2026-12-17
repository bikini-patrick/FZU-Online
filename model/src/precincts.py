"""Reconcile historical service streets with the two later building plans.

Reference drawings in the project: v4/tmp/p42.png, a55.png (Shaowu)
and v2/tmp/d45.png (Residence 64). Links retain the surrounding OSM
junctions. Radii and offsets are fitted in model metres, not surveyed.
"""
from math import cos, sin, pi
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from shaowu import local as S, footprints
from site64 import W
from streets import PARK_V


def _rect(frame, x0, y0, x1, y1):
    return Polygon([frame(x0, y0), frame(x1, y0), frame(x1, y1), frame(x0, y1)])


def parking():
    # Same 17 bays, 3 m pitch, as the street furniture and collision layer.
    return _rect(W, -55.5, PARK_V-2.65, -4.5, PARK_V+2.65)


def _line(frame, *pts):
    return LineString([frame(*pt) for pt in pts])


def routes():
    # The southern access rounds the hall and turns south. The east
    # arcade is pedestrian space, not a motor link through the building.
    bend = [(34+9*cos(k*pi/20), -41.5+9*sin(k*pi/20)) for k in range(10,-1,-1)]
    return {
        'shaowu_south': _line(S, (-62,-28.11), (-56,-28.4), (-43,-32.1),
                              (-38,-32.5), *bend, (43,-80), (42.6,-85),
                              (38.58,-104), (38.45,-106)),
        'shaowu_north': _line(S, (-6.6,62), (-6.11,40.27), (35.79,39.99), (59,40.48)),
        'shaowu_walk': _line(S, (43,40.15), (43,-26.5), (41,-31.5), (39,-34)),
        'dorm64_south': _line(W, (-68.137,-57.224), (10.122,-55.952)),
        'dorm64_west': _line(W, (-50.065,60.12), (-48,52), (-49,21), (-49,-16),
                             (-61,-20), (-63,-25), (-63,-43), (-57,-52), (-57,-57.04)),
        'dorm64_east': _line(W, (8.037,61.937), (8,45), (8,-40), (10.122,-55.952)),
    }


def clearance():
    """Tree and lamp exclusion for changed surfaces only."""
    return unary_union([parking().buffer(.5), _rect(S,-43,-29,47,29),
                        *(line.buffer(3.55) for line in routes().values())])


def revise(roads, sidewalk, mainline):
    paths = routes()
    # Retire the two pre-construction north-south legs (279712604/5)
    # and the superseded approaches. Rejoin at unchanged street widths.
    old = unary_union([
        _rect(S,-57,-30.99,40,-24.5),
        _rect(S,-8.96,-29,-1.75,37.56),
        _rect(S,32.5,-30,39,37.32),
        _line(S,(35.946,-27.388),(38.43,-105.6)).buffer(2.72,cap_style=2),
        _line(W,(8.037,61.937),(10.122,-55.952)).buffer(4.21,cap_style=2),
    ])
    # The lakeside road must leave a continuous walk between its east
    # kerb and the railing at u=12.3. Parking stays south of the cross street.
    new = unary_union([
        paths['shaowu_south'].buffer(2.75,quad_segs=6),
        paths['dorm64_west'].buffer(2.6,quad_segs=6),
        paths['dorm64_south'].buffer(2.6,quad_segs=6),
        paths['dorm64_east'].buffer(3,quad_segs=6),
    ])
    hall = Polygon(next(footprints()))
    forecourt = _rect(S,-42.5,-28.5,46.5,28.5)
    roads = roads.difference(old).union(new).difference(forecourt)
    walks = unary_union([new.buffer(1.45), paths['shaowu_walk'].buffer(2),
                         forecourt, parking().buffer(.5), parking().union(
                             paths['dorm64_south']).convex_hull])
    sidewalk = sidewalk.difference(old.buffer(1.47)).union(walks).difference(hall)
    mainline = mainline.difference(old).union(paths['dorm64_east'].buffer(.11,cap_style=2))
    return roads, sidewalk, mainline

