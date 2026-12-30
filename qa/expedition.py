"""Exercise the public controls in an offline browser. The game is copied
alone to an empty folder and read back over file://. No personal profile."""
from pathlib import Path
import tempfile,shutil,json,argparse,hashlib,time
from playtest import Check
from shoot import chrome,sync_playwright,root

def verify(check):
    p=check.page;js=check.js;key=check.key;click=check.click;wait=check.wait
    result=check.launch()
    def map_open():
        if check.touch:click('#miniWrap')
        else:key('m')
        wait("S.panel==='atlas'")
    def close():
        if check.touch:click('#atlas .close')
        else:key('Escape')
    def action():
        wait('!!S.action&&!$("action").hidden')
        if check.touch:click('#action')
        else:key('e')
    def choose(id):
        map_open();click('[data-tab="new"]')
        assert p.locator('#list .destination').count()==19
        click('[data-id="'+id+'"]')
    def jump(id):
        choose(id);click('#teleport');wait("s=>S.place.id===s && !S.panel",arg=id)
        wait('P.surface===atlas.levels.surface(S.place)&&P.grounded')
    suffix='-touch' if check.touch else ''
    portals=js("atlas.levels.ports.map(({id,level})=>[id,level])")
    assert len(portals)==7 and {v[1] for v in portals}=={'NRT','P2','JH','RL'}
    assert js("""atlas.levels.ports.every(p=>G.reachable(p.street.x,p.street.y)
           &&atlas.levels.surface(p.landing).reachable(p.landing.x,p.landing.y))""")
    verified=[];continuous=[]
    cdp=p.context.new_cdp_session(p)if check.touch else None
    def advance(id,inward=True):
        # Position the actor on the approach only. Test the actual desktop key
        # or touch stick, both floor switches, velocity, and the visible camera.
        js('''([id,dir])=>{
          const gate=atlas.levels.ports.find(v=>v.id===id),{axis:[c,s]}=gate.walk;
          const {x,y}=gate.street,sign=dir?1:-1,d=dir?.718:.863;
          P.warp(x-c*d*sign,y-s*d*sign,Math.atan2(c*sign,s*sign));mark();updateContext();
          if(!P.surface.stand(P.x,P.y)||atlas.levels.nearby())throw Error('bad approach '+id);
          window.reviewDoor={x,y,c,s,sign,yaw:P.yaw,old:P.surface,delta:0,frames:0,maxStep:0};
          let a=P.x,b=P.y;
          function record(){
           const r=window.reviewDoor;if(!r||r.id!==id)return;
           const h=Math.hypot(P.x-a,P.y-b);r.maxStep=Math.max(r.maxStep,h);a=P.x;b=P.y;
           r.delta=((P.x-x)*c+(P.y-y)*s)*sign;r.frames++;requestAnimationFrame(record)
          }
          window.reviewDoor.id=id;requestAnimationFrame(record)
        }''',[id,inward])
        if check.touch:
            r=p.locator('#stick').bounding_box()
            point=dict(x=r['x']+r['width']/2,y=r['y']+r['height']*.106,id=17)
            cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[point]))
        else:p.keyboard.down('w')
        try:
            wait('reviewDoor.delta>.446&&P.surface!==reviewDoor.old&&P.speed>1.15&&E.level===P.surface.level')
            q=js('''()=>{
                const r=reviewDoor;const q=[r.maxStep,r.frames,P.yaw-r.yaw,!!atlas.levels.nearby(),P.grounded];
                window.reviewDoor=null;return q
            }''')
            assert q[0]<.356 and q[1]>=3 and abs(q[2])<.00001 and not q[3] and q[4],(id,q)
        finally:
            if check.touch:cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            else:p.keyboard.up('w')
        wait('P.speed<.01')
        assert js('E.renderer.getContext().getError()===0')
        continuous.append(dict(door=id,inward=inward,maxFrameMetres=q[0],frames=q[1]))
    for i,(id,level) in enumerate(portals):
        js("s=>go(atlas.levels.ports.find(p=>p.id===s).street)",id)
        if level=='NRT':
            wait("s=>atlas.levels.nearby()?.id===s && P.surface===G",arg=id)
            assert js('!!S.action&&S.mode==="play"')
            action()
            wait("P.surface.level?.id==='NRT'&&!E.venues.active")
            assert js("s=>atlas.levels.nearby()?.id===s&&Math.abs(P.eye-P.h-1.58)<.01",id)
        else:
            assert js("!atlas.levels.nearby()&&P.surface===G")
            advance(id)
            wait("v=>P.surface.level?.id===v&&E.venues.active?.id===v",arg=level)
            assert js('E.venues.items.every(r=>r.obj.visible)&&!atlas.levels.nearby()')
        assert js("E.renderer.getContext().getError()===0")
        if id in ('NXO','JGT','RCT')and not check.touch:check.snap(id+'-entry',370)
        if level=='NRT':action()
        else:advance(id,False)
        wait('P.surface===G&&!E.venues.active&&E.venues.items.every(r=>r.obj.visible)')
        if level=='NRT':assert js("s=>atlas.levels.nearby()?.id===s",id)
        else:assert js('!atlas.levels.nearby()')
        verified.append(id)
    result['roundTrips']=verified;result['crossings']=continuous
    # Use an actual route from the campus, across a doorway, inside a building,
    # along the street again and into a new venue. Route traversals are covered
    # separately by venues.cjs. Here only approach simulation is accelerated.
    js('go(atlas.lookup.N)')
    choose('JST')
    check.snap('map-gym'+suffix,270)
    assert js("atlas.floorView.level.id==='JH'&&atlas.k>2.15&&!$('floorTitle').hidden&&$('exitRoute').hidden")
    click('#routeTo');wait("['JGT','JWG'].includes(S.goal?.id)&&S.journey?.id==='JST'&&S.route?.length>1")
    entered=js('S.goal.id')
    def approach():
        js('''()=>{const q=S.goal;P.warp(q.x,q.y,P.yaw);atlas.updateRoute(performance.now());updateContext();mark()}''')
        wait('!S.goal&&!S.route')
    advance(entered);wait("P.surface.level?.id==='JH'&&S.goal?.id==='JST'&&S.route.length>=2")
    approach()
    assert js('Math.abs(P.h-P.surface.level.base-3.92)<.003')
    choose('RLG');click('#routeTo')
    wait("['JGTX','JWGX'].includes(S.goal?.id) && S.journey?.id==='RLG'")
    exited=js('S.goal.id')
    advance(exited[:-1],False)
    wait("P.surface===G && S.journey?.id==='RLG' && S.goal?.gate && S.route.length>1")
    advance(js('S.goal.id'));wait("P.surface.level?.id==='RL' && S.goal?.id==='RLG'")
    approach()
    assert js("P.surface.stand(P.x,P.y)&&S.journey==null")
    result['connectedTrip']=['N',entered,'JST',exited,'RL','RLG']
    map_open()
    assert js("atlas.floorView.level.id==='RL'&&!$('exitRoute').hidden")
    check.snap('map-lobby'+suffix,210)
    click('#exitRoute');wait("!S.panel&&S.goal?.gate&&S.route.length>1")
    advance(js('S.goal.id.slice(0,-1)'),False);wait('P.surface===G')
    # The exit route should not resurrect an old cross-area goal.
    assert js('!S.journey&&!S.goal&&!S.route')
    # From R, choose a green exit on a different floor. The first door
    # is only an intermediate step, even though the destination is a door.
    result['remoteExits']=[]
    for floor,door in [('JH','JGT'),('P2','P2G')]:
        jump('RLB')
        map_open()
        p.select_option('#mapFloor',floor)
        p.wait_for_timeout(260)
        x,y=js("id=>atlas.hit.find(([,,v])=>v.gate&&v.id===id).slice(0,2)",door+'X')
        box=p.locator('#map').bounding_box()
        (p.touchscreen.tap if check.touch else p.mouse.click)(box['x']+x,box['y']+y)
        assert js('atlas.chosen.id')==door+'X'
        before=js('atlas.planTo(atlas.chosen).metres')
        click('#routeTo')
        wait("!S.panel&&S.goal?.level==='RL'&&S.goal.gate")
        first=js('S.goal.id.slice(0,-1)')
        advance(first,False)
        assert js('id=>P.surface===G&&S.goal?.gate&&S.journey?.id===id&&S.route?.length>1',door+'X')
        after=js('atlas.planTo(S.journey).metres')
        assert 0<after<before,(door,before,after)
        # Both target doors are reachable directly from the street.
        assert js('S.goal.id')==door
        advance(door)
        assert js('id=>P.surface.level?.id===id&&!S.goal&&!S.journey&&!S.route',floor)
        result['remoteExits'].append(dict(start='RLB',via=first,end=door+'X',metres=[before,after]))
    if not check.touch:
        # The old outdoor JA leg grazed R's north door 2.2 m after departure.
        js("""()=>{go(atlas.lookup.N);P.warp(116,63.5611);atlas.guide(atlas.lookup.JA);
          const [x,y]=S.route[1];P.yaw=Math.atan2(x-P.x,y-P.y);mark()}""")
        p.keyboard.down('w')
        try:
            wait("P.stride>3.1||P.surface!==G",timeout=5000)
            assert js("P.surface===G&&P.lastPassage==null&&S.goal.id==='JA'&&!S.journey")
        finally:
            p.keyboard.up('w')
        wait("P.speed<.01")
        js('atlas.stop()')
    # Arrow keys and Space use the same inputs as outdoor movement.
    jump('P2T')
    if not check.touch:
        p.keyboard.down('s')
        wait('P.stride>.28')
        p.keyboard.up('s');key('Space')
        wait('P.jumpCount===1&&!P.grounded')
        wait('P.grounded&&P.speed<.01')
        assert js('P.surface.level.id==="P2"&&P.surface.stand(P.x,P.y)')
        key('v');wait('prefs.third');check.snap('ping-third',600);key('v')
        key('p');wait("S.mode==='photo'");key('Escape')
    check.snap('ping'+suffix,660)
    map_open()
    assert js("atlas.floorView.level.id==='P2'")
    click('#flyBtn');wait("S.air&&E.fly&&!E.venues.active")
    if check.touch:
        assert p.is_visible('#skyHelp')
        js('toggleAir(false)')
    else:key('Escape')
    wait("!S.air&&!E.fly&&P.surface.level?.id==='P2'&&E.venues.active?.id==='P2'")
    # Select an empty floor patch through the actual map canvas while still
    # outside. The nearest point must stay on the represented walk surface.
    js("go(atlas.lookup.N)")
    choose('RLB')
    rect=p.locator('#map').bounding_box()
    coords=js("""()=>{
      const a=atlas,[X,Y,C,D]=a.floorView.level.frame;
      for(let i=-3;i<4;i++)for(let j=-10;j<10;j++){
       const x=X+C*i-D*j,y=Y+D*i+C*j,u=(x-a.x)*a.k+a.vw/2,v=(a.y-y)*a.k+a.vh/2;
       if(u<63||v<78||u>a.vw-75||v>a.vh-70||a.hit.some(([q,r])=>Math.hypot(q-u,r-v)<23))continue;
       if(a.floorView.reachable(x,y))return [u,v,x,y]
      }
     }""")
    assert coords is not None
    px=rect['x']+coords[0];py=rect['y']+coords[1]
    if check.touch:p.touchscreen.tap(px,py)
    else:p.mouse.click(px,py)
    wait("atlas.chosen?.id===''&&atlas.chosen?.level==='RL'")
    click('#teleport');wait("!S.panel&&P.surface.level?.id==='RL'")
    assert js("v=>Math.hypot(P.x-v[2],P.y-v[3])<.32&&P.surface.reachable(P.x,P.y)",coords)
    map_open();click('#floorTitle')
    assert js("!atlas.floorView&&atlas.z===1&&$('exitRoute').hidden")
    close()
    # Visit every new primary entry via the regular map. Actual renderer state,
    # layer switches and HUD must all agree. Verify that aerial view is clean.
    for id in ('IUP','NRT','P2T','JIN','RLB'):
        jump(id)
        wait("!S.air&&E.level===P.surface.level")
        if not check.touch or id in ('JIN','NRT'):
            check.snap('play-'+id+suffix,650)
        assert js("E.renderer.getContext().getError()===0")
        assert js("P.surface.stand(P.x,P.y)&&P.surface.reachable(P.x,P.y)")
    result['pointsChecked']=['IUP','NRT','P2T','JIN','RLB']
    map_open();click('[data-tab="all"]')
    p.fill('#query','图书馆门前')
    click('[data-id="NDOOR"]');click('#teleport')
    wait('P.surface===G&&!S.action&&!E.venues.active&&!S.air')
    assert not p.is_visible('#action')
    assert js("!Object.values(G.map.levels).some(d=>d.block==='N'&&d.kind!=='terrace')")
    check.independent()
    assert not check.errors and not check.foreign,(check.errors,check.foreign)
    result['externalRequests']=len(check.foreign);result['browserErrors']=len(check.errors)
    print('OK',suffix,verified,flush=True)
    return result

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('--file',type=Path,default=root/'MUSTCRAFT.html')
    a.add_argument('--out',type=Path,default=root/'qa/venues')
    a.add_argument('--desktop-only',action='store_true')
    args=a.parse_args();out=args.out.resolve();out.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(prefix='mustcraft-travel-') as folder:
        source=Path(folder).resolve()/'MUSTCRAFT.html'
        shutil.copyfile(args.file,source)
        assert list(source.parent.iterdir())==[source]
        stats={'sha256':hashlib.sha256(source.read_bytes()).hexdigest()}
        with sync_playwright() as pw:
            browser=chrome(pw)
            try:
                for touch in ([False] if args.desktop_only else [False,True]):
                    check=Check(browser,source,out,touch)
                    try:stats['landscapeTouch' if touch else 'desktop']=verify(check)
                    except Exception:
                        print('errors',check.errors,check.foreign,flush=True)
                        print(check.js("({mode:S.mode,panel:S.panel,place:S.place?.id,level:P.surface.level?.id,goal:S.goal?.id,journey:S.journey?.id,near:atlas.levels.nearby()?.id,selected:atlas.chosen?.id})"),flush=True)
                        raise
                    finally:check.page.context.close()
            finally:browser.close()
        (out/'trip.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main()
