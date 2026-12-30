"""Offline Chrome checks for the Student rig and wardrobe. Pass a built HTML file."""
import argparse
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from shoot import chrome, new, go, sync_playwright


def check(browser, html, output, touch):
    p = new(browser, 667, 375, True, 2) if touch else new(browser, 1440, 900)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    p.on('request', lambda r: errors.append(r.url[:100]) if
         r.url.startswith(('http:', 'https:', 'file:')) and r.url != html.resolve().as_uri() else None)
    click = p.tap if touch else p.click
    js = p.evaluate
    key = p.keyboard.press

    def snap(name):
        if output:
            p.wait_for_timeout(250)
            p.screenshot(path=output / (name + '.jpg'), quality=96)

    def open_wardrobe():
        key('c')
        p.wait_for_function('S.panel==="dresser" && uiDraft.thumbs.every(t=>t.naturalWidth>0)')
        p.wait_for_timeout(250)

    def choose(k, n):
        click(f'[data-option="{k}"][data-index="{n}"]')
        assert js('([k,n])=>uiDraft.q[k]===n', [k, n])

    legacy = dict(hair=3, hue=2, face=2, eye=4, tone=0, glasses=2, shirt=1, bag=5)
    go(p, html)
    if touch:
        js("v=>localStorage.setItem('mustcraft.v1.look',JSON.stringify(v))", legacy)
        p.reload(wait_until='domcontentloaded')
    click('#start')
    p.wait_for_function('S.ready && S.mode==="play"', timeout=90000)
    assert js('!prefs.third && !character.head.visible && character.parts.every(o=>o.arm.visible&&o.leg.visible)')
    original = js('look')
    if touch:
        assert all(original[k] == v for k, v in legacy.items())
        assert js('look.outfit===0 && look.pants===0 && look.gear===0')
    open_wardrobe()
    assert js('STYLE.every(([key,,values])=>values.every((v,i)=>document.querySelector(\'[data-option="\'+key+\'"][data-index="\'+i+\'"]\')))')
    if touch:
        click('#headshot')
        snap('legacy-landscape')
        click('#headshot')
    else:
        snap('student')
    for section in ['hair', 'face', 'mouth', 'outfit', 'preset']:
        click(f'[data-section="{section}"]')
        assert js("""k=>{const r=uiDraft.rows[k].getBoundingClientRect(),s=$('styleList').getBoundingClientRect();
          return r.top<s.bottom-24 && r.bottom>s.top && $('styleList').scrollWidth<=$('styleList').clientWidth}""", section), section
    stats = js("""()=>{
     const u=uiDraft,out=[];
     if(Student.presets.length<6)throw Error('Missing presets');
     const invalid=new Student({hair:-1,tone:99,shirt:'2',eye:null,brow:1.5});
     if(JSON.stringify(invalid.cfg)!==JSON.stringify(STYLE0))throw Error('Invalid styles');
     invalid.dispose();
     for(const [i,q] of Student.presets.entries()){
      if(!Object.entries(q).every(([k,v])=>k in STYLE0&&Number.isInteger(v)))throw Error('Non-config preset');
      u.rows.preset.children[i].click();
      const a=u.actor;
      a.perspective(true);
      if(a.head.visible||a.waist.visible||a.parts.some(o=>!o.arm.visible))throw Error('First person');
      a.perspective(false);
      for(const args of [[],[1.5,1,1,true,0,4.61],[3,1,1,false,1,1],[1,.5,0,true,0,1,true]]){
       a.pose(...args);a.root.updateMatrixWorld(true);
       if(a.parts.length!==2||a.eyes.length!==2||!a.head.visible)throw Error('Missing joints');
       a.root.traverse(o=>{
        if(!o.matrixWorld.elements.every(Number.isFinite))throw Error('Bad transform');
        if(o.isMesh&&Object.values(o.geometry.attributes).some(attr=>!attr.array.every(Number.isFinite)))throw Error('Bad vertex')
       })
      }
      for(const close of [true,false]){
       u.close=close;
       for(let n=0;n<8;n++){
        u.angle=n*Math.PI/4;u.draw();
        const v=new T.Vector3();
        (close?a.head:a.root).traverse(o=>{
         if(!o.isMesh)return;
         const pos=o.geometry.attributes.position;
         for(let j=0;j<pos.count;j++){
          v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld).project(u.eye);
          if(Math.max(Math.abs(v.x),Math.abs(v.y))>=1)throw Error('Clipped '+[i,n,close,v.x,v.y])
         }
        })
       }
      }
      const {calls,triangles}=u.view.info.render;
      out.push([calls,triangles])
     }
     return out
    }""")
    print('landscape' if touch else 'desktop', 'draw calls, triangles', stats, flush=True)
    assert max(r[0] for r in stats) < 32
    click('[data-preset="2"]')
    click('#headshot')
    click('[data-section="face"]')
    if touch:
        snap('portrait-landscape')
        p.set_viewport_size(dict(width=568, height=320))
        p.wait_for_timeout(300)
        assert js('$("styleList").scrollWidth<=$("styleList").clientWidth')
        click('[aria-label="向右转"]')
        assert js('uiDraft.angle>.5')
    else:
        snap('portrait')
        box = p.locator('#model3d').bounding_box()
        x, y = box['x'] + 140, box['y'] + 130
        before = js('uiDraft.angle')
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x + 135, y, steps=6)
        p.mouse.up()
        assert abs(js('uiDraft.angle') - before) > 1
    click('[aria-label="正面"]')
    assert js('uiDraft.angle===0')
    click('#restoreLook')
    assert js('uiDraft.q') == original
    choose('hair', 5)
    click('#dresser .close')
    assert js('look') == original
    open_wardrobe()
    if not touch:
        click('[data-preset="1"]')
    choose('hair', 1)
    choose('glasses', 2)
    for k, n in [('eyeShape', 2), ('spacing', 1), ('brow', 3), ('mouth', 1), ('detail', 1),
                 ('outfit', 1), ('pants', 1), ('gear', 1), ('shirt', 4), ('bag', 2)]:
        choose(k, n)
    if not touch:
        click('[data-section="outfit"]')
        snap('jacket')
    saved = js('uiDraft.q')
    click('#saveLook')
    assert js('character.cfg') == saved
    key('v')
    p.wait_for_function('prefs.third&&character.head.visible')
    p.reload(wait_until='domcontentloaded')
    assert js('look') == saved and js('!prefs.third')
    assert not errors, errors
    p.context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('html', type=Path)
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        game = Path(temp) / 'MUSTCRAFT.html'
        copyfile(args.html, game)
        browser = chrome(pw)
        for mobile in (False, True):
            check(browser, game, args.screens, mobile)
        browser.close()
