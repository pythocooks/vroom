"""Run python tests/gestures.py [game URL] with Python Playwright and Chromium."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/'
errors = []

def test_controls(browser, width, height):
    page = browser.new_page(has_touch=True, is_mobile=True, viewport=dict(width=width, height=height))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(8000)
    page.goto(url)
    ev = page.evaluate
    client = page.context.new_cdp_session(page)
    def tap(label):
        page.get_by_text(label, exact=True).first.tap()
    def point(x, y, finger=1):
        return dict(x=x, y=y, id=finger)
    def key_point(key, finger=2):
        box = page.locator('[data-key='+key+']').bounding_box()
        return point(box['x']+box['width']/2, box['y']+box['height']/2, finger)
    def touch(action,*points):
        client.send('Input.dispatchTouchEvent', dict(type='touch'+action, touchPoints=list(points)))
        # Synchronize with Chromium dispatch, including coalesced pointer moves.
        ev("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
    def steering_response():
        # Compare movement from the same starting line, with the active input.
        return ev("""()=>{
          const snapshot=race
          race=newRace()
          race.t=1;race.v=50;race.hitAt=-10
          for(let i=0;i<12;i++)update(.012)
          const x=race.x
          race=snapshot
          return x
        }""")
    def launch():
        tap('Single race')
        tap('Times Square')
        tap('Start race »')
        assert ev('race.id === 2')
    ev('localStorage.nycAutoGas="off"')
    page.reload()
    launch()
    assert page.locator('#touch button').count()==3
    assert page.locator('[data-key=arrowup],.shift,.autoGas').count()==0
    x,y = width/2,height*.55
    center,left,right = point(x,y),point(x-90,y),point(x+90,y)
    brake = key_point('arrowdown')
    ev('race.t=0')
    page.wait_for_function('race.v>5')
    touch('Start', center)
    touch('Move',point(x+3,y-40))
    assert ev('steeringTouch.value===0')
    neutral=steering_response()
    touch('Move',point(x-22,y))
    assert ev('steeringTouch.value<0 && steeringTouch.value>-1')
    gentle=steering_response()
    touch('Move',left)
    assert ev('steeringTouch.value===-1')
    assert steering_response()<gentle<neutral
    touch('Start',left,brake)
    assert ev('keys.arrowdown && steeringTouch.value===-1')
    touch('Move',right,brake)
    assert ev('steeringTouch.value===1 && keys.arrowdown')
    touch('Cancel')
    assert ev('!steeringTouch && !keys.arrowdown')
    ev('race.v=55')
    touch('Start',brake)
    page.wait_for_function('race.v===0&&vehicles[0].lit')
    touch('End')
    page.wait_for_function('race.v>5&&!vehicles[0].lit')
    touch('Start',center)
    touch('Move',right)
    assert steering_response()>neutral
    touch('End')
    assert ev('!steeringTouch')
    page.locator('#pause').tap()
    assert page.locator('.autoGas').count()==0
    tap('Resume »')
    assert ev('!keys.arrowdown')
    print('PASS',width,height,flush=True)
    page.close()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'))
    test_controls(browser,390,690)
    test_controls(browser,844,390)
    desktop=browser.new_page()
    desktop.goto(url)
    desktop.evaluate('selectedRoute=3;start();race.t=0')
    desktop.wait_for_function('race.v>10')
    desktop.keyboard.down('s')
    desktop.wait_for_function('race.v===0')
    desktop.keyboard.up('s')
    desktop.wait_for_function('race.v>4')
    desktop.keyboard.press('z')
    assert desktop.evaluate('race.gear===1')
    assert not errors, errors
    print('Desktop defaults and touch controls passed')
