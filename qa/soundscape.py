"""Build a disposable game, then measure the actual Chrome audio graph offline."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from shoot import chrome, go, new, root, sync_playwright

# Observe playing sources and sample the same mix sent to the destination.
# No audio is captured from the computer or its microphone.
PROBE = """
(()=>{
 const q=window.probe={loops:[],steps:[],decodes:0,starts:0};
 const edges=new WeakMap(),connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(dest,...rest){
   edges.set(this,dest);
   if(dest===this.context.destination){
     if(!q.meter){
       q.meter=this.context.createAnalyser();q.meter.fftSize=8192;
       connect.call(q.meter,dest)
     }
     return connect.call(this,q.meter,...rest)
   }
   return connect.call(this,dest,...rest)
 };
 q.rms=()=>{
   const a=new Float32Array(q.meter.fftSize);
   q.meter.getFloatTimeDomainData(a);
   return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)
 };
 const start=AudioBufferSourceNode.prototype.start,decode=AudioContext.prototype.decodeAudioData;
 AudioContext.prototype.decodeAudioData=function(...args){
   q.decodes++;
   if(q.bad)return Promise.reject(new Error('simulated decode error'));
   return decode.apply(this,args)
 };
 AudioBufferSourceNode.prototype.start=function(...args){
   const level=edges.get(this);
   q.starts++;
   if(this.loop)q.loops.push({src:this,level,pan:edges.get(level)});
   else if(level instanceof GainNode&&edges.get(level) instanceof StereoPannerNode)
     q.steps.push({gain:level.gain.value,pan:edges.get(level).pan.value,
        rate:this.playbackRate.value,buffer:this.buffer});
   return start.apply(this,args)
 };
 q.seams=()=>q.loops.map(({src})=>{
   const b=src.buffer,l=Math.round(src.loopStart*b.sampleRate),r=Math.round(src.loopEnd*b.sampleRate);
   let delta=0,peak=0;
   for(let ch=0;ch<b.numberOfChannels;ch++){
     const a=b.getChannelData(ch);
     delta=Math.max(delta,Math.abs(a[l]-a[r-1]));
     for(let i=l;i<r;i++)peak=Math.max(peak,Math.abs(a[i]))
   }
   return [b.duration,delta,peak]
 });
})()
"""

def verify(browser, game):
    page = new(browser, 1024, 640)
    page.add_init_script(PROBE)
    errors, requests = [], []
    page.on('pageerror', lambda err: errors.append(str(err)[:200]))
    page.on('request', lambda r: requests.append(r.url[:80]) if r.url != game.as_uri() and not r.url.startswith(('data:', 'blob:')) else None)
    js, wait, until = page.evaluate, page.wait_for_timeout, page.wait_for_function
    go(page, game)
    assert js('!sfx.ctx && !probe.decodes && !probe.starts && sfx.campus.effect("step",{})')
    page.click('#start')
    until("S.ready && S.mode==='play' && probe.loops.length===1")
    js('prefs.students=false')
    samples = {}
    def measure(label, muted=False, delay=950):
        wait(delay)
        samples[label] = value = js('probe.rms()')
        assert value == 0 if muted else 0 < value < .1, (label, value)
        print(label, round(value, 7), flush=True)
    measure('day')
    assert js('sfx.ctx.state==="running" && probe.decodes===2')
    page.keyboard.down('w')
    wait(1250)
    page.keyboard.down('Shift')
    wait(850)
    page.keyboard.up('Shift')
    page.keyboard.up('w')
    page.keyboard.press('Space')
    until('P.jumpCount>0 && P.grounded')
    assert js('probe.steps.length>=4 && probe.steps.some(s=>s.gain>1.4) && probe.steps.some(s=>s.gain<.75)')
    assert js('probe.loops.length===1')
    js('go(atlas.lookup.NKD)')
    until("probe.loops.length===2")
    measure('deck')
    assert js("probe.loops[1].level.gain.value>.17")
    js("P.yaw=Math.atan2(E.pond.pool.jet[0]-P.x,E.pond.pool.jet[1]-P.y)-PI/2")
    until('probe.loops[1].pan.pan.value>.5')
    js("P.yaw+=PI")
    until('probe.loops[1].pan.pan.value<-.5')
    page.keyboard.press('t')
    until("S.panel==='chronos'")
    js("$('timeSeek').value=1350;$('timeSeek').dispatchEvent(new Event('input'))")
    measure('timePanel', True, 500)
    page.click('#timeDone')
    until('probe.loops.length===3')
    measure('nightDeck', delay=1350)
    assert js("probe.loops[2].level.gain.value>.04 && probe.loops[0].level.gain.value<.012")
    seams = js('probe.seams()')
    assert all(sec > 12 and delta < .09 and 0 < peak < .95 for sec, delta, peak in seams), seams
    js('go(atlas.lookup.JIN)')
    measure('hall', delay=2100)
    assert js("P.surface.level.kind==='hall' && probe.loops[1].level.gain.value<.001")
    js('go(atlas.lookup.N);setLight(0)')
    measure('backOutside', delay=1650)
    page.keyboard.press('Escape')
    measure('pause', True, 550)
    page.click('#menu .soundBtn')
    page.keyboard.press('Escape')
    measure('muted', True, 450)
    assert js("!prefs.sfx && sfx.campus.effect('step',{})")
    page.keyboard.press('Escape')
    page.click('#backHome')
    measure('title', True, 450)
    page.click('#title .soundBtn')
    page.click('#start')
    measure('resumed')
    page.set_viewport_size({'width':390,'height':844})
    until('S.portrait')
    measure('portrait', True, 480)
    page.set_viewport_size({'width':1024,'height':640})
    until('!S.portrait')
    measure('landscape')
    # Simulate the visibility event with no further tick to drive the fade.
    js("""window.realUpdate=sfx.campus.update;sfx.campus.update=()=>{};
       Object.defineProperty(document,'hidden',{value:true,configurable:true});
       document.dispatchEvent(new Event('visibilitychange'))""")
    measure('hiddenWithoutTick', True, 490)
    js("""delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
          sfx.campus.update=realUpdate""")
    measure('visible')
    page.keyboard.press('p')
    until("S.mode==='photo'")
    actors=js("""()=>{
      P.yaw=0;
      const a={x:P.x+1,y:P.y,z:P.z,gait:1,speed:1.1,phase:1};
      const count=probe.starts;
      E.life.footfall(a);
      if(probe.starts!==count)return 'hidden student';
      prefs.students=true;
      E.life.footfall({...a,x:P.x+12});
      // Five metres east of the spawn is obstructed. Move to the open
      // pitch to compare the same offset without a wall in the way.
      if(G.line(P.x,P.y,P.x+5,P.y,.18))return 'missing occluder';
      E.life.footfall({...a,x:P.x+5});
      if(probe.starts!==count)return 'distant or occluded';
      P.warp(...G.map.track);P.yaw=0;
      Object.assign(a,{x:P.x+1,y:P.y,z:P.z});
      E.life.footfall(a);E.life.footfall({...a,x:P.x-1});
      E.life.footfall({...a,x:P.x+5});
      prefs.students=false;
      if(probe.starts!==count+3)return 'wrong number of starts '+(probe.starts-count);
      return probe.steps.slice(-3).map(s=>[s.gain,s.pan])
    }""")
    assert isinstance(actors,list) and actors[0][1]>.7 and actors[1][1]<-.7 and actors[2][0]<actors[0][0]*.35, actors
    assert js("""!sfx.campus.effect('camera')&&!sfx.campus.effect('tap')&&!sfx.campus.effect('warp')""")
    assert js('probe.decodes===4')
    # Also let actual gait crossings trigger the camera-mode events.
    wait(500)
    js("""()=>{
      const a=E.life.actors.find(a=>a.wait===0&&G.line(a.x,a.y,a.x+2,a.y,.33));
      P.warp(a.x+2,a.y,0);prefs.students=true;
      const footfall=E.life.footfall;
      probe.contacts=[];
      E.life.footfall=function(actor){
        const count=probe.starts;
        footfall.call(this,actor);
        if(probe.starts!==count)probe.contacts.push([S.mode,actor.id,probe.starts-count,distance(P,actor)])
      }
    }""")
    until("probe.contacts.length>=2")
    contacts=js('prefs.students=false;probe.contacts')
    assert all(mode=='photo' and n==1 and d<7 for mode,_,n,d in contacts), contacts
    wait(650)
    assert js('probe.contacts')==contacts
    page.keyboard.press('p')
    js("openSettings()")
    row = page.locator('#prefs .settingRow',has_text='游戏音效')
    row.get_by_text('关',exact=True).click()
    js('closePanel(true)')
    measure('settingsOff', True, 500)
    js('openSettings()')
    row.get_by_text('开',exact=True).click()
    js('closePanel(true)')
    measure('settingsOn')
    # Simulate rejection of both initial decodes. The other beds and
    # procedural fallback contacts must still work on the same context.
    page.reload(wait_until='domcontentloaded')
    js("probe.bad=true")
    page.click('#start')
    until('S.ready && probe.decodes===2')
    wait(400)
    assert js("!probe.loops.length && probe.decodes===2")
    js("probe.bad=false;go(atlas.lookup.NKD);sfx.sound('step')")
    until("probe.loops.length===1 && probe.steps.length>0")
    measure('waterAfterDecoderFailure')
    assert js('probe.decodes===3')
    page.reload(wait_until='domcontentloaded')
    js("window.AudioContext=window.webkitAudioContext=undefined")
    page.click('#start')
    until('S.ready && S.mode==="play"')
    assert js("!sfx.ctx && sfx.campus.effect('step',{})")
    assert not requests and not errors, (requests, errors)
    page.context.close()
    print(json.dumps(dict(rms=samples, seams=seams, actor_gain_pan=actors,
                          photo_contacts=contacts, requests=requests, errors=errors)))

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='must-audio-') as tmp, sync_playwright() as pw:
        game=Path(tmp).resolve()/'MUSTCRAFT.html'
        subprocess.run([sys.executable,'-B',root/'build.py','-o',game],check=True)
        browser=chrome(pw)
        try:
            verify(browser,game)
        finally:
            browser.close()
