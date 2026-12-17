"""Lightweight Chinese facade lettering. Glyphs are vector geometry in data/fascia.gz."""
from pathlib import Path
from functools import lru_cache
from math import hypot
import gzip,json
file=Path(__file__).resolve().parents[1]/'data'/'fascia.gz'
@lru_cache(maxsize=1)
def letters():
    return json.load(gzip.open(file,'rt',encoding='utf8'))

def sign(b,material,text,center_xy,normal_xy,z,height,pitch,depth=.05,font='hei'):
    x,y=center_xy;u,v=normal_xy
    r=hypot(u,v);u/=r;v/=r
    for j,ch in enumerate(text):
        if ch.isspace():continue
        for rings,tris in letters()[font][ch]:
            k=len(b.v);verts=[pt for ring in rings for pt in ring]
            n=len(verts)
            def at(pt,e):
                a,c=pt
                s=a*height+(j-(len(text)-1)*.5)*pitch
                return (x-v*s+e*u,y+u*s+e*v,z+(.50+c)*height)
            b.v.extend(at(pt,e) for e in (0,depth) for pt in verts)
            for f in tris:b.face(material,tuple(k+n+t for t in f))
            for ring in rings:
                for q in range(len(ring)):
                    a=k+q;d=k+(q+1)%len(ring)
                    b.face(material,(a,d,d+n,a+n))
                k+=len(ring)
if __name__=='__main__':
    from PIL import ImageFont
    from letters import glyph
    chars='新楚楼数软件网络智能计算大数据学院及动力能源车辆安全工程环境资源学院化肥系食堂学生活动中心生活区西北区福州大学桃李园餐厅玫瑰紫荆丁香海棠京元美食丹桂朝阳牡茉莉百合竹惠光里一二三层紫金地质与矿业学院石油化工化学环境资源土木建筑物理信息电气工程自动化计算机大数据数学与统计外国语人文社会科学经济管理法八方物流机械福建省超级中心实验教学楼福州大学邵武综合科研东南西北门公共教研楼四五六七八九十第校区生思源广场校友服务厅旗山路街坊广味风小吃荔枝芙蓉荷花榕树林智创新技术研究系所出入站专业硕士连廊双语实践图书馆艺术团闽台博文格致明德至诚明善创新0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    db={}
    for key in ('hei','kai'):
        f=ImageFont.truetype(__import__("fonts33").font33(key),512)
        db[key]={c:glyph(c,f) for c in dict.fromkeys(chars)}
    file.write_bytes(gzip.compress(json.dumps(db,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    print(len(db['hei']),file.stat().st_size)
