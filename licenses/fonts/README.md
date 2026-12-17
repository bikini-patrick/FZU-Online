# Qishan Sign Forms · 可独立调用的字形数据

只适用于授权复核版中由 `tools/rights33/glyphs.py` 新生成的 8 个文件中的字形。它们采用 [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/) 条款。原版、已烘焙的模型、既有照片与代码不据此获得许可。CJK 原字体不随包分发。

- 楷书来源为 LXGW WenKai Regular 1.530。[版权声明和许可全文](lxgw-OFL.txt) 同时保留 Klee 作者声明与保留名称要求。
- 黑体来源为 Noto Sans SC Medium 2.004。© 2014-2021 Adobe (http://www.adobe.com/). [许可全文](notofonts-OFL.txt)。
- 处理包括栅格化、轮廓提取、近似、膨胀、三角剖分、排版、日晷镂刻及整数量化。新字形集采用独立名称，保留原始作者信息。不得将该集单独出售。再分发须保留上述声明和许可，修改版遵守保留字体名称限制。
- 范围为 `model/data` 内的 letters.json.gz、fascia.gz、dial.gz、gate.json.gz，baseline.gz、campus.json.gz、quads.gz 中的 inscription，及 `public/lettering23.mjs` 中的 paths。空间数据、脚本和着色器分别适用自身条款。
- [固定来源与 SHA-256](sources.json) 记录字体文件和许可原文。将来源文件按 name 存入 tools/local33/work/fonts，或分别设置 FZU_FONT_KAI 和 FZU_FONT_HEI。复核版可执行 `python -B tools/rights33/glyphs.py` 在临时目录逐项重建核对。使用 CPython 3.12、Pillow 13.0.0 和 model/requirements.txt 对应环境，压缩器与几何库版本不同可能影响字节。
