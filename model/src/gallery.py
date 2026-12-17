"""Build the offline render contact sheet from the active Blender camera list."""
from html import escape
from pathlib import Path
from re import fullmatch

import views

OUTPUT = Path(__file__).resolve().parents[1] / "output" / "Gallery.html"
# Each chapter is an ordering preference. Removing a camera removes its tile.
CHAPTERS = [
    ("校门", "东门广场", "Gate GateOblique GateWide"),
    ("学院", "学院与实验楼",
     "Chemistry Xinchulou Mechanics Computing Civil ChemistryCourt Electrical "
     "Mechanical Architecture Physics Zijin Engineering"),
    ("食堂", "校园食堂", "CanteenClose Bauhinia Rose Dining Clove Jingyuan NorthDining Taoli"),
    ("教学", "教学与科研", "Shaowu ShaowuEast TeachingHall Teaching Jinjiang TowerClose"),
    ("中轴", "从嘉锡大道到图书馆", "Library Avenue Lake Reading Sundial DialDetail"),
    ("全景", "生活区与校园远景", "Residence64 SouthLake NorthCampus WestCampus Campus"),
]
CAPTIONS = {
    "Gate": "东门 · 校名石与校训墙", "GateOblique": "东门 · 石刻侧影", "GateWide": "东门 · 广场全景",
    "Computing": "计算机与大数据学院", "ChemistryCourt": "化学学院 · 院内门厅",
    "Xinchulou": "电气学院 · 新楚楼", "Electrical": "新楚楼 · 西立面",
    "Mechanical": "机械学院 · 西南侧", "Architecture": "建筑学院",
    "Physics": "物理与信息工程学院", "Engineering": "院系楼群 · 鸟瞰",
    "CanteenClose": "紫荆园 · 南入口", "Bauhinia": "紫荆园 · 侧景", "Rose": "玫瑰园",
    "Clove": "丁香园", "Jingyuan": "京元餐厅", "TeachingHall": "公共教学楼 · 门廊",
    "ShaowuEast": "邵武楼 · 东侧", "TowerClose": "晋江楼 · 近景",
    "Reading": "图书馆 · 台阶与门廊", "DialDetail": "日晷 · 盘面细节",
    "SouthLake": "64 号楼 · 湖畔", "NorthCampus": "北部教学区", "WestCampus": "西部教学区",
    "Campus": "旗山校区 · 鸟瞰",
}


# Camera to closest visitor viewpoint. An empty value denotes a wide aerial.
SCENES = {item[1]:item[1] for item in views.stops}
SCENES.update(dict(GateWide='Gate',GateOblique='Gate',Mechanical='Mechanics',
    Electrical='Xinchulou',ChemistryCourt='Chemistry',Architecture='Civil',
    Physics='Computing',Bauhinia='CanteenClose',Rose='Dining',
    Clove='NorthDining',Jingyuan='NorthDining',ShaowuEast='Shaowu',
    TeachingHall='Teaching',TowerClose='Jinjiang',Reading='Library',
    DialDetail='Sundial',SouthLake='Residence64'))
STUDIES = {
 'Gate':'校名石轮廓与题字按照片描摹。两侧校训采用楷体近似。',
 'Mechanical':'西南角、竖向院名、玻璃门廊和雕塑参考学院照片。雕塑尺寸为估算值。',
 'Electrical':'西面连廊、斜撑、门厅与柱上院名参考学院照片。',
 'Computing':'南侧院名、窗格、外机和楼梯间参考学院照片。背侧立面推定。',
 'Chemistry':'院落、门厅与双跑台阶参考公示资料中的校园实景。',
 'Civil':'外墙窄窗、台阶与玻璃门厅参考公示资料中的校园实景。',
 'CanteenClose':'南入口依据公示资料中的实景照片重建。树木与车辆为场景布置。',
 'Rose':'玫瑰园按同组团的紫荆园推定外墙与门头。',
 'Dining':'画面左侧为紫荆园，右侧玫瑰园的外观由相邻建筑推定。',
 'Shaowu':'按设计资料重建的楼体与立面。实际建成细节可能有差异。',
 'Residence64':'参考竣工资料和设计图。周边 65 号楼为施工阶段示意。',
 'Sundial':'盘面与刻度参考照片和地理纬度建模。可在漫游的飞行模式调节时刻。'
}
for k in ('Mechanics','Xinchulou','Bauhinia','GateOblique','GateWide','ShaowuEast','ChemistryCourt','DialDetail','SouthLake'):
    STUDIES[k]=STUDIES[dict(Mechanics='Mechanical',Xinchulou='Electrical',Bauhinia='CanteenClose').get(k,SCENES[k])]
for k in ('Zijin','Physics','Architecture','Jingyuan','Clove','NorthDining','Taoli','Teaching','TeachingHall'):
    STUDIES[k]='楼体按总图和校园导览近似布置。外墙、门头和窗格细节为推定。'

def chapters():
    shots = [(item[1], item[0]) for item in views.stops] + [(item[0], item[0]) for item in views.extra]
    labels = dict(shots)
    if len(shots) != len(labels) or any(not fullmatch(r"[a-zA-Z0-9_-]+", key) for key in labels):
        raise ValueError("Invalid or duplicate render ID")
    for tab, title, sequence in CHAPTERS + [("其他", "更多视角", " ".join(labels))]:
        group = [(key, CAPTIONS.get(key) or labels[key]) for key in sequence.split() if key in labels]
        if group:
            for key, _ in group:
                del labels[key]
            yield tab, title, group


def build(target=OUTPUT):
    stop_titles = {row[1]:row[0] for row in views.stops}
    nav = ['<button type="button" data-tab="0" aria-pressed="true">全部</button>']
    sections = []
    total = 0
    for num, (tab, title, items) in enumerate(chapters(), 1):
        nav.append(f'<button type="button" data-tab="{num}" aria-pressed="false">{tab}</button>')
        tiles = []
        widths = []
        while len(widths) < len(items):
            remaining = len(items) - len(widths)
            row = remaining if remaining < 4 else (2 if remaining == 4 or len(widths) % 5 == 0 else 3)
            widths.extend([6 // row] * row)
        for (key, caption), width in zip(items, widths):
            total += 1
            label = escape(caption)
            goal = SCENES.get(key, '')
            nearest = {'Architecture', 'Physics', 'Jingyuan', 'Clove', 'Rose'}
            nearby = ('前往' + stop_titles[goal] + '全景') if key in nearest and goal in stop_titles else '附近全景'
            if goal not in stop_titles: goal=''
            priority = 'fetchpriority="high"' if total == 1 else 'loading="lazy"'
            tiles.append(f'<button class="tile" style="--span:{width}" type="button" aria-haspopup="dialog">'
                         f'<span class="frame"><img data-stop="{goal}" data-label="{escape(nearby)}" data-note="{escape(STUDIES.get(key,""))}" src="View_{key}.jpg" alt="{label}" '
                         f'width="3200" height="1800" decoding="async" {priority}></span>'
                         f'<span class="caption"><i>{total:02}</i>{label}</span></button>')
        sections.append(f'<section data-id="{num}"><h2><i>{num:02}</i>{title}</h2>'
                        f'<div class="grid">{"".join(tiles)}</div></section>')
    page = TEMPLATE.replace("@COUNT@", str(total)).replace("@NAV@", "".join(nav)).replace(
        "@CHAPTERS@", "\n".join(sections))
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(page, encoding="utf-8",newline="\n")
    print(f"Gallery: {total} renders / {len(sections)} chapters")


TEMPLATE = r"""<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>旗山建筑影集 · 福州大学</title>
<style>
:root{--ink:#15352e;--paper:#faf9f4;--accent:#9e442c;--light:#cfcec5;--mute:#57685f;--serif:"Songti SC","STSong","SimSun",serif}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.55 "PingFang SC","Microsoft YaHei",system-ui,sans-serif}
button,a,input{color:inherit;font:inherit;touch-action:manipulation}button,a{cursor:pointer}a{text-decoration:none}button{background:none;border:0;padding:0}
:focus-visible{outline:3px solid #cf6a35;outline-offset:3px}
[hidden]{display:none!important}.page{width:min(92%,1580px);margin:auto}
header,nav,.bar,footer,.caption,h2,.tabs,.walk{display:flex;align-items:center}
header,nav,.bar,footer{justify-content:space-between;gap:14px}
header{padding:24px 0 22px}h1,h2,p{margin:0}
h1,h2{font-family:var(--serif);font-weight:bold}h1{font-size:clamp(30px,3.8vw,60px);letter-spacing:.08em;line-height:1.25}
header small,footer small{font:11px/1.4 Arial,sans-serif;letter-spacing:.2em}
header small{display:block;color:var(--accent);margin:0 0 7px;font-weight:bold}
header p{color:var(--mute);font-size:13px;margin-top:8px}
.walk{flex:none;background:var(--ink);color:white;padding:12px 21px;gap:20px;font-weight:500}
.walk:hover{background:#286050}.walk svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.6}
nav{position:sticky;top:0;z-index:2;background:var(--paper);border-top:1px solid var(--ink);border-bottom:1px solid var(--light)}
.tabs{gap:clamp(16px,2.5vw,48px)}.tabs button{position:relative;white-space:nowrap;line-height:52px}
.tabs button[aria-pressed=true],.tabs button:hover{color:var(--accent)}
.tabs button[aria-pressed=true]::after{content:"";position:absolute;bottom:-1px;left:0;right:0;height:3px;background:var(--accent)}
#count{white-space:nowrap;font:13px/1.5 monospace;color:var(--mute)}
section{margin-bottom:60px}h2{font-size:clamp(21px,2vw,29px);gap:14px;margin:26px 0 18px;letter-spacing:.055em}
i{font:normal 13px/1.5 ui-monospace,Consolas,monospace;color:var(--accent);letter-spacing:.05em}
h2 i{border-right:1px solid var(--light);padding-right:12px}h2::after{content:"";flex:1;height:1px;background:var(--light);margin-left:6px}
.grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(15px,1.6vw,30px)}
.tile{grid-column:span var(--span);text-align:left;display:block;align-self:start}
@media(min-width:781px){
section:first-child .grid:has(>:nth-child(3):last-child){grid-template-columns:2.1fr 1fr;gap:14px 24px}
section:first-child .grid:has(>:nth-child(3):last-child) .tile{grid-column:span 1}
section:first-child .grid:has(>:nth-child(3):last-child) .tile:first-child{grid-row:span 2}
}
.frame{display:block;position:relative;overflow:hidden;background:#e4e5de}
.tile img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;transition:transform .45s}
.frame::after{position:absolute;right:12px;bottom:12px;content:"＋";font-size:24px;line-height:38px;width:38px;background:var(--ink);color:white;text-align:center;opacity:0;transition:opacity .2s}
.tile:is(:hover,:focus-visible) .frame::after{opacity:1}.tile:hover img{transform:scale(1.025)}
.caption{gap:13px;padding-top:9px;font-size:15px}.caption i{color:var(--mute);font-size:12px}
footer{border-top:1px solid var(--ink);padding:20px 0 45px;color:var(--mute);font-size:13px}
footer a{white-space:nowrap;text-decoration:underline;text-underline-offset:5px}
html:has(dialog[open]){overflow:hidden}
dialog{border:0;background:#0b1211;color:#fff;max-width:none;max-height:none;width:100%;height:100%;padding:0;margin:0}
dialog[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
dialog::backdrop{background:#0b1211}.bar{padding:8px max(16px,3vw)}
.bar button,.bar a{display:inline-block;padding:10px 12px;white-space:nowrap}
.bar button:hover,.bar a:hover{background:#ffffff24}.bar strong{font:normal 18px/1.5 var(--serif)}
.bar span{font:14px monospace;color:#d6d9d1}.bar>div{display:flex}
#stage{display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;overflow:hidden;min-height:0;touch-action:pan-y pinch-zoom}
#stage{cursor:zoom-in}#stage.inspect{cursor:grab;touch-action:none}#stage.moving{cursor:grabbing}#stage.inspect #image{will-change:transform}
#image{width:100%;height:100%;min-height:0;object-fit:contain;user-select:none}
#note{color:#abbeb7;text-align:center;font-size:13px;line-height:1.5}#jump{color:#d8e7b8}#jump[hidden]{display:none}
@media(max-width:850px){.bar:last-child{flex-wrap:wrap}#note{flex-basis:100%;font-size:12px;text-align:left;padding:0 9px;color:#d3dbd9}#note:empty{display:none}.bar:first-child strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}}
#status{position:absolute;background:var(--ink);padding:12px;pointer-events:none}
@media(max-width:780px){
header{padding:18px 0;display:grid;grid-template-columns:1fr auto;gap:6px 8px}
header div{display:contents}header small,header p{grid-column:span 2;margin:0}header p{font-size:12px}
header small{font-size:10px;letter-spacing:.15em}.walk{grid-area:2/2;padding:8px 10px;font-size:13px;gap:6px}
h1{font-size:clamp(22px,6.5vw,34px)}nav{gap:10px}.tabs{justify-content:space-between;gap:2px;width:100%}.tabs button{line-height:45px;font-size:14px}
#count{display:none}.grid,section:first-child .grid:has(>:nth-child(3):last-child){grid-template-columns:repeat(2,minmax(0,1fr));gap:17px 12px}
section .grid button.tile:nth-child(n){grid-column:span 1;width:100%}
section:not(:first-child) .grid button.tile:nth-child(odd):last-child,.page section:first-child .grid .tile:first-child:nth-child(n){grid-column:span 2;grid-row:span 1}
.caption{font-size:13px;gap:6px;padding-top:5px}.caption i{font-size:10px}
section{margin-bottom:32px}h2{margin:18px 0 12px}.bar{padding:8px 6px}.bar strong{font-size:16px;padding-left:8px}
.bar button,.bar a{font-size:14px;padding:11px 9px}.bar span{font-size:12px}.bar{gap:2px}footer{align-items:start}
}
@media(max-width:500px){
.bar:first-child{flex-wrap:wrap;justify-content:space-between}.bar:first-child strong{flex:1 1 100%;font-size:15px}.bar:first-child>div{display:flex;width:100%;justify-content:space-between}.bar button,.bar a{padding:9px 6px;font-size:13px}
section:not(:first-child) .grid{display:block}section:not(:first-child) .tile{margin-bottom:17px;width:100%}
}
@media(prefers-reduced-motion:reduce){.tile img,.frame::after{transition:none}.tile:hover img{transform:none}}
</style></head>
<body id="top"><div class="page">
<header><div><small>福州大学　 /　 QISHAN CAMPUS</small>
<h1>旗山建筑影集</h1>
<p>@COUNT@ 幅 Blender 渲染图　·　依据照片与规划图近似重建，部分立面按同类建筑推定。</p></div>
<a class="walk" href="Qishan-Walk.html">进入漫游<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M3 17 16 4M5 4h11v11"/></svg></a></header>
<nav aria-label="按地点筛选"><div class="tabs">@NAV@</div><span id="count" aria-live="polite">@COUNT@ / @COUNT@</span></nav>
<main>@CHAPTERS@</main>
<footer><small>FUZHOU UNIVERSITY　 /　 BLENDER CYCLES</small><a href="#top">回到顶部 ↑</a></footer>
</div>
<dialog aria-labelledby="title">
<div class="bar"><strong id="title" aria-live="polite"></strong><div><a id="jump">附近全景 ↗</a><button id="close">关闭　×</button></div></div>
<div id="stage" title="单击查看原始像素，拖动平移，再次单击还原"><img id="image" draggable="false" alt=""><p role="status" hidden id="status">图像未载入，请检查影集同目录下的 JPG 文件。</p></div>
<div class="bar"><div><button id="prev" aria-label="上一张">← 上一张</button><button id="next" aria-label="下一张">下一张 →</button></div>
<small id="note"></small><span id="pos"></span><div><button id="zoom" aria-label="按原始像素查看" aria-pressed="false">1∶1</button><a id="original" target="_blank" rel="noopener">原图</a><a id="save" download>下载</a></div></div>
</dialog>
<script>
'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const tiles=all('.tile'), dialog=$('dialog'), image=$('#image'), stage=$('#stage');
let series=tiles,index=0,start=null;
for(const tab of all('.tabs button'))tab.onclick=()=>{
  for(const button of all('.tabs button'))button.setAttribute('aria-pressed',String(button===tab));
  for(const section of all('section'))section.hidden=tab.dataset.tab!=='0'&&section.dataset.id!==tab.dataset.tab;
  series=tiles.filter(item=>!item.closest('section').hidden);
  $('#count').textContent=series.length+' / '+tiles.length;
  if(scrollY>$('nav').offsetHeight)window.scrollTo(0,0);
};
function show(n){
  index=(n+series.length)%series.length;
  const item=series[index].querySelector('img');
  $('#title').textContent=image.alt=item.alt;
  $('#status').hidden=true;
  $('#note').textContent=item.dataset.note;
  $('#jump').hidden=!item.dataset.stop;
  $('#jump').textContent=item.dataset.label+' ↗';
  $('#jump').href="Qishan-Walk.html#"+item.dataset.stop;
  resetView();
  image.src=$('#original').href=$('#save').href=item.getAttribute('src');
  $('#pos').textContent=(index+1)+' / '+series.length;
  if(!dialog.open)dialog.showModal();
}
for(const tile of tiles)tile.onclick=()=>show(series.indexOf(tile));
image.onerror=()=>$('#status').hidden=false;
$('#prev').onclick=()=>show(index-1);
$('#next').onclick=()=>show(index+1);
$('#close').onclick=()=>dialog.close();
dialog.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    show(index+(e.key==='ArrowLeft'?-1:1));
  }
};
let zoom=1,x0=0,y0=0,active=null;
function update(){
  let w=stage.clientWidth,h=stage.clientHeight;
  const fit=Math.min(w/3200,h/1800);
  const dx=Math.max(0,(3200*fit*zoom-w)*.5),dy=Math.max(0,(1800*fit*zoom-h)*.5);
  x0=Math.min(dx,Math.max(-dx,x0));y0=Math.min(dy,Math.max(-dy,y0));
  image.style.transform='translate('+x0+'px,'+y0+'px) scale('+zoom+')';
  stage.classList.toggle('inspect',zoom>1);
  $('#zoom').textContent=zoom>1?'还原':'1∶1';$('#zoom').setAttribute('aria-pressed',String(zoom>1));
}
function resetView(){zoom=1;x0=y0=0;active=start=null;stage.classList.remove('moving');update()}
function inspect(x=0,y=0){
  if(zoom>1)return resetView();
  const fit=Math.min(stage.clientWidth/3200,stage.clientHeight/1800);
  zoom=Math.max(1,1/(fit*devicePixelRatio));
  x0=x*(1-zoom);y0=y*(1-zoom);update();
}
$('#zoom').onclick=()=>inspect();
stage.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary)return;
 stage.setPointerCapture(e.pointerId);
 active={id:e.pointerId,x:e.clientX,y:e.clientY,u:x0,v:y0};
 if(zoom>1)stage.classList.add('moving');
};
stage.onpointermove=e=>{
 if(zoom<=1||active?.id!==e.pointerId)return;
 x0=active.u+e.clientX-active.x;y0=active.v+e.clientY-active.y;update();
};
stage.onpointerup=e=>{
 if(active?.id!==e.pointerId)return;
 const r=stage.getBoundingClientRect();
 if(Math.hypot(active.x-e.clientX,active.y-e.clientY)<5)inspect(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
 active=null;stage.classList.remove('moving');
};
stage.onpointercancel=()=>{active=null;stage.classList.remove('moving')};
window.addEventListener('resize',resetView);
stage.ontouchstart=e=>start=zoom===1&&e.touches.length===1?e.touches[0]:null;
stage.ontouchcancel=()=>start=null;
stage.ontouchend=e=>{
  if(!start)return;
  const end=e.changedTouches[0],x=end.clientX-start.clientX,y=end.clientY-start.clientY;
  start=null;
  if(Math.abs(x)>50&&Math.abs(x)>1.5*Math.abs(y))show(index+(x<0?1:-1));
};
</script></body></html>
"""


if __name__ == "__main__":
    build()
