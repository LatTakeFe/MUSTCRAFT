[简体中文](README.md)　·　[English](README.en.md)　·　[第三方素材 · Third-party materials](THIRD_PARTY.md)

# MUSTCRAFT 校园模型 · Campus model

**© 2026 LatTakeFe**　·　[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)　·　[下载模型 · Download the model](https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend)　·　[SHA-256](https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend.sha256)

## 授权与署名

LatTakeFe 将 MUSTCRAFT 原创校园模型中有权授权的几何造型和场景编排，以[知识共享署名－非商业性使用－相同方式共享 4.0 国际许可协议](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)授权。范围包括 `MUSTCRAFT-v0.7.0.blend` 以及 `assets/campus.bin` 和单文件游戏中对应的原创模型部分。

- 可为非商业目的复制、分享和改编。分享时请保留署名、作品来源、许可链接和原有声明，标明改动并保留先前的修改说明。
- 分享改编作品时，按协议的相同方式共享条款授权。商业使用需另获相应许可。完整条款以[许可法律文本](licenses/CC-BY-NC-SA-4.0.txt)为准。
- 模型中包含的校徽、标志、OpenStreetMap 数据、地形来源和第三方贴图各自保留原有权利与许可。此授权也不涵盖其他美术、音效或照片。请参阅[来源说明](THIRD_PARTY.md)。原创程序代码另用 [MIT](LICENSE)。

**署名示例**　将最后一句改为实际修改内容，原样分享时可省略该句。

> [MUSTCRAFT 校园模型 v0.7.0](https://github.com/LatTakeFe/MUSTCRAFT/releases/tag/v0.7.0) © 2026 LatTakeFe，采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。本次调整了 J 座入口的栏杆。

## 打开与协作

用 Blender 4.5 LTS 打开文件。42 张图像均已内嵌，解包时会使用工程旁的 `textures/` 目录。场景 00 为全校园，01、02、03 分别是 P 座、J 座、R 座。场景共用部分模型数据，建议另存一份再修改。校园学生的行走由游戏代码驱动。

如果要修正某一处建筑，请记录场景、对象名和地点，附上从相同视角截取的修改前后画面，在 [Issues](https://github.com/LatTakeFe/MUSTCRAFT/issues) 中说明。游戏使用预生成的模型、碰撞和导航数据。直接保存 `.blend` 不会把改动同步到游戏。

## License and attribution

LatTakeFe licenses the original campus geometry and scene composition in MUSTCRAFT under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-nc-sa/4.0/), to the extent LatTakeFe holds the relevant rights. This covers the original model in `MUSTCRAFT-v0.7.0.blend` and its corresponding geometry in `assets/campus.bin` and the standalone game.

- You may copy, share and adapt the licensed model for noncommercial purposes. When sharing, retain the credit, source, license link and existing notices, indicate changes and keep earlier modification notices.
- Share adaptations under the ShareAlike terms. Commercial use requires separate permission. The [legal code](licenses/CC-BY-NC-SA-4.0.txt) governs.
- Emblems, marks, OpenStreetMap data, source terrain data and third-party textures retain their own terms. Other artwork, sounds and photographs are outside this grant. See [credits](THIRD_PARTY.md). Original software has a separate [MIT License](LICENSE).

**Example credit**　Replace the last sentence with your changes, or omit it for an unchanged copy.

> [MUSTCRAFT campus model v0.7.0](https://github.com/LatTakeFe/MUSTCRAFT/releases/tag/v0.7.0) © 2026 LatTakeFe, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). I adjusted the railing at the Block J entrance.

## Opening the file and suggesting changes

Open the file in Blender 4.5 LTS. All 42 images are packed, with relative paths under `textures/`. Scene 00 covers the full campus. Scenes 01, 02 and 03 focus on Blocks P, J and R. Some data is shared between scenes, so save a copy before editing. The game handles student movement at runtime.

To suggest a correction, [open an issue](https://github.com/LatTakeFe/MUSTCRAFT/issues) with the scene, object name, location and matching before and after views. The game uses prebuilt geometry, collision surfaces and navigation data. Saving a `.blend` file does not automatically update them.
