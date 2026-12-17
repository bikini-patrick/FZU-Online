"""Optional read-only audit of local model footprints, including the academic wings.

Run from the V3.3 root:
python -B tools/bake30/outlines.py --source model
Requires Shapely 2 and the trusted original V8.1 project. Counts describe
individual footprints and wings, not a count of independently named buildings.
"""
from pathlib import Path
import argparse
import gzip
import hashlib
import json
from math import cos, sin
import sys

sys.dont_write_bytecode = True
import shapely as sh
from layout import verify

# Source modules hold the actual V8.1 replacement rules and wing coordinates.
# Do not load an arbitrary directory as code or silently use different revisions.
V81 = {
    'src/colleges.py':'d4cbbe025391e9d2a8d4e1bfaa57135284b23935255b5832db823e92b4cbc001',
    'src/lecture.py':'f90d3bbe4b410c061a2312cf59d23048019241883cb185abda8c389d127b40a9',
    'src/canteens.py':'dd78d8a2d87234ed125313d2c21f1e466db22175206cfc43ad1fda2d06fe229b',
    'src/shaowu.py':'c4ea0b8870a2609976e311cce1e61530afedfa595009f7061e31f92eeb44da51',
    'data/campus.json.gz':'fda198151fc639caba140e2f736c1b8f122983dcbada60f11ca0af46c8584ac9'
}


def outlines(source):
    for name,expected in V81.items():
        if hashlib.sha256((source/name).read_bytes()).hexdigest()!=expected:
            raise ValueError(f'Unexpected V8.1 reference file: {name}')
    sys.path.insert(0,str(source/'src'))
    try:
        import colleges, lecture, canteens, shaowu
    finally:
        sys.path.pop(0)
    campus = json.loads(gzip.decompress((source/'data/campus.json.gz').read_bytes()))
    groups = {'park':7,'academic':5,'dorm':6,'new64':15}
    for row in campus['buildings']:
        # Do not double-count the footprints replaced by colleges.wings.
        # Jinjiang Tower is already attached to the separate V2.9 atlas.
        if colleges.handles(*row) or row[0]=='jinjiang':
            continue
        g = 4 if lecture.handles(*row) else 21 if canteens.handles(*row) else groups[row[0]]
        pieces = [sh.make_valid(sh.Polygon(rings[0],rings[1:])) for rings,_ in row[4]]
        yield g,row[1],sh.union_all(pieces)
    for i,(label,style,x,y,w,d,_,a,*rest) in enumerate(colleges.wings):
        # Include the connection galleries and the round hall's planning envelope.
        yield 20,label+' '+str(i),sh.Polygon([
            colleges.W(x+u*w/2*cos(a)-v*d/2*sin(a),y+u*w/2*sin(a)+v*d/2*cos(a))
            for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    yield 20,'邵武楼',sh.Polygon(next(shaowu.footprints()))
    yield 16,'65号楼',sh.Polygon(campus['site65'][0])


def audit(source,work):
    points = verify(work)
    stats = {}
    for g,name,footprint in outlines(source):
        # 1.5 m facade allowance for eaves, stairs and the interpreted frontage.
        area = sh.buffer(sh.make_valid(footprint),1.5)
        p = points[g]
        hit = sh.contains_xy(area,p[:,0],p[:,1]) & (p[:,2]>.25)
        if not hit.any():
            raise ValueError(f'No receiver at {name} in group {g}')
        stats[g] = stats.get(g,0)+1
    if stats!={4:22,5:10,6:88,7:12,15:1,16:1,20:115,21:7}:
        raise ValueError(f'Unexpected footprint count: {stats}')
    print('PASS',sum(stats.values()),'footprints (1.5m margin, centroid z > 0.25m)',stats)


if __name__=='__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--source',type=Path,required=True,help='trusted V8.1 root directory')
    cli.add_argument('--work',type=Path)
    args = cli.parse_args()
    audit(args.source.resolve(strict=True),args.work)

