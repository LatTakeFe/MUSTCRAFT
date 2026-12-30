"""Offline acceptance tests for the one-file game. Python + Playwright + Chromium."""
import argparse
import hashlib
import json
import math
import shutil
import tempfile
import time
from pathlib import Path
from shoot import chrome, go, new, root, sync_playwright

def distance(a,b):
    return math.hypot(a[0]-b[0],a[1]-b[1])

class Check:
    def __init__(self, browser, source, screen, touch):
        self.touch=touch
        self.screen=screen
        self.file=source
        self.page=p=new(browser,390,844,True,2) if touch else new(browser,1440,900)
        self.errors=[]
        self.urls=[]
        self.foreign=[]
        p.set_default_timeout(12000)
        p.on('pageerror',lambda e:self.errors.append(str(e)))
        p.on('console',lambda m:self.errors.append(m.text[:500]) if m.type=='error' else None)
        p.on('framenavigated',lambda f:self.urls.append(f.url))
        p.on('request',lambda r:self.foreign.append(r.url[:180]) if r.url.startswith(('file:','http:','https:')) and r.url!=source.as_uri() else None)
        self.js=p.evaluate
        self.key=p.keyboard.press
        self.click=p.tap if touch else p.click
        self.wait=p.wait_for_function

    def snap(self,name,delay=320):
        if not self.screen:return
        self.page.wait_for_timeout(delay)
        self.page.screenshot(path=self.screen/(name+'.jpg'),quality=93,scale='css')

    def launch(self):
        p=self.page
        go(p,self.file)
        assert p.title()=='MUSTCRAFT'
        assert self.js('!window.__tour && !document.querySelector("iframe") && !document.querySelector("#title").hidden')
        if self.touch:
            assert p.is_visible('#rotateNotice')
            p.set_viewport_size({'width':844,'height':390})
            p.wait_for_selector('#rotateNotice',state='hidden')
            self.snap('landscape-title',800)
        else:
            self.snap('title',820)
            self.click('#seal')
            assert self.js('!document.querySelector("#markZoom").hidden && document.querySelector("#emblem").naturalWidth>400')
            self.key('Escape')
        started=time.monotonic()
        self.click('#start')
        self.wait('firstLaunch.failed||document.body.dataset.mode==="play"',timeout=90000)
        assert self.js('S.ready&&!firstLaunch.failed&&S.mode==="play"&&!prefs.third&&P.surface===G&&!S.air')
        assert self.js('Math.abs(P.eye-P.h-1.58)<.0001 && Math.abs(E.camera.position.y-P.eye)<.0001')
        assert p.url==self.file.as_uri(),(p.url,self.file.as_uri())
        render=self.js("""()=>{const g=E.renderer.getContext(),d=g.getExtension('WEBGL_debug_renderer_info');return {
            gpu:d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'unavailable',
            firstFrameSeconds:performance.now()/1000,
            triangles:E.renderer.info.render.triangles,
            viewport:[gameCanvas.width,gameCanvas.height]}}""")
        render['clickToPlay']=round(time.monotonic()-started,2)
        assert render['triangles']>50000
        print('launched',render,flush=True)
        self.snap('landscape-play' if self.touch else 'first-person',2750)
        return render

    def desktop(self):
        p=self.page;js=self.js;key=self.key;click=self.click
        stats=self.launch()
        assert js('atlas.outside.length===102&&new Set(atlas.outside.map(q=>q.id)).size===atlas.outside.length&&atlas.all.length===117&&Object.keys(atlas.lookup).length===atlas.all.length')
        assert js('atlas.outside.every(it=>G.stand(it.x,it.y)&&!!G.route([P.x,P.y],[it.x,it.y]))')
        assert js("STAMPS.length===11 && STAMPS.every(t=>atlas.all.includes(atlas.lookup[t.id]))")
        assert js("STAMPS.slice(0,6).map(t=>t.id).join(',')==='N,NW,I,IT,RJ,ME'&&STAMPS.slice(0,6).every(t=>atlas.outside.includes(atlas.lookup[t.id]))")
        assert js("atlas.levels.places.length===15&&atlas.levels.places.every(it=>atlas.levels.surface(it).reachable(it.x,it.y))")
        assert p.locator('#tabs button').count()==3
        assert p.locator('#lift,[data-tab="rooms"]').count()==0
        stats.update(js('({outdoor:atlas.outside.length,outdoorStamps:STAMPS.filter(t=>!atlas.lookup[t.id].level).length,upperAndIndoor:atlas.levels.places.length,places:atlas.all.length})'))
        origin=js('[P.x,P.y]');yaw=js('P.yaw')
        p.mouse.move(670,440);p.mouse.down();p.mouse.move(750,485,steps=8);p.mouse.up()
        assert abs(js('P.yaw')-yaw)>.12 and not js('S.locked')
        p.mouse.click(740,440);self.wait('S.locked')
        y1=js('P.yaw');p.mouse.move(720,450,steps=4);self.wait('a=>Math.abs(P.yaw-a)>.01',arg=y1)
        key('Escape');self.wait('!S.locked')
        if js('S.panel'):key('Escape')
        key('r')
        p.keyboard.down('w');self.wait('P.speed>2.15')
        walk=js('P.speed')
        p.keyboard.down('Shift');self.wait('P.speed>5.4')
        run=js('P.speed');key('Space');self.wait('P.z-P.h>.48')
        assert js('!P.grounded && E.camera.position.y>P.h+1.9')
        p.keyboard.up('w');p.keyboard.up('Shift')
        self.wait('P.grounded && P.speed<.02')
        assert distance(js('[P.x,P.y]'),origin)>.6 and js('Math.abs(P.z-P.h)<.001')
        stats['walkRunJump']=[round(walk,2),round(run,2),js('P.jumpCount')]
        key('r')
        p.mouse.move(718,86);p.mouse.down();p.mouse.move(718,830,steps=10);p.mouse.up()
        self.wait('P.pitch< -1.1 && character.root.visible && !character.waist.visible')
        assert js('!character.head.visible && character.parts.every(part=>part.arm.visible && part.leg.visible)')
        self.snap('look-down',380)
        stats['obstacles']=self.jump_obstacles()
        key('r');key('m');self.wait('S.panel==="atlas"')
        self.snap('map')
        p.fill('#query','火箭');click('[data-id="NW"]');click('#teleport')
        self.wait('S.place.id==="NW" && !S.panel');assert distance(origin,js('[P.x,P.y]'))>80
        self.snap('rocket',2700)
        key('p');click('#grid');click('#filters button:nth-child(2)');click('#zoomMore')
        assert js('photo.zoom>1&&photo.filter===1&&!document.querySelector("#thirds").hidden')
        click('#zoomLess');self.snap('camera');click('#shutter')
        self.wait('photo.pictures.length===1&&!photo.busy')
        assert js('S.progress.has("NW")')
        click('#reviewPhoto')
        self.wait('document.querySelector("#printPic").naturalWidth>400')
        with p.expect_download() as event:click('#savePic')
        saved=event.value.path().read_bytes()
        assert saved[:2]==b'\xff\xd8' and len(saved)>24000
        stats['jpegBytes']=len(saved)
        click('#closePrint');click('#selfie');assert js('photo.self')
        click('#photoBack');key('j');click('[data-book="album"]')
        assert p.locator('.snapshot').count()==1
        key('Escape');key('c');click('[data-option="hair"][data-index="1"]');click('[data-option="glasses"][data-index="2"]')
        click('#saveLook');assert js('character.cfg.hair===1&&look.glasses===2')
        key('v');self.wait('prefs.third&&character.root.visible')
        key('v');self.wait('!prefs.third')
        key('m')
        p.fill('#query','流通服务台');assert p.locator('#list .destination').count()==0
        p.fill('#query','图书馆门前');click('[data-id="NDOOR"]');click('#teleport')
        self.wait('S.place.id==="NDOOR" && !S.panel && !S.action')
        assert not p.is_visible('#action')
        key('e');assert js('S.mode==="play"&&!S.panel&&P.surface===G')
        p.keyboard.down('Shift');p.keyboard.down('w');self.wait('P.speed>3.5')
        key('Space');self.wait('P.jumpCount===1 && !P.grounded')
        self.wait('P.speed<.01&&P.grounded')
        p.keyboard.up('w');p.keyboard.up('Shift');key('e')
        assert js('P.surface===G && !Grounds.inside(P.x,P.y,G.map.buildings.N) && !S.action && S.mode==="play"')
        key('m');click('[data-id="N4"]');click('#teleport')
        p.keyboard.down('w')
        self.wait('P.h>.7 && P.grounded')
        p.keyboard.up('w')
        assert js('P.surface===G')
        key('r');key('m');click('[data-id="I"]');click('#routeTo')
        self.wait('S.goal?.id==="I"&&S.route.length>=2&&atlas.trail!=null')
        click('#cancelNav');assert js('!S.route&&!S.goal')
        key('m');click('#flyBtn');self.wait('S.air && E.fly')
        p.mouse.dblclick(720,450);self.wait('!S.air&&!E.fly')
        for spot in js('STAMPS.map(x=>x.id)'):
            if spot=='NW':continue
            key('m');click('[data-tab="photo"]');click('[data-id="'+spot+'"]');click('#teleport')
            key('p');self.wait('s=>photo.target()?.id===s',arg=spot)
            key('Space');self.wait('s=>!photo.busy&&S.progress.has(s)',arg=spot);key('Escape')
        stats['completedStamps']=js('S.progress.size')
        assert js('S.progress.size===STAMPS.length&&photo.pictures.length===STAMPS.length')
        key('j');self.snap('journal');key('Escape');key('Escape')
        click('#backHome');self.wait('S.mode==="title"')
        assert p.locator('#playLabel').inner_text()=='继续游戏'
        click('#start');self.wait('S.mode==="play"&&P.surface===atlas.levels.surface(atlas.lookup[STAMPS.at(-1).id])&&S.place.id===STAMPS.at(-1).id')
        assert js('document.querySelectorAll("#scene canvas").length===1')
        self.independent()
        # A prior build may have saved retired badge IDs. Only current stamps count.
        js("storeGame.write('stamps',[...S.progress,'retired-a','retired-b'])")
        # Reopen in the same isolated test browser profile. Never touches personal saves.
        p.reload(wait_until='domcontentloaded',timeout=75000)
        click('#start');self.wait('S.ready && photo.pictures.length===STAMPS.length',timeout=70000)
        assert js('S.progress.size===STAMPS.length&&look.glasses===2&&!prefs.third')
        key('j');click('[data-book="album"]');click('.snapshot:first-child')
        click('#deletePic');assert js('photo.pictures.length===STAMPS.length')
        click('#deletePic');self.wait('S.panel==="journal"&&photo.pictures.length===STAMPS.length-1')
        assert not self.errors and not self.foreign and self.urls==[self.file.as_uri()]*2,(self.errors,self.foreign,self.urls)
        print('desktop OK',stats,flush=True)
        return stats

    def jump_obstacles(self):
        """Start on paving, use the normal keyboard handler for every jump."""
        p=self.page;key=self.key;js=self.js;wait=self.wait
        results={}
        for kind,index,sign in [('bin',317,1),('planter',310,-1),('rail',585,1)]:
            # A reproducible approach, outside the obstacle and at ground height.
            assert js("""([id,sign])=>{
                clearControls();
                const [x,y,w,d,a]=G.map.obstacles[id],u=-Math.sin(a)*sign,v=Math.cos(a)*sign;
                const yaw=Math.atan2(u,v),dist=d/2+.58;
                P.warp(x-u*dist,y-v*dist,yaw,-.21);gameView.reset();mark();
                return G.stand(P.x,P.y)&&P.z===G.floor(P.x,P.y)
            }""",[index,sign])
            p.keyboard.down('w');wait('P.stride>.13&&P.speed<.01')
            assert js('!P.support && P.grounded')
            key('Space')
            wait('P.support!==null||P.grounded&&P.jumpCount>0')
            p.keyboard.up('w');wait('P.grounded&&P.speed<.01')
            assert js('id=>P.support?.cap===BAG.contacts.boxes[id]&&P.jumpCount===1',index),kind
            height=js('P.z-G.floor(P.x,P.y)')
            assert height>.3 and js('Math.abs(P.z-Grounds.crown(P.support,P.x,P.y))<.001')
            results[kind]=round(height,3)
            if kind=='rail':
                js('P.pitch=-1.46;mark()');wait('character.root.visible&&!character.waist.visible')
                assert js('Math.hypot(character.root.position.x-P.x,character.root.position.z+P.y)<.002')
                self.snap('rail-first-person',480)
            key('v');wait('prefs.third && character.root.visible')
            js('P.yaw+=1.1;P.pitch=-.10;gameView.reset();mark()')
            self.snap('stand-'+kind,510)
            js('P.yaw-=1.1;mark()');key('v');wait('!prefs.third')
            # A route from an occupied footprint must begin on reachable paving
            # without moving the player down or changing the supported object.
            if kind=='bin':
                key('m');self.click('[data-id="I"]');self.click('#routeTo')
                wait('S.goal?.id==="I"&&S.route?.length>=2&&G.stand(...S.route[0])')
                assert js('P.grounded&&P.support?.cap[0]==="bin"')
                self.click('#cancelNav')
            key('Space');wait('!P.grounded&&P.jumpCount===2');wait('P.grounded')
            assert js('id=>P.support?.cap===BAG.contacts.boxes[id]',index)
            p.keyboard.down('s');wait('!P.grounded && P.vz<0');wait('P.grounded && !P.support')
            p.keyboard.up('s');wait('P.speed<.01')
            assert js('P.jumpCount===2&&P.z===G.floor(P.x,P.y)')
        # Cross an entire low fence at a sprint and land directly on the
        # far pavement. The player starts 3.5 metres away and never stops on the bar.
        assert js('''()=>{
            clearControls();const [x,y,w,d,a]=G.map.obstacles[1462],u=-Math.sin(a),v=Math.cos(a);
            P.warp(x-u*3.52,y-v*3.52,Math.atan2(u,v),-.24);gameView.reset();mark();
            return G.stand(P.x,P.y)
        }''')
        p.keyboard.down('Shift');p.keyboard.down('w');wait('P.stride>1.57&&P.speed>5.5')
        key('Space');wait('P.jumpCount===1&&!P.grounded&&P.stride>3.6')
        assert js('P.z>BAG.contacts.boxes[1462][1]&&!P.grounded')
        wait('P.grounded');p.keyboard.up('w');p.keyboard.up('Shift')
        wait('P.speed<.01')
        beyond=js('''()=>{const [x,y,w,d,a]=G.map.obstacles[1462];
            return -(P.x-x)*Math.sin(a)+(P.y-y)*Math.cos(a)-d/2}''')
        assert beyond>1 and js('!P.support&&P.z===G.floor(P.x,P.y)&&P.jumpCount===1')
        results['sprintBeyondRail']=round(beyond,3)
        key('r')
        return results

    def independent(self):
        assert not self.errors and not self.foreign,(self.errors,self.foreign)
        assert self.urls==[self.file.as_uri()],self.urls
        assert self.js('!window.__tour && !document.querySelector("iframe") && window.top===window')

    def mobile(self):
        p=self.page;click=self.click;js=self.js
        stats=self.launch()
        c=p.context.new_cdp_session(p)
        def point(selector,i,dy=0):
            box=p.locator(selector).bounding_box()
            return dict(id=i,x=box['x']+box['width']*.5,y=box['y']+box['height']*(.5+dy),force=1)
        def fingers(kind,targets):
            c.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=targets))
        a=point('#stick',1);m=point('#stick',1,-.42);r=point('#dash',2);j=point('#jump',3)
        fingers('Start',[a]);fingers('Move',[m]);self.wait('P.speed>1.5')
        fingers('Start',[m,r]);self.wait('P.speed>5&&S.dash')
        fingers('Start',[m,r,j]);self.wait('P.jumpCount===1&&P.z-P.h>.25')
        fingers('End',[]);self.wait('!S.dash&&joy.id===null&&P.grounded')
        # Try the same bin with two simultaneous touches, releasing the movement stick in flight.
        assert js('''()=>{
            clearControls();const [x,y,w,d,a]=G.map.obstacles[317],u=-Math.sin(a),v=Math.cos(a);
            P.warp(x-u*(d/2+.58),y-v*(d/2+.58),Math.atan2(u,v),-.21);mark();
            return G.stand(P.x,P.y)
        }''')
        fingers('Start',[a]);fingers('Move',[m]);self.wait('P.stride>.13&&P.speed<.01&&joy.id!==null')
        fingers('Start',[m,j]);self.wait('P.support!==null&&P.jumpCount===1')
        fingers('End',[]);self.wait('joy.id===null&&P.grounded&&P.speed<.01')
        assert js('P.support?.cap===BAG.contacts.boxes[317]&&!prefs.third')
        stats['binHeight']=round(js('P.z-G.floor(P.x,P.y)'),3)
        click('#miniWrap');click('[data-id="NW"]');click('#teleport')
        assert js('!P.support&&P.grounded&&P.z===G.floor(P.x,P.y)')
        click('#photoBtn');click('#shutter');self.wait('photo.pictures.length===1')
        click('#reviewPhoto');click('#closePrint');click('#photoBack');click('#heroBtn');click('#saveLook')
        click('#menuBtn');click('#resume')
        p.set_viewport_size({'width':390,'height':844});self.wait('S.portrait')
        assert p.is_visible('#rotateNotice')
        p.set_viewport_size({'width':667,'height':375});self.wait('!S.portrait')
        click('#miniWrap');assert p.locator('#tabs button').count()==3
        click('[data-id="NDOOR"]');click('#teleport')
        self.wait('S.place.id==="NDOOR"&&!S.action&&P.surface===G')
        assert not p.is_visible('#action')
        self.independent()
        print('touch OK',stats,flush=True)
        return stats

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--screens',type=Path)
    parser.add_argument('--file',type=Path,default=root/'MUSTCRAFT.html')
    args=parser.parse_args()
    if args.screens:args.screens.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='mustcraft-standalone-') as temp:
        source=Path(temp).resolve()/'MUSTCRAFT.html'
        shutil.copyfile(args.file,source)
        assert list(source.parent.iterdir())==[source]
        print('One isolated HTML file, offline, sha256',hashlib.sha256(source.read_bytes()).hexdigest())
        with sync_playwright() as pw:
            browser=chrome(pw)
            try:
                computer=Check(browser,source,args.screens,False)
                summary={'desktop':computer.desktop()}
                computer.page.context.close()
                phone=Check(browser,source,args.screens,True)
                summary['mobileEmulation']=phone.mobile()
                print(json.dumps(summary,ensure_ascii=False))
            finally:
                browser.close()
if __name__=='__main__':main()
