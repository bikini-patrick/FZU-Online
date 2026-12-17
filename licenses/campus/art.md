# 校园图像与测试材料

## 游戏大厅

public/assets/campus.png 使用 ChatGPT 图像工具，参考项目自己的 View_Avenue.jpg 渲染。原图保留 C2PA 记录，含 ChatGPT 和 gpt-image 标记。署名页明示生成来源。文件标记不能识别使用者的账号合同或证明排他著作权。此前做过局部签名检查，未验证完整信任链、撤销和可信时间。作者确认外部资料仅作参考。

[个人条款](https://openai.com/policies/terms-of-use/)与[组织协议第 4 节](https://openai.com/policies/services-agreement/)分别涉及用户或客户的输出权益，均须有使用输入的权利。项目维护者已确认生成权限、输入范围以及按项目许可使用该插画的权限。未来通过相关网络平台发布生成内容时，按[生成合成内容标识办法第十条](https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm)处理声明及平台标识。

## 明信片与旧画面

四张游戏明信片的原始渲染文件与本地 V4 清单逐一比对。用 FFmpeg 的 Lanczos 缩放至 512 × 288、MJPEG 质量参数 3 复算，四个输出逐字节相同，详见[源文件和结果摘要](postcards.json)。V4 的 MANIFEST.sha256 自身摘要为 `f375164044ff514b7389f24eea8462249d181c4aebe35729faccb505b8f29677`。

| 输出 | 画面包含的历史元素 |
| --- | --- |
| avenue.jpg | 林荫道及图书馆远景的牌匾 |
| gate.jpg | 东门校名石与两侧题字 |
| library.jpg | 图书馆牌匾 |
| jinjiang.jpg | 晋江楼裙房题字 |

四张均为历史场景渲染，未直接分发外部参考照片。来源一致不代表画面内题字取得授权。完整源码包另附 docs/演示图索引.json 和 docs/演示图复核.md。tools/bake24/preview 内另有 10 张历史前后对照图，均未读出 EXIF，按文件名覆盖食堂、东门、图书馆昼夜与晋江楼，每处两张，来自拍摄角度相近的旧场景，不计入 338 张测试画面。
