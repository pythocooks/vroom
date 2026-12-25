"""Playwright regression checks for breakable scenery and solid track edges."""
import shutil
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 900, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/')
    print(page.evaluate("""()=>{
      const check=(value,label)=>{if(!value)throw Error(selectedRoute+' '+label)}
      let total=0
      for(selectedRoute=0;selectedRoute<24;selectedRoute++){
        car=selectedRoute%8
        start()
        const r=race
        r.t=1
        check(fixtures.length,'missing props')
        for(const p of fixtures){
          const d=p.j*roadLength/N
          Object.assign(r,{d,x:p.side*11,v:150,damage:0,yaw:path[p.j].ang})
          roadsideContact(r,r)
          check(p.hit==null,'near miss')
          r.x=p.side*13.7
          roadsideContact(r,r)
          check(p.hit===1&&r.damage>0&&r.v<150,'impact '+p.id)
          const damage=r.damage
          roadsideContact(r,r)
          check(r.damage===damage,'duplicate hit')
          total++
        }
        drawRoadside(1.2)
        check(sparks.count>0,'sparks')
        drawRoadside(2)
        check(!falling.length&&!sparks.visible,'settled')
        start()
        check(fixtures.every(p=>p.hit==null),'restart')
        const post=roadside.findIndex((bin,j)=>j>0&&bin.some(p=>p.edge<15))
        check(post>0,'wall or gantry')
        Object.assign(race,{d:post*roadLength/N,x:14.3,v:80,t:1})
        roadsideContact(race,race)
        check(race.x<13.5&&race.damage>0,'solid support')
      }
      selectedRoute=2;car=7;circuit=true;start()
      const p=fixtures.find(p=>p.j===12&&p.side===1)
      Object.assign(race,{d:p.j*roadLength/N-5,x:13.4,t:5,v:194,gear:6})
      for(let i=0;i<5;i++)update(.016)
      check(p.hit!=null,'top speed')
      save()
      resume()
      check(p.hit!=null&&falling.includes(p),'resume animation')
      race.t+=2;draw();save();resume()
      check(p.hit!=null&&!falling.length,'resume settled')
      start()
      const bot=race.bots[0]
      Object.assign(bot,{x:13.55,d:p.j*roadLength/N,speed:50})
      race.t=10
      roadsideContact(race,bot)
      check(p.hit===10&&bot.speed<50&&bot.damage>0,'rival')
      pauseRace()
      return total+' props across 24 routes, near misses, hits, restart, resume, walls and rivals passed'
    }"""))
    assert not errors,errors
