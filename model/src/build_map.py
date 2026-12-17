"""Draw the Qishan map from the model's georeferenced vector layers.

No tiles or web service required. Units are metres (east, -north).
OSM components © OpenStreetMap contributors, https://www.openstreetmap.org/copyright
The embedding page displays attribution; map.svg contains no text or route UI.
"""
from collections import defaultdict
from pathlib import Path
import gzip
import json
import sys
import xml.etree.ElementTree as ET

import cv2
import numpy as np
import shapely as sh
from shapely.geometry import Polygon, LineString, box
from shapely.affinity import rotate, translate

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'src'))
import colleges, canteens, shaowu, site65
from osm import data, camp

SCENE = json.loads(gzip.decompress((ROOT / 'data/quads.gz').read_bytes()))
OUT = ROOT / 'site/assets/map.svg'
EXTENT = box(-1100, -1100, 1100, 1100)


def num(v):
    x = round(v, 1)
    return str(int(x)) if x == int(x) else str(x)


def coord(p):
    return num(p[0]) + ' ' + num(-p[1])


def parts(g, kind='Polygon'):
    if g.is_empty:
        return
    if g.geom_type == kind:
        yield g
    elif hasattr(g, 'geoms'):
        for piece in g.geoms:
            yield from parts(piece, kind)


def path(g, tolerance=.32):
    if g.is_empty:
        return ''
    if tolerance:
        g = g.simplify(tolerance, preserve_topology=True)
    if g.geom_type == 'Polygon':
        return ''.join('M' + ' '.join(map(coord, r.coords[:-1])) + 'Z'
                       for r in (g.exterior, *g.interiors))
    if g.geom_type == 'LineString':
        return 'M' + ' '.join(map(coord, g.coords))
    if hasattr(g, 'geoms'):
        return ''.join(path(p, 0) for p in g.geoms)
    return ''


def area(groups):
    return sh.union_all([Polygon(r[0], r[1:]) for r, tri in groups])


LAYERS = {}
for group, name, mat, lo, hi, shapes in SCENE['layers']:
    if name in ('步桥栏杆', '路缘石', '主干道标线', '浅色水岸'):
        continue
    if group == 'sport' and name.split('_')[1] not in (
            'Tennis', 'Basketball', 'Infield', 'Mowing', 'Running', 'CourtAprons',
            'PoolWater', 'PoolDeck', 'SoccerLines', 'CourtLines', 'Canopy'):
        continue
    g = area(shapes)
    LAYERS[name] = LAYERS[name].union(g) if name in LAYERS else g


class Sheet:
    def __init__(self):
        self.rows = [
            '<svg xmlns="http://www.w3.org/2000/svg" width="2200" height="2200" '
            'viewBox="-1100 -1100 2200 2200" fill-rule="evenodd" '
            'stroke-linejoin="round" stroke-linecap="round">',
            '<!-- © OpenStreetMap contributors, ODbL 1.0. Campus artwork based on the Qishan model. -->',
            '<rect x="-1100" y="-1100" width="2200" height="2200" fill="#f2f1e9"/>'
        ]

    def section(self, name):
        self.rows.append('<!-- ' + name + ' -->')

    def draw(self, shape, fill='none', line=None, width=1, tolerance=.32, attr=''):
        d = shape if isinstance(shape, str) else path(shape, tolerance)
        if not d:
            return
        stroke = f' stroke="#{line}" stroke-width="{width}"' if line else ''
        color = '#' + fill if fill != 'none' else fill
        self.rows.append(f'<path fill="{color}"{stroke}{attr} d="{d}"/>')

    def finish(self):
        self.rows.append('</svg>')
        result = '\n'.join(self.rows) + '\n'
        svg = ET.fromstring(result)
        assert svg.get('viewBox') == '-1100 -1100 2200 2200'
        assert all(el.tag.split('}')[-1] in ('svg', 'rect', 'path') for el in svg.iter())
        assert len(result) < 2500000
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(result, encoding='utf8')
        print(OUT, len(self.rows), 'objects,', OUT.stat().st_size, 'bytes')


def outskirts(s):
    s.section('Surrounding streets and parcels')
    streets = defaultdict(list)
    parcels = defaultdict(list)
    for coords, t in data.values():
        if len(coords) < 2:
            continue
        geom = LineString(coords)
        if not geom.intersects(EXTENT) or camp.contains(geom):
            continue
        if 'highway' in t:
            import network
            geom=geom.difference(network.east.entrance.union(network.east.clearance)).difference(network.mask.buffer(2)).difference(camp.buffer(.2))
            if geom.is_empty:continue
        if 'highway' in t or 'waterway' in t:
            kind = t.get('highway', t.get('waterway'))
            width = {'river':42, 'trunk':13, 'primary':12, 'secondary':9,
                     'tertiary':7, 'service':4, 'path':3, 'footway':3}.get(kind, 5)
            streets[width].append(geom.intersection(EXTENT))
        elif len(coords) > 3 and coords[0] == coords[-1]:
            if t.get('building'):
                color = 'e2e2db'
            elif t.get('natural') == 'water':
                color = 'cee4e5'
            elif t.get('landuse') in ('grass', 'farmland') or t.get('natural') == 'wood' or t.get('leisure') == 'park':
                color = 'e0e8d9'
            else:
                continue
            parcels[color].append(Polygon(coords).buffer(0).intersection(EXTENT))
    for color, geoms in parcels.items():
        s.draw(sh.union_all(geoms), color)
    s.draw(sh.union_all(streets.pop(42, [])), line='c6e2e4', width=40)
    for casing in (True, False):
        for width, lines in sorted(streets.items()):
            d = ''.join(path(g, .55) for g in lines)
            s.draw(d, line='deded6' if casing else 'fffefa', width=(1.7*width + 3 if casing else 1.7*width))
    s.draw(camp, 'e2ecd8', 'fffcf2', 6)
    s.draw(camp, line='b3c6ae', width=1.7)


def relief(s):
    s.section('Topography based on the three modelled wooded hills')
    for name, mesh in SCENE['terrain']:
        a = np.asarray(mesh)
        for level, color in [(1, 'd0e5c8'), (6, 'c9e0c2'), (13, 'c1dabe'), (21, 'b8d5b6'),
                             (29, 'b1d0af'), (37, 'a8c9a7'), (45, 'a1c6a3'), (53, '9bc29c')]:
            rings = cv2.findContours(np.uint8(a[:,:,2] > level), cv2.RETR_LIST,
                                     cv2.CHAIN_APPROX_SIMPLE)[0]
            paths = []
            for r in rings:
                if len(r)<3 or abs(cv2.contourArea(r)) < 3:
                    continue
                x, y = r[:,0].T
                g = Polygon(a[y,x,:2]).buffer(0).buffer(8).buffer(-8).simplify(.9)
                if g.area > 100:
                    paths.append(path(g))
            s.draw(''.join(paths), color, 'dfeeda', 1.1)


def waterways(s):
    s.section('Lakes and shoreline')
    wet = sh.union_all([LAYERS[n] for n in ('思勤湖','奋楫湖','致知湖','益清湖','翠微湖',
                                          '敏行湖','望舒湖','望舒湖南池','西区池塘','步桥 · 连通水面')])
    wet = wet.buffer(.8).buffer(-.8)
    s.draw(wet, 'c5e9eb', 'f6f9ee', 5)
    s.draw(wet, line='90c5c5', width=1.5)
    s.draw(wet.buffer(-2.85), 'a9d9e1')
    s.draw(wet.buffer(-10).buffer(2), '9ed3de')


def sports(s):
    s.section('Track ovals, courts and pools')
    def grounds(group):
        return LAYERS['Athletics_' + group]
    s.draw(grounds('CourtAprons'), 'edf2e5', 'fafbf1')
    s.draw(grounds('Tennis'), 'a1c5bb')
    s.draw(grounds('Basketball'), 'd8b8a1')
    s.draw(grounds('PoolDeck'), 'f1ead9', 'fffcf1', 2)
    s.draw(grounds('PoolWater'), '77bfd3', 'fffcf1', 1.25)
    s.draw(grounds('CourtLines'), 'fdf9f0', 'fdf9f0', .38, .09)
    s.draw(grounds('Running'), 'd49174', 'fffaf1', 2.1)
    s.draw(grounds('Infield'), '9cc894', 'f8f9e5', 1.4)
    for rad in (2.6, 5, 7.4):
        s.draw(grounds('Infield').buffer(rad), line='f1c0aa', width=.58)
    s.draw(grounds('Mowing'), 'a9d29f')
    s.draw(grounds('SoccerLines'), 'f8fff0', 'f8fff0', .85, .11)
    s.draw(grounds('Canopy'), 'ccc8bc', 'fdf8ed', 1.25)


def streets(s):
    s.section('Paths, roads, bridges, sundial and east gate')
    s.draw(LAYERS['步道与广场'], 'faf8ee', 'f8f7ec', 1.3, .8)
    main = LAYERS['公共道路'].union(LAYERS['学府南路']).buffer(1.1, quad_segs=3)
    s.draw(main, 'fffcf4', 'cdcabe', 1.6, .57)
    s.draw(main, line='fffffb', width=.6, tolerance=.57)
    import network,precincts
    s.draw(network.opening, '98a6aa', '838f8f',.72)
    s.draw(LAYERS['学府路 · 两侧慢行带'],'faf5e5')
    s.draw(LAYERS['学府路 · 辅路'],'fffaf0')
    s.draw(LAYERS['学府路 · 挡墙顶缘'],'acb3b4')
    s.draw(LAYERS['西一门 · 地道盖板'],'efe9db')
    s.draw(LAYERS['西一门 · 斜向通学路'],'fffaf0')
    s.draw(LAYERS['西一门 · 地面广场'],'f7e9d0','d9c6aa',.9)
    s.draw(network.axis.intersection(network.cap),line='aa8d69',width=1.25,attr=' stroke-dasharray="4 4"')
    s.draw(LAYERS['学府路 · 三角梅花带'],'c66c86')
    s.draw(LAYERS['西一门 · 广场花池'],'8baa77')
    s.draw(precincts.parking(),'d5d6cd','b6bcac',.45)
    s.draw(LAYERS['晋江楼 · 弯道隔离绿带'],'89aa70',tolerance=.08)
    s.draw(LAYERS['旗山大道 · 中央绿化'],'9cb888',tolerance=.5)
    s.draw(LAYERS['晋江楼 · 四面通廊与南广场'],'e1ded5','d6cec0',.55,.22)
    s.draw(LAYERS['晋江楼 · 赭红步道'],'c67b61',tolerance=.18)
    s.draw(LAYERS['东门 · 广场侧过街线'],'e6b456',tolerance=.04)
    s.draw(LAYERS['东门 · 翼侧连廊'],'e2ddd2')
    for axis in ('西门步行带', '嘉锡大道', '东门 · 铺地', '福万广场'):
        s.draw(LAYERS[axis], 'f2ebd9', 'fdfbf1', 2)
    for k, g in LAYERS.items():
        if k.startswith('嘉锡大道 · 花坛'):
            s.draw(g, {'1':'c7d599','2':'d5aa8a','3':'b6ce96'}[k[-1]])
    s.draw(LAYERS['绿篱'], '91b185')
    s.draw(LAYERS['思勤湖 · 步桥'], 'f7f3e9', 'acb4ab', 1.1)
    s.draw(LAYERS['广场叠台'], 'e6d6b8', 'fbf9ee', 2)
    s.draw(LAYERS['日晷基座'], 'c9a970', 'bda077', .6)
    s.draw(LAYERS['东门 · 绿岛'], '9db879', 'fdf8e1', 1.6)
    s.draw(LAYERS['广场石刻'], 'a68161')
    s.draw(LAYERS['65号楼 · 施工围挡范围'], 'eee9da', 'c8c5b3', 1.2)


def trees(s):
    s.section('Model tree clusters')
    # Batched round strokes keep the map light even when the browser zooms.
    batches = defaultdict(list)
    for x,y,z,h,kind,angle in SCENE['trees']:
        size = 6 if h < 9 else (9 if h < 12 else 11)
        color = (['a7c793','aecfaa','b9d5a1','b9d4b2','c6d99c'] if z < 1
                 else ['89b388','a0c696','93b88f','8cb684','aec896'])[kind%5]
        batches[(size,color)].append('M'+coord([x,y])+'h.2')
    for (size,color),marks in sorted(batches.items(), reverse=True):
        s.draw(''.join(marks), line=color, width=size, attr=' stroke-opacity=".79"')


def library():
    # Four facade wings and the raised triangular light roof, from v4/src/library.py.
    wings = [
        [(6,-68),(70,0),(33,0),(6,-27)],
        [(64,12),(0,69),(0,36),(37,12)],
        [(-12,63),(-63,12),(-42,12),(-12,42)],
        [(-71,0),(-3,-66),(-3,-25),(-28,0)],
        [(-42,0),(-27,0),(-3,-25),(-3,-47),(6,-47),(6,-27),(33,0),(41,0),
         (41,12),(37,12),(0,36),(0,46),(-12,46),(-12,42),(-42,12)],
    ]
    def align(p):
        return translate(rotate(Polygon(p),16.7,origin=(0,0)),190.72,110.30)
    return [align(r) for r in wings]


def structures(s):
    s.section('Model building outlines and inset roof planes')
    volumes = []
    for record in SCENE['buildings']:
        group, name, floors, kind, rings, center = record
        if colleges.handles(*record) or name=='桃李园餐厅':
            continue
        shade = ('e7c5a4' if group in ('jinjiang','new64') or name in ('山北行政楼','山南行政楼','体育学院','科技园 · 弧形楼','科技园湖畔组团','素质拓展中心') else
                 'e5c8a8' if name in canteens.HALLS else 'decfbd' if group=='dorm' else
                 'e6d4bf' if kind=='teach' else 'dad5c9')
        volumes.append((floors, shade, area(rings)))
    wings = list(colleges.footprints())
    for ring, w in zip(wings, [w for w in colleges.wings if w[1]!='bridge']):
        volumes.append((w[6], 'e3d6c2' if w[8] else 'd9d4c8', Polygon(ring)))
    volumes.extend((3,'d8d5cb',Polygon(r)) for r in wings[-2:])
    volumes.append((3,'e4c3a5',sh.union_all([Polygon(r) for r in canteens.footprints()])))
    volumes.append((15,'e3bf9e', Polygon(next(shaowu.footprints()))))
    volumes.extend((7,'ded7c5',g) for g in site65.polys())
    volumes.extend((n,'e2ae84' if n>1 else 'f3d6b3',g) for n,g in zip([5,4,2,5,1],library()))
    volumes.sort(key=lambda v:v[0])
    for level in ('shadow','edge','roof'):
        for floors,shade,g in volumes:
            weight = min(7,1.1 + floors*.52)
            if level=='shadow':
                s.draw(translate(g, weight, -weight*1.35), '6d8078', attr=' fill-opacity=".22"')
            elif level=='edge':
                s.draw(translate(g, .9, -1.3), 'b7ab96', 'b5ab97', 1.6)
            else:
                s.draw(g, shade, 'fffaf1', 1.35)
                s.draw(g.buffer(-2.15,join_style='mitre'), line='c2ac92', width=.6)
    roof = translate(rotate(Polygon([(-38,2),(-28,-8),(0,-34),(37,2)]),16.7,origin=(0,0)),190.72,110.30)
    s.draw(roof,'fbebd5','c69570',1.1)
    # The v5 shoreline pavilion and covered walk, from v5/src/fuyou.py.
    def on_lake(g):
        return translate(rotate(g,-150,origin=(0,0)),451,-439)
    for route in [[(-9.53,0),(-17,0),(-17,-6),(-27,-6),(-27,-11.5),(-39,-11.5)],
                  [(9.53,0),(16,0),(16,-7.5),(21.04,-7.5)],[(32.97,-7.5),(43,-7.5),(43,18.55)],[(0,7.16),(0,20.86)]]:
        s.draw(on_lake(LineString(route)),line='faf3df',width=6)
        s.draw(on_lake(LineString(route)),line='71969d',width=3.7)
    for x,y,w,h in [(0,0,19.6,14.7),(27,-7.5,12.4,11.45)]:
        outline = on_lake(box(x-w/2,y-h/2,x+w/2,y+h/2))
        s.draw(outline,'688d98','fcf4e6',2.6)
        s.draw(outline.buffer(-3,join_style='mitre'),'8bafb7','dfecdf',.7)
    print(len(volumes), 'buildings and wings;', len(SCENE['trees']), 'trees')


def main():
    sheet = Sheet()
    for draw in (outskirts, relief, waterways, streets, sports, trees, structures):
        draw(sheet)
    sheet.finish()


if __name__ == '__main__':
    main()


