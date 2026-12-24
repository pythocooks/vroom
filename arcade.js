// Decode the recorded clips once. Only music and steady engine samples loop.
const sounds={}
let ctx,skidding=false,lastSkid=-10
function unlock(){
 if(!ctx){
  ctx=new AudioContext()
  for(let k of ['idle','motor','music','impact','skid','blast'])
   fetch(k+'.mp3?v=7').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
    .then(buffer=>sounds[k]={buffer}).catch(()=>{})
 }
 if(ctx.state==='suspended')ctx.resume()
}
function sound(k,volume,rate=1){
 let clip=sounds[k]
 if(!clip)return
 if(!volume){
  if(clip.src){clip.src.stop();clip.src=null}
  return
 }
 if(!clip.src){
  let src=clip.src=ctx.createBufferSource()
  src.buffer=clip.buffer;src.loop=k==='motor'||k==='idle'||k==='music'
  clip.gain=ctx.createGain()
  clip.gain.gain.value=volume
  src.playbackRate.value=rate
  src.connect(clip.gain).connect(ctx.destination)
  src.onended=()=>{if(clip.src===src)clip.src=null;src.disconnect()}
  if(k==='skid')src.start(0,0,.36)
  else src.start()
 }
 if(clip.src.loop){
  // Smooth gear drops and changes in throttle without restarting the recording.
  if(clip.level!==volume)clip.gain.gain.setTargetAtTime(volume,ctx.currentTime,.045)
  if(clip.rate!==rate)clip.src.playbackRate.setTargetAtTime(rate,ctx.currentTime,.045)
  clip.level=volume;clip.rate=rate
 }
}
addEventListener('pointerdown',unlock,true)
addEventListener('keydown',unlock,true)
function engineState(r,gas,braking){
 // Automatic upshifts occur at gear / 5.7 of the car's current speed cap.
 // In each gear the same road speed gives the same pitch, including on overrun.
 const speed=Math.max(0,r.v)
 const rpm=Math.min(1,speed/speeds[r.car]*5.7/r.gear)
 const rolling=Math.min(1,speed/18)
 const load=gas&&!braking?.52+.48*(r.load||0):.16
 return {
  idle:.26*(1-rolling),
  idleRate:.94+.38*rolling,
  rate:.54+rpm*(1.08+.035*(r.car>>1)),
  volume:(.1+load*.19)*rolling
 }
}
function mix(){
 if(!ctx)return
 const active=state==='race'&&!document.hidden&&localStorage.Effects!=='off'
 sound('music',document.hidden||localStorage.Music==='off'?0:state==='race'?.2:.14)
 if(!active)sound('blast',0)
 if(active&&!race.wreck){
  const engine=engineState(race,autoGas||keys.arrowup||keys.w,keys.arrowdown||keys.s)
  sound('idle',engine.idle,engine.idleRate)
  sound('motor',engine.volume,engine.rate)
 }else{
  sound('idle',0);sound('motor',0);sound('impact',0)
 }
 const slip=!!(active&&!race.wreck&&race.v>72&&!race.jump&&(keys.arrowdown||keys.s||Math.abs(wrap(race.yaw+(race.drift||0)-race.slide))>.24))
 if(slip&&!skidding&&ctx.currentTime-lastSkid>1.3){
  sound('skid',.14);lastSkid=ctx.currentTime
 }
 if(!slip)sound('skid',0)
 skidding=slip
}
let obstacles=[]
function hazards(){
 obstacles=[]
 for(const [station,lane,type] of districts[race.id%6].obstacles){
  let d=roadLength*(race.id>=12?1-station/N:station/N)
  let x=lane*direction(),q=sample(d),obj=new T.Group()
  obj.position.copy(pos(q,x,.04));obj.rotation.set(q.slope,-q.ang,0,'YXZ')
  scene.add(obj)
  const part=(k,x,y,w,h,z)=>block(obj,k,x,y,0,w,h,z)
  if(type==0){
   part('#ff5622',0,.68,5,1.36,.8)
   for(let u=-2;u<=2;u++)part(F,u,.69,.44,1.22,.84).rotation.z=-.36
   for(let u of [-2,2])part(Y,u,1.55,.32,.38,.29)
  }else if(type==1){
   for(let u of [-1,1]){
    part('#95512a',u,.94,1.9,1.88,1.9)
    for(let a of [-1,1])part('#ecaf66',u,.94,.22,2.4,1.98).rotation.z=a*.78
   }
  }else if(type==2){
   for(let u of [-1.5,0,1.5])for(let n=0;n<4;n++){
    let tire=new T.Mesh(new T.CylinderGeometry(.73,.73,.42,12),mat(n==2?Y:'#161728'))
    tire.position.set(u,.23+n*.46,0);obj.add(tire)
   }
  }else for(let u of [-1.6,0,1.6]){
   part(D,u,.09,1,.18,1)
   let cone=new T.Mesh(new T.ConeGeometry(.57,1.56,8),mat('#ff5612'))
   cone.position.set(u,.87,0);obj.add(cone);part(F,u,.8,.59,.21,.59)
  }
  bake(obj);obstacles.push({obj,d,x,type})
 }
}
function gap(a,b){return a-b-roadLength*Math.round((a-b)/roadLength)}
const recoverySeconds=3
function standings(r){
 return [r,...r.bots].sort((a,b)=>{
  if(a.finishedAt!=null||b.finishedAt!=null)
   return (a.finishedAt??Infinity)-(b.finishedAt??Infinity)
  return Number(!!a.wreck)-Number(!!b.wreck)||b.d-a.d
 })
}
function explode(r,driver){
 if(driver.wreck||driver.finishedAt!=null)return
 const rank=standings(r).indexOf(driver)+1
 driver.wreck={rank,at:r.t}
 driver.damage=100
 if(driver===r){
  r.v=0
  r.kick=0
  r.onRamp=false
 }else driver.speed=0
 if(localStorage.Effects!=='off'&&(driver===r||Math.abs(gap(driver.d,r.d))<45)){
  sound('blast',0)
  sound('blast',driver===r?.67:.24)
 }
}
function respawn(r,driver){
 // Resolve the saved place against the live order, not the old car's identity.
 const running=standings(r).filter(other=>!other.wreck)
 const target=running[Math.min(driver.wreck.rank,running.length)-1]
 const max=speeds[car]*.447
 const speed=target ? (target===r?r.v*.447:target.speed) : max*.6
 const oldLap=Math.floor(driver.d/roadLength)
 const finishLine=roadLength*laps
 const d=target?Math.max(0,Math.min(finishLine,target.d)-Math.max(5,speed*.5)):driver.d
 const lane=target?target.x:0
 // Avoid dropping into another car, a ramp or a barricade.
 const station=d/roadLength*N
 const ramp=nearbyLaunch(station,5)
 const options=[lane,0,-4,4,-8,8,-11,11].sort((a,b)=>Math.abs(a-lane)-Math.abs(b-lane))
 const x=options.find(x=>{
  if(ramp&&Math.abs(x-ramp.x)<4.6)return false
  if(obstacles.some(o=>o.hit==null&&gap(o.d,d)>-4&&gap(o.d,d)<speed*.65+5&&Math.abs(x-o.x)<3.8))return false
  return !running.some(other=>Math.abs(gap(other.d,d))<6&&Math.abs(other.x-x)<2.5)
 })??lane
 Object.assign(driver,{d,x,damage:0,safeUntil:r.t+.65})
 delete driver.wreck
 if(driver!==r){driver.speed=Math.min(speed,max);return}
 r.v=Math.min(speed/.447,speeds[car])
 r.gear=Math.min(6,1+Math.floor(r.v/speeds[car]*5.7))
 r.slide=r.yaw=sample(d).ang
 r.jump=r.vy=r.kick=r.drift=0
 r.onRamp=false
 r.split=0
 if(oldLap!==Math.floor(d/roadLength))r.lapStart=r.t
}
function recoverDrivers(r){
 for(const driver of [r,...r.bots]){
  if(driver.damage>=100&&!driver.wreck)explode(r,driver)
  if(driver.wreck&&r.t-driver.wreck.at>=recoverySeconds-1e-8)respawn(r,driver)
 }
}
function crash(r,power,solid=false){
 if(r.wreck||r.t<r.safeUntil)return
 if(!solid&&(r.t-r.hitAt<.46||r.v<5))return
 r.hitAt=r.t;r.damage=Math.min(100,r.damage+Math.ceil(power*(.3+r.v/170)))
 if(r.damage===100)return explode(r,r)
 r.v*=1-power*.012
 if(localStorage.Effects!='off'){
  sound('impact',0);sound('impact',.24+power*.018)
 }
}
function traffic(r,dt){
 for(let o of obstacles){
  let distance=gap(o.d,r.d)
  if(o.hit!=null){
   let t=r.t-o.hit
   if(Math.abs(distance)>100){
    o.hit=null;o.obj.visible=true
    let q=sample(o.d);o.obj.position.copy(pos(q,o.x,.04));o.obj.rotation.set(q.slope,-q.ang,0,'YXZ')
   }else if(t<.84){
    let q=sample(o.d+t*8)
    o.obj.position.copy(pos(q,o.x-o.side*t*12,.08+Math.max(0,6*t-10*t*t)))
    o.obj.rotation.set(q.slope-t*3,-q.ang+t*4,t*o.side*6,'YXZ')
   }else o.obj.visible=false
   continue
  }
  const reach=[3.6,3.05,3.35,3.1][o.type]
  if(!r.wreck&&!(r.t<r.safeUntil)&&Math.abs(distance)<3.15&&Math.abs(o.x-r.x)<reach&&r.jump<[1.6,1.9,1.85,1.45][o.type]){
   o.hit=r.t;o.side=r.x>=o.x?1:-1
   crash(r,[26,18,24,7][o.type],true)
   r.v*=[.55,.72,.62,.88][o.type]
   if(!r.wreck)r.kick=o.side*(o.type===3?4:11)
  }
 }
 r.x=Math.max(-14.45,Math.min(14.45,r.x+(r.kick||0)*dt))
 r.kick=(r.kick||0)*Math.exp(-6*dt)
 for(let b of r.bots){
  if(b.wreck||b.d>=laps*roadLength)continue
  let turn=wrap(sample(b.d+38).ang-sample(b.d).ang)
  let lead=b.d-r.d
  let pace=.91+.024*((b.i+race.id)%5)+Math.max(-.105,Math.min(.085,-lead/1400))
  let target=speeds[car]*.447*pace*(1-(b.damage||0)*.0012)*(1-Math.min(.39,Math.abs(turn)*.49))
  let lane=(b.i-2)*3.65+Math.sin(b.d/97+b.i)*1.4+turn*2
  for(let o of obstacles){
   let ahead=gap(o.d,b.d)
   if(ahead>-4&&ahead<60&&Math.abs(lane-o.x)<4)lane=o.x+(lane>o.x?4.4:-4.4)
  }
  if(!r.wreck&&lead<0&&lead>-32&&Math.abs(lane-r.x)<2.65)lane=r.x+(r.x>0?-3.6:3.6)
  b.x+=Math.max(-8*dt,Math.min(8*dt,Math.max(-12,Math.min(12,lane))-b.x))
  b.speed??=0
  b.speed+=Math.max(-16*dt,Math.min((10+b.i)*dt,target-b.speed))
  let prevLap=Math.floor(b.d/roadLength)
  b.d+=dt*b.speed
  if(b.d>=laps*roadLength){
   b.finishedAt=r.t-(b.d-laps*roadLength)/Math.max(1,b.speed)
   continue
  }
  if(Math.floor(b.d/roadLength)>prevLap)b.damage=Math.max(0,(b.damage||0)-25)
  if(r.t<b.safeUntil)continue
  if(r.t-(b.lastHit??-5)>.8&&obstacles.some(o=>o.obj.visible&&Math.abs(gap(o.d,b.d))<2.6&&Math.abs(o.x-b.x)<3)){
   b.damage=Math.min(100,(b.damage||0)+9);b.speed*=.88;b.lastHit=r.t
  }
  if(b.damage>=100){explode(r,b);continue}
  if(!r.wreck&&!(r.t<r.safeUntil)&&r.jump<1.3&&Math.abs(gap(b.d,r.d))<4.3&&Math.abs(b.x-r.x)<2.15){
   r.x=b.x+(r.x>b.x?2.3:-2.3);b.speed*=.82;b.damage=Math.min(100,(b.damage||0)+12);crash(r,9)
   if(b.damage>=100)explode(r,b)
  }
 }
}
function dents(obj,damage){
 if(obj.wear===damage)return
 obj.wear=damage
 if(obj.batch)obj.remove(obj.batch)
 for(let o of obj.children){
  if(o===obj.shadow)continue
  o.rest??=o.position.clone()
  let p=o.rest,f=damage/100
  o.position.copy(p)
  if(Math.abs(p.z)>1.62&&p.y>.24){
   o.position.z*=1-f*(p.x>0?.13:.066)
   o.position.y-=f*(.12+p.x*.135);o.rotation.z=-f*.18
  }
  if(o.geometry===cube&&o.scale.z>3){
   o.geometry=cube.clone();o.original=o.geometry.attributes.position.array.slice()
  }
  if(o.original){
   let v=o.geometry.attributes.position
   for(let j=0;j<v.count;j++){
    let [x,y,z]=o.original.slice(j*3,j*3+3)
    v.setXYZ(j,x*(1-f*(z>0?.16:.09)),y-f*x*.21,z*(1-f*(x>0?.22:.06)))
   }
   v.needsUpdate=true;o.geometry.computeVertexNormals()
  }
 }
 bake(obj)
}
// Flatten rigid components in local coordinates, rebuilding only on damage.
const paintMaterial=new T.MeshLambertMaterial({vertexColors:true})
function bake(obj){
 let positions=[],normals=[],colors=[],indices=[]
 for(let part of obj.children){
  if(part===obj.shadow)continue
  part.visible=false;part.updateMatrix()
  let geo=part.geometry,base=positions.length/3
  let m=new T.Matrix3().getNormalMatrix(part.matrix),v=V()
  let c=part.material.color.clone().add(part.material.emissive)
  for(let j=0;j<geo.attributes.position.count;j++){
   v.fromBufferAttribute(geo.attributes.position,j).applyMatrix4(part.matrix)
   positions.push(v.x,v.y,v.z)
   v.fromBufferAttribute(geo.attributes.normal,j).applyNormalMatrix(m)
   normals.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b)
  }
  if(geo.index)for(let i of geo.index.array)indices.push(base+i)
  else for(let j=0;j<geo.attributes.position.count;j++)indices.push(base+j)
 }
 let geometry=new T.BufferGeometry()
 for(let [key,data] of Object.entries({position:positions,normal:normals,color:colors}))
  geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
 geometry.setIndex(indices)
 obj.batch?.geometry.dispose()
 obj.batch=new T.Mesh(geometry,paintMaterial);obj.add(obj.batch)
}
// A pointer keeps its role until release. Crossing a pedal while steering
// must not switch to manual throttle or take a hand off the wheel.
const fingers=new Map()
let steeringTouch=null

function clearTouches(){
 for(let k of fingers.values())if(k)keys[k]=false
 fingers.clear()
 steeringTouch=null
 document.querySelectorAll('#touch .held').forEach(b=>b.classList.remove('held'))
 document.getElementById('steerGuide')?.remove()
}
function releaseTouch(id){
 if(steeringTouch?.id===id){
  steeringTouch.guide.remove()
  steeringTouch=null
 }
 if(fingers.has(id))finger(id,null,true)
}
function finger(id,k,ended=false){
 let old=fingers.get(id)
 if(ended)fingers.delete(id)
 else fingers.set(id,k)
 if(old===k)return
 if(old&&![...fingers.values()].includes(old)){
  keys[old]=false
  document.querySelector('#touch [data-key="'+old+'"]')?.classList.remove('held')
 }
 if(k){
  if(k==='arrowup')setAutoGas(false)
  press(k)
  document.querySelector('#touch [data-key="'+k+'"]')?.classList.add('held')
 }
}

function beginSteering(pad,e){
 const radius=Math.max(36,Math.min(64,Math.min(innerWidth,innerHeight)*(car>=6?.105:.13)))
 const guide=element('div','',element('span'))
 guide.id='steerGuide'
 guide.setAttribute('aria-hidden','true')
 guide.style.width=radius*2+'px'
 guide.style.left=e.clientX+'px'
 guide.style.top=(e.clientY<68?e.clientY+48:e.clientY-48)+'px'
 pad.append(guide)
 steeringTouch={id:e.pointerId,origin:e.clientX,value:0,radius,guide}
}
function moveSteering(e){
 const drag=steeringTouch
 const dx=e.clientX-drag.origin
 // Ignore small movements when touching down. Full lock takes about a thumb width.
 const distance=Math.max(0,Math.abs(dx)-6)
 drag.value=Math.sign(dx)*Math.min(1,distance/(drag.radius-6))
 drag.guide.firstChild.style.transform='translateX('+drag.value*drag.radius+'px)'
}

function touchControls(){
 clearTouches()
 const pad=element('div')
 pad.id='touch'
 function pair(a,b,extra=''){
  return '<div class="pad '+extra+'">'+[a,b].map(([k,t])=>'<button data-key="'+k+'">'+t+'</button>').join('')+'</div>'
 }
 pad.innerHTML=pair(['arrowleft','Left'],['arrowright','Right'])+pair(['arrowdown','Brake'],['arrowup','Gas'])+(manual?pair(['z','−'],['a','+'],'shift'):'')
 const middle=element('div','driveMode',throttleButton())
 if(race.t<0)middle.prepend(element('span','steerHint','Drag to steer'))
 pad.firstChild.after(middle)
 ui.append(pad)
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointerdown=e=>{
  const k=e.target.dataset.key
  if(!k&&(e.target.closest('button')||steeringTouch))return
  e.preventDefault()
  pad.setPointerCapture(e.pointerId)
  if(k)finger(e.pointerId,k)
  else beginSteering(pad,e)
 }
 pad.onpointermove=e=>{
  if(!e.buttons)return releaseTouch(e.pointerId)
  if(steeringTouch?.id===e.pointerId)return moveSteering(e)
  if(!fingers.has(e.pointerId))return
  const b=document.elementFromPoint(e.clientX,e.clientY)
  finger(e.pointerId,b?.dataset.key||null)
 }
 pad.onlostpointercapture=e=>{if(e.target===pad)releaseTouch(e.pointerId)}
}
for(let name of ['pointerup','pointercancel'])window.addEventListener(name,e=>releaseTouch(e.pointerId),true)
window.addEventListener('blur',clearTouches)
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTouches();pauseRace()}})
