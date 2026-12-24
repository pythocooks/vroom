"""Exercise all eight car models and check the stats against the simulation."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True,reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    ev=page.evaluate
    def tap(label):
        page.get_by_text(label,exact=True).first.tap()
    def fits():
        return ev('''()=>{const s=document.querySelector("section")
          return s.scrollHeight<=s.clientHeight+1&&s.scrollWidth===s.clientWidth}''')
    tap('Single race')
    tap('Hudson Run')
    assert fits()
    assert ev('cars.length===8&&designs.length===8')
    for i in range(8):
        page.locator('.car').nth(i).tap()
        assert ev('car')==i
        assert ev("document.querySelector('.metric').textContent==='Top speed'+speeds[car]+' mph'")
        assert ev('handling[car].rating')==10-i
        assert ev('car===0||speeds[car]>speeds[car-1]&&handling[car].grip<handling[car-1].grip')
    tap('3D view')
    assert fits()
    assert ev('document.querySelector(".turntable canvas")===view')
    # Rotate using one touch and check that the rendered frame changes.
    client=page.context.new_cdp_session(page)
    box=page.locator('.turntable').bounding_box()
    def touch(action,x):
        pts=[] if x is None else [dict(x=x,y=box['y']+.5*box['height'],id=1)]
        client.send('Input.dispatchTouchEvent',dict(type='touch'+action,touchPoints=pts))
    before=page.locator('.turntable').screenshot()
    touch('Start',90)
    touch('Move',250)
    touch('End',None)
    assert before!=page.locator('.turntable').screenshot()
    page.get_by_label('Previous car',exact=True).tap()
    page.locator('.paint').nth(4).tap()
    tap('‹ Back')
    assert ev('[car,paint]')==[7,0]
    tap('3D view')
    page.get_by_label('Next car',exact=True).tap()
    page.get_by_label('Next car',exact=True).tap()
    page.locator('.paint').nth(3).tap()
    tap('Use car »')
    assert ev('[car,paint]')==[1,3]
    assert ev("document.body===view.parentNode&&view.style.display==='none'")
    tap('Start race »')
    assert ev('[race.car,race.paint,race.id]')==[1,3,3]
    caps=ev("""()=>{
      const out=[]
      for(car=0;car<8;car++){
        race=newRace();race.bots=[];obstacles=[];race.t=0
        for(let i=0;i<650;i++)update(.016)
        if(race.gear!==6||race.v!==speeds[car])throw Error('unreachable top speed')
        const body=vehicle(car,colors[car%6])
        dents(body,0)
        const mesh=body.batch,points=mesh.geometry.attributes.position
        const original=points.array.slice()
        if(!body.lamps.length||!original.every(Number.isFinite))throw Error('mesh')
        brakeLights(body,true)
        dents(body,78)
        if(mesh!==body.batch||original.every((v,j)=>v===points.array[j]))throw Error('dent')
        dents(body,0)
        if(!original.every((v,j)=>v===points.array[j]))throw Error('repair')
        release(body)
        out.push(race.v)
      }
      pauseRace()
      return out
    }""")
    assert not errors,errors
    print('Car selection, drag rotation, paint, lights, damage, repairs and measured top speeds passed',caps)
