# 四地标光照的重建与检查

[返回游戏说明](../../README.md) · [查看滑动对比](../../checks/comparison33/index.html) · [打开烘焙场景](旗山四地标-烘焙场景.blend)

## 包含什么

游戏直接读取 public/bakes29 下的三个文件和 public/manifest29.mjs。玩游戏不需要 Blender，也不必执行下列命令。独立的 .blend 是烘焙前的工作场景，保留接收面、遮挡面、线性底色、BakeUV 和中性天空。它用于查看或修改烘焙几何。游戏中的材质、树木和天气由 WebGL 实时绘制，最终光照图集单独随游戏提供。

同一张 4096 × 4096 图集供四处地标共用。数据来自发行版 world.bin 中的实际三角面，使用 15 个原始批次。脚本从多个角度计算可见面积，将空间优先分给步行高度的外立面和石雕。东门仅取中轴批次中靠近校门的一段，晋江楼包含相连裙房。玻璃、植被和大量不可见小面不参与接收。场景另有 93,957 个遮挡面，含中性地面。遮挡模型、底色和反射均有简化。

| 地标 | 接收三角面 | 独立 UV 区块 | 4K 有效像素 |
| --- | ---: | ---: | ---: |
| 图书馆 | 10,951 | 6,519 | 1,364,561 |
| 东门 | 17,639 | 12,281 | 1,266,301 |
| 晋江楼 | 12,438 | 6,924 | 1,243,872 |
| 日晷 | 7,292 | 4,007 | 585,492 |

相邻共面三角面可共享区块。29,731 个区块都有两道烘焙的有效像素，4K 有效像素共 4,460,226。每个区块单独填边与平滑，4K 留 4 像素，降至 2K 后留 2 像素。Alpha 存储 16 + 239 × 环境可见度，RGB 存储线性间接辐照度的平方根。上传时关闭翻转、色彩转换和预乘。着色器限制采样层级，避免混入相邻区块。日照和夜灯不写进图集。遮蔽在近景替换原有估算，天空间接光随昼夜和降雨衰减。74 至 143 米淡出，远处继续使用原版照明。

## 复现本机结果

在项目根目录的 PowerShell 中执行。使用 Blender 3.6.23、Python 3.12、NumPy、OpenCV、Pillow 和支持 C++17 的 g++。工作文件只写入 tools/bake29/work，最后一步打包会更新正式图集、UV 和清单，已有自定义光照时请先备份。输入模型有 SHA-256 约束，若改变顶点顺序，需重新核对批次和偏移，重新展开并烘焙。

```powershell
$blender = 'blender'  # 3.6.23，已加入 PATH
$work = 'tools/bake29/work'
python -B tools/bake29/layout.py
if ($LASTEXITCODE) { throw 'UV 生成失败' }
$common = @('--background', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1', '--python', 'tools/bake29/cycles.py', '--', '--input', "$work/campus.npz", '--device', 'CPU', '--threads', '11', '--size', '4096')
& $blender @common --pass ao --samples 256 --distance 5 --out "$work/ao4096.npy" --save "$work/Campus-29.blend"
if ($LASTEXITCODE) { throw '环境遮蔽烘焙失败' }
& $blender @common --pass indirect --samples 64 --out "$work/indirect4096.npy"
if ($LASTEXITCODE) { throw '间接光烘焙失败' }
python -B tools/bake29/pack.py
if ($LASTEXITCODE) { throw '图集打包失败' }
python -B tools/bake29/pack.py --verify
```

本机 CPU 两次运行分别约 326 秒、93 秒，不含布局、打包或进程启动。两个 4K 中间文件合计约 512 MiB。打包先在临时目录检查覆盖、UV、图片格式、哈希与模型版本，验证后逐个替换，清单最后写入。若中途断电，恢复后可重新运行打包并校验。

## 可选 GPU 路径

具备相应设备时，可将上方 CPU 改成 OPTIX 或 CUDA。脚本仅启用指定后端，未发现匹配设备会报错。当前版本只完成了 CPU 正式烘焙，未评估云端 GPU 的速度、成本或驱动兼容性。若以后将两道计算交给 GPU，计算所需输入仅为 cycles.py 与同一次布局生成的 campus.npz，取回两个 .npy 后与对应布局在本机打包。请勿混用其他版本的中间文件。

## 回归入口

```powershell
node --test test/lighting29.test.mjs
node checks/lighting29.mjs
node checks/batches29.mjs
node checks/compare33.mjs --verify
```

浏览器检查需要 Chrome 和 Playwright。完整重测用 node checks/compare33.mjs，要求旁边有原始 FZU-Online-V3.0 目录。只查看离线报告或执行 --verify 时不依赖旧项目。原始模型、几何和碰撞均保持原顺序，日志与 work 临时文件不进入分发包。
