"""Playwright integration checks for audio ownership, contacts and finish camera."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3112/'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('chromium'))
    context = b.new_context(viewport={'width': 390,'height': 690},has_touch=True,is_mobile=True)
    errors = []
    context.on('page',lambda p:p.on('pageerror',lambda e:errors.append(str(e))))
    page = context.new_page()
    page.goto(url)
    ev = page.evaluate
    def tap(s):
        page.get_by_text(s,exact=True).first.tap()
    tap('Controls & sound')
    page.wait_for_function('sounds.music?.src && sounds.motor')
    ev('window.song=sounds.music.src')
    for label in ['‹ Back','Single race','Times Square','‹ Back','‹ Back','Leaderboard','‹ Back','Controls & sound']:
        tap(label)
        assert ev('song===sounds.music.src')
    tap('Music on')
    page.wait_for_function('!sounds.music.src')
    tap('Music off')
    page.wait_for_function('sounds.music.src')
    assert ev('song!==sounds.music.src&&sounds.music.offset>0')
    second = context.new_page()
    second.goto(url)
    second.get_by_text('Single race',exact=True).tap()
    second.wait_for_function('sounds.music?.src')
    page.wait_for_function('!sounds.music.src&&!audioOwner')
    page.bring_to_front()
    tap('‹ Back')
    second.wait_for_function('!sounds.music.src&&!audioOwner')
    second.close()
    print('One soundtrack across menus, music toggles and two tabs',flush=True)
    tap('Single race')
    tap('Coney Island')
    tap('Start race »')
    page.wait_for_function('sounds.motor.src')
    ev('window.motor=sounds.motor.src')
    page.keyboard.down('ArrowDown')
    page.wait_for_function('vehicles[0].lit')
    page.keyboard.up('ArrowDown')
    page.wait_for_function('!vehicles[0].lit')
    assert ev('sounds.motor.src===motor')
    print(ev("""()=>{
      function check(v,m){if(!v)throw Error(m)}
      const step=roadLength/N
      for(const b of [race,race.bots[0]]){
        const ramp=launches[0],tire=widths[modelOf(race,b)]/2-.105
        for(const side of [-1,1]){
          b.jump=b.vy=0;b.onRamp=false
          b.d=(ramp.j+2)*step
          b.x=ramp.x+side*(rampHalfWidth+tire+.28)
          rideRamp(race,b,.016,51)
          check(!b.jump,'outside ramp')
          b.x=ramp.x+side*(rampHalfWidth+tire)
          rideRamp(race,b,.016,51)
          check(b.jump>1.4&&b.bank,'one wheel late entry')
          let peak=0
          for(let i=0;i<80;i++){
            b.d+=.51;rideRamp(race,b,.01,51)
            peak=Math.max(peak,b.jump)
          }
          check(peak>2.75&&peak<3.8&&!b.jump,'launch and landing')
        }
      }
      const props=obstacles
      for(const ai of [true,false])for(let type=0;type<7;type++){
        const r=race=newRace();r.t=12
        const b=ai?r.bots[0]:r
        r.bots=ai?[b]:[]
        const o=props.find(x=>x.type===type)
        obstacles=[o];o.obj.visible=true;o.hit=null
        if(type===6){o.crossAt=r.t-1.5;o.dir=1;o.fleeAt=null}
        b.x=o.origin;b.d=o.d-.5;b.speed=54;b.v=120
        traffic(r,.01)
        const speed=ai?b.speed:b.v*.447
        check(speed<51,'no slowdown '+ai+' '+type)
        if(type<=3){
          check(o.hit===12&&b.damage>0,'solid contact')
          r.t+=.16;updateHazards(r)
          check(Math.abs(o.obj.rotation.z)>.5,'obstacle stays put')
        }
        if(type===4){
          check(isSpinning(r,b)&&!b.damage,'loss of grip')
          r.t+=.4;check(Math.abs(spinAngle(r,b))>2,'spin')
          r.t+=.8;check(!isSpinning(r,b),'spin recovery')
        }
        if(type===5){r.t+=.1;check(bumpHeight(r,b)>.21,'pothole')}
        if(type===6)check(o.fleeAt===12&&!b.damage,'wildlife avoidance')
      }
      obstacles=props
      return 'Brake lights, both ramp edges and every hazard passed for player and rivals'
    }"""),flush=True)
    ev("""()=>{
      race=newRace()
      race.t=117;race.v=110;race.d=roadLength*3-.1
      race.bots.forEach((b,j)=>{b.d=race.d-10*(j+1);b.speed=52})
      update(.016)
    }""")
    assert ev("state==='finish'&&!document.querySelector('#touch')&&!document.querySelector('#driver')")
    before = ev('[race.t,race.v,race.x,place()]')
    assert ev('race.t===race.finishedAt')
    page.keyboard.down('ArrowDown')
    page.wait_for_function('finishShot && finishShot.t>1.7')
    assert ev('cam.position.z<vehicles[0].position.z&&vehicles.every(v=>v.visible)')
    assert ev('[race.t,race.v,race.x,place()]')==before
    page.keyboard.up('ArrowDown')
    tap('Continue »')
    page.locator('#driver').fill('Victory')
    tap('Save time')
    assert ev('times(5)[0][0]')==before[0]
    tap('Retry')
    ev('race.t=132;race.v=120;race.d=roadLength*3-.01;update(.016)')
    page.wait_for_selector('#driver',timeout=20000)
    assert ev('!finishShot&&state==="panel"')
    assert not errors,errors
    print('Automatic and skipped camera sequence, official time and score entry passed')
