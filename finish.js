// Freeze official times and standings at the line. The camera and cars in
// the slow-motion finish shot use their own clock, so skipping costs no time.
let finishShot
const shotDuration=4.8
function startFinish(){
 const r=race
 r.t=r.finishedAt
 save()
 clearTouches()
 keys={}
 setScreen('finish',endFinish)
 resizeView()
 view.style.display='block'
 const rank=place()
 if(!r.transferred)awardMedal(r.id,rank)
 const order=standings(r).filter(b=>b!==r)
 // Keep the field in frame even when a competitor finished much earlier.
 // A nearby car continues from its crossing position, then fans out.
 const actors=r.bots.map(b=>{
  const delta=b.finishedAt==null?b.d-r.d:(r.t-b.finishedAt)*b.speed
  const j=order.indexOf(b)
  const side=j%2?1:-1
  const distance=6.2+j*5.3
  return {start:Math.abs(delta)<32?delta:-distance,
   x:b.x,lane:side*(j<2?4.4:7.5),distance}
 })
 finishShot={t:0,x:r.x,actors,side:r.x>0?-1:1}
 const summary=element('div','finishBanner',
  element('strong','','Finish  #'+rank+' / 6'),element('span','',time(r.t)))
 ui.append(summary,button('Continue »',endFinish,'primary continue'))
 for(const o of obstacles)o.obj.visible=false
 for(const p of repairs)p.root.visible=false
 if(debris)debris.visible=false
 drawFinish()
 last=performance.now()
}
function endFinish(){
 if(state!=='finish')return
 finishShot=null
 finish()
}
function drawFinish(){
 const {t,side,x,actors}=finishShot
 drawRoadside(race.t+t)
 const smooth=n=>{const u=Math.max(0,Math.min(1,n));return u*u*(3-2*u)}
 const slide=smooth(t/1.85),orbit=Math.PI*smooth(t/1.22)
 const d=roadLength*laps+13*t
 const lateral=x*(1-slide)
 const q=sample(d)
 function coast(driver,obj,point,lane,travel=13*t){
  obj.visible=true
  dents(obj,driver.damage||0)
  const curve=wrap(sample(d+12).ang-q.ang)
  steerWheels(obj,(driver.steering||0)*(1-slide)+curve*slide)
  rollWheels(obj,(driver.travel||0)+travel)
  brakeLights(obj,false)
  flashLightbar(obj,race.t+t)
  obj.shadow.position.y=.06
  obj.position.copy(pos(point,lane,.06))
  obj.rotation.set(point.slope,-point.ang,0,'YXZ')
 }
 coast(race,vehicles[0],q,lateral)
 race.bots.forEach((b,j)=>{
  const a=actors[j]
  const spread=smooth(t/1.7)
  const lane=a.x+(a.lane-a.x)*spread+Math.sin(t*1.45+j)*.55*spread
  const gap=a.start-(a.start+a.distance)*spread+1.7*Math.sin(t*1.2+j)*spread
  coast(b,vehicles[j+1],sample(d+gap),lane,13*t+gap-a.start)
 })
 const portrait=cam.aspect<.94
 const reach=portrait?10.8:7.45
 const offset=side*(Math.sin(orbit)*reach*.83+1.55*Math.sin(t*.85)*slide)
 const cameraPoint=sample(d-Math.cos(orbit)*reach)
 cam.position.copy(pos(cameraPoint,lateral+offset,3.9-1.55*slide+Math.sin(orbit)*1.9))
 cam.lookAt(pos(q,lateral,1.12+slide*.24))
 drawTireEffects(race.t+t)
 drawScene()
}
function playFinish(dt){
 if(document.hidden)return
 finishShot.t+=dt
 if(finishShot.t>=shotDuration)endFinish()
 else drawFinish()
}
