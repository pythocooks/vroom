"""Course and medal regression checks. Run against a local server or GitHub Pages."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    ev=page.evaluate
    ev("setTheme('classic')")
    def tap(name):
        page.get_by_text(name,exact=True).first.tap()
    tap('Single race')
    for i,name in enumerate(['Emerald Cup','Sapphire Cup','Ruby Cup','Diamond Cup']):
        assert page.locator('.cup').nth(i).text_content()==name
        tap(name)
        page.wait_for_function('[...document.images].every(e=>e.naturalWidth>0)')
        assert page.locator('.tile').count()==(4 if i==3 else 6)
        assert ev('document.querySelector("section").scrollWidth<=document.querySelector("section").clientWidth')
    tap('Afterglow')
    for v in range(4):
        page.locator('select').select_option(str(v))
        assert ev('selectedRoute')==84+v
    tap('Start race »')
    assert ev('race.id===87 && trackName(87)==="Afterglow" && launches.length===6')
    page.locator('#pause').tap()
    tap('Change track')
    tap('Big Sur')
    for v in range(4):
        page.locator('select').select_option(str(v))
        assert ev('selectedRoute')==74+3*v
    tap('Start race »')
    assert ev('race.id===83&&trackName(83)==="Big Sur"')
    # Standings are recorded on crossing, even if no name is submitted.
    ev("""()=>{
      for(const [id,place,expected] of [[83,3,3],[80,2,2],[74,4,2],[77,1,1],[83,3,1]]){
        selectedRoute=id;start()
        race.t=100;race.d=roadLength*3-.001;race.v=90
        race.bots.forEach((b,i)=>{if(i<place-1){b.finishedAt=92+i;b.d=roadLength*3+1}})
        update(.016)
        if(bestMedal(20)!==expected)throw Error('medal '+id)
        endFinish()
      }
    }""")
    page.reload()
    tap('Single race');tap('Diamond Cup')
    assert page.locator('.medal1').count()==1 and page.locator('.medal0').count()==3
    tap('‹ Back');tap('Circuit');tap('Diamond Cup');tap('Choose car »');tap('Start race »')
    assert ev('race.id===72&&circuit')
    ev('race.d=42;race.t=4;pauseRace()')
    tap('Save & exit')
    page.reload()
    tap('Resume circuit');tap('Resume »')
    assert ev('race.id===72&&race.d>=42')
    ev("""()=>{
      for(let i=72;i<88;i++){
        if(race.id!==i)throw Error('circuit order')
        race.t=100;race.d=roadLength*3-.001;race.v=100
        update(.01);endFinish();results()
        if(i<87)drive()
      }
      if(saved()||!ui.textContent.includes('Diamond Cup complete'))throw Error('final')
    }""")
    print('Cup order, layouts, podium upgrades, reload, circuit save and completion passed',flush=True)
    assert not errors,errors
