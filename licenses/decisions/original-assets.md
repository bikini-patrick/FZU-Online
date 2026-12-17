# 可单独核实的 18 份游戏资产

bikini-Patrick 已确认人物和道具等外部资料仅作参考，原创美术按 [CC BY 4.0](../project/CC-BY-4.0.txt) 授权。以下文件沿用此授权，逐项路径和 SHA-256 见 [目录](../campus/files.json) 的 CC-BY-4.0-original 组。

| 文件 | 数量 | 核实方法 |
| --- | ---: | --- |
| public/assets/students25.glb 和 public/packs28 各档 students.glb | 4 | 用 avatar25 和 avatar28 的 build.mjs --verify 复算几何及清单。 |
| public/packs28 各档 actor.webp | 3 | 在隔离目录运行 avatar28/fabric.py，逐字节比对。 |
| public/packs28 的 hd、ultra 档 terrain.webp | 2 | terrain28/build.py --verify 验证程序化地表。与 Poly Haven 原贴图分开。 |
| public/rooms30 下的 9 个 .bin | 9 | rooms30/build.mjs --verify 核对室内几何键、UV 和照明数据结构。本次未重新烘焙。 |

仅覆盖作者有权许可的部分。此表不为真实建筑的外部设计、户外地图、历史字牌、游戏截图或第三方权利作出放行。
