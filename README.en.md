<p align="center">
  <strong>English</strong>　·　<a href="README.md">简体中文</a>
</p>

<h1 align="center"><img src="src/wordmark.svg" width="380" alt="MUSTCRAFT"></h1>
<p align="center"><strong>Explore the campus of Macau University of Science and Technology</strong><br>by <strong>LatTakeFe</strong>　·　v0.7.0　·　Unofficial fan project</p>

<p align="center">
  <strong><a href="https://mustcraft.vercel.app/">🎮 Play online</a></strong>　·　<a href="https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT.html">Download for offline play</a>　·　<a href="https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend">Download Blender model</a>
</p>

[![An in-game aerial view of the running track, stands and campus buildings](docs/screenshots/campus.jpg)](docs/screenshots/campus.jpg)

Start in Library Square, follow the wooden deck past the koi pond and look for the red side door. From the terrace, pick out the grandstand across the field. Then head over to Block I and see if you can spot where you were standing.

MUSTCRAFT is a single-player 3D browser game. Explore on foot, change your outfit, jump onto low walls and take photos. Follow walking routes or fast travel to **117 destinations** and collect **11 photo stamps** along the way.

[Release notes and checksum](https://github.com/LatTakeFe/MUSTCRAFT/releases/tag/v0.7.0)　·　[24 screenshots](docs/GALLERY.md)　·　[Campus map](docs/screenshots/campus-map.jpg)　·　[Credits](THIRD_PARTY.md)

## Play

Download **`MUSTCRAFT.html`**, open it in a desktop browser that supports WebGL 2 and select **开始游戏** (Start game). The 73.1 MiB file includes the entire campus and its sounds. Save it locally to play offline. We recommend Chrome with hardware acceleration enabled. When upgrading, export your favorite photos first. Using the same browser and file path helps preserve local progress.

**Have the source?** From the repository root, run this command with Python 3.9 or later.

~~~sh
python3 build.py
~~~

Open the generated `MUSTCRAFT.html` file. The in-game interface is in Simplified Chinese. On a phone, turn the screen sideways, move with the left stick and swipe on the right to look around.

## v0.7.0 · Meet your classmates

| Press C to try eight looks | Take a selfie outside Block P |
| --- | --- |
| [![Outfits and hairstyles](docs/screenshots/presets.jpg)](docs/screenshots/presets.jpg) | [![Students walking past during a selfie](docs/screenshots/selfie.jpg)](docs/screenshots/selfie.jpg) |

- **Make the character your own.** Start with one of eight looks and customize 17 categories, including facial features, hair, clothes and accessories. The 149 students around campus walk, pause and give way. They keep moving while you frame a shot. Turn off **显示校园学生** in settings for a clear view.
- **Plan your walk.** Press `M` to expand numbered markers, filter by six categories or explore floor plans for Blocks J, N, P and R. Distances follow the walking route. The upper stands in Block I are about 324 m from the starting point. Directions stay active through intermediate doors.
- **Listen along the way.** Hear leaves rustle, birds call, water ripple and crickets chirp at night. Footsteps change across six surfaces. Look for the updated crossings, box markings and turning lane at the [Block P and J junction](docs/screenshots/crossing.jpg).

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

## Edit the campus

Open [MUSTCRAFT-v0.7.0.blend](https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend) (164.7 MiB) in Blender 4.5 LTS. All 42 images are packed. The scene menu switches between the campus, the upper floor of Block P, the Block J gym and the Block R lobby. [Checksum](https://github.com/LatTakeFe/MUSTCRAFT/releases/download/v0.7.0/MUSTCRAFT-v0.7.0.blend.sha256) · [Editing and attribution guide](MODEL-LICENSE.md)

To propose a change, open an [issue](https://github.com/LatTakeFe/MUSTCRAFT/issues) with the location, a short description and matching before and after views. The game loads prebuilt campus data. Saving the Blender file will not update the game, collision surfaces or navigation.

## Licenses

- **Original software** uses the [MIT License](LICENSE), which allows commercial use. Include the copyright and permission notices in copies or substantial portions of the software.
- **The original campus model** uses [CC BY-NC-SA 4.0](MODEL-LICENSE.md). You may use and adapt it for noncommercial purposes. When sharing, credit **LatTakeFe**, link to the license and indicate changes. Share adaptations under the same license.
- The game bundles several kinds of content. See [credits and usage](THIRD_PARTY.md) for university marks, third-party materials, other artwork and audio.

## Build and test

`src/` contains the interface, character and gameplay. `engine/` handles WebGL rendering and collisions. `assets/` contains the compiled campus, textures, sounds and navigation data. These assets are ready to use. Building requires no Blender installation, fieldwork archive or npm install.

~~~sh
# With Node.js 18+ installed, test movement, stairs, doors and roads before building
python3 build.py --check
node qa/itineraries.cjs

# Build a static site entry point in a separate folder
python3 build.py -o dist/index.html
~~~

With Python Playwright and Chrome or Playwright Chromium installed, run `python3 qa/playtest.py` for an offline browser test. Run `python3 qa/walking_distances.py --fallback` to check route lengths and the fallback calculation.

Created by **LatTakeFe**. This independent project is not affiliated with or endorsed by Macau University of Science and Technology. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). [Third-party materials and usage notes](THIRD_PARTY.md)
