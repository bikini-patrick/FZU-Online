# 福大 Online V3.3　校园光照工程

[游戏说明](../../README.md) · [室外实测](../../checks/comparison33/index.html) · [室内对照](../../checks/rooms30/index.html)

游戏直接使用 public 下的资源。重建时在项目根目录运行，避免在重建过程中同时启动游戏。重建工具按当前游戏的 world.bin 生成接收面和遮挡面，独立 .blend 是烘焙前保存的工作场景，便于检查物体、底色和 UV。运行时的树、人物、材质细节、天气和直接光照由游戏渲染。

| 区域 | 主要内容 | 批次 | 三角面 | UV 区块 |
| --- | --- | ---: | ---: | ---: |
| [原四地标](../bake29/README.md) | 图书馆、东门、晋江楼、日晷 | 15 | 48,320 | 29,731 |
| [西区](west.blend) | 生活区、64 号楼、65 号楼施工示意、食堂 | 83 | 67,000 | 39,672 |
| [东区](east.blend) | 教学楼、院系、科技园、运动场、湖岸、主轴 | 140 | 67,000 | 41,462 |

以上区域是资源分组，实际边界按原始网格批次划分。V3.3 复用四处地标已经验证的光照图集，新增两组 4K Cycles 图集与一张 2K 地表图。在原有表面上按可见面积、朝向和几何重要程度分配 UV。玻璃、水面、植被、金属、发光体、不可见细小面等沿用原有着色。静态几何的未分配面保留原有顶点遮蔽，UV 设为零。模型的可见几何、道路和碰撞数据没有裁剪。详见 [覆盖清单](coverage.json)。

## 在本机复现

本次环境使用 Blender 3.6.23、Python 3.12、NumPy、OpenCV、Pillow、Node.js 24。编译室内工具需要支持 OpenMP 的 g++。分区烘焙批次默认用 13 个 CPU 线程，路径可通过 BLENDER 环境变量或 --blender 参数指定。

```powershell
python -B tools/bake30/run.py --device CPU --threads 13
node tools/rooms30/build.mjs
```

- 第一个命令生成网格与 UV，按西区、东区依次烘焙环境遮蔽与漫反射间接光，使用 256 和 64 采样。采样后按 UV 区块扩边和滤波，写入带透明通道的 4K WebP，生成 2K 版本。中性天光下烘焙，运行时根据昼夜与天气调整能量，太阳和路灯保持动态。近距表面到 74 米后开始淡出，143 米外恢复原有光照。
- 中断后若网格准备已完成，命令末尾加 `--prepared`。只有场景、脚本、参数和输出摘要全部匹配时才跳过已有结果。工作目录 `tools/bake30/work` 为可重建缓存，压缩包不含。各区最新的工作场景在其子目录内，交付时另存为本目录的 west.blend 和 east.blend。重新烘焙只更新缓存中的场景及游戏数据。
- `python -B tools/bake30/pack.py` 从已计算的浮点数据重建图集。地表由 ground.py 对 2048² 地景高度场沿 32 个方位积分，采样半径 24 米。只加深近建筑地面与墙脚的间接遮蔽，保留灯光与高度通道。先在临时目录校验，全部通过后才替换目标。正常文件替换失败时回滚已安装文件。
- [室内烘焙流程](../rooms30/README.md) 从实际游戏几何出发，单独生成九套近距离环境遮蔽图，按房间加载。室内与地表使用专用 CPU 算法。四地标如需重建，请按上表第一行的独立流程执行。

## 只核对已交付的游戏文件

```powershell
python -B tools/bake29/pack.py --verify
python -B tools/bake30/layout.py --verify
python -B tools/bake30/pack.py --verify
node tools/rooms30/build.mjs --verify
node --test test/campus30.test.mjs
```

其中 32 个位置按同类接收面的中心在 25 米内统计。保有原建模目录时还可用 `python -B tools/bake30/outlines.py --source model` 核对原工程 256 个建筑、翼楼、连廊及施工区等轮廓范围，需 Shapely 2。它只检查空间覆盖，不能证明每处建筑与现实完全一致。
