// A page has one transport. Menu transitions change the gain on the existing
// music node, and never rewind or layer a second copy of the soundtrack.
const sounds={}
const audioId=Date.now()+'-'+Math.random()
let ctx,audioOwner=false,skidding=false,lastSkid=-10
function unlock(){
 if(document.hidden)return
 if(!ctx){
  ctx=new AudioContext()
  for(const k of ['motor','music','impact','skid','blast']){
   const file=k+(k==='motor'?'.wav':'.mp3')
   fetch(file+'?v=8').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
    .then(buffer=>sounds[k]={buffer}).catch(()=>{})
  }
 }
 if(!audioOwner){
  write('nycAudioOwner',audioId)
  audioOwner=true
 }
 if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()
}
function stopClip(clip){
 const src=clip?.src
 if(!src)return
 if(clip===sounds.music)clip.offset=(ctx.currentTime-clip.started)%clip.buffer.duration
 clip.src=null
 src.onended=null
 src.disconnect()
 clip.gain.disconnect()
 src.stop()
}
function silence(){
 audioOwner=false
 for(const clip of Object.values(sounds))stopClip(clip)
 skidding=false
}
// Hidden tabs may not receive another animation frame.
addEventListener('pagehide',silence)
addEventListener('storage',e=>{
 if(e.key==='nycAudioOwner'&&localStorage.nycAudioOwner!==audioId)silence()
})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)silence()
 else if(ctx&&document.hasFocus())unlock()
})
addEventListener('pageshow',()=>{if(ctx&&document.hasFocus())unlock()})
addEventListener('pointerdown',unlock,true)
addEventListener('keydown',unlock,true)
function sound(k,volume,rate=1){
 const clip=sounds[k]
 if(!clip)return
 if(!volume||!audioOwner||document.hidden)return stopClip(clip)
 if(!clip.src){
  const src=clip.src=ctx.createBufferSource()
  src.buffer=clip.buffer;src.loop=k==='motor'||k==='music'
  const gain=clip.gain=ctx.createGain()
  gain.gain.value=clip.level=volume
  src.playbackRate.value=clip.rate=rate
  src.connect(gain).connect(ctx.destination)
  src.onended=()=>{if(clip.src===src)clip.src=null;src.disconnect();gain.disconnect()}
  clip.started=ctx.currentTime-(clip.offset||0)
  if(k==='skid')src.start(0,0,.36)
  else src.start(0,clip.offset||0)
 }
 if(clip.src.loop){
  if(Math.abs(clip.level-volume)>.0001){
   clip.gain.gain.setTargetAtTime(volume,ctx.currentTime,.055)
   clip.level=volume
  }
  if(clip.rate!==rate){
   clip.src.playbackRate.setTargetAtTime(rate,ctx.currentTime,.042)
   clip.rate=rate
  }
 }
}
function engineState(r,braking){
 // One gapless recording runs from idle to redline. Pitch follows wheel
 // speed in the engaged gear. Throttle and acceleration only change load.
 const speed=Math.max(0,r.v)
 const rpm=Math.min(1,speed/speeds[r.car]*5.7/r.gear)
 const underPower=!braking&&r.t>=0
 const load=underPower?Math.min(1,r.load||0):0
 return {
  rate:.51+rpm*(1.31+.055*(r.car>>1)),
  volume:.085+.047*(1-rpm)+(underPower?.045:0)+.112*load
 }
}
function mix(){
 if(!ctx||!audioOwner)return
 const driving=state==='race'
 const active=driving&&!document.hidden&&localStorage.Effects!=='off'
 sound('music',localStorage.Music==='off'?0:driving?.2:.14)
 if(!active)sound('blast',0)
 if(active&&!race.wreck){
  const brake=brakingNow(race)||isSpinning(race,race)
  const engine=engineState(race,brake)
  sound('motor',engine.volume,engine.rate)
 }else if(state==='finish'&&localStorage.Effects!=='off'){
  const fade=Math.max(0,1-finishShot.t/shotDuration)
  sound('motor',.03+fade*.08,engineState(race,true).rate*(.65+fade*.35))
  sound('impact',0)
 }else{
  sound('motor',0);sound('impact',0)
 }
 const slip=!!(active&&!race.wreck&&!race.jump&&(isSpinning(race,race)||
  race.v>72&&(keys.arrowdown||keys.s||Math.abs(wrap(race.yaw+(race.drift||0)-race.slide))>.24)))
 if(slip&&!skidding&&ctx.currentTime-lastSkid>1.3){
  sound('skid',.14);lastSkid=ctx.currentTime
 }
 if(!slip)sound('skid',0)
 skidding=slip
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
 const ranked=running[Math.min(driver.wreck.rank,running.length)-1]
 // A rival past the finish line is no longer on course. Restart on the spot.
 const target=ranked?.finishedAt==null?ranked:undefined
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
 Object.assign(driver,{d,x,damage:0,jump:0,vy:0,kick:0,pitch:0,bank:0,onRamp:false,spin:null,bumpAt:null,safeUntil:r.t+.65})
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
function trackSteering(driver,target,dt){
 const current=driver.steering||0
 driver.steering=current+(Math.max(-1,Math.min(1,target))-current)*(1-Math.exp(-18*dt))
}
function traffic(r,dt){
 updateHazards(r)
 if(!r.wreck)contacts(r,r,dt)
 for(let b of r.bots){
  if(b.wreck||b.d>=laps*roadLength)continue
  let turn=wrap(sample(b.d+38).ang-sample(b.d).ang)
  let lead=b.d-r.d
  let pace=.91+.024*((b.i+race.id)%5)+Math.max(-.105,Math.min(.085,-lead/1400))
  let target=speeds[car]*.447*pace*(1-(b.damage||0)*.0012)*(1-Math.min(.39,Math.abs(turn)*.49))
  let lane=(b.i-2)*3.65+Math.sin(b.d/97+b.i)*1.4+turn*2
  for(let o of obstacles){
   let ahead=gap(o.d,b.d)
   if(o.hit!=null||!o.obj.visible||ahead<=-5||ahead>Math.max(56,(b.speed||0)*1.1))continue
   const margin=obstacleWidths[o.type]+widths[modelOf(r,b)]*.5+.8
   if(Math.abs(lane-o.x)<margin){
    const side=b.x>o.x?1:-1
    lane=o.x+margin*side
    if(Math.abs(lane)>12)lane=o.x-margin*side
   }
  }
  if(!r.wreck&&lead<0&&lead>-32&&Math.abs(lane-r.x)<2.65)lane=r.x+(r.x>0?-3.6:3.6)
  if(isSpinning(r,b)){target*=.4;lane=b.x}
  b.speed??=0
  // Steering needs forward motion, so cars pull off the grid before changing lanes.
  const sway=Math.min(8,b.speed*.25)*dt
  const change=Math.max(-12,Math.min(12,lane))-b.x
  trackSteering(b,isSpinning(r,b)?0:turn*.65+Math.max(-.65,Math.min(.65,change*.32)),dt)
  b.x+=Math.max(-sway,Math.min(sway,change))
  b.braking=target<b.speed-2
  b.speed+=Math.max(-16*dt,Math.min((10+b.i)*dt,target-b.speed))
  let prevLap=Math.floor(b.d/roadLength)
  b.travel=(b.travel||0)+dt*b.speed
  b.d+=dt*b.speed
  if(b.d>=laps*roadLength){
   b.finishedAt=r.t-(b.d-laps*roadLength)/Math.max(1,b.speed)
   continue
  }
  if(Math.floor(b.d/roadLength)>prevLap)b.damage=Math.max(0,(b.damage||0)-25)
  rideRamp(r,b,dt,b.speed)
  contacts(r,b,dt)
  roadsideContact(r,b)
  collectRepair(r,b)
  tireContact(r,b)
  if(b.wreck||r.t<b.safeUntil)continue
  if(!r.wreck&&!(r.t<r.safeUntil)&&Math.abs(r.jump-(b.jump||0))<1.3&&Math.abs(gap(b.d,r.d))<4.3&&Math.abs(b.x-r.x)<2.15){
   r.x=b.x+(r.x>b.x?2.3:-2.3);b.speed*=.82;b.damage=Math.min(100,(b.damage||0)+12);crash(r,9)
   if(b.damage>=100)explode(r,b)
  }
 }
 roadsideContact(r,r)
 collectRepair(r,r)
 tireContact(r,r)
}
// Source parts stay out of the scene, so only the baked mesh is traversed.
function partsOf(obj){
 if(!obj.parts){
  obj.parts=obj.children.filter(o=>o!==obj.shadow&&!o.fixture)
  obj.remove(...obj.parts)
 }
 return obj.parts
}
function dents(obj,damage){
 if(obj.wear===damage)return
 obj.wear=damage
 if(!obj.batch)bake(obj)
 if(!damage&&!obj.batch.shell)return
 // Deform the assembled body and markings together in car space.
 deform(obj.batch,damage)
 if(obj.decals)deform(obj.decals,damage)
}
function deform(mesh,damage){
 const geo=mesh.geometry,v=geo.attributes.position
 mesh.shell??=v.array.slice()
 const f=damage/100
 for(let j=0;j<v.count;j++){
  const x=mesh.shell[3*j],y=mesh.shell[3*j+1],z=mesh.shell[3*j+2]
  const crush=Math.min(1,Math.max(0,(Math.abs(z)-1.38)/.79))*f
  v.setXYZ(j,x*(1-crush*.085),y-crush*(.115+.142*x),z*(1-crush*(x>0?.203:.086)))
 }
 v.needsUpdate=true
 // Neon's curved panels keep their smooth normals.
 if(!geo.attributes.aFin)geo.computeVertexNormals()
}
// Flatten rigid components in local coordinates, rebuilding only on damage.
const paintMaterial=new T.MeshLambertMaterial({vertexColors:true})
function bake(obj){
 let positions=[],normals=[],colors=[],indices=[],finish=[]
 obj.lamps=[];obj.lit=false;obj.lightRanges=[]
 for(let part of partsOf(obj)){
  part.updateMatrix()
  let geo=part.geometry,base=positions.length/3
  if(part.beacon)obj.lightRanges.push([base,geo.attributes.position.count,part.beacon])
  if(part.tail)obj.lamps.push([base,geo.attributes.position.count,part.material.color])
  let m=new T.Matrix3().getNormalMatrix(part.matrix),v=V()
  let c=part.material.color.clone().add(part.material.emissive)
  for(let j=0;j<geo.attributes.position.count;j++){
   v.fromBufferAttribute(geo.attributes.position,j).applyMatrix4(part.matrix)
   positions.push(v.x,v.y,v.z)
   v.fromBufferAttribute(geo.attributes.normal,j).applyNormalMatrix(m)
   normals.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b)
   if(neon)finish.push(...finishOf(obj,part))
  }
  if(geo.index)for(let i of geo.index.array)indices.push(base+i)
  else for(let j=0;j<geo.attributes.position.count;j++)indices.push(base+j)
 }
 let geometry=new T.BufferGeometry()
 for(let [key,data] of Object.entries({position:positions,normal:normals,color:colors}))
  geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
 geometry.setIndex(indices)
 if(neon)geometry.setAttribute('aFin',new T.Float32BufferAttribute(finish,4))
 if(obj.batch){obj.remove(obj.batch);obj.batch.geometry.dispose()}
 obj.batch=new T.Mesh(geometry,neon?carMat:paintMaterial);obj.add(obj.batch)
 obj.batch.castShadow=obj.batch.receiveShadow=neon
}
// The baked car keeps a single draw call. Only change its lamp vertices.
function brakeLights(obj,on){
 if(obj.lit===on)return
 obj.lit=on
 const rgb=obj.batch.geometry.attributes.color
 for(const [first,count,off] of obj.lamps){
  for(let i=first;i<first+count;i++){
   if(on)rgb.setXYZ(i,3,.058,.026)
   else rgb.setXYZ(i,off.r,off.g,off.b)
  }
 }
 rgb.needsUpdate=true
}
// A steering drag crossing the brake keeps its original role until release.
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

function touchControls(gauge){
 clearTouches()
 const pad=element('div')
 pad.id='touch'
 const controls=element('div','pad')
 for(const [key,label] of [['arrowleft','Left'],['arrowright','Right'],['arrowdown','Brake']]){
  const b=element('button','',label)
  b.dataset.key=key
  if(key==='arrowdown')pad.append(b)
  else controls.append(b)
 }
 pad.prepend(controls,gauge)
 if(race.t<0)gauge.prepend(element('span','steerHint','Drag to steer'))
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
