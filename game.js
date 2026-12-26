const g=c.getContext('2d'),D='#130f29',Y='#ffce44',F='#fff6ce'
let W,H,seed=1,lastSave=0,last=performance.now()
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
function R(x,y,w,h,k){g.fillStyle=k;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))}
function direction(){return [1,-1,-1,1][variantOf(race.id)]}
function newRace(points=0,stand=[0,0,0,0,0]){
 return {layoutVersion:7,id:selectedRoute,car,police,paint,points,stand,
  d:0,x:0,v:0,gear:1,t:-3,jump:0,damage:0,hitAt:-10,lapStart:0,
  bots:stand.map((_,i)=>({d:10+i*10,x:i%2?4:-4,i}))}
}
function start(points,stand){
 race=newRace(points,stand)
 drive()
}
function resume(){
 circuit=true
 race=saved()
 selectedRoute=race.id
 car=race.car;paint=race.paint;police=race.police===true
 race.police=police
 delete race.manual
 if(!race.layoutVersion){
  // Pre-redesign saves measured progress in meters on the old courses.
  const oldLengths=[2414.273646,2614.578935,2850.151227,2751.655729,2807.732063,3081.095687]
  const ratio=lapLength(race.id)/oldLengths[trackOf(race.id)]
  for(const driver of [race,...race.bots])driver.d*=ratio
  delete race.yaw
  delete race.slide
  Object.assign(race,{layoutVersion:7,transferred:race.d>0,drift:0,jump:0,vy:0,kick:0,onRamp:false})
  race.safeUntil=Math.max(race.t,0)+1
 }
 race.damage??=0;race.hitAt??=-10;race.lapStart??=0
 drive()
}
function drive(){
 build()
 if(race.finishedAt!=null)return startFinish()
 continueRace()
 save()
}
function continueRace(){
 setScreen('race')
 keys={}
 const pause=button('',pauseRace)
 pause.id='pause'
 pause.setAttribute('aria-label','Pause')
 ui.append(pause)
 const gauge=createGauge()
 if(touchDevice)touchControls(gauge)
 else ui.append(gauge)
 resizeView()
 draw()
 last=performance.now()
}
function save(){if(circuit)write('nyc3Circuit',JSON.stringify(race))}
function place(){return standings(race).indexOf(race)+1}
function brakingNow(r){return !!(keys.arrowdown||keys.s||r.t<r.brakeUntil)}
function update(dt){
let r=race;r.t+=dt;if(r.t<0)return
if(r.damage>=100&&!r.wreck)explode(r,r)
if(r.wreck){
 traffic(r,dt)
 recoverDrivers(r)
 return
}
const previousSpeed=r.v
let max=speeds[car]*(1-r.damage*.0012),v=r.v/max
// The automatic gearbox leaves a small gap between upshift and downshift.
const gear=Math.min(6,1+Math.floor(v*5.7))
if(gear>r.gear||v*5.7<r.gear-1.11)r.gear=gear
const power=(6+car%2+(car>>1))*4*(1-v*.45)/Math.max(1,r.gear-v*6)
const acceleration=brakingNow(r)?-85:isSpinning(r,r)?-12:power
r.v=Math.min(max,Math.max(0,r.v+dt*acceleration))
let steer=Number(!!(keys.arrowright||keys.d))-Number(!!(keys.arrowleft||keys.a))
if(!steer&&steeringTouch)steer=steeringTouch.value
if(isSpinning(r,r))steer=0
let prev=Math.floor(r.d/roadLength)
physics(r,dt,v,steer)
// Measure after the speed cap and collisions. Smooth over limiter pulses.
if(dt>0){
 const acceleration=(r.v-previousSpeed)/dt
 const load=r.load||0
 r.load=load+(Math.min(1,Math.max(0,acceleration/10))-load)*(1-Math.exp(-12*dt))
}
recoverDrivers(r)
if(r.wreck){r.d=Math.min(r.d,roadLength*laps-.01);return}
if(r.d>=roadLength*laps){
 r.finishedAt=r.t-(r.d-roadLength*laps)/Math.max(1,r.v*.447)
 return startFinish()
}
if(Math.floor(r.d/roadLength)>prev){
 r.split=r.t-r.lapStart;r.lapStart=r.t;r.damage=Math.max(0,r.damage-25);save()
}}
function press(k){
 if(state!=='race')return
 keys[k]=true
 if(k==='escape'||k==='p')pauseRace()
}
function moveFocus(key){
 const buttons=Array.from(ui.querySelectorAll('button'))
 const origin=document.activeElement
 if(!buttons.includes(origin)){focusButton(buttons[0]);return}
 const center=b=>{
  const rect=b.getBoundingClientRect()
  return [rect.x+rect.width/2,rect.y+rect.height/2]
 }
 const [x,y]=center(origin)
 const vertical=key==='arrowup'||key==='arrowdown'
 const dir=key==='arrowup'||key==='arrowleft'?-1:1
 let best=Infinity,target
 for(const b of buttons){
  const [u,v]=center(b),along=(vertical?v-y:u-x)*dir,across=Math.abs(vertical?u-x:v-y)
  if(along>4&&along+across*2<best){target=b;best=along+across*2}
 }
 if(target)target.focus()
}
onkeydown=e=>{
 const key=e.key.toLowerCase()
 if(e.target.matches?.('input,select'))return
 if(state==='finish'){
  if(['enter','escape',' '].includes(key)&&!e.repeat){e.preventDefault();endFinish()}
  return
 }
 if(state==='race'){
  if(key.startsWith('arrow'))e.preventDefault()
  if(!e.repeat)press(key)
 }else if(key==='escape'&&backAction&&!e.repeat)backAction()
 else if(key.startsWith('arrow')){e.preventDefault();moveFocus(key)}
}
onkeyup=e=>{keys[e.key.toLowerCase()]=false}
onblur=pauseRace
onpagehide=()=>{if(state==='race')save()}
function size(){
 H=320;W=Math.round(H*innerWidth/innerHeight)
 const scale=Math.min(3,Math.max(1,innerHeight/320))
 c.width=Math.round(W*scale);c.height=Math.round(H*scale)
 g.setTransform(c.width/W,0,0,c.height/H,0,0)
 if(state==='race'){clearTouches();resizeView();draw()}
 if(state==='finish'){resizeView();drawFinish()}
}
onresize=size
size()
home()
function loop(now){
 const elapsed=now-last
 let dt=Math.max(0,Math.min(.12,elapsed/1000))
 last=now
 if(state==='race'){
  while(dt>0&&state==='race'){update(Math.min(.016,dt));dt-=.016}
  if(state==='race'){
   draw()
   watchSpeed(elapsed)
   if(now-lastSave>500){save();lastSave=now}
  }
 }else if(state==='finish')playFinish(dt)
 mix()
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
