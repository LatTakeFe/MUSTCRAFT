"""Offline campus life checks. Pass --file /tmp/.../game.html and optionally --screens DIR."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
from shoot import chrome, go, new, sync_playwright

# Independently drive all 149 walkers at once, including those beyond the
# visual range. Use fresh agents so that the interactive scene is unmodified.
ROUTES="""()=>{
 const life=new CampusLife(),before=P;
 try{
  P=new Walker(G);P.x=P.y=1000;
  const stats=life.actors.map(a=>{
   const [x,y]=G.map.npcStarts[a.id];
   if(a.x!==x||a.y!==y||!G.stand(x,y,.34))throw Error('anchor '+a.id);
   for(const q of [a.path[0],a.path[2]]){
    if(!G.reachable(q.x,q.y,.37)||!G.line(x,y,q.x,q.y,.37)||!G.line(q.x,q.y,x,y,.37))
     throw Error('unreachable leg '+a.id)
   }
   return {metres:0,stops:0,turns:0}
  });
  let minPeer=Infinity,maxDistance=0;
  const t0=performance.now();
  for(let i=0;i<1800;i++)for(const a of life.actors){
   const x=a.x,y=a.y,yaw=a.yaw,phase=a.phase,s=stats[a.id];
   life.advance(a,1/30,false);
   const d=Math.hypot(a.x-x,a.y-y);
   if(d>a.speed/30+.001||Math.abs(G.floor(a.x,a.y)-a.z)>.001||
      !G.stand(a.x,a.y,.34)||Grounds.inside(a.x,a.y,G.map.details.pond.boundary))
     throw Error('invalid step '+a.id+' '+i);
   if(d>1e-6&&(Math.abs(diff(a.yaw,Math.atan2(a.x-x,a.y-y)))>.47||phase===a.phase))
     throw Error('facing or gait '+a.id);
   for(const port of atlas.levels.ports)
    if(distance(a,port.street)<(port.walk?port.walk.half+.75:port.range))throw Error('door '+port.id);
   for(const b of a.neighbours)minPeer=Math.min(minPeer,distance(a,b));
   maxDistance=Math.max(maxDistance,distance(a,a.home));
   s.metres+=d;
   if(!d&&a.wait>0)s.stops++;
   if(Math.abs(a.yaw-yaw)>.03)s.turns++
  }
  if(minPeer<.72||stats.some(s=>!s.stops||!s.turns||s.metres<5))throw Error('crowd motion');
  const ms=performance.now()-t0;
  const sprints=[];
  for(const hz of [9,15,30,60,120]){
   let min=Infinity,n=0;
   for(const original of life.actors){
    const q=original.path[0],h=original.home;
    if(distance(q,h)<4)continue;
    const a={...original,...h,wait:3,index:0,neighbours:original.neighbours.map(b=>b.home)};
    const angle=Math.atan2(q.x-h.x,q.y-h.y);
    P.warp(h.x+4*Math.sin(angle),h.y+4*Math.cos(angle),angle+PI);
    for(let i=0;i<hz*1.5;i++){
     P.step(1/hz,0,1,true);life.advance(a,1/hz,false);
     min=Math.min(min,distance(P,a));
     if(!G.stand(a.x,a.y,.34)||P.surface!==G)throw Error('sidestep '+a.id)
    }
    n++
   }
   if(min<.7||n<130)throw Error('sprint '+hz+' '+min);
   sprints.push({hz,n,min:+min.toFixed(3)})
  }
  const metres=stats.map(s=>s.metres);
  return {anchors:stats.length,simulatedSeconds:60,steps:stats.length*1800,allMoving:stats.filter(s=>s.metres>5).length,
   minimumWalkMetres:+Math.min(...metres).toFixed(2),maximumRadius:+maxDistance.toFixed(2),minimumGap:+minPeer.toFixed(3),
   simulationAndChecksMs:Math.round(ms),sprints}
 }finally{P=before;life.group.removeFromParent()}
}"""

# Compare the same fixed camera with students on/off. Freeze game time and
# normal frame dispatch behind the menu. Sample real RAF intervals and WebGL
# statistics after warmup, separately from the idle redraw throttle.
BENCH="""async()=>{
 const life=E.life,bench=[],saved=prefs.sfx;prefs.sfx=false;
 openMenu();
 const next=()=>new Promise(requestAnimationFrame);
 try{
  for(const enabled of [false,true,true,false]){
   if(!enabled)life.group.visible=false;
   E.life=enabled?life:null;
   let intervals=[],cost=0,t=await next();
   for(let i=0;i<40;i++){
    const start=performance.now();
    if(enabled)life.step(1/60,start);
    drawWorld(1/60);
    const elapsed=performance.now()-start,now=await next();
    if(i>=8){intervals.push(now-t);cost+=elapsed}
    t=now
   }
   const {calls,triangles}=E.renderer.info.render;
   bench.push({enabled,frames:intervals.length,calls,triangles,meanFrameMs:+(intervals.reduce((a,b)=>a+b)/intervals.length).toFixed(2),
    meanSubmitMs:+(cost/intervals.length).toFixed(2)})
  }
 }finally{E.life=life;prefs.sfx=saved;closePanel(true)}
 return bench
}"""

def camera_check(page, mobile, screens, shot):
    js, wait = page.evaluate, page.wait_for_function
    click = page.tap if mobile else page.click
    ids = 'E.life.visible.map(a=>a.id)'
    positions = 'E.life.visible.map(a=>[a.id,a.x,a.y])'
    moving = 'list=>list.some(([id,x,y])=>distance({x,y},E.life.actors[id])>.5)'
    before = js(ids)
    click('#photoBtn')
    wait('S.mode==="photo"&&!S.dirty&&E.life.group.visible')
    clock = js('campusClock.read()')
    assert clock['rate']>0 and len(before)>=2 and js(ids)==before
    yaw = js('P.yaw')
    js('P.yaw+=PI;mark()')
    wait('!S.dirty')
    assert set(before).isdisjoint(js(ids))
    js('yaw=>{P.yaw=yaw;mark()}',yaw)
    wait('!S.dirty')
    assert js(ids)==before
    click('#zoomMore')
    wait('photo.zoom>1&&!S.dirty')
    wait(moving,arg=js(positions))
    click('#zoomLess')
    wait('!S.dirty')
    shot('viewfinder')
    # Sample on the click itself so the independently animated preview and
    # the JPEG represent one instant. A second render isolates walker pixels.
    js("""()=> $('shutter').addEventListener('click',()=>{
      const canvas=document.createElement('canvas'),life=E.life;
      const w=canvas.width=gameCanvas.width,h=canvas.height=gameCanvas.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const read=source=>{ctx.drawImage(source,0,0);return ctx.getImageData(0,0,w,h).data};
      let empty;
      try{life.group.visible=false;E.life=null;drawWorld(0);empty=read(gameCanvas)}
      finally{E.life=life;drawWorld(0)}
      const view=read(gameCanvas);
      window.comparePhoto=async()=>{
        const img=await createImageBitmap(photo.recent.file),jpeg=read(img);img.close();
        let changed=0,error=0;
        for(let i=0;i<view.length;i++)if(i%4!==3&&Math.abs(view[i]-empty[i])>32){
         changed++;error+=Math.abs(view[i]-jpeg[i])
        }
        return {changed,meanError:error/changed,bytes:photo.recent.file.size}
      }
    },{capture:true,once:true})""")
    click('#shutter')
    wait('photo.pictures.length===1&&!photo.busy')
    match = js('comparePhoto()')
    js('delete window.comparePhoto')
    assert match['changed']>1000 and match['meanError']<15,match
    click('#reviewPhoto')
    with page.expect_download() as event:
        click('#savePic')
    jpeg = event.value.path().read_bytes()
    assert jpeg.startswith(b'\xff\xd8') and len(jpeg)==match['bytes']
    if screens:
        (screens/('capture-mobile.jpg' if mobile else 'capture.jpg')).write_bytes(jpeg)
    click('#closePrint')
    click('#selfie')
    wait('photo.self&&!S.dirty&&character.root.visible')
    js('yaw=>{P.yaw=yaw;mark()}',yaw)
    wait('!S.dirty&&E.life.visible.length>0')
    wait(moving,arg=js(positions))
    shot('selfie')
    assert js("""()=>{
      const eye=E.camera.position,mid={x:(P.x+eye.x)/2,y:(P.y-eye.z)/2};
      return !E.life.clearView(mid,eye)&&E.life.visible.every(a=>E.life.clearView(a,eye))
    }""")
    click('#selfie')
    wait('!photo.self&&!S.dirty')
    assert js('campusClock.read()')==clock
    initial = js(positions)
    click('#photoBack')
    wait('S.mode==="play"&&E.life.group.visible')
    wait(moving,arg=initial)
    wait('m=>campusClock.read().minute>m',arg=clock['minute'])
    return dict(ids=before,**match)

def settings_check(page, mobile, shot):
    js, wait = page.evaluate, page.wait_for_function
    click = page.tap if mobile else page.click
    row = '#prefs .settingRow:has-text("显示校园学生")'
    def settings():
        click('#menuBtn')
        click('#menuGrid button:has-text("游戏设置")')
        wait('S.panel==="settings"')
        page.wait_for_timeout(240)
        assert js("""()=>{
          const box=$('prefs'),r=box.getBoundingClientRect();
          const toggle=[...box.children].find(el=>el.textContent.includes('显示校园学生')).getBoundingClientRect();
          return box.scrollWidth<=box.clientWidth&&toggle.top>=r.top&&toggle.bottom<=r.bottom&&
            r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
        }""")
    settings()
    assert page.locator(row+' button').first.get_attribute('aria-pressed')=='true'
    shot('settings')
    click(row+' button:last-child')
    assert js('!prefs.students&&!E.life.group.visible&&!E.life.visible.length&&prefs.sfx')
    click('#settings .close')
    click('#resume')
    t=js('E.life.time')
    page.wait_for_timeout(400)
    assert js('E.life.time')==t
    page.reload(wait_until='domcontentloaded')
    click('#start')
    wait('S.ready&&S.mode==="play"', timeout=90000)
    assert js('prefs.students===false&&!E.life.group.visible&&E.life.time===0&&prefs.sfx')
    if not mobile:
        assert js('prefs.sense===.65&&!prefs.bob')
    js("""()=>{
      window.walkerSteps=0;
      const original=E.life.footfall;
      E.life.footfall=function(a){window.walkerSteps++;return original.call(this,a)}
    }""")
    click('#photoBtn')
    page.wait_for_timeout(450)
    assert js('!E.life.group.visible&&E.life.time===0&&walkerSteps===0')
    click('#photoBack')
    page.keyboard.down('w')
    wait('P.stride>.25')
    page.keyboard.up('w')
    assert js('walkerSteps===0&&!E.life.group.visible')
    settings()
    click(row+' button:first-child')
    assert js('prefs.students&&E.life.group.visible&&E.life.visible.length>0&&storeGame.read("settings",{}).students')
    click('#settings .close')
    click('#resume')
    wait('walkerSteps>0&&E.life.time>0')

def check(browser, source, mobile, screens):
    page = new(browser, 844, 390, True, 2) if mobile else new(browser, 1280, 720)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: errors.append(request.url[:90]) if request.url.startswith("http") else None)
    click = page.tap if mobile else page.click
    js, wait = page.evaluate, page.wait_for_function
    def shot(name):
        if screens:
            page.screenshot(path=screens / (name + ('-mobile' if mobile else '') + '.jpg'), quality=92, scale='css')
    go(page, source)
    if not mobile:
        js('storeGame.write("settings",{sense:.65,bob:false})')
        page.reload(wait_until='domcontentloaded')
        assert js('prefs.sense===.65&&!prefs.bob')
    assert js('prefs.students===true')
    click('#start')
    wait('S.ready&&S.mode==="play"&&E.life.visible.length>=2', timeout=90000)
    assert js('!prefs.third&&!G.map.people&&G.map.npcStarts.length===149&&!E.root.children.some(o=>/^Pedestrian 0[0-9]$/.test(o.name))')
    assert js('E.life.actors.length===149&&$("action").textContent.includes("拍下校名墙")')
    assert js('E.renderer.getContext().getError()===0')
    result = js('({cast:E.life.actors.length,presetCount:Student.presets?.length||0})')
    wait('S.age>2.65&&E.life.visible.some(a=>a.phase>1&&a.gait>.3)')
    shot('plaza')
    for button,leave in [('#menuBtn','#resume'),('#miniWrap','#atlas .close'),('#weather','#timeCancel')]:
        click(button)
        t = js('E.life.time')
        page.wait_for_timeout(230)
        assert js('E.life.time')==t
        click(leave)
    page.emulate_media(reduced_motion='reduce')
    wait('E.gentleWind.matches')
    t = js('E.life.time')
    page.wait_for_timeout(350)
    assert js('E.life.time')==t
    page.emulate_media(reduced_motion='no-preference')
    click('#weather')
    click('[data-minute="735"]')
    click('[data-rate="24"]')
    click('#timeDone')
    wait('E.life.visible.length>=2')
    for place in ('A','C','MXB','P','MA'):
        frame = js('id=>{go(atlas.lookup[id]);return frames}',place)
        wait('f=>frames>f&&E.life.visible.length>0&&!S.action',arg=frame)
        assert js('E.life.visible.every(a=>distance(a,P)<E.life.range)')
        assert js('E.life.visible.length<=(touch?7:10)&&E.life.visible.every(a=>G.stand(a.x,a.y))')
        result[place] = js('E.life.visible.map(a=>a.id)')
        if place in ('P','MA'):
            wait('getComputedStyle($("veil")).opacity==="0"')
            page.wait_for_timeout(650)
            shot(place)
            if place=='P':
                result['photo'] = camera_check(page,mobile,screens,shot)
                shot('P-later')
    click('#weather')
    click('[data-rate="0"]')
    click('#timeDone')
    result['frames'] = js(BENCH)
    js("go(atlas.levels.ports.find(v=>v.id==='NXO').street)")
    wait('atlas.levels.nearby()?.id==="NXO"&&$("action").textContent.includes("露台")')
    js("go(atlas.lookup.NDOOR)")
    assert js('!S.action&&!P.surface.level')
    initial = js('go(atlas.lookup.N);toggleAir(true);E.life.actors.map(a=>[a.x,a.y])')
    wait('E.fly&&!E.life.group.visible')
    page.wait_for_timeout(300)
    assert js('E.life.actors.map(a=>[a.x,a.y])')==initial
    js('toggleAir(false)')
    wait('!E.fly&&E.life.visible.length>=2')
    assert js('list=>list.every(([x,y],i)=>distance({x,y},E.life.actors[i])<.5)',initial)
    if not mobile:
        result.update(js(ROUTES))
    assert js('E.renderer.getContext().getError()===0')
    settings_check(page,mobile,shot)
    assert not errors, errors
    page.context.close()
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--file',type=Path,required=True)
    parser.add_argument('--screens',type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='campus-life-') as folder, sync_playwright() as pw:
        source = Path(folder).resolve()/'MUSTCRAFT.html'
        shutil.copyfile(args.file,source)
        browser = chrome(pw)
        try:
            summary = dict(sha256=hashlib.sha256(source.read_bytes()).hexdigest())
            for mobile in (False,True):
                summary['mobileEmulation' if mobile else 'desktop'] = check(browser,source,mobile,args.screens)
            print(json.dumps(summary,ensure_ascii=False,indent=2))
        finally:
            browser.close()

if __name__=='__main__':
    main()
