"""Exercise single race selection against a running game with Playwright Chromium.

Run python tests/routes.py http://localhost:3112/ with a fresh test browser.
The two simulated finishes only affect this disposable browser's local storage.
"""
import shutil
import sys

from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3112/'
routes = ['Brooklyn Bridge', 'Central Park', 'Times Square', 'Hudson Run', 'Midtown Night', 'Coney Island']
variants = ['Standard', 'Mirror', 'Reverse', 'Mirror + Rev']
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 390, 'height': 690},has_touch=True,is_mobile=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    evaluate = page.evaluate

    def tap(label):
        page.get_by_text(label, exact=True).first.tap()

    def pause():
        page.locator('#pause').tap()

    def assert_race(index):
        assert evaluate('[state,selectedRoute,race.id]') == ['race', index, index]
        assert evaluate('renderer.info.render.calls') > 0
        assert evaluate("Math.abs(roadLength-lapLength(race.id))<.01")
        assert evaluate("scene.getObjectByName('Launch ramps').material.map.isTexture")

    def finish():
        evaluate('race.d=roadLength*3-.001;race.v=85;race.t=205;update(.01)')

    tap('Single race')
    paths = []
    for vi, variant in enumerate(variants):
        tap(variant)
        for i, name in enumerate(routes):
            index = vi * 6 + i
            assert evaluate('selectedRoute') // 6 == vi
            page.locator('.tile img').nth(i).tap()
            assert evaluate('selectedRoute') == index
            label = page.locator('.routeLine').inner_text().lower()
            assert name.lower() in label and variant.lower() in label
            if i == 0:
                page.locator('.car').nth(5).tap()
                page.locator('.paint').nth(2).tap()
                tap('Police')
            tap('Start race »')
            assert_race(index)
            assert evaluate('[race.car,race.paint,race.police]') == [5,2,True]
            # Check actual geometry as well as the course label.
            paths.append(evaluate('path.filter((_,j)=>j%30===0).map(o=>o.p.toArray().map(Math.round))'))
            pause()
            if i == 3:
                tap('Restart race')
                assert_race(index)
                pause()
                tap('Resume »')
                assert_race(index)
                pause()
            if index == 23:
                tap('Resume »')
                finish()
                page.locator('input').fill('NY Test')
                tap('Save time')
                tap('Retry')
                assert_race(index)
                pause()
            tap('Change track')
        print(variant, 'passed', flush=True)
    assert len(set(map(str, paths))) == 24
    tap('‹ Back')
    tap('Leaderboard')
    assert 'NY TEST' in page.locator('.entries').inner_text().upper()
    page.locator('.next').tap()
    page.locator('.next').tap()
    tap('Mirror')
    tap('Race this route »')
    tap('Start race »')
    assert_race(7)
    pause()
    tap('Main menu')
    tap('Circuit')
    tap('Choose car »')
    tap('Start race »')
    assert_race(0)
    finish()
    tap('Skip')
    tap('Next race »')
    assert_race(1)
    evaluate('race.d=roadLength+123;race.t=92;race.damage=14')
    pause()
    tap('Save & exit')
    page.reload()
    tap('Resume circuit')
    tap('Resume »')
    assert_race(1)
    assert evaluate('race.d>roadLength && race.damage===14 && race.police && vehicles[0].beacons && vehicles.slice(1).every(o=>!o.beacons)')
    assert evaluate('circuit && saved().layoutVersion===7')
    evaluate('race.d=roadLength+222')
    pause()
    tap('Save & exit')
    assert evaluate('saved().d>=roadLength+222')
    assert not errors, errors
    print('Passed all 24 routes, retry, leaderboard, circuit and reload:', url)
