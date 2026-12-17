import xml.etree.ElementTree as et
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union,polygonize
from pathlib import Path
from collections import Counter
BASE=Path(__file__).resolve().parent.parent
r=et.parse(BASE/'data/fzu.osm')
def ll(x,y):return round((x-119.191)*100074,2),round((y-26.061)*110795,2)
def tags(n):return {e.get('k'):e.get('v') for e in n.iter('tag')}
nodes={n.get('id'):ll(float(n.get('lon')),float(n.get('lat'))) for n in r.iter('node')}
data={int(w.get('id')):([nodes[x.get('ref')] for x in w.findall('nd') if x.get('ref') in nodes],tags(w)) for w in r.iter('way')}
rel={int(w.get('id')):([(int(m.get('ref')),m.get('role')) for m in w.iter('member') if m.get('type')=='way'],tags(w)) for w in r.iter('relation') if tags(w).get('type')=='multipolygon'}
camp=unary_union([Polygon(data[i][0]).buffer(0) for i,t in rel[12658065][0]])
if __name__=='__main__':
 for x in camp.geoms:print(x.area,x.bounds)
 print(rel)
 for i,(ps,t) in data.items():
  if len(ps)>2 and ('building' in t or t.get('natural')=='water' or 'sport' in t) and camp.intersects(LineString(ps)):
   p=Polygon(ps).buffer(0)
   if p.area:print(i, t.get('name','-'),t.get('sport',t.get('building',t.get('natural'))),t.get('building:levels','-'),*[round(k) for k in p.centroid.coords[0]],round(p.area))
