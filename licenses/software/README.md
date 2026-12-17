# V3.3 软件许可核对

2026-12-17 核对的是本机原版。复核包如有替换或裁减，以包内文件清单为准。[核验记录](evidence.json)保留原版摘要、固定来源和许可文本摘要。本页不代替项目作者授权。

## 可按 MIT 条款分发的范围

对照 `package-lock.json` 的 SHA-512 完整性值核验 npm 发布包，再逐一比较文件名及内容。原版两个目录的 49 个文件全部匹配。**二维码 npm 包的三个附加文件另有许可，见下文。** 分发下列代码时请保留原版权、许可和免责条款，单独提供浏览器模块时也应附上相应声明。

| 范围 | 证据与需保留的声明 |
| --- | --- |
| `node_modules/ws` 8.23.3，19 个文件 | [ws MIT](ws-MIT.txt) 与包内 LICENSE 一致。[队列实现](https://github.com/websockets/ws/blob/1b7552b5371ba42b5f7dd499f00ff527185bc2be/lib/limiter.js)注明改自 async-limiter，[后者源自 queue](https://github.com/STRML/async-limiter/blob/f3bb66f26e69a5747a6483e32c775a02632020ee/readme.md)。另保留 [Samuel Reed](async-limiter-MIT.txt) 与 [Jesse Tane](queue-MIT.txt) 的 MIT 声明。两份参考许可取自 1.0.1 和 4.4.0，实际移植版本未标明。 |
| `ws/lib/validation.js` 的 UTF-8 检查 | 移植自 Markus Kuhn 的 [utf8_check.c](https://www.cl.cam.ac.uk/~mgk25/ucs/utf8_check.c)（2005-03-30）。[作者的短代码许可](https://www.cl.cam.ac.uk/~mgk25/short-license.html)允许选择 MIT，沿用 [ws 的 MIT 条款](ws-MIT.txt)，保留源文件中的作者和出处。 |
| 原版 `public/qr.mjs` | 与 qrcode-generator 2.0.4 的 `dist/qrcode.mjs` 逐字节相同。保留 [Kazuhiko Arase 的 MIT 许可](qrcode-generator-MIT.txt)、2009 年版权和 DENSO WAVE 商标说明。此模块不含下述 `toUTF8Array`。 |

## 仅出现在原版二维码 npm 包中的例外

原版 `node_modules/qrcode-generator` 共 30 个文件。下列三个文件的 `toUTF8Array` 源自 [Joni 的 Stack Overflow 答案](https://stackoverflow.com/a/18729931)（2013 年，[Damian 于 2015 年编辑](https://stackoverflow.com/posts/18729931/revisions)）。[平台许可说明](https://stackoverflow.com/help/licensing)及[该答案的 API 元数据](https://api.stackexchange.com/2.3/answers/18729931?site=stackoverflow&filter=withbody)均指向 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/legalcode.en)。

- `dist/qrcode.js` 和 `dist/qrcode_UTF8.mjs` 的函数去除空白后与答案一致。
- `experiment/vt/src/main/qrcode_UTF8.ts` 另加了参数类型标注。

仅使用浏览器模块即可避免分发这三个文件。若重新打包完整 npm 目录，需保留各文件原有版权及 MIT 声明，同时对上述片段和改编落实署名、来源、修改说明和相同方式共享要求，复核适用范围。可选 SJIS 编码表另行核过，按[上游生成方法](https://github.com/kazuhikoarase/qrcode-generator/blob/83b7e8fe3fddd3b0368dbafd6ce56995bd25e3c8/js/misc/src/GenSJISSupport.java)重建的 7,070 条映射与三个 SJIS 模块的内嵌表相同。

未发现随包安装的 `bufferutil`、`utf-8-validate` 或二维码实验工程锁文件中列出的开发依赖。后续增删依赖或修改模块需按实际版本复核。

## 原版着色器和色彩表

- `public/landscape.mjs` 的 `hash2`、`public/indoors.mjs` 的 `noise` 和 `public/sky.mjs` 的 `random3` 与 David Hoskins 的 [Hash without Sine](https://www.shadertoy.com/view/4djSRW) 写法近似。原页未能读取，参照[公开移植版署名](https://gist.github.com/davidar/5f9677a0ccfbd63d7a8657ad9af3a856/f3619046080c1f8ff07c54f6658ed215ef5f9638)附上[预防性 MIT 声明](hash-without-sine-MIT.txt)。保留这些实现时请作者确认实际来源。`public/finish.mjs` 使用 FXAA 和高斯模糊，未注明移植来源，若复制了特定实现也须核对。
- 原版 `public/assets/agx.bin` **未确认可对外再分发**。隔离运行 `tools/agx23.py`，用 bpy 4.5.9、OpenColorIO 2.4.1 和 NumPy 1.26.4 将 Linear Rec.709 转换至 AgX Base sRGB。33³ 个 RGB8 样本共 107,811 字节，与原版完全相同。只有相同摘要的原表适用这项结论。
- [Blender 4.5.9 的配置](https://github.com/blender/blender/blob/v4.5.9/release/datafiles/colormanagement/config.ocio)及处理器实际读取的 `AgX_Base_sRGB.cube`、`xyz_E_to_D65.spimtx` 与本机输入仅换行符不同。后两者也与 [EaryChow/AgX](https://github.com/EaryChow/AgX/tree/74852bd3ca64e6592c2f6315fda4bcb1f8821ac2/luts) 对应文件一致。感谢 [Troy Sobotka](https://github.com/sobotka/AgX)、Zijun Eary Zhou、Mark Faderbauer、Sakari Kapanen 及[更新 57³ 查找表的 Nathan Vegdahl](https://github.com/blender/blender/commit/e26d28752026ebe202163fff2a076f88890f270c)。
- 随附 [Blender 历史配置的 BSD 三条款](blender-ocio-BSD-3-Clause.txt)，见[配置许可引入记录](https://github.com/blender/blender/commit/3237ae2855b6dbfad8ba9e86e6e7add0942403d7)。[4.5.9 第三方许可清单](https://github.com/blender/blender/blob/v4.5.9/release/license/license.md)列出 OpenColorIO 库。[AgX 维护者鼓励其他项目使用，未指定许可](https://github.com/EaryChow/AgX/issues/9)。这些材料不足以明确覆盖原表的改编及再分发。对外提供原表前需补齐依据，或使用独立实现。

## 构建工具与作者代码

Node.js、OpenSSL、浏览器、Playwright、Python 环境、Blender、OpenColorIO 和编译器由本机提供。两个 npm 包之外，未见捆绑这些工具的可执行文件。程序输出仍需单独核对其素材。静态检查 8 个 Blender 场景的 DNA 数据块，仅发现一份 13 行模型说明，未见内嵌文本脚本、脚本驱动或外链库。

源码中有 12 个脚本直接导入 `bpy` 或 `mathutils`，清单见核验记录中的 `directBlenderAPIImports`。依据 [Blender 的 Python 脚本与作品许可说明](https://www.blender.org/about/license/)，公开脚本前应由权利人确认使用 GPL 兼容条款。该项与游戏代码、模型、美术和第三方素材的授权分别核对。
