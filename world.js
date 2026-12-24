const c=document.getElementById('c')
const T=THREE,V=(...v)=>new T.Vector3(...v),renderer=new T.WebGLRenderer({antialias:!navigator.maxTouchPoints,preserveDrawingBuffer:false}),view=renderer.domElement
view.style.imageRendering='auto';view.style.display='none';document.body.insertBefore(view,c)
const cam=new T.PerspectiveCamera(65,1,.15,1500),cube=new T.BoxGeometry(),materials={}
let scene,path,vehicles,meshData,roadLength
function mat(k){return materials[k]??=new T.MeshLambertMaterial({color:k})}
function block(parent,k,x,y,z,w,h,d){
let o=new T.Mesh(cube,mat(k));o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o}
function vehicle(i,k){
let car=new T.Group(),w=[1.84,1.8,2,2.06,2.01,2.12,2.18,2.2][i],h=[1.52,1.65,1.42,1.36,1.25,1.3,1.15,1.18][i],d=[4.1,3.7,4.6,4.5,4.4,4.7,4.6,4.8][i],z=d/2,b='#151929'
function box(...a){return block(car,...a)}
box(b,0,.29,0,w,.22,d)
box(k,0,.62,0,w,.57,d)
shape(box(k,0,.91,.08,w*.96,.12,d*.93),.94,.95)
if(i==2)box(b,0,.99,-1.5,.65,.18,.64)
if(i==3||i==7)box(b,0,.15,z,.75,.15,.23)
let cabin=[2.3,2.65,2.1,2.48,2.3,2.6,2.45,2.65][i],taper=[.72,.89,.63,.68,.51,.61,.48,.44][i]
function shape(obj,top,front){
let geo=obj.geometry=cube.clone(),v=geo.attributes.position
for(let n=0;n<v.count;n++)if(v.getY(n)>0){v.setX(n,v.getX(n)*top);v.setZ(n,v.getZ(n)*front+.035)}
geo.computeVertexNormals()
}
shape(
box('#23344c',0,(h+.88)/2,.16,w*.89,h-.88,cabin),.84,taper)
box(k,0,h,.19,w*.775,.07,cabin*taper+.06)
for(let a of [-1,1]){
box(k,a*w*.422,(h+.88)/2,.2,w*.05,h-.85,.12)
let slope=cabin*((1-taper)*.5-.035)
box(k,a*w*.39,(h+.88)/2,.16+cabin/2-slope/2,.105,Math.hypot(h-.88,slope),.105).rotation.x=-Math.atan2(slope,h-.88)
if(i==1)box(k,a*w*.39,h+.08,0,.05,.07,1.85)
if(i==6)box(k,a*.94,.56,.4,.21,.42,1.9)
if(i==7)box(b,a*.78,.97,1.67,.25,.13,.86)
box(k,a*w*.514,1,-.63,.24,.13,.29)
box(k,a*w*.49,.39,0,.14,.15,d*.9)
box(b,a*w*.31,.72,z,.71,.265,.03)
for(let j=0;j<(i%3==0?2:1);j++){
let lamp=box('#ff2530',a*(w*.31+(i%3?0:j*.32-.16)),.73,z+.025,i%3?.58:.24,.135,.04)
lamp.material.emissive.setHex(0xb30913)}
box('#fff4bc',a*w*.31,.73,-z,.6,.18,.05)
box('#85929f',a*w*.33,.29,z,.24,.13,.15)
box(b,a*w*.33,.29,z+.08,.19,.095,.02)
for(let t of [-1,1])for(let [r,depth,color] of [[.39,.34,'#0c0e16'],[.26,.36,'#c0cadb'],[.19,.37,'#303644'],[.09,.38,'#efae4c']]){
let tire=new T.Mesh(new T.CylinderGeometry(r,r,depth,16),mat(color));tire.rotation.z=Math.PI/2;tire.position.set(a*(w/2-.105),.4,t*d*.312);car.add(tire)}
if(i%2||i>4)box(b,a*.66,1.1,z-.23,.08,.36,.12)
if(i==2||i==5)box(F,a*.18,.984,-1.6,.21,.02,1.1)}
if(i%2||i>4)box(i>4?b:k,0,1.31,z-.2,w*1.07,.094,.38)
box(b,0,.47,z,w*.96,.08,.035)
box(Y,0,.585,z+.04,.48,.21,.04);box(b,0,.59,z+.065,.33,.067,.01)
if(i>3)for(let j=0;j<5;j++)box(b,0,.99,1.4+j*.115,1,.03,.055)
let shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x101123,transparent:true,opacity:.55}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(w*.72,d*.61,1);shadow.position.y=.06;car.add(shadow);car.shadow=shadow
return car}
function lights(s){
s.add(new T.HemisphereLight(0xfffaff,0xb4a1ad,1.85));let sun=new T.DirectionalLight(0xffe0ba,2.15);sun.position.set(60,90,-35);s.add(sun)}
const N=720,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
function sample(d){
let n=d/roadLength*N,j=Math.floor(n),t=n-j,a=path[(j%N+N)%N],b=path[((j+1)%N+N)%N]
return {p:a.p.clone().lerp(b.p,t),ang:a.ang+wrap(b.ang-a.ang)*t,slope:a.slope+(b.slope-a.slope)*t}}
function pos(q,x=0,y=0){return q.p.clone().add(V(Math.cos(q.ang)*x,y,Math.sin(q.ang)*x))}
const courseLengths=[]
function miles(meters){return (Math.max(0,meters)/1609.344).toFixed(2)+' mi'}
function lapLength(route){
 const i=route%6
 return courseLengths[i]??=courseCurve(i).getLength()
}
function courseCurve(route){
const i=route%6
let pts=[],reverse=route>=12?-1:1,mirror=Math.floor(route/6)%2?-1:1
for(let j=0;j<120;j++){
let a=j*Math.PI/60*reverse,r=1+.19*Math.sin((3+i%3)*a+i)+.085*Math.cos((6+i%4)*a)
pts.push(V(mirror*370*r*Math.cos(a),15*Math.sin(3*a)+6*Math.sin((7+i)*a),-r*(300+i*20)*Math.sin(a)))}
let curve=new T.CatmullRomCurve3(pts,true);curve.arcLengthDivisions=3000;
return curve
}
function build(){
if(scene){scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==cube)o.geometry.dispose()})}
debris=null
scene=new T.Scene();lights(scene)
let i=race.id%6,skyColor=['#ffa887','#86d6fc','#633d86','#ffd6ad','#1d2e59','#ff9979'][i]
scene.background=new T.Color(skyColor);scene.fog=new T.FogExp2(skyColor,.0036)
const curve=courseCurve(race.id)
roadLength=curve.getLength()
path=Array.from({length:N},(_,j)=>{let p=curve.getPointAt(j/N),v=curve.getTangentAt(j/N);return {p,ang:Math.atan2(v.x,-v.z),slope:Math.asin(v.y)}})
meshData=[];let dummy=new T.Object3D()
function box(q,x,y,w,h,d,k,tilt=0,roll=0){
dummy.position.copy(pos(q,x,y));dummy.rotation.set(tilt,-q.ang,roll,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();meshData.push([dummy.matrix.clone(),new T.Color(k)])}
let vertices=[],shades=[]
if(i==5){
let a=path[65]
for(let j=0;j<48;j++){
let angle=j*Math.PI/24,x=-62+35*Math.sin(angle),y=44+35*Math.cos(angle)
box(a,x,y,5,.9,1,F,0,-angle)
if(j%4==0){box(a,x,y,4,4,3,j%8?Y:'#ff2856');box(a,(x-62)/2,(y+44)/2,.5,35,.5,D,0,-angle)}}
box(a,-62,21,4,48,3,D)}
if(i==3)for(let j=0;j<N;j+=4)box(path[j],42,-.12,50,.2,32,'#389ec7')

function strip(a,b,l,r,y,k,y2=y){
let v=[pos(a,l,y),pos(a,r,y),pos(b,r,y2),pos(b,l,y2)],col=new T.Color(k)
for(let j of [0,1,2,0,2,3]){vertices.push(...v[j].toArray());shades.push(...col.toArray())}}
seed=i+1
for(let j=0;j<N;j++){
let a=path[j],b=path[(j+1)%N],step=roadLength/N
strip(a,b,-13,13,0,j%4<2?'#484b59':'#4a4d5b')
strip(a,b,-80,80,-.15,['#434459','#548947','#61597a','#657d99','#37334d','#c58972'][i])
for(let side of [-1,1]){
let x=side*13
strip(a,b,x,x+side*3,.015,'#9995a0')
strip(a,b,x,x+side*.55,.035,j%2?'#ff543a':F)
strip(a,b,x*.94,x*.94+.14,.03,F)
if(j%4<2)strip(a,b,x*.33,x*.33+.19,.035,F)
box(a,side*16,.43,.48,.9,step*1.22,j%6<3?'#e3ded4':'#30374a',a.slope)
if(j%6==0){
box(a,side*14,4,.15,8,.15,D);box(a,side*13,8,2.2,.18,.36,F)
let turn=wrap(path[(j+8)%N].ang-a.ang)
if(turn*side<-.13){
box(a,side*15,2.7,3.4,3.4,.24,Y)
for(let z of [-1,1])box(a,side*15,2.7+z*.53,1.8,.47,.31,D,0,side*z*.73)}
}
if(i==0&&j<100){
if(j%20==0){box(a,side*17,14,3,34,4,'#954740');box(a,0,26,36,3,3,'#ad5243')}
let h=8+19*Math.pow(j%20/10-1,2)
box(a,side*16.8,h/2,.16,h,.16,D);box(a,side*16.8,h,.5,.5,Math.hypot(step,(j%20-10)*.38)*1.21,'#ac4439',Math.atan((j%20-10)*.38/step))}
else if(i==1||i==5&&side<0){
if(j%2==0){let x=side*(20+12*rnd());box(a,x,3,1,7,1,'#653738');box(a,x,7,5,6,5,i==1?'#36844b':'#d95836');box(a,x,10,3,3,3,i==1?'#77b642':'#ff9738')}}
else if(j%5==0&&!(i==3&&side==1)){
let h=12+rnd()*60,x=side*(29+rnd()*6),k=['#614757','#7b6671','#525875','#8c8286','#434460'][Math.floor(rnd()*5)]
box(a,x,h/2-5,20,h+10,18,k);box(a,x,h+1,12,3,10,k)
for(let l=3;l<h;l+=4)box(a,x-side*10,l,.22,1.65,15,rnd()<.25?'#ffd889':'#273654')
if(i==2||i==4){box(a,x-side*10,10,3,12,13,rnd()<.5?'#fb2685':'#16d3f7');for(let l of [-1,1])box(a,x-side*10,10+l*2,3.4,1.2,9,F,0,l*.5)}
}}
if(j==0){for(let x=-13;x<13;x++)strip(a,b,x,x+1,.055,x%2?D:F)
for(let x of [-14,14])box(a,x,5,1,10,1,D);box(a,0,10,29,3,1,D);for(let x=-14;x<14;x++)for(let y=0;y<2;y++)box(a,x,9.5+y,1,1,1.1,(x+y)%2?F:D)}
}
for(let j=0;j<250;j++){let a=rnd()*6.28,h=40+rnd()*175;box({p:V(650*Math.cos(a),0,650*Math.sin(a)),ang:a},0,h/2-30,29,h,33,'#554669')}
let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
for(let start=0;start<meshData.length;start+=240){
let group=meshData.slice(start,start+240),batch=new T.InstancedMesh(cube,mat('#ffffff'),group.length)
group.forEach(([m,k],j)=>{batch.setMatrixAt(j,m);batch.setColorAt(j,k)});batch.computeBoundingSphere();scene.add(batch)}
meshData=null
vehicles=[vehicle(car,colors[paint]),...race.bots.map(b=>vehicle((car+b.i+1)%8,colors[(paint+b.i+1)%6]))];scene.add(...vehicles)
addRamps();hazards()
}
function resizeView(){
renderer.setSize(Math.min(innerWidth,1440),Math.min(innerWidth,1440)*innerHeight/innerWidth,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
function rampX(j){return (Math.floor(j/90)%2?6:-6)*direction()}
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
 for(let j=45;j<N;j+=90){
  const x=rampX(j)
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

r.d+=dt*speed*Math.max(.08,Math.cos(heading))
r.x+=dt*speed*Math.sin(heading)
if(Math.abs(r.x)>14.45){let sign=Math.sign(r.x);r.x=sign*14.45;r.yaw=q.ang-sign*.12;r.slide=r.yaw;r.drift=0;crash(r,15)}
let n=r.d/roadLength*N,j=Math.floor(n/90)*90+45
let ramp=n>=j&&n<j+4&&Math.abs(r.x-rampX(j))<rampHalfWidth
if(ramp&&!air&&n-j<.6)r.onRamp=true
// The jump is measured above the local road so downhill sections cannot prolong flight.
if(r.onRamp&&ramp){
 r.jump=(n-j)*rampRise;r.vy=0
}else{
 if(r.onRamp){
  r.onRamp=false
  r.vy=n>=j+4?Math.min(5.6,speed*.085):0
 }
 if(r.jump>0||r.vy>0){
  r.vy-=34*dt;r.jump=Math.max(0,r.jump+r.vy*dt)
  if(!r.jump)r.vy=0
 }
}
traffic(r,dt)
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
  scene.add(debris)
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
function draw(){
let touch=!!document.getElementById('touch'),r=race,q=sample(r.d),angle=r.yaw??q.ang
function placeCar(obj,a,x,h,yaw){
obj.position.copy(pos(a,x,h+.06));obj.rotation.set(a.slope+(h?Math.atan(r.vy/66):0),-yaw,0,'YXZ');obj.shadow.position.y=.06-h}
vehicles[0].visible=!r.wreck
if(!r.wreck){
 dents(vehicles[0],r.damage)
 placeCar(vehicles[0],q,r.x,r.jump,angle+(r.drift||0))
}
r.bots.forEach((b,j)=>{vehicles[j+1].visible=!b.wreck&&b.d<laps*roadLength;if(!vehicles[j+1].visible)return;let a=sample(b.d);dents(vehicles[j+1],b.damage||0);placeCar(vehicles[j+1],a,b.x,0,a.ang)})
let yaw=q.ang+wrap(angle-q.ang)*.58,back=(W<250?10.4:7.65)+r.v*.009,focus=pos(q,r.x,r.jump*.48)
cam.position.copy(focus).add(V(-Math.sin(yaw)*back,4.1-q.slope*back,Math.cos(yaw)*back))
cam.lookAt(focus.add(V(Math.sin(yaw)*8,1.05+q.slope*8,-Math.cos(yaw)*8)))
let shake=Math.max(0,1-(r.t-r.hitAt)*3)
cam.position.x+=Math.sin(r.t*94)*shake*.26
drawBlasts(r)
renderer.render(scene,cam)
g.clearRect(0,0,W,H)
function hud(text,x,y,size,k=F){g.font='italic 900 '+size+'px Arial';g.fillStyle=D;g.fillText(text,x+1,y+1);g.fillStyle=k;g.fillText(text,x,y)}
let lap=Math.min(laps,1+Math.floor(r.d/roadLength))
let narrow=W<330
if(narrow){
 let x=Math.min(W-35,138)
 R(2,5,x-2,33,'#101127de')
 hud('#'+place()+'/6',6,19,13,Y);hud('LAP '+lap+'/3',38,18,8)
 hud(time(Math.max(0,r.t)),x-38,18,8)
 hud(trackName(race.id).toUpperCase(),6,30,7)
 R(5,34,x-9,2,'#635579');R(5,34,(x-9)*(r.d%roadLength)/roadLength,2,Y)
 R(W-66,44,63,31,'#101127de')
 hud(Math.floor(r.v),W-63,58,14);hud('MPH',W-36,58,6);hud((manual?'M':'A')+r.gear,W-19,58,9,Y)
 hud('DMG '+r.damage+'%',W-63,70,6);R(W-33,65,26,5,'#49465b');R(W-33,65,.26*r.damage,5,'#ff5062')
 if(!r.wreck&&r.split&&r.t-r.lapStart<3)hud('LAP TIME  '+time(r.split),W/2-35,106,8)
}else{
R(0,8,125,36,'#101127dc');hud('#'+place()+'/6',9,29,21,Y);hud(trackName(race.id).toUpperCase(),9,40,9)
hud(time(Math.max(0,r.t)),W/2-33,26,16);R(W*.32,33,W*.36,3,D);R(W*.32,33,W*.36*(r.d%roadLength)/roadLength,3,Y)

hud('LAP '+lap+'/'+laps,W/2-21,49,11,Y)
if(!r.wreck&&r.split&&r.t-r.lapStart<3)hud((lap===laps?'FINAL LAP':'LAP '+lap)+'   '+time(r.split),W/2-60,72,12)
g.save();if(touch)g.translate(-8,124-H);R(W-119,H-62,119,19,'#131229dd')
hud('DMG '+r.damage+'%',W-110,H-49,9)
R(W-61,H-56,52,7,'#49465b');R(W-61,H-56,.52*r.damage,7,r.damage>60?'#ff354c':Y)
if(shake)for(let x of [0,W-8])R(x,0,8,H,'rgba(255,60,30,'+shake+')')
R(W-119,H-42,119,34,'#131229dd');hud(Math.floor(r.v),W-111,H-16,24);hud('MPH',W-66,H-16,10);hud((manual?'M':'A')+r.gear,W-37,H-16,18,Y)
g.restore()}
g.save();g.translate(narrow?31:57,narrow?68:touch?108:H-61);let scale=narrow?.043:.077;g.scale(scale,scale);g.lineWidth=36;g.strokeStyle=F;g.beginPath();path.forEach(a=>g.lineTo(a.p.x,a.p.z));g.closePath();g.stroke()
for(let b of r.bots){
 const {p}=path[Math.floor(b.d/roadLength*N)%N]
 g.fillStyle='#a086ff'
 g.beginPath();g.arc(p.x,p.z,38,0,7);g.fill()
}
g.fillStyle='#ff2353';g.beginPath();g.arc(q.p.x,q.p.z,64,0,7);g.fill();g.restore()
g.save()
const mapX=narrow?31:57,mapY=narrow?99:touch?159:H-14
g.textAlign='center'
R(mapX-(narrow?26:43),mapY-(narrow?7:10),narrow?52:86,narrow?10:15,'#101127df')
hud(miles(laps*roadLength-r.d).toUpperCase()+' LEFT',mapX,mapY,narrow?6.6:10,Y)
g.restore()
if(r.wreck){
 const left=Math.ceil(Math.max(0,recoverySeconds-(r.t-r.wreck.at)))
 g.save()
 g.textAlign='center'
 const y=narrow?125:87
 R(W/2-61,y-17,122,38,'#121125ee')
 hud('WRECKED',W/2,y,16,'#ff7251')
 hud('RESPAWN IN '+left,W/2,y+14,10,Y)
 g.restore()
 return
}
if(manual&&r.gear<6&&r.v>=speeds[car]*(1-r.damage*.0012)*r.gear/6){
 g.save();g.textAlign='center';hud(touch?'SHIFT +':'SHIFT UP  [A]',W/2,H*.31,10,Y);g.restore()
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
