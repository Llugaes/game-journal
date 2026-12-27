"""Check reading, navigation and physical editions with an isolated Chromium.
Usage: python scripts/check-browser.py https://llugaes.github.io/game-journal/
Requires Python Playwright and its Chromium. Does not access a user profile.
"""
from pathlib import Path
import json
import os
import sys

from playwright.sync_api import sync_playwright


def visit(page, base, route):
    page.goto(base + '#' + route, wait_until='domcontentloaded')
    page.locator('main h1').first.wait_for()
    assert page.locator('main>section').count() == 1, route
    assert page.locator('main h1').count() == 1, route
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), route


def check(browser, base, width):
    page = browser.new_page(viewport={'width': width, 'height': 820}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    for route, selector in [('shelf', '.shelf-page'), ('journey', '.journey'), ('album', '.album')]:
        visit(page, base, route)
        assert page.locator(selector).count() == 1
    visit(page, base, 'game=steam-1030300')
    card = page.locator('.detail-actions .share-entry')
    card.click()
    page.wait_for_selector('.card-dialog[open] .card-proof img')
    assert page.locator('.card-info input').input_value().endswith('#game=steam-1030300')
    page.keyboard.press('Escape')
    page.wait_for_selector('.card-dialog', state='hidden')
    assert card.evaluate('el=>el===document.activeElement')
    page.locator('.screenshot-open').first.click()
    page.wait_for_selector('dialog[open]')
    assert page.locator('dialog[open]').count() == 1
    photo = page.url.split('photo=')[-1]
    page.locator('.viewer-caption .share-entry').click()
    page.wait_for_selector('.card-dialog[open] .card-proof img')
    assert page.locator('.card-info input').input_value().endswith('#album&for=steam-1030300&photo=' + photo)
    page.keyboard.press('ArrowRight')
    assert page.url.endswith(photo)
    page.keyboard.press('Escape')
    page.wait_for_selector('.card-dialog', state='hidden')
    assert page.locator('.photo-viewer[open]').count() == 1
    page.keyboard.press('ArrowRight')
    page.go_back()
    page.wait_for_selector('dialog[open]', state='hidden')
    assert page.url.endswith('#game=steam-1030300')

    pending = []
    pattern = '**/media/reviews/**'
    def hold(route):
        pending.append(route)
    page.route(pattern,hold)
    jacket = '**/media/jackets/steam-3259780.webp'
    page.route(jacket,hold)
    visit(page, base, 'game=steam-3259780')
    page.locator('.spoiler summary').first.click()
    cover = page.locator('.case-cover > img')
    assert cover.evaluate('img=>img.naturalWidth===0')
    reserved = page.locator('.game-case').evaluate('el=>el.offsetHeight')
    # Intrinsic dimensions must reserve the space even before a slow image arrives.
    heights = page.locator('.review-markdown img[width][height]').evaluate_all(
        'imgs=>imgs.map(i=>Math.round(i.getBoundingClientRect().height))')
    assert heights and min(heights)>0, heights
    while pending:
        pending.pop().continue_()
    page.unroute(pattern,hold)
    page.unroute(jacket,hold)
    link = page.locator('.more-reading a').first
    link.scroll_into_view_if_needed()
    link.focus()
    scroll = page.evaluate('window.scrollY')
    link.click()
    page.wait_for_selector('.game-detail .back-link:has-text("上一盒")')
    page.locator('.back-link').click()
    page.wait_for_selector('.spoiler[open]')
    assert abs(page.evaluate('window.scrollY') - scroll) < 5
    cover.evaluate('img=>img.decode()')
    assert page.locator('.game-case').evaluate('el=>el.offsetHeight') == reserved
    assert abs(page.evaluate('window.scrollY') - scroll) < 5
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('.spoiler')
    assert not page.locator('.spoiler[open]').count()

    if width == 390:
        groups = json.loads((Path(__file__).resolve().parents[1]/'data/editions.json').read_bytes())
        for group in groups:
            for game in group:
                page.evaluate("id=>location.hash='game='+id",game)
                expected = sorted(set(group) - {game})
                page.wait_for_function("""ids=>JSON.stringify([...document.querySelectorAll('.editions a')]
                    .map(e=>e.hash.slice(6)).sort())===JSON.stringify(ids)""",arg=expected)
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(len(groups), 'groups checked')
    assert not errors, errors
    print('Passed',width)
    page.close()


if __name__ == '__main__':
    url = sys.argv[1].rstrip('/') + '/' if len(sys.argv)>1 else 'http://localhost:4173/game-journal/'
    with sync_playwright() as ctx:
        instance = ctx.chromium.launch(headless=True, executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'))
        for size in [390, 1320]:
            check(instance, url, size)
        instance.close()
