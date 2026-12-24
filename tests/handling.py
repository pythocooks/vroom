"""Exercise each car with the same press and release on a straight test strip."""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3112/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=shutil.which('chromium'))
    page=b.new_page(viewport={'width':390,'height':690},has_touch=True,is_mobile=True)
    page.goto(url)
    results=page.evaluate("""()=>{
      selectedRoute=1;start()
      obstacles=[]
      const course=path
      path=path.map(q=>({...q,ang:0}))
      const measurements=[]
      for(car=0;car<8;car++){
        const r=newRace()
        r.bots=[]
        r.t=10;r.v=120
        function step(steer){
          r.t+=.01
          physics(r,.01,r.v/speeds[car],steer)
        }
        for(let i=0;i<30;i++)step(1)
        let atRelease=r.x
        for(let i=0;i<65;i++)step(0)
        measurements.push(+(r.x-atRelease).toFixed(2))
      }
      path=course
      return measurements
    }""")
    print('Meters of lateral travel after release at 120 mph:',results)
    assert all(a<b for a,b in zip(results,results[1:]))
    assert results[-1] > results[0]*2
