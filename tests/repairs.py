"""Exercise both repair lanes and the finish marker on every course variant."""
import shutil
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/')
    ev=page.evaluate
    print(ev("""()=>{
      setTheme('classic')
      const check=(v,m)=>{if(!v)throw Error(selectedRoute+' '+m)}
      for(selectedRoute=0;selectedRoute<routes.length;selectedRoute++){
        car=selectedRoute%8
        start()
        const r=race
        r.t=1
        check(repairs.length===2&&repairs[0].x*repairs[1].x<0,'pair')
        for(const p of repairs){
          check(Math.abs(p.d/roadLength-.5)<.02,'midpoint')
          check(obstacles.every(o=>Math.abs(o.d-p.d)>15),'clear of obstacles')
          check(!nearbyLaunch(p.d/roadLength*N,6),'clear of ramps')
          Object.assign(r,{x:0,d:p.d,damage:50})
          collectRepair(r,r)
          check(r.damage===50,'miss')
          r.x=p.x;r.jump=4
          collectRepair(r,r)
          check(r.damage===50,'jump')
          const b=r.bots[0]
          Object.assign(b,{x:p.x,d:p.d,damage:7,speed:45})
          traffic(r,.01)
          check(b.damage===0&&r.damage===50,'rival')
          b.d+=30;r.jump=0;r.v=194;r.d=p.d-5;r.yaw=r.slide=sample(r.d).ang
          for(let k=0;k<5;k++)update(.016)
          drawRepairs(r)
          check(r.damage===35&&!p.root.visible,'single collection '+r.damage+' '+p.id)
        }
        r.d+=roadLength
        drawRepairs(r)
        check(repairs.every(p=>p.root.visible),'lap reset')
        const q=path[0],scale=41/mapExtent.size
        const x=31+(q.p.x-mapExtent.x)*scale,y=78+(q.p.z-mapExtent.z)*scale
        check(x>7&&x<W-7&&y>53&&y<102,'finish marker bounds')
      }
      selectedRoute=2;circuit=true
      start()
      const p=repairs[0]
      Object.assign(race,{t:10,d:p.d,x:p.x,damage:29})
      collectRepair(race,race)
      draw();save()
      check(document.querySelector('#gauge.repaired .damage').textContent==='DMG 14%','gauge')
      resume()
      collectRepair(race,race)
      check(race.damage===14&&!repairs[0].root.visible&&repairs[1].root.visible,'resume')
      start()
      check(repairs.every(p=>p.root.visible),'restart')
      pauseRace()
      return '88 routes, finish marker bounds, player and rival pickups, lap reset, gauge, resume and restart passed'
    }"""))
    assert not errors,errors
