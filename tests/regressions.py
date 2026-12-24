"""Run python tests/regressions.py [URL]. Checks respawns, contacts, storage and scene reuse."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3112/'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = b.new_page(viewport={'width': 1100, 'height': 620})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    ev = page.evaluate
    ev("""()=>{
      function check(v,m){if(!v)throw Error(m)}
      selectedRoute=1;car=7;start()
      check(vehicles[0].parts.some(o=>o.position.z<-2&&Math.abs(o.rotation.z)>.1),'angled headlights')
      const course=scene,scenery=scene.children.length
      explode(race,race);race.t=.3;draw()
      check(debris,'debris')
      start()
      check(scene===course&&scene.children.length===scenery&&!debris,'restart reuses the course')
      check(obstacles.every(o=>o.hit==null)&&race.d===0,'restart resets the race')
      selectedRoute=2;start()
      check(scene!==course,'new route builds a new course')

      // Rivals must roll forward off the grid, never slide sideways into a lane.
      race.t=0
      for(let i=0;i<60;i++){
        const grid=race.bots.map(b=>[b.x,b.d])
        update(.016)
        race.bots.forEach((b,j)=>check(Math.abs(b.x-grid[j][0])<=(b.d-grid[j][1])*.3,'rival slid sideways'))
      }

      // Last on the road, with every rival already home.
      const r=race
      obstacles=[]
      r.t=200;r.d=roadLength*2+50
      r.bots.forEach((q,i)=>{q.d=roadLength*3+1;q.speed=60;q.finishedAt=190+i})
      explode(r,r)
      for(let i=0;i<301;i++)update(.01)
      check(!r.wreck&&r.d<roadLength*2+60,'respawn skipped to the finish line')

      const z=race=newRace()
      Object.assign(z,{t:20,v:100,d:300,x:13.9,bots:[z.bots[0]]})
      Object.assign(z.bots[0],{d:300,x:13.8,speed:45})
      traffic(z,.001)
      check(z.damage>0&&z.x<=14.45,'bumped through the wall')
    }""")
    ev("()=>{pauseRace();localStorage.nyc3Circuit='{broken';localStorage['nyc7lap-0']='['}")
    page.reload()
    assert page.locator('nav button').count() == 4
    page.get_by_text('Single race', exact=True).click()
    page.locator('.tile').first.click()
    page.wait_for_timeout(100)
    launch = page.get_by_text('Start race »').bounding_box()
    assert launch['y'] + launch['height'] < 610, 'Start race is cut off'
    page.reload()
    ev("""()=>{
      const full=new Proxy({},{set(){throw new DOMException('Full','QuotaExceededError')}})
      Object.defineProperty(window,'localStorage',{value:full})
      circuit=true;start()
    }""")
    page.wait_for_function('race.t>-2')
    assert not errors, errors
    print('Respawn, wall contact, course reuse, damaged and full storage passed')
