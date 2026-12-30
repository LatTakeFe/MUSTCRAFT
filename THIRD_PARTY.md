[简体中文](README.md)　·　[English](README.en.md)

# 素材与署名 · Credits and usage

**MUSTCRAFT · LatTakeFe**

MUSTCRAFT 是以澳门科技大学为原型的非官方校园游戏。许可按内容分别适用，包括打包到 `MUSTCRAFT.html`、`campus.bin` 和 Blender 文件中的内容。

MUSTCRAFT is an independent game set on a reconstruction of the Macau University of Science and Technology campus. Each component keeps its own terms, including when bundled in `MUSTCRAFT.html`, `campus.bin` or a Blender file.

## 许可范围 · License scope

| 内容 · Content | 适用范围 · Terms |
| --- | --- |
| 原创程序代码 · Original software | [MIT](LICENSE) © 2026 LatTakeFe. 适用于下列原创程序和测试脚本。Applies to the original software and test scripts listed below. |
| 原创校园模型 · Original campus model | [CC BY-NC-SA 4.0](MODEL-LICENSE.md) © 2026 LatTakeFe. 适用于校园原创几何造型、场景编排及游戏中的对应模型。Covers original campus geometry and scene composition, including the matching geometry in the game. |
| 其他美术、标志、音效与图片 · Other artwork, marks, sounds and images | 两项许可均不授权单独复用这些内容。其他权利人或原始许可授予的权利照旧。Neither grant covers these materials. Existing rights and permissions from their respective sources remain in effect. |

以下原创代码适用 MIT，范围包括 v0.7.0 的对应源文件及其打包形式。程序可商用的许可不延伸到完整游戏及其素材。

MIT applies to the following original code, including the corresponding v0.7.0 sources and bundled code. The software license on its own does not authorize commercial use of the complete game or its assets.

- `src/*.js` · `src/*.css` · `src/game.html`
- `engine/*.js`，其中 `engine/three.min.js` 沿用上游的 [Three.js 许可](engine/THREE-LICENSE.txt) · Three.js keeps its own license.
- `build.py` · `bake-contacts.cjs` · `qa/` 下的 Python 和 Node.js 测试脚本 · Python and Node.js test scripts in `qa/`

以上两项授权不涵盖 `src/wordmark.svg`、`src/icons.svg`、封面插画、图片、音效和校徽。The grants exclude the wordmark, icons, cover illustration, images, audio and university marks. Map data, third-party textures and other external materials keep their own terms.

## 地图与地形 · Maps and terrain

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The campus plan uses OpenStreetMap data, including the [campus boundary](https://www.openstreetmap.org/relation/10737363).
- Early terrain work used [Terrarium elevation tiles](https://registry.opendata.aws/terrain-tiles/). See the [upstream data acknowledgements](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- 校园模型源自本项目的 MUST-Campus 建模工程。建筑高度、室外台阶与铺装结合校园图和多年份实景资料校正。照片和视频原件未随仓库分发。
- The playable model builds on the MUST-Campus project. Heights, steps and paving were adjusted using campus plans and imagery from multiple years. The reference photos and videos are excluded.

## 校徽与标题插画 · University marks and title illustration

校徽及学校标识归原权利人所有。封面与 R 座大堂使用的校徽源自[招生资料首页](https://portal.dsedj.gov.mo/webdsejspace/site/ees/uploads/U08_guide.pdf#page=1)。校名墙另参考[校徽图样](https://www.must.edu.mo/images/logo_new.png)与[典礼资料](https://www.must.edu.mo/images/Opening_2024/2024-opening-speeches-01.pdf#page=1)。标题插画由 OpenAI ImageGen 参考校园画面生成。其余场景图来自游戏实时渲染。

University marks belong to their respective rights holders. The title screen and Block R lobby use the emblem from the [admissions guide](https://portal.dsedj.gov.mo/webdsejspace/site/ees/uploads/U08_guide.pdf#page=1). OpenAI ImageGen produced the title illustration from campus references. The 3D screenshots are real-time game captures. This project makes no claim of university endorsement or permission for third-party reuse of the marks.

## 环境声与脚步 · Ambience and footsteps

树叶与鸟鸣、夜虫、水声和鞋底拟音由 OpenAI Sound 为本项目生成。游戏通过 Web Audio 控制声音的时机、距离、方向和地面材质变化。[运行音频](assets/audio/)随游戏一起打包。

OpenAI Sound generated the leaves and birds, night insects, pond ambience and shoe sounds for MUSTCRAFT. The game uses Web Audio for timing, distance, direction and variations across surfaces. The [audio files](assets/audio/) are bundled into the game.

## 三维渲染 · Rendering

[Three.js](https://threejs.org/) is bundled locally. The [MIT license and copyright notice](engine/THREE-LICENSE.txt) are included in the standalone HTML.

## 材质、天空与植物 · Textures, skies and foliage

以下 [Poly Haven 素材](https://polyhaven.com/license)使用 CC0。游戏对贴图做了缩放、打包和图集处理。下列许可仅对应这些素材。

The following [Poly Haven assets](https://polyhaven.com/license) are offered under CC0. The game resizes and packs these textures into runtime atlases.

**建筑与地面 · Surfaces**

[asphalt track](https://polyhaven.com/a/asphalt_track) · [brick pavement 03](https://polyhaven.com/a/brick_pavement_03) · [clean asphalt](https://polyhaven.com/a/clean_asphalt) · [concrete pavement 03](https://polyhaven.com/a/concrete_pavement_03) · [concrete pavers](https://polyhaven.com/a/concrete_pavers) · [concrete tile facade](https://polyhaven.com/a/concrete_tile_facade) · [concrete wall 004](https://polyhaven.com/a/concrete_wall_004) · [granite tile 02](https://polyhaven.com/a/granite_tile_02) · [granite wall](https://polyhaven.com/a/granite_wall) · [grass ground](https://polyhaven.com/a/grass_ground) · [japanese camphor bark](https://polyhaven.com/a/japanese_camphor_bark) · [palm bark](https://polyhaven.com/a/palm_bark) · [rectangular facade tiles 02](https://polyhaven.com/a/rectangular_facade_tiles_02)

**天空 · Skies**

[kloofendal 48d partly cloudy puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) · [kloppenheim 06 puresky](https://polyhaven.com/a/kloppenheim_06_puresky)

**植物 · Plants**

[island tree 01](https://polyhaven.com/a/island_tree_01) · [pachira aquatica 01](https://polyhaven.com/a/pachira_aquatica_01)
