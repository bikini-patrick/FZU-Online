# 旗山校区 · 数据来源与获取

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。OSM 摘录按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。[离线条文](ODbL-1.0.txt)取自 [SPDX 许可文本](https://github.com/spdx/license-list-data/blob/main/text/ODbL-1.0.txt)。[带可见署名的地图查看页](map.html)使用原 SVG 文件，未改动地图。以独立页面展示时请保持署名可见。贡献者署名也位于游戏大厅、地图面板和署名页。参见 [OSMF 游戏与地图署名指南](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)。

## 同版数据

请获取与游戏包配对的[完整源码和数据 ZIP](https://github.com/bikini-patrick/FZU-Online/releases/download/v3.3.0/FZU-Online-v3.3.0-source.zip)。在两包中找到同一份 [files.json](files.json)，逐项比对源文件大小及 SHA-256。输入、导出、运行文件和许可证种类有差别，不能用目录分组代替[范围说明](../project/TERMS.md)。

- `model/data/fzu.osm` 保留 OSM 原归属和许可字段，移除编辑者元数据及部分联系、门牌标签。校区及周边共 10,414 节点、894 路径、51 关系。
- `model/src/osm.py` 将摘录转为游戏本地坐标。建筑、生活区、校门和道路有手录、补绘与几何合并。规划中间层、步行面和文字数据在 `model/data/`，网格、材质导出与主场景在 `model/output/`。手工改动的来源和边界见完整包的 `docs/校园资料来源.md`。
- `model/src/` 与 `model/rebuild.py` 提供建模脚本和复现步骤。游戏实用数据在 `public/assets/`，赛道和地点导览在 `public/tracks.mjs` 与 `community/places/`。完整包根目录执行 `python -B tools/rights33/provenance.py` 可核实本清单，执行 `python -B model/rebuild.py` 可由已有导出复现运行文件。
- 许可涉及的衍生数据库应遵守 ODbL 的适用条款。根据 [ODbL 第 4.2–4.6 节](https://opendatacommons.org/licenses/odbl/1-0/)，对外使用时应按实际情况提供同版可机读衍生数据库，或提供含新增内容在内的完整变更与方法。若以网络提供，须免费取得。原始 OSM 链接和本地校验表本身不能替代数据。

同版数据和处理脚本随上方完整源码提供，可免费取得。只需查阅相对路径时也可访问[本版模型目录](https://github.com/bikini-patrick/FZU-Online/tree/v3.3.0/model)。请保留来源与许可声明。
