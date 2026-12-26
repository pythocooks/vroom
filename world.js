const c=document.getElementById('c')
const T=THREE,V=(...v)=>new T.Vector3(...v),renderer=new T.WebGLRenderer({antialias:!navigator.maxTouchPoints,preserveDrawingBuffer:false}),view=renderer.domElement
view.style.imageRendering='auto';view.style.display='none';document.body.insertBefore(view,c)
const cam=new T.PerspectiveCamera(65,1,.15,1500),cube=new T.BoxGeometry(),materials={}
let scene,path,vehicles,meshData,roadLength,movers,builtRoute
function mat(k){return materials[k]??=new T.MeshLambertMaterial({color:k})}
function block(parent,k,x,y,z,w,h,d){
let o=new T.Mesh(cube,mat(k));o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o}
function lights(s){
s.add(new T.HemisphereLight(0xfffaff,0xb4a1ad,1.85));let sun=new T.DirectionalLight(0xffe0ba,2.15);sun.position.set(60,90,-35);s.add(sun)}
const N=720,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
function sample(d){
let n=d/roadLength*N,j=Math.floor(n),t=n-j,a=path[(j%N+N)%N],b=path[((j+1)%N+N)%N]
return {p:a.p.clone().lerp(b.p,t),ang:a.ang+wrap(b.ang-a.ang)*t,slope:a.slope+(b.slope-a.slope)*t}}
function pos(q,x=0,y=0){return q.p.clone().add(V(Math.cos(q.ang)*x,y,Math.sin(q.ang)*x))}
function miles(meters){return (Math.max(0,meters)/1609.344).toFixed(2)+' mi'}
const lapLength=route=>planFor(trackOf(route)).length
function release(root){
root.traverse(o=>{if(o.isSprite){o.material.dispose();return}if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==cube)o.geometry.dispose()})}
// Restarting a route keeps its scenery. Only cars, hazards and debris are new.
function build(){
if(builtRoute===race.id){release(movers);scene.remove(movers)}
else buildCourse()
debris=null
movers=new T.Group();scene.add(movers)
vehicles=[race,...race.bots].map((driver,index)=>
 vehicle(modelOf(race,driver),colors[(race.paint+index)%colors.length],index===0&&race.police))
movers.add(...vehicles)
resetRoadside()
resetTireEffects()
hazards()
buildRepairs()
if(neon)neonMovers()
else dropTargets()
}
function buildCourse(){
if(scene){scene.background?.dispose?.();release(scene)}
scene=new T.Scene();lights(scene)
let i=trackOf(race.id),light=lighting(race.id),skyColor=['#ffa887','#86d6fc','#633d86','#ffd6ad','#1d2e59','#ff9979'][light]
const retro=districts[i].region==='afterglow'
if(!neon&&!retro)scene.background=skyline(light,skyColor)
scene.fog=new T.FogExp2(skyColor,.0032)
const curve=courseCurve(race.id)
roadLength=curve.getLength()
path=Array.from({length:N},(_,j)=>{let p=curve.getPointAt(j/N),v=curve.getTangentAt(j/N);return {p,ang:Math.atan2(v.x,-v.z),slope:Math.asin(v.y)}})
mapExtent=mapBounds(path.map(q=>q.p));mapLine=new Path2D();path.forEach(a=>mapLine.lineTo(a.p.x,a.p.z));mapLine.closePath();setLaunches()
meshData=[];let dummy=new T.Object3D(),tints={}
const tint=k=>tints[k]??=new T.Color(k)
function box(q,x,y,w,h,d,k,tilt=0,roll=0){
dummy.position.copy(pos(q,x,y));dummy.rotation.set(tilt,-q.ang,roll,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();meshData.push([dummy.matrix.clone(),tint(k)])}
let vertices=[],shades=[]
function strip(a,b,l,r,y,k,y2=y){
const {r:red,g:green,b:blue}=tint(k)
const point=(q,cos,sin,x,h)=>vertices.push(q.p.x+cos*x,q.p.y+h,q.p.z+sin*x)
const ca=Math.cos(a.ang),sa=Math.sin(a.ang),cb=Math.cos(b.ang),sb=Math.sin(b.ang)
point(a,ca,sa,l,y);point(a,ca,sa,r,y);point(b,cb,sb,r,y2)
point(a,ca,sa,l,y);point(b,cb,sb,r,y2);point(b,cb,sb,l,y2)
for(let j=0;j<6;j++)shades.push(red,green,blue)}
seed=i+1
beginRoadside()
if(retro)buildGrid(box,strip)
else decorate(i,box,strip)
if(i<6)for(let j=0;j<250;j++){let a=rnd()*6.28,h=40+rnd()*175;box({p:V(850*Math.cos(a),0,850*Math.sin(a)),ang:a},0,h/2-30,29,h,33,'#554669')}
let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
for(let start=0;start<meshData.length;start+=240){
let group=meshData.slice(start,start+240),batch=new T.InstancedMesh(cube,mat('#ffffff'),group.length)
group.forEach(([m,k],j)=>{batch.setMatrixAt(j,m);batch.setColorAt(j,k)});batch.computeBoundingSphere();scene.add(batch)}
meshData=null
addRamps()
if(neon)neonCourse()
if(retro)afterglowScene(geo)
else if(i>=6)finishRegion()
builtRoute=race.id
}
function resizeView(){
const width=neon?innerWidth*neonPixels():Math.min(innerWidth,1440)
renderer.setSize(Math.round(width),Math.round(width*innerHeight/innerWidth),false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}

// One continuous UV surface per ramp, shared across all tracks and variants.
let launchMaterial
function rampMaterial(){
 if(launchMaterial)return launchMaterial
 const surface=document.createElement('canvas')
 surface.width=256;surface.height=512
 const ctx=surface.getContext('2d')
 ctx.fillStyle='#191c35';ctx.fillRect(0,0,256,512)
 ctx.fillStyle='#333452'
 for(let y=0;y<512;y+=16)ctx.fillRect(0,y,256,3)
 ctx.fillStyle='#ffbb14'
 for(let x of [0,238])ctx.fillRect(x,0,18,512)
 for(let y=24;y<500;y+=160){
  ctx.beginPath()
  ctx.moveTo(30,y+67);ctx.lineTo(128,y);ctx.lineTo(226,y+67)
  ctx.lineTo(226,y+133);ctx.lineTo(128,y+66);ctx.lineTo(30,y+133)
  ctx.closePath();ctx.fillStyle='#ffcb24';ctx.fill()
  ctx.strokeStyle='#fff6ac';ctx.lineWidth=4;ctx.stroke()
 }
 const texture=new T.CanvasTexture(surface)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 launchMaterial=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide})
 return launchMaterial
}
const rampHalfWidth=3.4,rampRise=.75
function addRamps(){
 const points=[],uv=[],indices=[]
 for(const {j,x} of launches){
  for(let n=0;n<=4;n++){
   const a=path[j+n],base=points.length/3
   for(const side of [-1,1]){
    const p=pos(a,x+side*rampHalfWidth,.055+n*rampRise)
    points.push(p.x,p.y,p.z)
    uv.push((side+1)/2,n/4)
   }
   if(n)indices.push(base-2,base-1,base,base,base-1,base+1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 const ramps=new T.Mesh(geo,rampMaterial())
 ramps.name='Launch ramps'
 scene.add(ramps)
}
function physics(r,dt,v,steer){
let q=sample(r.d),speed=r.v*.447,air=r.jump>.01
r.yaw??=q.ang;r.vy??=0;r.slide??=q.ang
let delta=wrap(r.yaw-q.ang)
// Steering angle and tire traction are separate. The front wheels respond
// promptly, while the velocity heading catches up more slowly on loose tires.
const tires=handling[car]
const load=Math.min(1,Math.max(0,(v-.28)/.62))
const demand=Math.abs(steer),touch=touchDevice&&!!steeringTouch
const curveTurn=wrap(sample(r.d+speed*dt).ang-q.ang)
const assist=air?0:tires.assist+(touch?.035:0)
const bend=curveTurn*assist
const wheelTarget=steer+(air?0:wrap(sample(r.d+12).ang-q.ang)*assist*1.6)
trackSteering(r,wheelTarget,dt)
const centering=tires.center*(1-.88*demand)
const rate=tires.turn*Math.min(1,speed/10)/(1+v*.6)
const aim=delta+dt*(steer*rate*(air?.24:1)-delta*centering)
r.yaw=q.ang+Math.max(-tires.limit,Math.min(tires.limit,aim))+bend
const braking=keys.arrowdown||keys.s
const grip=air?1:tires.grip+(1-load)*10
r.slide+=bend+wrap(r.yaw-r.slide-bend)*(1-Math.exp(-dt*grip))
// Carry momentum through a turn, then let the rear settle as steering unwinds.
const tail=air?0:tires.slip*load*steer*demand*(braking?1.15:1)
r.drift??=0
r.drift+=(tail-r.drift)*(1-Math.exp(-dt*grip))
let heading=wrap(r.slide-q.ang)

r.travel=(r.travel||0)+dt*speed
r.d+=dt*speed*Math.max(.08,Math.cos(heading))
r.x+=dt*speed*Math.sin(heading)
rideRamp(r,r,dt,speed,wrap(r.yaw+(r.drift||0)-q.ang))
traffic(r,dt)
}
// Test both tires on both axles, using the same widths and offsets as the mesh.
// The front wheels can climb a ramp even when the center misses or joins late.
function rideRamp(r,b,dt,speed,angle=0){
 const model=modelOf(r,b),step=roadLength/N
 const axle=lengths[model]*.312,track=widths[model]/2-.105
 const sin=Math.sin(angle),cos=Math.cos(angle)
 const station=b.d/step%N
 const ramp=nearbyLaunch(station,axle/step+.2)
 let height=0,side=0,contact=false
 if(ramp&&(!(b.jump>0)||b.onRamp)){
  const along=(station-ramp.j)*step
  for(const wheel of [-1,1]){
   for(const end of [-1,1]){
    const x=b.x+wheel*track*cos+end*axle*sin
    const z=along+end*axle*cos-wheel*track*sin
    if(z<0||z>4*step+.2||Math.abs(x-ramp.x)>rampHalfWidth+.17)continue
    contact=true
    height=Math.max(height,Math.min(4,z/step)*rampRise)
    side|=wheel<0?1:2
   }
  }
 }
 // Launch at the lip. Do not reattach the rear axle after takeoff.
 if(contact&&(!b.onRamp||(station-ramp.j)*step+axle*cos<4*step)){
  b.onRamp=true;b.jump=Math.max(height,b.jump||0);b.vy=0
  b.bank=side===3?0:(side===1?-.105:.105)
  b.pitch=Math.atan(rampRise/step)
  return
 }
 if(b.onRamp){
  b.vy=b.jump>2.35?Math.min(5.6,speed*.085):0
  b.onRamp=false
 }
 if(b.jump>0||b.vy>0){
  b.vy-=34*dt;b.jump=Math.max(0,b.jump+b.vy*dt)
  b.bank=(b.bank||0)*Math.exp(-dt*5)
  b.pitch=Math.atan(b.vy/66)
  if(!b.jump)b.vy=b.pitch=b.bank=0
 }
}
// Wrecks use simulation time, so a paused or reloaded race resumes the same blast.
let debris
const fragment=new T.Object3D(),blastTint=new T.Color()
const blastMaterial=new T.MeshBasicMaterial()
function drawBlasts(r){
 const cars=[r,...r.bots]
 if(!cars.some(b=>b.wreck)){
  if(debris)debris.visible=false
  return
 }
 if(!debris){
  debris=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),blastMaterial,6*90)
  debris.frustumCulled=false
  movers.add(debris)
 }
 let count=0
 for(const driver of cars){
  if(!driver.wreck)continue
  const t=r.t-driver.wreck.at,center=pos(sample(driver.d),driver.x,.75+(driver.jump||0))
  for(let i=0;i<90;i++){
   const a=i*2.4,u=(i*17%89)/89,w=(i*53%83)/83
   const smoke=i<18,flame=i>=18&&i<48
   const age=t-(smoke?.25+w*.55:flame?w*.13:0)
   const life=smoke?1.3+u*.92:flame?.43+u*.6:1.25
   if(age<0||age>life)continue
   const f=age/life
   let radius,height,size
   if(smoke){
    radius=.65+u*1.9+age*.4;height=.65+age*(1.3+w)
    size=(.6+u*.64)*Math.sin(Math.PI*f)
    blastTint.setRGB(.09+u*.09,.07+u*.07,.095+u*.08)
   }else if(flame){
    radius=(.3+u*2.1)*Math.min(1,.33+age*3);height=age*(1+3*w)
    size=(.82+u*.9)*Math.pow(1-f,.7)
    blastTint.setRGB(1,Math.max(.035,1.3-w*.75-f*1.4),Math.max(.002,.34-u*.4-f*.7))
   }else{
    radius=(.7+age*(4+5*u));height=(3+w*8)*age-10*age*age
    if(height<-.6)continue
    size=.085+.09*w
    blastTint.setHex(i%4===0?0x24263b:0xffb21d)
   }
   fragment.position.set(center.x+Math.cos(a)*radius,center.y+height,center.z+Math.sin(a)*radius)
   fragment.rotation.set(a+age*4,u*7,age*6)
   fragment.scale.set(size,smoke||flame?size:size*.45,smoke||flame?size:size*2.7)
   fragment.updateMatrix()
   debris.setMatrixAt(count,fragment.matrix)
   debris.setColorAt(count++,blastTint)
  }
 }
 debris.count=count
 debris.visible=count>0
 debris.instanceMatrix.needsUpdate=true
 if(debris.instanceColor)debris.instanceColor.needsUpdate=true
}
// The gauge sits in the page layout, so it always fits between the touch controls.
function createGauge(){
 const speed=element('strong'),damage=element('span','damage'),bar=element('i')
 const gauge=element('div','',element('div','speed',speed,element('span','','MPH')),damage,element('div','meter',bar))
 gauge.id='gauge'
 Object.assign(gauge,{speed,damage,bar})
 return gauge
}
function updateGauge(r){
 const gauge=document.getElementById('gauge')
 if(!gauge)return
 const speed=Math.floor(r.v)
 if(gauge.shownSpeed!==speed)gauge.speed.textContent=gauge.shownSpeed=speed
 gauge.classList.toggle('repaired',r.t-r.repairedAt<.75)
 if(gauge.shownDamage===r.damage)return
 gauge.shownDamage=r.damage
 gauge.damage.textContent='DMG '+r.damage+'%'
 gauge.bar.style.width=r.damage+'%'
 gauge.classList.toggle('critical',r.damage>60)
}
// The physical start/finish stripe spans the road at path[0].
function finishMarker(scale,narrow){
 const start=path[0]
 g.save()
 g.translate(start.p.x,start.p.z)
 g.rotate(start.ang)
 const tile=(narrow?1.5:2.4)/scale
 g.scale(tile,tile)
 g.fillStyle=D;g.fillRect(-4.6,-1.5,9.2,3)
 g.fillStyle=Y;g.fillRect(-4.4,-1.25,8.8,2.5)
 for(let j=-4;j<4;j++)for(let i=-1;i<1;i++){
  g.fillStyle=(j+i)&1?'#101127':'white'
  g.fillRect(j,i,1,1)
 }
 g.restore()
}
function draw(){
updateGauge(race)
drawRepairs(race)
drawRoadside(race.t)
let touch=!!document.getElementById('touch'),r=race,q=sample(r.d),angle=r.yaw??q.ang
function placeCar(obj,b,a,yaw,braking){
 obj.visible=!b.wreck
 if(!obj.visible)return
 dents(obj,b.damage||0)
 steerWheels(obj,b.steering||0)
 rollWheels(obj,b.travel||0)
 brakeLights(obj,braking)
 flashLightbar(obj,r.t)
 const spin=spinAngle(r,b),h=(b.jump||0)+bumpHeight(r,b)
 obj.position.copy(pos(a,b.x,h+.06))
 obj.rotation.set(a.slope+(b.pitch||0),-yaw-spin,b.bank||0,'YXZ')
 obj.shadow.position.y=.06-h
}
placeCar(vehicles[0],r,q,angle+(r.drift||0),brakingNow(r))
r.bots.forEach((b,j)=>{
 if(b.finishedAt!=null){vehicles[j+1].visible=false;return}
 const a=sample(b.d)
 placeCar(vehicles[j+1],b,a,a.ang,!!b.braking||r.t<b.brakeUntil)
})
let yaw=q.ang+wrap(angle-q.ang)*.58,back=(W<250?10.4:7.65)+r.v*.009,focus=pos(q,r.x,r.jump*.48)
cam.position.copy(focus).add(V(-Math.sin(yaw)*back,4.1-q.slope*back,Math.cos(yaw)*back))
cam.lookAt(focus.add(V(Math.sin(yaw)*8,1.05+q.slope*8,-Math.cos(yaw)*8)))
let shake=Math.max(0,1-(r.t-r.hitAt)*3)
cam.position.x+=Math.sin(r.t*94)*shake*.26
drawBlasts(r)
drawTireEffects(r.t)
drawScene()
g.clearRect(0,0,W,H)
function hud(text,x,y,size,k=F){g.font='italic 900 '+size+'px Arial';g.fillStyle=D;g.fillText(text,x+1,y+1);g.fillStyle=k;g.fillText(text,x,y)}
let lap=Math.min(laps,1+Math.floor(r.d/roadLength))
let narrow=W<330
// Position, time and lap share one box, as wide as the distance label below it.
{
 const k=narrow?1:1.3,x=narrow?5:14,y=narrow?5:8,rank='#'+place()
 R(x,y,52*k,48*k,'#101127de')
 hud(rank,x+4*k,y+19*k,22*k,Y)
 const after=g.measureText(rank).width
 hud('/'+(r.bots.length+1),x+5*k+after,y+19*k,10*k)
 hud(time(Math.max(0,r.t)),x+4*k,y+31.5*k,11*k)
 hud('LAP '+lap+'/'+laps,x+4*k,y+40.5*k,7.5*k)
 R(x+4*k,y+43.5*k,44*k,2*k,'#635579');R(x+4*k,y+43.5*k,44*k*(r.d%roadLength)/roadLength,2*k,Y)
}
if(!r.wreck&&r.split&&r.t-r.lapStart<3){
 if(narrow)hud('LAP TIME  '+time(r.split),W/2-35,126,8)
 else hud((lap===laps?'FINAL LAP':'LAP '+lap)+'   '+time(r.split),W/2-60,72,12)
}
if(!narrow&&shake)for(let x of [0,W-8])R(x,0,8,H,'rgba(255,60,30,'+shake+')')
g.save();g.translate(narrow?31:57,narrow?78:touch?116:H-61);let scale=(narrow?41:78)/mapExtent.size
g.scale(scale,scale);g.translate(-mapExtent.x,-mapExtent.z);g.lineWidth=mapExtent.size*.036;g.strokeStyle=F;g.stroke(mapLine)
finishMarker(scale,narrow)
for(let b of r.bots){
 const {p}=path[Math.floor(b.d/roadLength*N)%N]
 g.fillStyle='#a086ff'
 g.beginPath();g.arc(p.x,p.z,mapExtent.size*.04,0,7);g.fill()
}
g.fillStyle='#ff2353';g.beginPath();g.arc(q.p.x,q.p.z,mapExtent.size*.065,0,7);g.fill();g.restore()
g.save()
const mapX=narrow?31:57,mapY=narrow?109:touch?167:H-14
g.textAlign='center'
R(mapX-(narrow?26:43),mapY-(narrow?7:10),narrow?52:86,narrow?10:15,'#101127df')
hud(miles(laps*roadLength-r.d).toUpperCase()+' LEFT',mapX,mapY,narrow?6.6:10,Y)
g.restore()
if(r.wreck){
 const left=Math.ceil(Math.max(0,recoverySeconds-(r.t-r.wreck.at)))
 g.save()
 g.textAlign='center'
 const y=narrow?137:87
 R(W/2-61,y-17,122,38,'#121125ee')
 hud('WRECKED',W/2,y,16,'#ff7251')
 hud('RESPAWN IN '+left,W/2,y+14,10,Y)
 g.restore()
 return
}
if(r.t<.7){
 g.save();g.textAlign='center'
 hud(r.t<0?Math.ceil(-r.t):'GO!',W/2,H*.43,36,Y)
 if(r.t<0){
  let label=routeLabel(r.id).toUpperCase()
  let size=Math.min(11,1.33*W/label.length)
  R(W/2-0.33*size*label.length-6,H*.45,.66*size*label.length+12,size+8,'#110e23e6')
  hud(label,W/2,H*.45+size+3,size)
 }
 g.restore()
}
}
