"""Check the theme picker, both renderers, and undistorted title art."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'))
    errors=[]
    # The car spans these fractions of each picture's width and 16:9 or full height.
    art={'title.webp':(1920,1400,970,1790,530,910),'vertical.webp':(1080,1820,188,975,633,1015)}
    page=browser.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    sizes=[(375,667),(390,844),(673,841),(678,1024),(744,1133),(820,1180),(1024,1292),(1032,1376),(900,900),
           (844,390),(1180,820),(1376,1032),(1440,900),(2560,1080)]
    for w,h in sizes:
        page.set_viewport_size({'width':w,'height':h})
        name,x,y,width=page.evaluate("""()=>{
          const probe=document.createElement('i')
          probe.style.cssText='position:absolute;left:var(--artX);top:var(--artY);width:var(--artW)'
          document.body.append(probe)
          const s=getComputedStyle(probe),out=[getComputedStyle(ui).backgroundImage.match(/(title|vertical).webp/)[0],
            parseFloat(s.left),parseFloat(s.top),parseFloat(s.width)]
          probe.remove()
          return out
        }""")
        assert page.evaluate("getComputedStyle(ui).backgroundSize").endswith('auto')
        aw,ah,left,right,top,bottom=art[name]
        k=width/aw
        assert x<=.5 and x+width>=w-.5,(w,h,'gap beside the art',x,width)
        assert y<=.5,(w,h,'gap above the art',y)
        assert x+left*k>=0 and x+right*k<=w,(w,h,'car cropped',x+left*k,x+right*k)
        if w<=h:
            menu=page.locator('nav').bounding_box()['y']
            assert y+bottom*k<=menu+1,(w,h,'car behind the menu',y+bottom*k,menu)
        else:
            assert y+ah*k>=h-1,(w,h,'gap below the art')
    page.close()
    print('Title art keeps its proportions, with the whole car clear, at',len(sizes),'sizes',flush=True)

    page=browser.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'favicon' not in m.text and 'Failed to load' not in m.text else None)
    page.goto(url)
    ev=page.evaluate
    def tap(label):
        page.get_by_text(label,exact=True).first.tap()
    def race():
        ev('selectedRoute=2;circuit=false;start()')
        page.wait_for_function("state==='race'&&race.t>-2.9",timeout=60000)
        return ev("[!!targets,!!vehicles[0].batch.geometry.attributes.aFin,!!scene.background,!!scene.environment]")
    assert ev('neon')
    assert race()==[True,True,False,True]
    assert ev("scene.children.filter(o=>o.isSpotLight).length")==2
    ev('pauseRace();home()')
    tap('Settings')
    page.wait_for_function("[...document.querySelectorAll('.themes img')].every(i=>i.complete&&i.naturalWidth>300)")
    selected="document.querySelector('.themes [aria-pressed=true] .caption').textContent"
    assert ev(selected)=='Neon'
    tap('Classic')
    assert ev(selected)=='Classic' and ev("document.querySelectorAll('.themes [aria-pressed=true]').length")==1
    assert race()==[False,False,True,False]
    assert ev("scene.children.filter(o=>o.isSpotLight).length")==0
    page.reload()
    assert not ev('neon')
    tap('Settings')
    tap('Neon')
    assert race()==[True,True,False,True]
    # A garage visit borrows the renderer and must leave night lighting intact.
    ev("pauseRace();garage();showroom();document.querySelector('.back').click();start()")
    page.wait_for_function('uNight.value===1')
    # Frame rates that ignore resolution (such as a 30 fps cap) keep full quality.
    assert ev("""()=>{
      const reset=()=>Object.assign(quality,{scale:1,frames:0,total:0,slow:0,misses:0,settled:false})
      watchSpeed=(real=>ms=>ms<0?real(-ms):0)(watchSpeed)
      const run=cost=>{reset();for(let i=0;i<900;i++)watchSpeed(-cost(quality.scale));const s=quality.scale;reset();resizeView();return s}
      return run(()=>33.3)===1&&run(()=>16)===1&&run(s=>40*s*s)<.8
    }""")
    # Finish shot and a wreck draw in Neon too.
    ev("race.t=5;explode(race,race);race.t=5.3;draw();delete race.wreck;race.damage=60;race.d=roadLength*laps-1;race.t=90;race.finishedAt=90;startFinish()")
    page.wait_for_timeout(500)
    browser.close()
    assert not errors,errors
    print('Theme choice, reload, night lights, garage, wreck, finish and adaptive quality OK',flush=True)
