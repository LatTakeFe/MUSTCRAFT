"""Build MUSTCRAFT, a portable file://-safe single player game. Python 3.9+."""
from pathlib import Path
import argparse,base64,hashlib,json,re,shutil,subprocess,sys
root=Path(__file__).resolve().parent
def read(p):return (root/p).read_text(encoding='utf-8')
def encode(p):return base64.b64encode((root/p).read_bytes()).decode('ascii')
def bundle(names):
 return '\n;\n'.join(read(p) for p in names)
def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('-o','--output',type=Path,default=root/'MUSTCRAFT.html')
 ap.add_argument('--check',action='store_true')
 args=ap.parse_args()
 js=['src/core.js','src/soundscape.js','src/time.js','src/avatar.js','src/levels.js','src/map.js','src/player.js','src/camera.js','src/life.js','src/interface.js','src/input.js','src/main.js']
 engine=['engine/walkmesh.js','engine/finishes.js','engine/reflection.js','engine/visibility.js','engine/water.js','engine/venues.js','engine/daylight.js','engine/engine.js']
 if not read('src/main.js').strip():
  raise ValueError('Missing MUSTCRAFT entry point')
 if args.check:
  for p in engine+js:subprocess.run(['node','--check',str(root/p)],check=True)
  subprocess.run(['node',str(root/'bake-contacts.cjs'),'--check'],check=True)
  for check in ('physics','survey','venues','connections','roads','next/venues/check'):
   subprocess.run(['node',str(root/'qa'/(check+'.cjs'))],check=True)
 contacts=json.loads(read('assets/contacts.json'))
 if contacts['mesh']!=hashlib.sha256((root/'assets/campus.bin').read_bytes()).hexdigest():
  raise ValueError('The model changed. Run node bake-contacts.cjs to measure its landing surfaces.')
 data=read('assets/game-data.json').rstrip()
 if not data.endswith('}'): raise ValueError('Invalid game-data.json')
 audio={k:encode(f'assets/audio/{k}.mp3') for k in ('canopy','night','pond','sole')}
 data=data[:-1]+',"contacts":'+read('assets/contacts.json').strip()+',"audio":'+json.dumps(audio)+'}'
 tpl=read('src/game.html')
 titles=read('src/wordmark.svg')
 # Hero is independent of the engine. The browser can paint it before parsing the city.
 parts={'CSS':'\n'.join(read(f'src/{p}.css') for p in ('style','panels','responsive','time')),
        'ICONS':read('src/icons.svg'),'MARK':titles, 'COVER':'data:image/png;base64,'+encode('assets/summer.png'),
        'CREST':'data:image/png;base64,'+encode('assets/crest-hd.png'),
        'THREE':'/* '+read('engine/THREE-LICENSE.txt')+' */\n'+read('engine/three.min.js'),
        'ENGINE':bundle(engine),'DATA':data.replace('</','<\\/'),
        'WORLD':encode('assets/campus.bin'),'GAME':bundle(js),'NOTICE':read('assets/credits.txt')}
 out=re.sub(r'@@([A-Z]+)@@',lambda m:parts[m[1]],tpl)
 if not all(tpl.count('@@'+k+'@@')==1 for k in parts):raise ValueError('template error')
 if any(key in out for key in ('campus/viewer/index.html','window.__tour','<iframe')):
  raise ValueError('The game must be independent of the archived viewer')
 f=args.output.resolve();f.parent.mkdir(parents=True,exist_ok=True)
 f.with_suffix('.partial').write_text(out,encoding='utf-8')
 f.with_suffix('.partial').replace(f)
 print(f,round(f.stat().st_size/2**20,2),'MiB',hashlib.sha256(f.read_bytes()).hexdigest())
if __name__=='__main__':main()
