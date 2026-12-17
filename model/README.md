# 旗山校区模型与游戏数据

[打开 V8.1 场景](output/Qishan-V8.1.blend) · [全校园光照](../tools/bake30/README.md) · [四处 Ultra+](../tools/bake33/README.md)

此处是为游戏整理的独立副本。主建模场景使用 Blender 4.5，静态光照工作场景使用 Blender 3.6.23。建筑、路网、地形、室内、角色和动态植被由不同工具生成，主场景只包含校园建模阶段的内容。室内与实时材质请在游戏里验收。

## 先核对游戏资源

在 V3.3 根目录使用 Python 3.12 环境安装 `python -m pip install -r model/requirements.txt`，然后执行 `python -B model/rebuild.py`。脚本将已导出场景的网格、树木、天空和地表打包生成 world.bin，复制步行网格 walk.bin.gz 为 nav.bin，并由构图脚本生成 map.svg。全部在临时目录逐字节对照，不写游戏原件。要保留结果可加 `--export 新目录名`。这一步未重新计算建筑、碰撞或重烘全校园。

## 编辑与重建

1. 在另一个工作副本编辑。model/data 保存建模输入和中间数据。地图源 fzu.osm 移除了编辑者标识等元数据，原数据采用 ODbL，见 [来源核查](../NOTICE.md)。参与者应确认资料授权并记录观察时间。
2. model/src/build.py 使用工厂场景和现有数据重新生成主模型，会覆盖该副本的场景。可在副本根目录运行 `blender -b --factory-startup --python-exit-code 1 --python model/src/build.py`。手工编辑已有 .blend 时请另存，跳过此步。重新生成字形时，按 [字体来源说明](../licenses/fonts/README.md) 指定固定摘要的 FZU_FONT_KAI 和 FZU_FONT_HEI。历史 .blend 和 world.gz 内仍有旧浮雕。复核版导出只适用当前模型，修改网格后须重新定位浮雕、校验光照与遮罩。
3. Blender 导出入口为 `blender -b model/output/Qishan-V8.1.blend --python-exit-code 1 --python model/src/export_preview.py`。写入 world.gz 与 chunks.gz。使用全新目录导出游戏文件，检查边界和朝向。几何修改还需同步检查 navigation.py、步行数据、进门触发与光照 UV。禁止将不同网格顺序的光照包混在一起。
4. 检查地标、地面、东门至晋江楼路线、室内入口及台阶。按 tools/bake29、bake30、bake33 各说明重建受影响图集。进入游戏检查交互与渲染。

工作目录中的 Blender 文件是便于检查的可编辑快照。自动校验覆盖现成场景导出后的打包和光照资源。本轮没有从零重建原始 V8.1 场景。

## 本轮隐私处理与核对

已对交付副本运行 `python -B tools/sanitize33.py --check`。检查覆盖 8 个场景的已知路径字段，包含 Zstandard 压缩的主场景。脱敏前后用独立的 bpy 4.5.9 后台分别打开 16 次，逐场景检查结构、物体变换、UV 层与材质。结果见 [场景摘要](../docs/场景核对.json)。主场景有 13,549 个对象、561 个网格、9 张打包图像，图像摘要与 model/data 的对应文件一致。主场景原件和副本均提示文件子版本 405.92 较新，未用 4.5.9 回存。需要编辑时请保留原件并使用兼容的 Blender 版本。

再次修改场景后，先保存版本副本，再核对贴图路径与隐藏元信息。工具的 --apply 只处理已知布局和字段，遇到未知版本应先核实。完整工作目录含未脱敏的原始备份，勿将整个目录直接上传。
