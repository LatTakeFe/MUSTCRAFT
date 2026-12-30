<p align="center">
  <a href="README.en.md">English</a>　·　<strong>简体中文</strong>
</p>

<h1 align="center"><img src="src/wordmark.svg" width="380" alt="MUSTCRAFT"></h1>
<p align="center"><strong>澳门科技大学校园探索游戏</strong><br>by <strong>LatTakeFe</strong>　·　v0.7.0　·　非官方作品</p>

<p align="center">
  <strong><a href="https://mustcraft.vercel.app/">🎮 在线试玩</a></strong>　·　<a href="https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT.html">下载离线版</a>　·　<a href="https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend">下载 Blender 模型</a>
</p>

[![游戏内鸟瞰校园，田径场位于教学楼、看台和体育馆之间](docs/screenshots/campus.jpg)](docs/screenshots/campus.jpg)

从 N 座图书馆广场出发，沿着锦鲤池的木平台走到红色侧门。上露台看一眼操场，再去 I 座看台，从跑道对面找找刚才站过的地方。

MUSTCRAFT 是一款单人 3D 浏览器游戏。你可以自由走动、跑跳、换装、拍照，在 **117 个地图落点**之间导航或传送，沿途收集 **11 枚摄影印记**。

[版本说明与校验文件](https://github.com/LatTakeFe/MUSTCRAFT/releases/tag/v0.7.0)　·　[24 张实机图](docs/GALLERY.md)　·　[校园地图](docs/screenshots/campus-map.jpg)　·　[素材与署名](THIRD_PARTY.md)

## 开始游戏

下载 **`MUSTCRAFT.html`**，用支持 WebGL 2 的桌面浏览器打开，点「开始游戏」。这个 73.1 MiB 的文件包含整座校园和音效，保存到本地后可以离线玩。推荐开启 Chrome 的硬件加速。升级前可先导出喜欢的照片，继续用原浏览器从原路径打开新版，有助于保留本机进度。

如果你拿到的是**源码**，在仓库根目录执行以下命令。构建只需要 Python 3.9 或更高版本。

~~~sh
python3 build.py
~~~

打开新生成的 `MUSTCRAFT.html`。游戏界面为简体中文，手机请横屏，左侧摇杆移动，右侧滑动转向。

## v0.7.0 · 在校园里遇见同学

| 按 C 试试八套搭配 | 在 P 座商店门前自拍 |
| --- | --- |
| [![角色搭配、发型和服装](docs/screenshots/presets.jpg)](docs/screenshots/presets.jpg) | [![自拍时同学从身后走过](docs/screenshots/selfie.jpg)](docs/screenshots/selfie.jpg) |

- **换装和拍照**　从八套搭配开始，调整五官、发型、衣服和配饰等 17 类选项。校园里的 149 名同学会在各自附近走动、停留和让路。取景、自拍时他们照常行走。想拍空景，可在游戏设置中关闭「显示校园学生」。
- **按路线看距离**　按 `M` 展开数字标记，按六类地点筛选，或查看 J、N、P、R 座的分层图。列表显示实际步行路线长度，从出生点走到 I 座看台上层约 324 米。跨楼导航会一直指向所选目的地。
- **沿途听一听**　树下有风声和鸟鸣，池边有水声，入夜后能听到虫鸣。脚步声随六种地面变化。经过 [P、J 座路口](docs/screenshots/crossing.jpg) 时，也可以看看修整后的斑马线、黄框和转弯支路。

## 第一圈怎么走

| 从广场看校名墙 | 朝长征五号跑去 |
| --- | --- |
| [![第一人称视角和小地图](docs/screenshots/first-person.jpg)](docs/screenshots/first-person.jpg) | [![背着黄书包跑向火箭的第三人称角色](docs/screenshots/run.jpg)](docs/screenshots/run.jpg) |

1. **先拍一张到校照。** 面对校名墙按 `P`。出现「可打卡」后按空格拍照，按 `J` 查看印记和相册。
2. **去找锦鲤。** 按 `M` 搜索「锦鲤池木平台」，选择「导航」或「传送」。站在红色侧门旁按 `E`，能到校名墙后面的室外阅览露台。
3. **换个角度看跑道。** 搜索「看台上层」，或从 I 座南端楼梯走上去。想看全校，打开地图选择「鸟瞰校园」，双击可通行的地面落地。

| 木平台边的锦鲤 | J 座体育馆看台 |
| --- | --- |
| [![木平台、水面倒影和锦鲤](docs/screenshots/koi.jpg)](docs/screenshots/koi.jpg) | [![从 J 座看台看球场与篮架](docs/screenshots/gym.jpg)](docs/screenshots/gym.jpg) |

**可以进哪些楼？** R 座大堂、J 座体育馆、P 座二楼乒乓球平台都有步行入口。N 座开放广场、池畔和室外露台，图书馆室内关闭。部分楼高、种植位置和连接通道依据影像估算，现场可能已经变化。

## 留在广场等一场日落

| 08:25　晨光 | 19:18　亮灯后 |
| --- | --- |
| [![清晨的校名墙](docs/screenshots/morning.jpg)](docs/screenshots/morning.jpg) | [![同一位置的校名墙夜景](docs/screenshots/night.jpg)](docs/screenshots/night.jpg) |

按 `T` 选「黄昏」，把时间流速设成「快速」。从 18:15 到 19:05 只需约 13 秒。太阳落下后，校名墙上方的灯会逐渐亮起来。

标准流速下一天为 24 分钟。你也可以固定时刻、切换晴天和阴天，或选择「澳门」跟随当地时间。日照采用模拟轨迹，天气由玩家选择。

## 常用操作

| 按键 | 操作 |
| --- | --- |
| `W A S D` · `Shift` · `空格` | 走动、按住跑步、跳跃。矮栏杆和部分花坛可以跳上去 |
| 鼠标拖动 · 单击 · `Esc` | 转向、锁定鼠标、释放鼠标或打开菜单 |
| `M` · `E` · `R` | 校园地图、附近互动、回到出生点 |
| `V` · `C` | 切换第一或第三人称、调整角色外观 |
| `P` · `空格` · `J` | 打开相机、按快门、查看探索手册和相册 |
| `T` · `H` · `F` | 时间与天气、隐藏界面、全屏 |

**留住照片。** 浏览器在本机保存照片、印记和设置。换浏览器、移动游戏文件或清理站点数据后，原记录可能无法读取。喜欢的照片可以在相册中下载为 JPEG。

## 编辑校园模型

下载 [MUSTCRAFT-v0.7.0.blend](https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend)（164.7 MiB），用 Blender 4.5 LTS 打开。42 张贴图已内嵌。顶栏的场景菜单可以切换全校园、P 座二楼、J 座体育馆和 R 座大堂。[文件校验](https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend.sha256) · [编辑与署名指南](MODEL-LICENSE.md)

改完模型后，欢迎在 [Issues](https://github.com/LatTakeFe/MUSTCRAFT/issues) 附上地点、修改说明和同角度前后截图。游戏读取预先生成的校园数据，直接保存 Blender 文件不会更新游戏、碰撞或导航。

## 使用许可

- **原创程序代码**采用 [MIT](LICENSE)，允许商用。分发代码副本或实质性部分时，请保留版权与许可声明。
- **原创校园模型**采用 [CC BY-NC-SA 4.0](MODEL-LICENSE.md)。可以非商业使用和改编。分享时请署名 **LatTakeFe**、链接许可并说明改动，分享改编作品须沿用相同许可。
- 完整游戏包含多种素材。校徽、第三方内容、其他美术与音效的权利范围见[素材与署名](THIRD_PARTY.md)。

## 开发与检查

`src/` 包含界面、人物与玩法，`engine/` 负责 WebGL 渲染与碰撞，`assets/` 提供打包后的校园场景、贴图、音效和导航数据。构建使用这些现成资源，无需 Blender、原始采集资料或 npm 安装。

~~~sh
# 额外安装 Node.js 18+ 后，检查脚本、跳跃、楼梯、门口与车道，并生成游戏
python3 build.py --check
node qa/itineraries.cjs

# 将静态站点入口写进独立目录
python3 build.py -o dist/index.html
~~~

安装 Python Playwright 和 Chrome 或 Playwright Chromium 后，可用 `python3 qa/playtest.py` 在离线浏览器中检查单文件游戏，用 `python3 qa/walking_distances.py --fallback` 核对导航距离及备用计算方式。

由 **LatTakeFe** 独立制作，与澳门科技大学无官方隶属或背书关系。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL）。[第三方素材及使用说明](THIRD_PARTY.md)
