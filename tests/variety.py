"""Run python tests/variety.py [URL] using Playwright and a fresh Chromium profile."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3112/'
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 720, 'height': 405})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    ev = page.evaluate
    page.get_by_text('Single race', exact=True).click()
    page.wait_for_function('sounds.music?.src && sounds.motor')
    print('Music and motor lengths', ev('[sounds.music,sounds.motor].map(c=>c.buffer.duration)'))
    assert ev('sounds.music.src.loop && sounds.music.buffer.duration>60')
    print(ev("""()=>{
      selectedRoute=3;car=7;start();mix()
      function check(v,m){if(!v)throw Error(m)}
      const idle=sounds.motor.src
      check(idle.loop&&sounds.motor.rate===.51,'idle')
      race.t=0;race.bots=[];obstacles=[]
      const drops=[]
      for(let i=0;i<500;i++){
        const gear=race.gear,rate=engineState(race,false).rate
        update(.016)
        if(gear!==race.gear){
          check(engineState(race,false).rate<rate,'shift failed to reduce pitch')
          drops.push(gear)
        }
      }
      check(drops.length===5&&race.v===speeds[7],'top speed '+race.v+' gear '+race.gear)
      mix()
      check(sounds.motor.src===idle,'motor')
      const pitch=sounds.motor.rate,src=sounds.motor.src
      for(let i=0;i<100;i++){update(.016);mix();check(sounds.motor.rate===pitch&&src===sounds.motor.src,'false acceleration')}
      check(race.load<.001,'cruise')
      const cruise=sounds.motor.level
      keys.arrowdown=true
      for(let i=0;i<10;i++)update(.016)
      mix()
      check(sounds.motor.rate<pitch&&sounds.motor.level<cruise,'braking')
      const brake=sounds.motor.rate
      for(let i=0;i<30;i++)update(.016)
      check(race.gear<6,'automatic downshift')
      keys.arrowdown=false
      const slower=race.v
      for(let i=0;i<10;i++)update(.016)
      check(race.v>slower,'automatic acceleration after braking')
      pauseRace();mix()
      check(!sounds.motor.src,'silence on pause')
      return {drops,pitch,brake}
    }"""),flush=True)
    # A partial race saved before the redesign should transfer exactly once.
    ev("""()=>{
      circuit=false
      const r=newRace(33)
      delete r.layoutVersion
      r.d=2751.655729*1.75;r.yaw=r.slide=2;r.t=90
      r.bots[2].d=2751.655729*1.8
      localStorage.nyc3Circuit=JSON.stringify(r)
      localStorage['nyc3lap-3']=JSON.stringify([[102,2,false,'OLD']])
      localStorage.nyc3=JSON.stringify([[35,0,true,'FIRST']])
      resume();pauseRace();resume();pauseRace()
    }""")
    assert ev('Math.abs(race.d/roadLength-1.75)<.00001 && Math.abs(race.bots[2].d/roadLength-1.8)<.00001')
    assert ev('circuit && race.points===33 && race.transferred && saved().layoutVersion===7 && race.yaw==null')
    ev('legacy=0;board()')
    assert 'No times' in page.locator('.entries').text_content()
    for label, name in [('Old layouts','OLD'), ('1 lap archive','FIRST'), ('Current times','No times')]:
        page.get_by_role('button',name=label,exact=True).click()
        assert name in page.locator('.entries').text_content()
    print('Transferred progress and archived scores passed',flush=True)
    ev('circuit=false')
    # Simulate a full race with steering feedback, traffic and real collision logic.
    for route in range(24):
        result=ev("""index=>{
          selectedRoute=index;car=index<12?0:7;start()
          const grade=path.map(p=>Math.abs(p.slope))
          const turns=path.map((p,i)=>Math.abs(wrap(p.ang-path[(i+1)%N].ang)))
          if(Math.max(...turns)>.105)throw Error('abrupt turn '+index)
          if(grade.filter(g=>g<.001).length<N*.45)throw Error('insufficient level road')
          if(index%6===2&&Math.max(...grade)>0)throw Error('city grid should be flat')
          const run=turns.findIndex(x=>x>.001)*roadLength/N
          if(run<80||index===3&&run<770)throw Error('start straight too short '+run)
          const ramps=scene.getObjectByName('Launch ramps')
          if(ramps.geometry.index.count!==launches.length*24)throw Error('ramps')
          for(const launch of launches){
            const trial={...newRace(),d:(launch.j-.15)*roadLength/N,x:launch.x,v:120,t:1,bots:[]}
            let high=0
            for(let i=0;i<125;i++){
              physics(trial,.01,.8,0)
              high=Math.max(high,trial.jump)
            }
            if(high<2.7||high>4||trial.jump>0)throw Error('ramp flight '+launch.j+' '+high)
          }
          let wrecks=0
          for(let frame=0;frame<24000&&state==='race';frame++){
            const v=race.v*.447
            const ahead=wrap(sample(race.d+v*.32).ang-sample(race.d).ang)
            const delta=wrap((race.slide??0)-sample(race.d).ang)
            const offset=race.x+v*.24*delta
            const steer=ahead*1.7-offset*.14
            keys.arrowleft=steer<-.11;keys.arrowright=steer>.11
            const driving=!race.wreck
            update(.016)
            if(driving&&race.wreck)wrecks++
          }
          if(!race.finishedAt||state==='race')throw Error('did not finish '+index)
          return [trackName(index),Math.round(roadLength),Math.round(run),Math.round(race.t),wrecks]
        }""",route)
        print(route,*result,flush=True)
    assert not errors, errors
    print('Forward and reverse layouts, launches and three-lap races passed')
