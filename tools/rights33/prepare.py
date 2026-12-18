"""Construct a new private copy. Never edit pre-existing staged projects."""
from pathlib import Path
import json,sys,hashlib,shutil,re
from html import escape
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
import release33 as release
from rights33 import tone,glyphs,mesh

def credits(root):
    notices = root/'licenses'
    photos = json.loads((notices/'polyhaven.json').read_text('utf8'))
    assets = ''.join(f'<li><a href="{escape(p)}">{escape(asset)}</a></li>'
                     for p,asset in dict.fromkeys((x['page'],x['asset']) for x in photos['assets']))
    reviewed = (root/'public/assets/daylight33.bin').exists()
    label = '局域网版 · 福大护照 · 非官方个人作品' if reviewed else '原版 · 历史字形与 AgX 采样表仍待核'
    extra = ''
    if reviewed:
        extra = '<p>Qishan Sign Forms · 仅字形轮廓使用 SIL OFL 1.1。原字体经过轮廓提取、简化、排版和量化。© 2014-2021 Adobe (http://www.adobe.com/).</p>'
        for name in ('lxgw-OFL.txt','notofonts-OFL.txt'):
            extra += '<details><summary>'+name+'</summary><pre>'+escape((notices/'fonts'/name).read_text('utf8'))+'</pre></details>'
    else:
        for name in ('hash-without-sine-MIT.txt','blender-ocio-BSD-3-Clause.txt'):
            extra += '<details><summary>'+name+'</summary><pre>'+escape((notices/'software'/name).read_text('utf8'))+'</pre></details>'
    for name in ('qrcode-generator-MIT.txt','ws-MIT.txt','async-limiter-MIT.txt','queue-MIT.txt'):
        extra += '<details><summary>'+name+'</summary><pre>'+escape((notices/'software'/name).read_text('utf8'))+'</pre></details>'
    return f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:,">
<title>福大 Online · 素材与许可</title><style>
body{{margin:0 auto;max-width:43rem;padding:clamp(22px,6vw,72px) 6vw;background:#f9f8f3;color:#1c3740;font:16px/1.78 system-ui,sans-serif}}
small,a{{color:#016658}}h1{{letter-spacing:1px;line-height:1.3}}h2{{font-size:1.2rem;margin:2em 0 .3em}}p{{margin:.3em 0 .9em}}summary{{cursor:pointer}}details{{border-top:1px solid #cedbd6;padding:.55em 0}}pre{{white-space:pre-wrap;font:13px/1.6 monospace}}body{{overflow-wrap:anywhere}}a{{text-underline-offset:4px}}</style>
<small>福大 ONLINE　/　V4.0　·　{label}</small><h1>素材与许可</h1>
<p>非官方校园游戏，未获校方背书。场景经过简化与创作，请勿用于导航。</p>
<h2>游玩与隐私</h2>
<p>同一局域网房间的玩家可以看到你的昵称、造型和动作。世界频道面向同服玩家，附近频道面向周围的玩家。请勿填写真实姓名、学号、电话或住址。游戏不会把聊天内容写入个人存档。</p>
<p>护照进度和校园卡保存在开服的电脑上，浏览器保存恢复凭证、昵称和造型偏好。清除站点数据或更换设备后，可能无法找回进度。共用设备上，请勿使用他人的存档。照片和明信片在本机生成，离开页面前请下载。</p>
<h2>原创部分</h2><p>© 2026 bikini-Patrick · 福大 Online V4.0。原创游戏代码和文字使用 MIT。原创角色（包括本版程序化精修造型）、建筑美术、道具和烘焙成果中作者有权许可的部分使用 <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>，请保留署名、来源和许可链接，并注明改动。源码包内 12 个 Blender 脚本单列 <a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0-or-later</a>。校方标识、地理数据和其他第三方内容另计。</p>
<details><summary>游戏代码与文字 · MIT</summary><pre>{escape((root/'LICENSE').read_text('utf8'))}</pre></details>
<h2>校园地图</h2><p>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · 数据采用 <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>。提取后删除编辑者字段、部分门牌与联系标签，合并手工道路和建筑轮廓。衍生数据与处理脚本位于<a href="{release.SOURCE_URL}">同版完整源码与数据 ZIP</a>（{release.ARCHIVES['source']}）内的 model/data、model/output 和 model/src，下载压缩包后可按两包相同的 licenses/campus/files.json 校对来源和版本。数据按适用的 ODbL 条款提供。</p>
<h2>天空与地面</h2><p><a href="https://polyhaven.com/license">Poly Haven · CC0</a>　下列环境资源包含天空、草地、路面、铺装和墙体。</p><ul>{assets}</ul>
<h2>图像与技术</h2><p>大厅背景由 ChatGPT 图像工具参考项目渲染图生成，原文件保留生成标记。四张明信片来自 Blender 校园渲染。ws 包含源自 async-limiter、queue 的实现与 Markus Kuhn 的验证算法。二维码模块由 Kazuhiko Arase 编写，QR Code 为 DENSO WAVE INCORPORATED 的注册商标。各自的授权范围独立。</p>
{extra}<p><a href="./index.html">返回大厅</a></p></html>
"""

def shaders(root):
    # Use a polynomial residue on a small prime field, mixed twice across axes.
    # GLSL ES 3.00 uses explicit high precision for the unsigned integer products.
    for filename,func in [('landscape','hash2'),('indoors','noise'),('sky','random3')]:
        p = root/('public/'+filename+'.mjs')
        js = p.read_text('utf8')
        if func=='random3':
            body = """vec3 random3(float id) {
  highp uvec3 code = uint(id)*uvec3(41u,263u,619u)+uvec3(857u,3169u,9001u);
  code=(code*code+113u*code.yzx) % 65521u;
  code=(code*code.zxy+259u*code) % 65521u;
  return vec3(code)/65521.;
}"""
        else:
            body = """float """+func+"""(vec2 p) {
  highp uvec2 tile = uvec2(ivec2(floor(p*113.)));
  highp uint seed = (tile.x*283u+tile.y*887u+12659u) % 65521u;
  seed = (seed*seed+tile.x*43u+tile.y*31u) % 65521u;
  return float((seed*seed+131u*seed) % 65521u)/65521.;
}"""
        js,n = re.subn(r'(?:float|vec3) '+func+r'\([^{}]+\)\s*\{[^{}]+\}',body,js)
        if n!=1 or '.1031' in js: raise ValueError(filename)
        p.write_text(js,encoding='utf8',newline='\n')

def stage(dest):
    if (ROOT/'licenses/review.json').exists() or ROOT.name!='FZU-Online-V3.3' or dest.resolve()!=dest or dest.parent!=ROOT/'dist':
        raise ValueError('Expected an isolated folder below the original dist')
    if dest.exists():raise FileExistsError(dest)
    sys.path.insert(0,str(ROOT/'model/src'))
    from fonts33 import font33
    for key in ('kai','hei'):font33(key)
    from rights33.audit import audit
    audit()
    files = release.collect(release.RUNTIME+release.SOURCE)
    dest.parent.mkdir(exist_ok=True)
    final=dest
    import tempfile
    dest=Path(tempfile.mkdtemp(prefix='.private-incomplete-',dir=final.parent))
    for name,p in files.items():
        target=dest/name
        target.parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(p,target)
    tone.apply(dest)
    shaders(dest)
    mesh.apply(dest)
    outputs=glyphs.apply(dest)
    for n in ['public/assets/world.bin','public/sky.mjs','public/landscape.mjs','public/indoors.mjs','public/assets/daylight33.bin','public/world.mjs','public/client.mjs']:
        outputs[n]=hashlib.sha256((dest/n).read_bytes()).hexdigest()
    (dest/'licenses/review.json').write_text(json.dumps(outputs,indent=2)+'\n',encoding='utf8')
    (dest/'public/credits.html').write_text(credits(dest),encoding='utf8',newline='\n')
    for name in ('README.md','开始游戏.md'):
        p=dest/name
        p.write_text('> **授权复核副本，暂不公开**　已使用开放字形和独立日光曲线。旧截图、性能对比与固定网格来自原版，不能作为复核版实测。见 [许可说明](NOTICE.md)。\n\n'+p.read_text('utf8'),encoding='utf8')
    import subprocess
    subprocess.run([sys.executable,'-B','tools/rights33/audit.py','--refresh'],cwd=dest,check=True)
    if final.exists():raise FileExistsError(final)
    dest.rename(final)
    print('PRIVATE REVIEW',final,len(outputs))

if __name__=='__main__':
    if sys.argv[1:]==['--credits']:
        print('Local license page')
        (ROOT/'public/credits.html').write_text(credits(ROOT),encoding='utf8',newline='\n')
    elif len(sys.argv)==3 and sys.argv[1]=='--stage' and re.fullmatch(r'授权复核(?:-\d+)?',sys.argv[2]):
        stage(ROOT/'dist'/sys.argv[2])
    else: raise SystemExit('Use --credits or --stage 授权复核')
