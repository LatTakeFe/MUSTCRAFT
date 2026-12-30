"""Check offline map distances against the walking network, including changes of floor."""
import argparse
from pathlib import Path
import shutil
import tempfile
import time

from playtest import Check
from shoot import chrome, root, sync_playwright


def verify(browser, source, touch=False, fallback=False):
    check = Check(browser, source, None, touch)
    p, js, click, wait = check.page, check.js, check.click, check.wait
    if fallback:
        p.add_init_script("window.Worker = undefined")
    check.launch()
    if touch:
        p.set_viewport_size(dict(width=667, height=375))

    def show():
        if touch:
            click('#miniWrap')
        else:
            check.key('m')
        wait("S.panel==='atlas'")

    def row(code):
        return '#list [data-id="' + code + '"]'

    def read(code):
        wait(r"""code=>{
          const item=$('list').querySelector('[data-id="'+code+'"] .walkLength');
          return item && /\d+ m$/.test(item.textContent)
        }""", arg=code, timeout=30000)
        actual = p.locator(row(code) + ' .walkLength').inner_text()
        expected = js("id=>Math.round(atlas.planTo(atlas.lookup[id]).metres)", code)
        assert actual == f'步行 {expected} m', (code, actual, expected)
        return expected

    def choose(code):
        p.fill('#query', code)
        click(row(code))
        value = read(code)
        assert js("$('chosenInfo').textContent").endswith(f'步行 {value} m')
        return value

    def guide(code, value):
        click('#routeTo')
        wait("code=>!S.panel&&(S.journey||S.goal)?.id===code", arg=code)
        label = p.locator('#navTag span').inner_text()
        assert label.endswith(f'　{value} m'), (code, label, value)
        wait("!$('way').hidden")
        leg = js("""()=>Math.round(S.route.slice(1).reduce((sum,[x,y],i)=>
          sum+Math.hypot(x-S.route[i][0],y-S.route[i][1]),0))""")
        assert js("$('way').textContent.trim()").endswith(f'{leg} m')
        click('#cancelNav')

    start = time.monotonic()
    show()
    if not touch and not fallback:
        metres = read('IUP')
        assert metres > js('distance(P,atlas.lookup.IUP)') + 50
        print('IUP from spawn', metres, 'm, ready in', round(time.monotonic()-start, 2), 's', flush=True)
        wait("atlas.distances.cache.size===atlas.all.length", timeout=60000)
        assert js("atlas.all.every(q=>Number.isFinite(atlas.distances.cache.get(q)))")
        assert js("atlas.distances.worker instanceof Worker")
        print('All', js('atlas.all.length'), 'rows computed in', round(time.monotonic()-start, 2), 's', flush=True)
        # Compare the asynchronous list to the foreground navigation code
        # for every destination, including trips that end on another level.
        mismatches = js("""()=>atlas.all.filter(q=>{
            const metres=atlas.distances.cache.get(q),route=atlas.planTo(q);
            const node=$('list').querySelector('[data-id="'+q.id+'"] .walkLength');
            return !route||Math.abs(route.metres-metres)>1e-4||
              node?.textContent!=='步行 '+Math.round(route.metres)+' m'
        }).map(q=>q.id)""")
        assert not mismatches, mismatches
    for code in ('IUP', 'NRT', 'JIN'):
        guide(code, choose(code))
        show()
    # Switch origin before the old list can finish. A late response from
    # the previous surface must never repaint a row in the new view.
    click(row('JIN'))
    click('#teleport')
    wait("P.surface.level?.id==='JH'&&!S.panel")
    show()
    guide('RLB', choose('RLB'))
    show()
    assert choose('JIN') == 0
    assert js('!!atlas.distances.fallback') == fallback
    check.independent()
    print('Walking distances OK', 'touch' if touch else 'desktop', 'main thread' if fallback else 'worker', flush=True)
    p.context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--file', type=Path, default=root/'MUSTCRAFT.html')
    parser.add_argument('--fallback', action='store_true', help='Also simulate a browser without Web Workers')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='mustcraft-walk-') as work, sync_playwright() as pw:
        source = Path(work).resolve()/'MUSTCRAFT.html'
        shutil.copyfile(args.file, source)
        b = chrome(pw)
        try:
            verify(b, source)
            verify(b, source, touch=True)
            if args.fallback:
                verify(b, source, fallback=True)
        finally:
            b.close()
