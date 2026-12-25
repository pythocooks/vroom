"""Test tire contact, spray, timing and scene reuse in a running game."""
import shutil
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/')
    page.evaluate("""()=>{
      const check=(test,msg)=>{if(!test)throw Error(msg)}
      selectedRoute=2
      car=6
      start()
      race.bots=[]
      obstacles=[]
      race.t=1
      race.v=100
      const step=()=>{for(let i=0;i<10;i++)update(.016);draw()}
      const {marks,smoke,samples}=tireEffects
      step()
      check(!marks.visible&&!smoke.visible,'straight')
      race.steering=.1
      tireContact(race,race)
      race.t+=.03;race.d+=1
      tireContact(race,race)
      check(!samples.length,'gentle steering leaves the road clean')
      race.steering=0
      keys.arrowright=true
      step()
      check(marks.visible&&smoke.visible,'turn')
      check(marks.geometry.drawRange.count===samples.length*12,'paired tire strips')
      const count=samples.length
      draw()
      check(count===samples.length,'duplicate on redraw')
      race.jump=2
      step()
      check(samples.length===count,'airborne')
      drawTireEffects(race.t+.55)
      check(marks.visible&&!smoke.visible,'smoke fade')
      drawTireEffects(race.t+1.4)
      check(!marks.visible&&!smoke.visible,'tread fade')
      start()
      check(!tireEffects.samples.length&&!tireEffects.marks.visible,'restart')
      race.t=1
      race.bots=[]
      keys.arrowleft=true
      keys.arrowdown=true
      step()
      check(!tireEffects.samples.length,'standing still')
      keys.arrowdown=false
      race.v=92
      step()
      check(tireEffects.marks.visible&&tireEffects.smoke.visible,'left turn')
      pauseRace()
    }""")
    assert not errors,errors
    print('Both directions, paired tracks, smoke, air, fade, standstill and restart passed')
