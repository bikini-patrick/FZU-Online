"""Campus sports grounds in local metres. Fixtures and markings are schematic."""
from collections import defaultdict
from math import atan2, cos, pi, sin

from shapely.affinity import affine_transform
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from osm import camp, data


def _frame(poly):
    """Use the mapped long axis as local Y, with positive Y pointing north."""
    ring = poly.minimum_rotated_rectangle.exterior.coords
    a, b = max(zip(ring, ring[1:]), key=lambda pair: LineString(pair).length)
    angle = atan2(b[1] - a[1], b[0] - a[0]) % pi - pi / 2
    c, s = cos(angle), sin(angle)
    return c, -s, s, c, poly.centroid.x, poly.centroid.y


def _stripe(points, width=.13):
    return LineString(points).buffer(width / 2, cap_style="flat", join_style="mitre")


def _ring(x, y, r, n=6):
    center = Point(x, y)
    return center.buffer(r + .065, n).difference(center.buffer(r - .065, n))


def _tennis(put):
    put("Tennis", "court", box(-5.485, -11.885, 5.485, 11.885), .17)
    lines = [box(-5.485, -11.885, 5.485, 11.885).boundary.buffer(.065, join_style="mitre"),
             box(-.065, -6.4, .065, 6.4)]
    for sign in (-1, 1):
        x, y = 4.115 * sign, 6.4 * sign
        lines.extend([box(x - .065, -11.885, x + .065, 11.885),
                      box(-4.115, y - .065, 4.115, y + .065)])
        x = sign * 6.4
        put("NetPosts", "metal", box(x - .08, -.08, x + .08, .08), .16, 1.24)
    put("CourtLines", "line", unary_union(lines), .19)
    put("TennisNet", "metal", box(-6.4, -.035, 6.4, .035), .18, 1.06)
    put("NetTape", "line", box(-6.4, -.06, 6.4, .06), 1.06, 1.15)


def _basketball(put):
    put("Basketball", "court", box(-7.5, -14, 7.5, 14), .17)
    lines = [box(-7.5, -14, 7.5, 14).boundary.buffer(.065, join_style="mitre"),
             box(-7.5, -.065, 7.5, .065), _ring(0, 0, 1.8)]
    for sign in (-1, 1):
        y, basket = 8.2 * sign, 12.425 * sign
        key = box(-2.45, y, 2.45, 14 * sign)
        put("Keys", "clay", key, .18)
        lines.extend([key.boundary.buffer(.065, join_style="mitre"), _ring(0, y, 1.8)])
        arc = [(6.75 * cos(i * pi / 18), basket - sign * 6.75 * sin(i * pi / 18))
               for i in range(1, 18)]
        lines.append(_stripe([(arc[0][0], 14 * sign), *arc, (arc[-1][0], 14 * sign)]))
        put("BasketPosts", "metal", box(-.12, 14.7 * sign, .12, 14.95 * sign), .16, 3.65)
        put("BasketArms", "metal", box(-.1, 12.8 * sign, .1, 14.8 * sign), 3.45, 3.65)
        put("Boards", "line", box(-.9, 12.74 * sign, .9, 12.86 * sign), 3.07, 4.12)
        put("Rims", "track", _ring(0, basket, .25, 3), 3.18, 3.26)
    put("CourtLines", "line", unary_union(lines), .19)


def _pool(put, poly):
    # Fit ten lanes in the larger basin, six in the smaller one.
    width, length, lanes = (12, 23.5, 10) if poly.area > 800 else (7.5, 11.3, 6)
    put("PoolWater", "court", box(-width, -length, width, length), .19)
    for i in range(1, lanes):
        x = -width + i * 2 * width / lanes
        put("LaneRopes", "line", box(x - .08, -length, x + .08, length), .21)
        for sign in (-1, 1):
            put("RopeEnds", "track", box(x - .1, (length - 3) * sign, x + .1, length * sign), .22)


def _soccer(put):
    # Regulation 105 x 68 m pitch inside the oval.
    for i in range(0, 14, 2):
        y = -52.5 + 7.5 * i
        put("Mowing", "field2", box(-34, y, 34, y + 7.5), .185)
    lines = [box(-34, -52.5, 34, 52.5).boundary.buffer(.095, join_style="mitre"),
             box(-34, -.095, 34, .095), _ring(0, 0, 9.15, 12), Point(0, 0).buffer(.25, 4)]
    for sign in (-1, 1):
        end = sign * 52.5
        for x, y in ((20.16, 36), (9.16, 47)):
            lines.append(_stripe([(-x, end), (-x, sign * y), (x, sign * y), (x, end)], .19))
        lines.extend([_ring(0, sign * 41.5, 9.15, 12).intersection(box(-20, -36, 20, 36)),
                      Point(0, sign * 41.5).buffer(.2, 4)])
        for x in (-3.66, 3.66):
            put("GoalPosts", "line", box(x - .085, end - .085, x + .085, end + .085), .17, 2.61)
        put("Crossbars", "line", box(-3.75, end - .09, 3.75, end + .09), 2.61, 2.76)
    put("SoccerLines", "line", unary_union(lines).simplify(.005), .2)


def _stadium(put, side):
    # 84.39 m straights with 36.5 m inner radius and eight 1.22 m lanes.
    axis = LineString([(0, -42.195), (0, 42.195)])
    oval = axis.buffer(46.26, 20)
    apron = box(-46.26, -58, -36.5, 65)
    put("Running", "track", oval.union(apron), .14, .16)
    put("Infield", "field", axis.buffer(36.5, 20), .17)
    stripes = []
    for i in range(9):
        radius = 36.5 + 1.22 * i
        stripes.append(axis.buffer(radius + .073, 20).difference(axis.buffer(radius - .073, 20)))
        stripes.append(box(-radius - .073, -58, -radius + .073, 65))
    for y in (-42.195, 57.805):
        stripes.append(box(-46.26, y - .1, -36.5, y + .1))
    put("TrackLines", "line", unary_union(stripes).simplify(.005), .19)
    _soccer(put)

    # Low stepped stands on the open flank, mirrored between grounds.
    for i in range(7):
        x = side * (50 + 1.35 * i)
        put("Terrace", "stone", box(x, -32, x + side * 1.35, 32), .14, .6 + .52 * i)
        for y in (-31, -15, 1, 17):
            put("Seats", "court", box(x + side * .55, y, x + side * 1.15, y + 14),
                .6 + .52 * i, .96 + .52 * i)
    for y in range(-30, 31, 10):
        put("CanopyPosts", "metal", box(side * 59.5, y - .21, side * 60, y + .21), .14, 8)
    put("Canopy", "stone", box(side * 52, -33, side * 60.5, 33), 8, 8.42)
    for x in (-48, 48):
        for y in (-43, 43):
            put("Floodlights", "metal", box(x - .24, y - .24, x + .24, y + .24), .14, 19)
            put("Fixtures", "line", box(x - .48, y - 1.85, x + .48, y + 1.85), 19, 20.6)


def sports(add):
    """Emit grouped meshes and return their combined footprint for tree exclusion."""
    groups = defaultdict(list)
    footprints = []
    for way, (points, tags) in data.items():
        if tags.get("leisure") not in ("pitch", "track", "swimming_pool") or len(points) < 3:
            continue
        poly = Polygon(points).buffer(0)
        if poly.is_empty or not camp.covers(poly):
            continue
        frame = _frame(poly)

        def put(name, mat, shape, bottom, top=None):
            groups[name, mat, bottom, bottom if top is None else top].append(affine_transform(shape, frame))

        if way in (665613211, 775684407):
            _stadium(put, -1 if way == 665613211 else 1)
            footprints.append(Polygon(data[938330394][0]) if way == 665613211 else poly)
        elif tags.get("sport") in ("tennis", "basketball"):
            groups["CourtAprons", "mint", .14, .16].append(poly)
            (_tennis if tags["sport"] == "tennis" else _basketball)(put)
        elif tags["leisure"] == "swimming_pool":
            groups["PoolDeck", "stone", .14, .17].append(poly)
            _pool(put, poly)

    for (name, mat, bottom, top), pieces in groups.items():
        shape = unary_union(pieces)
        add("Athletics_" + name, mat, shape, bottom, top)
        footprints.append(shape)
    return unary_union(footprints)
