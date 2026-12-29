"""Verify the homepage embed after npm run build -- --base /game-journal/."""
import mimetypes
import argparse
import base64
import os
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

from playwright.sync_api import expect, sync_playwright


DIST = Path(__file__).resolve().parents[1] / 'dist'
ORIGIN = 'http://127.0.0.1:49371'
OTHER = 'http://127.0.0.1:49372'
CASE = 'steam-4225980'
CARD = 'switch-0100ff500e34a000'


def intercept(route):
    url = urlsplit(route.request.url)
    origin = f'{url.scheme}://{url.netloc}'
    if origin in (ORIGIN, OTHER) and url.path == '/parent':
        route.fulfill(content_type='text/html', body='''<!doctype html><meta charset=utf-8>
<style>body{margin:0;background:#416050}iframe{display:block;border:0;width:100vw;height:100dvh}</style>
<script>window.received=[];addEventListener('message',e=>{
  if(e.data?.type==='loft:case')received.push({origin:e.origin,source:e.source===document.querySelector('iframe')?.contentWindow,data:e.data})
})</script>''')
    elif origin == ORIGIN and url.path.startswith('/game-journal/'):
        path = DIST / unquote(url.path.removeprefix('/game-journal/') or 'index.html')
        if path.is_file():
            mime = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
            route.fulfill(path=path, content_type='text/javascript' if path.suffix == '.js' else mime)
        else:
            route.fulfill(status=404, body='missing')
    else:
        route.abort()


def game_url(game=CASE, mode='open', query='?embed=loft'):
    return f'{ORIGIN}/game-journal/{query}#game={quote(game)}&inspect={mode}'


def insert(page, src, origin=ORIGIN):
    page.goto(origin + '/parent')
    page.evaluate('src=>{const f=document.createElement("iframe");f.src=src;document.body.append(f)}', src)
    return page.frame_locator('iframe')


def messages(page, game, actions):
    page.wait_for_function('n=>received.length>=n', arg=len(actions))
    events = page.evaluate('received')
    assert [event['data']['action'] for event in events] == actions, events
    for event in events:
        assert event['origin'] == ORIGIN and event['source'], event
        data = event['data']
        assert data['gameId'] == game, event
        expected = {'type', 'action', 'gameId'}
        if data['action'] in ('photo', 'read'):
            expected.add('href')
        assert set(data) == expected, event
    return [event['data'] for event in events]


def plain(page, frame):
    frame.locator('.mast').wait_for()
    expect(frame.locator('.site-shell')).to_have_count(1)
    assert frame.locator('html').get_attribute('data-loft-motion') is None
    assert page.evaluate('window.received || []') == []


def embed(page, src, game, mode='open', paper=False):
    frame = insert(page, src)
    frame.locator('.bench:not([data-mode="loading"])').wait_for()
    assert frame.locator('.mast').count() == 0, 'standalone navigation leaked into the iframe'
    messages(page, game, ['ready'])
    bench = frame.locator('.bench')
    stage = frame.locator('.bench-stage')
    expect(bench).to_have_attribute('data-holding', mode)
    expect(stage).to_have_attribute('data-settled', 'true')
    finish = bench.get_attribute('data-mode')
    assert finish in (('paper',) if paper else ('print', 'scan', 'label')), finish
    assert bench.evaluate('''el=>{
      const dlg=el.closest('dialog'); const none='rgba(0, 0, 0, 0)';
      return [document.body, dlg].every(x=>getComputedStyle(x).backgroundColor===none) &&
        getComputedStyle(dlg,'::backdrop').backgroundColor===none &&
        getComputedStyle(dlg,'::backdrop').backdropFilter==='none' &&
        getComputedStyle(el,'::before').content==='none' &&
        getComputedStyle(el,'::after').content==='none';
    }'''), 'embedded surfaces must leave the parent visible'
    assert bench.evaluate('e=>e.scrollWidth<=e.clientWidth'), 'horizontal overflow'
    return frame


def check_motion(page, frame):
    root = frame.locator('html')
    stage = frame.locator('.bench-stage')
    spin = frame.locator('.bench-spin')
    assert root.get_attribute('data-loft-motion') is None
    expect(spin).to_be_hidden()

    # A jump also sets settled=false before painting once.
    stage.evaluate("""el=>{
      window.paints=[]
      new MutationObserver(entries=>{
        for(const entry of entries) paints.push(performance.now())
      }).observe(el,{attributes:true,attributeFilter:['data-settled']})
    }""")

    def move(name, animated):
        stage.evaluate('()=>{paints.length=0}')
        frame.get_by_role('button', name=name, exact=True).click()
        expect(stage).to_have_attribute('data-settled', 'true', timeout=10000)
        times = stage.evaluate('()=>paints')
        assert len(times) >= 2 and (len(times) > 2) == animated, (name, times)
        if animated:
            assert times[-1] - times[0] > 200, (name, times)

    page.evaluate("""()=>{
      const room=document.documentElement
      room.setAttribute('data-apartment','')
      room.dataset.motion='on'
    }""")
    # The system requests reduced motion and there has been no explicit opt-in.
    expect(root).to_have_attribute('data-loft-motion', 'off')
    move('合上盒子', False)
    page.evaluate("document.documentElement.setAttribute('data-motion-opt-in','')")
    expect(root).to_have_attribute('data-loft-motion', 'on')
    expect(spin).to_be_visible()
    move('打开盒子', True)
    move('取出光盘', True)
    move('看看盘底', True)
    page.evaluate("document.documentElement.dataset.motion='off'")
    expect(root).to_have_attribute('data-loft-motion', 'off')
    expect(spin).to_be_hidden()
    move('放回光盘', False)
    page.evaluate("document.documentElement.removeAttribute('data-apartment')")
    expect(root).not_to_have_attribute('data-loft-motion', 'off')
    assert root.get_attribute('data-loft-motion') is None
    expect(spin).to_be_hidden()
    print('PASS live room motion opt-in, animated lid/disc/flip, pause and detach', flush=True)


def check_glass(page, frame):
    # Chromium can fill a dark iframe canvas even when the root, body,
    # dialog and backdrop all report transparent computed backgrounds.
    for light in ('off', 'on'):
        frame.locator('html').evaluate('(root, light)=>root.dataset.light=light', light)
        png = page.screenshot(clip={'x': 6, 'y': 6, 'width': 4, 'height': 4})
        rgb = page.evaluate("""async data=>{
          const img=new Image()
          img.src='data:image/png;base64,'+data
          await img.decode()
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.drawImage(img,0,0)
          return Array.from(ctx.getImageData(1,1,1,1).data).slice(0,3)
        }""", base64.b64encode(png).decode())
        assert rgb == [65, 96, 80], ('expected the parent #416050 behind the box', light, rgb)
    print('PASS light and dark pixels match the room behind the iframe', flush=True)


def run(browser, evidence):
    page = browser.new_page(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    page.set_default_timeout(10000)
    page.context.route('**/*', intercept)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    # A direct URL with the query still opens the ordinary journal.
    page.goto(game_url())
    plain(page, page)
    page.locator('.case-inspector[open]').wait_for()
    page.keyboard.press('Escape')
    expect(page.locator('.case-inspector')).to_have_count(0)
    page.get_by_role('button', name='拿起来看').click()
    page.get_by_role('button', name='抽出夹页').click()
    link = page.get_by_role('link', name='看这张截图')
    link_href = link.get_attribute('href')
    link.click()
    assert page.url.endswith(link_href), (page.url, link_href)
    page.go_back()
    expect(page.locator('.bench')).to_have_attribute('data-holding', 'leaf')
    print('PASS direct URL, Escape, native photo link and history', flush=True)

    frame = embed(page, game_url(), CASE)
    check_glass(page, frame)
    check_motion(page, frame)
    frame = embed(page, game_url(), CASE)
    if evidence:
        page.screenshot(path=evidence / 'open-1440.png')
    stage = frame.locator('.bench-stage')
    # An old room never offered a slot. A held click still lifts the disc
    # for viewing instead of leaving either document in a handoff state.
    assert stage.get_attribute('data-slot') is None
    page.mouse.click(901,390,delay=400)
    expect(frame.locator('.bench')).to_have_attribute('data-holding','media')
    frame.get_by_role('button', name='放回光盘').click()
    expect(stage).to_have_attribute('data-settled', 'true')
    messages(page, CASE, ['ready'])
    box = stage.bounding_box()
    # Drag the visible lid in its opening direction, then use the actual disc hit area.
    angle = frame.get_by_role('slider', name='盒盖角度')
    page.mouse.move(516, 415)
    page.mouse.down()
    page.mouse.move(603, 415, steps=9)
    page.mouse.up()
    assert int(angle.input_value()) < 166
    angle.fill('166')
    expect(stage).to_have_attribute('data-settled', 'true')
    page.mouse.click(901, 390)
    expect(frame.locator('.bench')).to_have_attribute('data-holding', 'media')
    frame.get_by_role('button', name='放回光盘').click()
    expect(stage).to_have_attribute('data-settled', 'true')
    x, y = box['x'] + 20, box['y'] + 24
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 45, y + 64, steps=8)
    page.mouse.up()
    assert page.evaluate('received.length') == 1, 'background drag should not close'
    frame.get_by_role('button', name='放大').click()
    frame.get_by_role('button', name='缩小').click()
    frame.get_by_role('button', name='合上盒子').click()
    expect(frame.locator('.bench')).to_have_attribute('data-holding', 'box')
    frame.get_by_role('button', name='打开盒子').click()
    frame.get_by_role('button', name='取出光盘').click()
    expect(frame.locator('.bench')).to_have_attribute('data-holding', 'media')
    frame.get_by_role('button', name='放回光盘').click()
    frame.get_by_role('button', name='抽出夹页').click()
    expect(frame.locator('.bench')).to_have_attribute('data-holding', 'leaf')
    photo = frame.get_by_role('link', name='看这张截图')
    read = frame.get_by_role('link', name='读评测')
    photo_href = photo.get_attribute('href')
    read_href = read.get_attribute('href')
    photo.click()
    for args in [{'button':'middle'},{'modifiers':['Control']}]:
        with page.context.expect_page() as popup:
            read.click(**args)
        tab = popup.value
        tab.wait_for_url('**/' + '?embed=loft' + read_href)
        tab.locator('.mast').wait_for()
        assert tab.url.endswith(read_href)
        tab.close()
        messages(page, CASE, ['ready', 'photo'])
    read.click()
    events = messages(page, CASE, ['ready', 'photo', 'read'])
    assert photo_href.startswith(f'#album&for={CASE}&photo=') and events[1]['href'] == photo_href
    assert read_href.startswith(f'#game={CASE}&read=') and events[2]['href'] == read_href
    assert page.frames[1].url == game_url() and len(page.context.pages) == 1
    frame.get_by_role('button', name='放回游戏柜').click()
    messages(page, CASE, ['ready', 'photo', 'read', 'close'])
    print('PASS transparent 3D, controls, drag, unchanged links sent to parent, close button', flush=True)

    frame = embed(page, game_url(mode='leaf'), CASE, 'leaf')
    frame.locator('.bench-stage').press('Escape')
    messages(page, CASE, ['ready', 'close'])
    frame = embed(page, game_url(CARD, 'media'), CARD, 'media')
    expect(frame.get_by_role('button', name='放回卡带')).to_be_enabled()
    frame.get_by_role('button', name='放进主机').click()
    messages(page, CARD, ['ready', 'insert'])
    frame.get_by_role('button', name='放回卡带').click()
    frame.get_by_role('button', name='取出卡带').click()
    expect(frame.get_by_role('button', name='放回卡带')).to_be_enabled()
    page.mouse.click(6, 6)
    messages(page, CARD, ['ready', 'insert', 'close'])
    print('PASS direct leaf/Escape and Switch cartridge/outside dialog', flush=True)

    frame = embed(page, game_url(CARD, 'media'), CARD, 'media')
    stage = frame.locator('.bench-stage')
    stage.evaluate("""el=>{
      window.events=[]
      el.addEventListener('loft:take-out',({detail:d})=>{
        events.push([d.kind,d.back,d.canvas.width,d.canvas.height])
        d.follow=phase=>events.push(phase)
      })
      el.dispatchEvent(new Event('loft:slot'))
    }""")
    expect(stage).to_have_attribute('data-slot','')
    rect=stage.bounding_box()
    x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
    for back in (False,True):
        if back:
            frame.get_by_role('button', name='翻到背面').click()
            expect(stage).to_have_attribute('data-settled','true')
        page.mouse.move(x,y)
        page.mouse.down()
        page.wait_for_timeout(450)
        page.mouse.move(215,699,steps=4)
        if not back:page.keyboard.press('Escape')
        page.mouse.up()
        events=stage.evaluate('()=>events.splice(0)')
        assert events[0]==['card',back,768 if back else 550,1014 if back else 660],events
        assert 'move' in events and events[-1]==('drop' if back else 'cancel'),events
        expect(frame.locator('.bench')).to_have_attribute('data-holding','media')
        messages(page,CARD,['ready'])
    print('PASS legacy held click, same-document print handoff, intact front/back and Escape',flush=True)

    frame = insert(page, game_url('absent'))
    messages(page, 'absent', ['error'])
    assert frame.locator('.mast, .case-inspector').count() == 0
    page.locator('iframe').focus()
    assert page.frames[1].evaluate('document.hasFocus()')
    page.keyboard.press('Escape')
    messages(page, 'absent', ['error', 'close'])
    page.route('**/journal-data.json', lambda r: r.fulfill(status=503, body='unavailable'))
    insert(page, game_url())
    messages(page, CASE, ['error'])
    page.unroute('**/journal-data.json')
    page.route('**/assets/load-*.js', lambda r: r.fulfill(status=503, body='unavailable'))
    frame = insert(page, game_url())
    messages(page, CASE, ['error'])
    expect(frame.get_by_role('alert')).to_be_visible()
    page.unroute('**/assets/load-*.js')
    print('PASS unknown game, failed data and failed renderer chunk', flush=True)

    frame = insert(page, game_url(), OTHER)
    plain(page, frame)
    expect(frame.locator('.case-inspector[open]')).to_be_visible()
    frame = insert(page, game_url(query=''))
    plain(page, frame)
    frame = insert(page, f'{ORIGIN}/game-journal/?embed=loft#journey')
    plain(page, frame)
    expect(frame.locator('.mast nav a[href="#journey"]')).to_have_attribute('aria-current', 'page')
    assert not errors, errors
    page.close()
    print('PASS cross-origin, unflagged iframe and non-game hash controls', flush=True)

    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', has_touch=True)
    page.set_default_timeout(10000)
    page.route('**/*', intercept)
    page.add_init_script('''const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:get.call(this,type,...args)}''')
    page.on('pageerror', lambda error: errors.append(str(error)))
    frame = embed(page, game_url(mode='media'), CASE, 'media', paper=True)
    if evidence:
        page.screenshot(path=evidence / 'paper-390.png')
    frame.get_by_role('button', name='放回光盘').tap()
    expect(frame.locator('.bench')).to_have_attribute('data-holding', 'open')
    stage = frame.locator('.bench-stage').bounding_box()
    page.touchscreen.tap(stage['x'] + 5, stage['y'] + 5)
    messages(page, CASE, ['ready', 'close'])
    assert not errors, errors
    page.close()
    print('PASS paper fallback ready and touch outside model at 390 px', flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--evidence', type=Path)
    args = cli.parse_args()
    if not (DIST / 'index.html').is_file():
        cli.error('Build the game journal with --base /game-journal/ first.')
    if args.evidence:
        args.evidence.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            run(browser, args.evidence)
        finally:
            browser.close()
