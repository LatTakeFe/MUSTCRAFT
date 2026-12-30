<p align="center">
  <strong>English</strong>　·　<a href="README.md">简体中文</a>
</p>

<h1 align="center"><img src="src/wordmark.svg" width="380" alt="MUSTCRAFT"></h1>
<p align="center"><strong>Explore the campus of Macau University of Science and Technology</strong><br>by <strong>LatTakeFe</strong>　·　v0.6.0　·　Unofficial fan project</p>

[![An in-game aerial view of the running track, stands and campus buildings](docs/screenshots/campus.jpg)](docs/screenshots/campus.jpg)

Start in Library Square, follow the wooden deck past the koi pond and look for the red side door. From the terrace, pick out the grandstand across the field. Then head over to Block I and see if you can spot where you were standing.

MUSTCRAFT is a single-player 3D browser game. Explore on foot, change your outfit, jump onto low walls and take photos. Follow walking routes or fast travel to **117 destinations** and collect **11 photo stamps** along the way.

**[Browse 18 screenshots](docs/GALLERY.md)**　·　[Title screen](docs/screenshots/title.jpg)　·　[Campus map](docs/screenshots/campus-map.jpg)　·　[Credits](THIRD_PARTY.md)

## Play

**Have `MUSTCRAFT.html`?** Open it in a desktop browser that supports WebGL 2 and select **开始游戏** (Start game). The entire game fits in a single file of about 72 MiB. Save it locally to play offline. Chrome with hardware acceleration enabled is recommended.

**Have the source?** From the repository root, run this command with Python 3.9 or later.

~~~sh
python3 build.py
~~~

Open the generated `MUSTCRAFT.html` file. The in-game interface is in Simplified Chinese. On a phone, turn the screen sideways, move with the left stick and swipe on the right to look around.

## Your first lap

| Library Square in first person | Run towards the Long March 5 replica |
| --- | --- |
| [![First-person view with the mini-map](docs/screenshots/first-person.jpg)](docs/screenshots/first-person.jpg) | [![A third-person view of the player running towards the rocket](docs/screenshots/run.jpg)](docs/screenshots/run.jpg) |

1. **Take your first photo.** Face the university crest and press `P`. When **可打卡** appears, press Space to take the shot. Press `J` to see your stamps and photo album.
2. **Find the koi pond.** Press `M` and paste `锦鲤池木平台` into the search box. Choose **导航** (directions) or **传送** (fast travel). Press `E` by the red side door to reach the outdoor reading terrace.
3. **Look back across the track.** Search for `看台上层` or climb the south stairs at Block I. For a wider view, open the map and choose **鸟瞰校园** (aerial view). Double-click a walkable spot to land.

| Koi by the wooden deck | The gym from the Block J stands |
| --- | --- |
| [![Koi swimming under reflections on the pond](docs/screenshots/koi.jpg)](docs/screenshots/koi.jpg) | [![The court and hoops seen from the stands](docs/screenshots/gym.jpg)](docs/screenshots/gym.jpg) |

**Where can I go inside?** Walk into the Block R lobby, Block J gym and Block P upstairs table tennis area. At Block N you can visit the square, pond and outdoor terrace. The library interior is closed. Some heights, planting and connecting passages are estimates based on imagery from different years.

## Stay for sunset

| 08:25 · Morning | 19:18 · After dark |
| --- | --- |
| [![Library Square in morning light](docs/screenshots/morning.jpg)](docs/screenshots/morning.jpg) | [![The same view with the lights on](docs/screenshots/night.jpg)](docs/screenshots/night.jpg) |

Press `T`, select **黄昏** (dusk) and set the clock to **快速** (fast). It takes about 13 seconds to go from 18:15 to 19:05. Watch the lights above the university crest come on as the sky fades.

A standard day lasts 24 minutes. You can also freeze time, choose clear or overcast skies, or select **澳门** to follow the local time in Macau. The game uses a simulated solar path and player-selected weather.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` · `Shift` · `Space` | Move, hold to run, jump. Try landing on a low railing or planter |
| Drag · Click · `Esc` | Look around, lock the pointer, release it or open the menu |
| `M` · `E` · `R` | Map, interact, return to the starting point |
| `V` · `C` | Switch between first and third person, customize your character |
| `P` · `Space` · `J` | Open the camera, take a photo, view your journal and album |
| `T` · `H` · `F` | Time and weather, hide the interface, toggle fullscreen |

**Keep your photos.** The browser saves photos, stamps and preferences locally. Changing browsers, moving the game file or clearing site data can make progress inaccessible. Download any favorites as JPEGs from the album.

## Build and test

`src/` contains the interface, character and gameplay. `engine/` handles WebGL rendering and collisions. `assets/` contains the compiled campus, textures and navigation data. These assets are ready to use. Building requires no Blender installation, fieldwork archive or npm install.

~~~sh
# With Node.js 18+ installed, test movement, stairs, doors and roads before building
python3 build.py --check

# Build a static site entry point in a separate folder
python3 build.py -o dist/index.html
~~~

**v0.6.0** adds a continuous day and night cycle, Macau time and in-game timestamps for photos. This version also updates the planting around Block N, pond reflections and the road between Blocks F and O.

Created by **LatTakeFe**. This independent project is not affiliated with or endorsed by Macau University of Science and Technology. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). [Third-party materials and usage notes](THIRD_PARTY.md)
