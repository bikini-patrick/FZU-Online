# 福大 Online · V4.0 局域网版署名与分发边界

这是个人制作的非官方校园游戏，未获校方背书。场景存在简化与创作，请勿用于导航。© 2026 bikini-Patrick。原创游戏代码及文字使用 [MIT](LICENSE)，有权授权的原创角色和校园美术使用 [CC BY 4.0](licenses/project/CC-BY-4.0.txt)，[12 份直接调用 Blender API 的脚本](licenses/decisions/bpy.md)使用 GPL-3.0-or-later。请先查看[完整范围与例外](licenses/project/TERMS.md)。现有第三方权利及许可证各自保留。可离线打开 [游戏署名页](public/credits.html)。

## 地图与建筑

[带署名的本机地图](licenses/campus/map.html) · [同版数据说明](licenses/campus/README.md) · [数据配对清单](licenses/campus/files.json) · [ODbL 条文](licenses/campus/ODbL-1.0.txt)

原始地图、建筑和路网数据仅随对应的完整源码提供，运行包只含游戏使用的部分和配对说明。

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。模型使用 OSM 要素并补充建筑、生活区、道路、入口与碰撞网格。已删除编辑者账号、变更集、时间及部分联系和门牌标签。同版[完整源码 ZIP](https://github.com/bikini-patrick/FZU-Online/releases/download/v4.0.0/FZU-Online-v4.0.0-source.zip) 内的 model/data/fzu.osm、quads.gz、其他中间数据及 model/src 包含摘录和处理过程。运行包未附所有底库。发布范围依据维护者的核实说明，使用时请保留同版数据入口和 ODbL 声明。

[校园总图](https://hjz.fzu.edu.cn/info/1061/1782.htm)、规划公示、照片、校名题字和公共艺术品分别核实。此处致谢不表示学校或原作者授权。不将学校标识、他人作品、地理数据及个人信息纳入项目自有授权。

## 图像与模型

[沿用的 18 份原创素材](licenses/decisions/original-assets.md) · [插画、明信片和历史画面](licenses/campus/art.md)

- [Poly Haven · CC0](https://polyhaven.com/license) 的 8 幅 1K 材质和 1 幅 2K HDRI 已核对。见 [来源、规格、摘要](licenses/polyhaven.json)。不涵盖站点其他内容。
- 大厅背景由 ChatGPT 图像工具参考本项目的 View_Avenue.jpg 生成，保留来源标记。四幅明信片来自项目历史 Blender 渲染。各类来源见[图像说明](licenses/campus/art.md)。
- 本版使用 Qishan Sign Forms 新字形、解析式日光曲线和替代噪声。新字形数据保留 [SIL OFL 1.1 与原作者声明](licenses/fonts/README.md)。原版独立轮廓、早期 AgX 转换表和旧着色器仍限本地。旧 .blend、导出网格、光照及截图可能留有历史内容。
- V4.0 的人物外形、服装和动作由项目代码程序化生成。原创代码按 MIT 提供，有权许可的原创造型按 CC BY 4.0 提供。完整源码中 `docs/v40/refined/` 的 10 张画面展示程序化角色和模拟玩家，不含真实玩家。画面中各组成部分保留各自许可。
- 完整源码的 `docs/rights.json` 说明本版与 V3.3 的差异。`licenses/decisions/` 和 `docs/授权确认.md` 保存历史记录，只适用于各自记载的范围。原始服务器配置、私人存档、视频、配乐与照片参考目录均未列入本次打包范围。

## 软件

请保留 [依赖来源及例外](licenses/software/README.md) 和同目录中的许可正文。ws 使用 MIT，含来自 async-limiter、queue 的实现和 Markus Kuhn 的验证算法。浏览器二维码库 qrcode-generator © 2009 Kazuhiko Arase，使用 MIT，QR Code 为 DENSO WAVE INCORPORATED 的注册商标。打包仅携带浏览器模块，未使用的完整二维码 npm 目录不随包。Node、Blender、Python 和构建环境由使用者另行安装。
