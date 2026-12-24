"""Run with a live game URL and Playwright Chromium. Uses a disposable browser."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = b.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    ev = page.evaluate
    page.get_by_text('Single race',exact=True).tap()
    labels = page.locator('.tile .number').all_text_contents()
    assert len(labels)==6 and all('mi' in n.lower() for n in labels)
    page.locator('.tile').nth(1).tap()
    page.locator('.car').last.tap()
    page.get_by_text('Start race »').tap()
    print(ev("""()=>{
      function check(ok,msg){if(!ok)throw Error(msg)}
      const ramps=scene.getObjectByName('Launch ramps')
      check(ramps.material.map&&ramps.geometry.index.count===launches.length*4*6&&launches.length>0,'ramp geometry')
      check(Math.abs(roadLength-lapLength(1))<.01,'course length')
      const original=obstacles
      obstacles=[]
      const ranks=[]
      for(let rank=1;rank<=6;rank++){
        let r=race=newRace()
        r.d=600;r.t=20;r.v=155;r.damage=96
        r.bots.forEach((b,i)=>{
          b.d=rank===3?[900,800,590,585,240][i]:600+(rank-i-1.5)*80
          b.speed=rank===3?[46,42,5,58,35][i]:48
        })
        check(place()===rank,'start position')
        crash(r,15)
        check(r.wreck.rank===rank&&r.damage===100,'wreck')
        for(let i=0;i<299;i++)update(.01)
        check(r.d===600&&r.wreck&&r.t>22.98,'three seconds')
        update(.01)
        const target=[...r.bots].sort((a,b)=>b.d-a.d)[Math.min(4,rank-1)]
        if(rank===3)check(target.i===3,'overtake during respawn')
        check(!r.wreck&&r.damage===0,'repairs')
        check(Math.abs((target.d-r.d)/target.speed-.5)<.001,'gap')
        check(Math.abs(r.v*.447-target.speed)<.001,'matched speed')
        ranks.push([rank,target.i])
      }
      race=newRace()
      race.t=10;race.bots[0].damage=100
      update(.01)
      check(race.bots[0].wreck,'AI wreck')
      for(let j=0;j<300;j++)update(.01)
      check(!race.bots[0].wreck&&race.bots[0].damage===0,'AI recovery')
      obstacles=original
      race=newRace();race.d=600;race.damage=96;race.v=150;race.t=20
      race.bots.forEach((b,i)=>{b.d=820-i*112;b.speed=50})
      circuit=true
      crash(race,18)
      for(let i=0;i<75;i++)update(.01)
      draw()
      check(debris.visible&&!vehicles[0].visible,'explosion graphics')
      pauseRace()
      return ranks
    }"""))
    assert ev('saved().wreck.rank===3&&saved().t-saved().wreck.at<.76')
    page.reload()
    page.get_by_text('Resume circuit',exact=True).tap()
    page.get_by_text('Resume »',exact=True).tap()
    assert ev('race.wreck.rank===3&&race.t>20.74')
    page.wait_for_function('!race.wreck')
    assert ev('race.damage===0&&vehicles[0].visible&&race.t>=23')
    assert not errors,errors
    print('All ranks, overtake, AI, three-second timer and saved recovery passed')
