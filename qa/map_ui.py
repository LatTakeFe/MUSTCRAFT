"""Exercise map controls, point coverage and labels in a standalone offline build."""
import argparse
from pathlib import Path
import shutil
import tempfile

from playtest import Check
from shoot import chrome, root, sync_playwright


def verify(browser, source, screens, touch):
    check = Check(browser, source, None, touch)
    p, js, click, wait = check.page, check.js, check.click, check.wait
    check.launch()
    if touch:
        p.set_viewport_size(dict(width=667, height=375))
        click('#miniWrap')
    else:
        check.key('m')
    wait("S.panel==='atlas'")
    p.wait_for_timeout(300)  # allow the panel opening animation to finish
    check.screen = screens
    suffix = '-touch' if touch else ''

    def snapshot(name):
        check.snap(name + suffix)

    def ids():
        return js("$$('#list .destination').map(b=>b.dataset.id)")

    def tap(x, y):
        r = p.locator('#map').bounding_box()
        (p.touchscreen.tap if touch else p.mouse.click)(x+r['x'], y+r['y'])

    def layout():
        assert js("""()=>['atlas','mapSidebar','mapFilters','list','chosen','mapLayers']
          .every(id=>$(id).scrollWidth<=$(id).clientWidth+1) &&
          $('list').clientHeight>=75 && $('atlas').getBoundingClientRect().bottom<=innerHeight""")

    def coverage():
        # Inspect the actual labels painted and all click targets at default scale.
        result = js("""()=>{
          const c=$('map').getContext('2d'),letters=[],fill=c.fillText;
          c.fillText=function(text,x,y,...args){
            if(/^[A-R]$/.test(text))letters.push([text,x,y]);
            fill.call(this,text,x,y,...args)
          };
          try{atlas.draw()}finally{c.fillText=fill}
          const pins=atlas.hit,ids=pins.flatMap(([,,v])=>v.gate?[]:(v.items||[v]).map(q=>q.id));
          return {ids,letters:letters.map(t=>t[0]),
            missing:atlas.bg.labels.map(t=>t[0]).filter(t=>!letters.some(l=>l[0]===t)),
            overlap:pins.some(([x,y],i)=>pins.slice(i+1).some(([u,v])=>Math.hypot(u-x,v-y)<19)
              ||letters.some(([,u,v])=>Math.hypot(u-x,v-y)<15)),count:pins.length}
        }""")
        assert not result['missing'] and not result['overlap'], result
        assert sorted(result['ids']) == sorted(ids()), result
        return result['count']

    def distance():
        wait(r"""/步行 \d+ m$/.test($('chosenInfo').textContent)""", timeout=30000)
        assert js("""()=>{
          const e=$('chosenInfo').querySelector('.walkLength'),r=e.getBoundingClientRect();
          return r.width>36&&r.height>8&&r.bottom<=innerHeight&&r.right<=innerWidth&&
            e.textContent==='步行 '+Math.round(atlas.planTo(atlas.chosen).metres)+' m'
        }""")
        layout()

    assert p.locator('#tabs button').count() == 3
    all_ids = ids()
    assert len(set(all_ids)) == len(all_ids) == 117
    count = coverage()
    assert count < 60
    layout()
    wait("atlas.distances.cache.size>=10", timeout=30000)
    snapshot('overview')
    x, y, members = js("""()=>{
        const [x,y,g]=atlas.hit.find(([,,v])=>v.items?.length>2);
        return [x,y,g.items.map(it=>it.id)]
    }""")
    tap(x, y)
    assert sorted(ids()) == sorted(members) and js("atlas.z>1")
    layout()
    snapshot('cluster')
    click('#list [data-id="' + members[-1] + '"]')
    assert js('atlas.chosen.id') == members[-1]
    distance()
    click('#mapUnpack')
    assert ids() == all_ids and js('atlas.z===1&&!atlas.floorView')
    if touch:
        r = p.locator('#map').bounding_box()
        cdp = p.context.new_cdp_session(p)
        for event, span in [('Start', 30), ('Move', 60), ('End', 0)]:
            points = [dict(x=r['x']+160+i*span, y=r['y']+155, id=i+2) for i in (-1, 1)]
            cdp.send('Input.dispatchTouchEvent', dict(type='touch'+event, touchPoints=points if span else []))
        wait('atlas.z>1.5&&!atlas.chosen')
    else:
        click('#mapPlus')
        assert js('atlas.z>1')
        click('#mapMinus')
    click('#mapReset')
    for tab, n in [('new', 19), ('photo', 11), ('all', 117)]:
        click('[data-tab="'+tab+'"]')
        assert len(ids()) == n
        coverage()

    categorized = set()
    for option in p.locator('#mapCategory option').all_text_contents()[1:]:
        p.select_option('#mapCategory', label=option)
        assert 0 < len(ids()) < 117
        categorized.update(ids())
        coverage()
    assert categorized == set(all_ids)
    p.select_option('#mapCategory', label='运动场馆')
    p.select_option('#mapFloor', 'JH')
    assert len(ids()) == 5 and js("!atlas.chosen&&P.surface===G")
    click('#floorTitle')
    assert js("!atlas.floorView&&$('mapCategory').value==='运动场馆'")
    p.select_option('#mapCategory', '')
    for floor in ('JH', 'RL', 'P2', 'NRT'):
        p.select_option('#mapFloor', floor)
        assert js("""f=>atlas.floorView.level.id===f&&!atlas.chosen&&P.surface===G&&
            atlas.filtered.length===atlas.levels.places.filter(q=>q.level===f).length&&
            atlas.hit.filter(([,,v])=>v.gate).length===atlas.levels.ports.filter(p=>p.level===f).length""", floor)
        layout()
        x, y, gate = js("""()=>{const [x,y,v]=atlas.hit.find(([,,q])=>q.gate);return [x,y,v.id]}""")
        tap(x, y)
        assert js('atlas.chosen.id') == gate
        distance()
        click('#floorTitle')
        assert ids() == all_ids and js('!atlas.floorView&&atlas.z===1')
    p.select_option('#mapFloor', 'JH')
    click('[data-id="JIN"]')
    distance()
    snapshot('gym')
    p.fill('#query', '火箭')
    click('[data-id="NW"]')
    assert js("atlas.chosen.id==='NW'&&!atlas.floorView")
    distance()
    p.fill('#query', '流通服务台')
    assert not ids()
    p.fill('#query', '图书馆门前')
    click('[data-id="NDOOR"]')
    distance()
    assert js("!atlas.chosen.level&&!atlas.floorView&&atlas.g.map.levels.NRT.kind==='terrace'")
    snapshot('library')
    click('#teleport')
    wait("!S.panel&&P.surface===G&&!S.action")
    check.independent()
    print('Map OK', p.viewport_size, count, 'overview targets, 117 places, 4 floor plans,',
          js('G.map.drives.length'), 'roads', flush=True)
    p.context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--file', type=Path, default=root/'MUSTCRAFT.html')
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='mustcraft-map-') as folder, sync_playwright() as pw:
        source = Path(folder).resolve()/'MUSTCRAFT.html'
        shutil.copyfile(args.file, source)
        browser = chrome(pw)
        try:
            for touch in (False, True):
                verify(browser, source, args.screens, touch)
        finally:
            browser.close()
