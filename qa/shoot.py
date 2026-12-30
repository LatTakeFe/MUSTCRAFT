import sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def chrome(p):
 mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
 return p.chromium.launch(headless=True,executable_path=mac if Path(mac).exists()else None,args=(['--enable-gpu','--use-angle=metal']if sys.platform=='darwin'else ['--enable-unsafe-swiftshader','--use-angle=swiftshader']))
def new(b,w=1440,h=900,touch=False,dpr=1,downloads=True):
 ctx=b.new_context(viewport={'width':w,'height':h},accept_downloads=downloads,device_scale_factor=dpr,has_touch=touch,is_mobile=touch)
 ctx.set_offline(True);page=ctx.new_page();page.set_default_timeout(25000)
 page.on('pageerror',lambda er: print('PAGE ERROR',er,flush=True))
 page.on('console',lambda msg:print(msg.type,msg.text[:540],flush=True)if msg.type in ('error','warning') and 'deprecated'not in msg.text else None)
 page.on('request',lambda r:print('NET',r.url[:80]) if r.url.startswith('http') else None)
 return page
def go(pg,f=None):
 pg.goto((Path(f)if f else root/'MUSTCRAFT.html').resolve().as_uri(),wait_until='domcontentloaded',timeout=60000)
def shot(pg,name,wait=350,quality=92):
 pg.wait_for_timeout(wait);pg.screenshot(path=root/'qa'/(name+'.jpg'),quality=quality,animations='allow')
if __name__=='__main__':
 with sync_playwright() as p:
  b=chrome(p); pg=new(b);go(pg);shot(pg,'title',950)
  pg.locator('#seal').click();shot(pg,'zoom',160);pg.keyboard.press('Escape')
  for w,h in [(390,844),(844,390),(1280,720),(1920,820),(1024,768)]:
   pg.set_viewport_size(dict(width=w,height=h));shot(pg,'title'+str(w),150)
  b.close()
