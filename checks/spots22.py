"""Validate activity anchors against the game assets, no rendering or network required.
Run from the project root with Python 3, NumPy and OpenCV installed.
"""
from pathlib import Path
import gzip
import json
import math
import re
import subprocess

import cv2
import numpy as np

root = Path(__file__).resolve().parents[1]
assets = root / 'public' / 'assets'
script = """
import {spots} from './public/spots.mjs'
import {places} from './public/life.mjs'
console.log(JSON.stringify({spots,places}))
"""
data = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=root))
nav = np.frombuffer(gzip.decompress((assets / 'nav.bin').read_bytes()), dtype='u1').reshape(8192, 8192)
world = (assets / 'world.bin').read_bytes()
meta = json.loads(gzip.decompress(world[8857997:9158290]))
mesh = np.frombuffer(gzip.decompress(world[:8857997]), dtype='u1').reshape(-1, 3, 10)
water = (assets / 'map.svg').read_text('utf8').split('<!-- Lakes')[1].split('<!--')[0]
shorelines = [np.fromstring(d, dtype='f', sep=' ').reshape(-1, 2)
              for d in re.findall(r'M([^ZM]+)', water.split('<path')[1])]

def height(x, y):
    return int(nav[int((y + 1024) * 4), int((x + 1024) * 4)])

def surface(x, y):
    """Return the highest triangle and material covering the queried XY point."""
    output = []
    start = 0
    for block in meta['parts']:
        _, n, left, bottom, _, width, depth, *_ = block
        raw = mesh[start:start + n]
        start += n
        if not (left <= x <= left + width and bottom <= y <= bottom + depth):
            continue
        points = (raw[:, :, :6].copy().view('<u2') * (np.array(block[5:8]) / 65535)
                  + np.array(block[2:5]))
        mask = np.all((points[:, :, :2].min(1) <= [x, y]) & (points[:, :, :2].max(1) >= [x, y]), axis=1)
        for tri, material in zip(points[mask], raw[mask, 0, 9]):
            mat = np.vstack([tri[:, :2].T, np.ones(3)])
            if abs(np.linalg.det(mat)) < 1e-7:
                continue
            weights = np.linalg.solve(mat, [x, y, 1])
            if np.all(weights >= -1e-8):
                output.append((float(weights @ tri[:, 2]), int(material)))
    return max(output)

assert len(data['spots']) == len({p['id'] for p in data['spots']}) == 5
for p in data['spots']:
    x, y, u, v = (p[k] for k in ('x', 'y', 'tx', 'ty'))
    distance = math.hypot(u - x, v - y)
    assert abs(p['az'] - math.atan2(v - y, u - x)) < 1e-6
    assert min(math.hypot(x - q['x'], y - q['y']) for q in data['places'][:8]) > 10
    assert abs(surface(x, y)[0] - height(x, y) / 10) <= .05
    z, material = surface(u, v)
    assert abs(p['tz'] - z) <= .001
    if p['kind'] == 'fish':
        assert 5 <= distance <= 7 and material == 1 and height(u, v) == 255
        assert max(cv2.pointPolygonTest(poly, (u, -v), True) for poly in shorelines) > 3
        assert all(cv2.pointPolygonTest(poly, (x, -y), True) < 0 for poly in shorelines)
        end = 0
    else:
        assert 2.4 <= distance <= 3 and material not in (1, 3)
        for dx in (-.37, .37):
            for dy in (-.45, .45):
                assert abs(surface(u + dx, v + dy)[0] - z) < .01
        end = distance
    approach = [height(x + t * math.cos(p['az']), y + t * math.sin(p['az']))
                for t in np.arange(-5.05, end + .01, .05)]
    assert max(approach) < 255 and max(abs(n) for n in np.diff(approach)) <= 4
    print(f"{p['id']}  distance={distance:.2f}m  target z={z:.3f}m  material={material}")
print('PASS: five anchors, mesh heights, shoreline, clearance, eight original landmarks')

