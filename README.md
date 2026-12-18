# 福大 Online · 旗山校区

**V4.0.1 局域网版**　[下载游戏包](https://github.com/bikini-patrick/FZU-Online/releases/download/v4.0.1/FZU-Online-v4.0.1-game.zip) · [下载完整源码和模型](https://github.com/bikini-patrick/FZU-Online/releases/download/v4.0.1/FZU-Online-v4.0.1-source.zip) · [版本与校验值](https://github.com/bikini-patrick/FZU-Online/releases/tag/v4.0.1)

**已安装 V4.0.0 的房主**　[下载增量补丁](https://github.com/bikini-patrick/FZU-Online/releases/download/v4.0.1/FZU-Online-v4.0.1-patch.zip)。先关闭旧服务，再将补丁内容覆盖到含 `server.mjs` 的原目录，重启后让玩家刷新。该补丁修复了下载器反复接管场景文件、进而误报“校园数据版本不一致”的问题。首次安装请下载完整游戏包。

一台电脑开启校园，手机和电脑同网加入。最多 50 人可以一起逛旗山校区、集齐 12 枚印章，或骑车去湖边钓鱼、喂猫，给朋友留一张校园明信片。个人制作的非官方游戏，场景经过简化，不能用于实际导航。

![游戏大厅，选择角色和出发地点](docs/v40/refined/desk.jpg)

## 三步联机

1. 房主在电脑安装 [Node.js](https://nodejs.org/) 24，完整解压上方**游戏包**。无需租服务器或安装 Blender。
2. Windows 双击 `启动福大Online-V4.0.cmd`。macOS 和 Linux 在解压目录执行 `node server.mjs`。打开终端显示的本机地址，保持窗口运行。
3. 大家连同一 Wi-Fi 或局域网。房主点大厅分享图标或「校园菜单 → 邀请同学」，其他人扫码或打开邀请地址。**手机横屏游玩**，左手摇杆移动，右手滑动环顾。若手机锁定了竖屏，请先启用自动旋转。

默认使用 8094 端口，实际地址见启动窗口。无需房间号，选择不同出发地也能相遇。仅在可信局域网使用，同网设备可直接加入。结束时房主按 Ctrl+C。遇到连接或存档问题请看[开始游戏](开始游戏.md)和[安全与隐私](SECURITY.md)。

![手机横屏进入东门，左侧移动，右侧跑跳](docs/v40/refined/landscape.jpg)

## 从东门出发

到校名石旁与校名合影，打开「福大护照」查看印章和每日路线。可以结伴前往图书馆广场、嘉锡大道和晋江楼，也可以去试衣间换装，打开世界或附近频道聊天。本版以共享校园和护照为主线，想体验旧版独立模式可下载 [V3.3](https://github.com/bikini-patrick/FZU-Online/releases/tag/v3.3.0)。

| 游戏操作 | 电脑 | 手机横屏 |
| --- | --- | --- |
| 移动与环顾 | WASD、拖动鼠标 | 左侧摇杆、右侧滑动 |
| 跑步与跳跃 | Shift、空格 | 右下角跑、跳 |
| 互动与地图 | E、M | 靠近后点提示、右上角小地图 |
| 护照和文字聊天 | O、Enter | 左上角护照和气泡 |

| 试衣间 | 福大护照 |
| --- | --- |
| ![发型、服装和动作](docs/v40/refined/wardrobe.jpg) | ![东门盖章和明信片](docs/v40/refined/passport.jpg) |

## 从源码运行

完整源码包包含游戏资源、模型数据、8 个 Blender 文件、处理脚本和运行依赖。若从 Git 克隆，请先安装 Git LFS，以获取大文件。GitHub 自动生成的 Source code 压缩包可能只含 LFS 指针，做模型开发建议使用上方完整源码包。

```sh
git lfs install
git clone https://github.com/bikini-patrick/FZU-Online.git
cd FZU-Online
git lfs pull
npm ci --ignore-scripts
npm run check
npm start
```

| 想修改的内容 | 入口 |
| --- | --- |
| 校园建筑、道路、光照 | [模型与重建](model/README.md) · [近景烘焙](tools/bake33/README.md) |
| 角色动作、服装、穿搭 | [骨架](public/studentRig40.mjs) · [服饰](public/studentWear40.mjs) · [试衣间](public/fitting28.mjs) |
| 多人同步、存档、盖章 | [服务入口](server.mjs) · [校园逻辑](lib/game.mjs) · [护照](lib/passport.mjs) |
| 地点导览与社区任务 | [共创任务](community/README.md) · [贡献指南](CONTRIBUTING.md) · [验收方法](验证说明.md) |

## 署名与许可

© 2026 bikini-Patrick。原创游戏代码与文字使用 [MIT](LICENSE)，有权许可的原创美术使用 [CC BY 4.0](licenses/project/CC-BY-4.0.txt)，[12 个 Blender 脚本](licenses/decisions/bpy.md)使用 GPL-3.0-or-later。地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，遵循 ODbL 1.0。第三方素材保留各自许可。复用前请阅读 [NOTICE](NOTICE.md)、[分项条款](licenses/project/TERMS.md) 和[授权核对](docs/授权核对.md)。
