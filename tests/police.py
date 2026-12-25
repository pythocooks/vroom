"""Run with python tests/police.py http://localhost:3112/ in a fresh Chromium profile."""
import shutil
import sys

from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3112/'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 390, 'height': 690}, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    ev = page.evaluate

    def tap(label):
        page.get_by_text(label, exact=True).first.tap()

    tap('Single race')
    tap('Brooklyn Bridge')
    black = page.get_by_label('Black paint', exact=True)
    assert page.locator('.paint').count() == 7
    black.tap()
    assert ev('paint===6 && !police')
    tap('Police')
    assert page.locator('.cars.patrol .car').count() == 8
    assert page.locator('.paint[aria-pressed=true]').count() == 0
    tap('3D view')
    tap('Police')
    assert black.get_attribute('aria-pressed') == 'true'
    tap('Police')
    page.get_by_label('Next car', exact=True).tap()
    tap('Use car »')
    assert ev('police && paint===6 && car===1')
    black.tap()
    assert ev('paint===6 && !police')
    tap('Police')
    tap('Start race »')
    assert page.locator('#touch button').count() == 3
    assert ev('race.police && vehicles[0].beacons && vehicles[0].decals && vehicles.slice(1).every(v=>!v.beacons && !v.decals)')
    ev("""()=>{
      race.t=1
      for(const input of [-1,1,0]){
        keys={arrowleft:input<0,arrowright:input>0}
        for(let j=0;j<24;j++)update(.016)
        draw()
        if(!vehicles.every(v=>v.wheels.every(w=>w.rotation.x<0)))throw Error('stationary wheels')
        if(!vehicles[0].frontWheels.every(w=>Math.abs(w.rotation.y+.77*input)<.04))
          throw Error('wheel direction or centering')
        if(!vehicles.slice(1).some(v=>v.frontWheels[0].rotation.y))
          throw Error('rival steering')
      }
      keys={arrowdown:true}
      for(let j=0;j<120;j++)update(.016)
      draw()
      const stopped=vehicles[0].wheels.map(w=>w.rotation.x)
      update(.016)
      draw()
      if(race.v!==0||vehicles[0].wheels.some((w,i)=>w.rotation.x!==stopped[i]))
        throw Error('wheels move when stopped')
      keys={}
      for(let i=0;i<8;i++){
        const v=vehicle(i,colors[6],true)
        function check(condition,msg){if(!condition)throw Error(cars[i]+': '+msg)}
        dents(v,0)
        check(v.wheels.length===4 && v.frontWheels.length===2,'axles')
        rollWheels(v,v.tireRadius*Math.PI/2)
        for(const w of v.wheels)check(Math.abs(w.rotation.x+1.3*Math.PI/2)<1e-6,'30 percent faster wheel spin')
        for(const input of [-1,1,0]){
          steerWheels(v,input)
          check(v.frontWheels.every(w=>w.batch && w.rotation.y===-.77*input),'wheel turn')
          for(const w of v.wheels){
            const axis=V(1,0,0).applyQuaternion(w.quaternion)
            const yaw=v.frontWheels.includes(w)?-.77*input:0
            check(axis.distanceTo(V(Math.cos(yaw),0,-Math.sin(yaw)))<1e-6,'axle wobble')
          }
        }
        check(v.lightRanges.length===2 && v.beacons.length===2,'roof bar')
        const rgb=v.batch.geometry.attributes.color
        const red=v.lightRanges[0][0],blue=v.lightRanges[1][0]
        flashLightbar(v,0)
        const bright=rgb.getX(red),dim=rgb.getZ(blue)
        brakeLights(v,true)
        flashLightbar(v,softLights.matches?.88:.48)
        check(rgb.getX(red)<bright && rgb.getZ(blue)>dim && v.lit,'flashing with brakes')
        const {uv,position}=v.decals.geometry.attributes
        check(uv.count===position.count && uv.count>=24,'door, hood and rear markings')
        const before=position.array.slice()
        const restored=()=>before.every((x,n)=>x===position.array[n])
        dents(v,75)
        check(!restored(),'damage')
        dents(v,0)
        check(restored(),'repair')
        release(v)
      }
    }""")
    page.locator('#pause').tap()
    ev("""()=>{
      const old=newRace(25)
      old.manual=true
      delete old.police
      old.t=0
      localStorage.nycAutoGas='off'
      localStorage.nyc3Circuit=JSON.stringify(old)
    }""")
    page.reload()
    tap('Resume circuit')
    tap('Resume »')
    page.wait_for_function('race.gear>1 && race.v>5')
    assert ev("race.paint===6 && race.points===25 && !('manual' in race) && !race.police")
    assert ev('vehicles.every(v=>!v.beacons && !v.decals)')
    assert not errors, errors
    print('Black paint, police controls, all eight light bars and markings, damage and legacy saves passed')
