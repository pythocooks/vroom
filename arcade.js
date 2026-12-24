const sounds={}
let started=false
for(let name of ['motor','music','impact','skid']){
 let a=sounds[name]=new Audio(name+'.mp3')
 a.loop=name!='impact';a.preservesPitch=false;a.volume=0
}
function unlock(){
 if(started)return
 started=true
 for(let a of Object.values(sounds))a.play().then(()=>{if(!a.loop)a.pause()}).catch(()=>{started=false})
}
addEventListener('pointerdown',unlock,true)
addEventListener('keydown',unlock,true)
function audioButtons(){
 return '<div class=row>'+['Music','Effects'].map(k=>'<button onclick="toggleSound(this)">'+k+' '+(localStorage[k]=='off'?'OFF':'ON')+'</button>').join('')+'</div>'
}
function toggleSound(b){
 let k=b.textContent.split(' ')[0]
 localStorage[k]=localStorage[k]=='off'?'on':'off'
 b.textContent=k+' '+localStorage[k].toUpperCase()
}
function mix(){
 if(!started)return
 let active=state=='race'&&!document.hidden
 sounds.music.volume=document.hidden||localStorage.Music=='off'?0:active?.25:.14
 let live=active&&localStorage.Effects!='off'
 sounds.motor.volume=live?.16+race.v*.001:0
 sounds.skid.volume=live&&race.v>60&&!race.jump&&(keys.arrowdown||Math.abs(wrap(race.yaw-race.slide))>.19)?.23:0
 if(active)sounds.motor.playbackRate=.66+Math.min(1.4,Math.max(0,race.v/speeds[car]*6-race.gear+1))*.8+race.gear*.06
}
let obstacles=[]
function hazards(){
 obstacles=[]
 for(let j=0;j<16;j++){
  let type=(j+id%6)%4,station=20+45*j
  let d=roadLength*(id>=12?1-station/N:station/N)
  let x=((j*7+id%6*3)%5-2)*4*direction(),q=sample(d),obj=new T.Group()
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
  obstacles.push({obj,d,x,type})
 }
}
function gap(a,b){return a-b-roadLength*Math.round((a-b)/roadLength)}
function crash(r,power){
 if(r.t-r.hitAt<.46||r.v<5)return
 r.hitAt=r.t;r.damage=Math.min(100,r.damage+Math.ceil(power*(.3+r.v/170)))
 r.v*=1-power*.012
 if(localStorage.Effects!='off'){
  let a=sounds.impact;a.currentTime=0;a.volume=.24+power*.018;a.play().catch(()=>{})
 }
}
function traffic(r,dt){
 for(let o of obstacles){
  let distance=gap(o.d,r.d)
  if(Math.abs(distance)>7)o.obj.visible=true
  if(o.obj.visible&&Math.abs(distance)<2.8&&Math.abs(o.x-r.x)<3.25&&r.jump<1.45){
   crash(r,[19,12,16,5][o.type]);o.obj.visible=false
  }
 }
 for(let b of r.bots){
  if(b.d>=laps*roadLength)continue
  let turn=wrap(sample(b.d+38).ang-sample(b.d).ang)
  let lead=b.d-r.d
  let pace=.91+.024*((b.i+id)%5)+Math.max(-.105,Math.min(.085,-lead/1400))
  let target=speeds[car]*.447*pace*(1-(b.damage||0)*.0012)*(1-Math.min(.39,Math.abs(turn)*.49))
  let lane=(b.i-2)*3.65+Math.sin(b.d/97+b.i)*1.4+turn*2
  for(let o of obstacles){
   let ahead=gap(o.d,b.d)
   if(ahead>-4&&ahead<60&&Math.abs(lane-o.x)<4)lane=o.x+(lane>o.x?4.4:-4.4)
  }
  if(lead<0&&lead>-32&&Math.abs(lane-r.x)<2.65)lane=r.x+(r.x>0?-3.6:3.6)
  b.x+=Math.max(-8*dt,Math.min(8*dt,Math.max(-12,Math.min(12,lane))-b.x))
  b.speed??=0
  b.speed+=Math.max(-16*dt,Math.min((10+b.i)*dt,target-b.speed))
  let prevLap=Math.floor(b.d/roadLength)
  b.d+=dt*b.speed
  if(Math.floor(b.d/roadLength)>prevLap)b.damage=Math.max(0,(b.damage||0)-25)
  if(r.t-(b.lastHit??-5)>.8&&obstacles.some(o=>o.obj.visible&&Math.abs(gap(o.d,b.d))<2.6&&Math.abs(o.x-b.x)<3)){
   b.damage=Math.min(100,(b.damage||0)+9);b.speed*=.88;b.lastHit=r.t
  }
  if(r.jump<1.3&&Math.abs(gap(b.d,r.d))<4.3&&Math.abs(b.x-r.x)<2.15){
   r.x=b.x+(r.x>b.x?2.3:-2.3);b.speed*=.82;b.damage=Math.min(100,(b.damage||0)+12);crash(r,9)
  }
 }
}
function dents(obj,damage){
 if(obj.wear===damage)return
 obj.wear=damage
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
}

// Each finger owns one key. Moving into the gap releases it immediately.
const fingers=new Map()
function clearTouches(){
 for(let k of fingers.values())if(k)keys[k]=false
 fingers.clear()
 document.querySelectorAll('#touch .held').forEach(b=>b.classList.remove('held'))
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
function touchControls(){
 clearTouches()
 let pad=document.createElement('div')
 pad.id='touch'
 function pair(a,b,extra=''){
  return '<div class="pad '+extra+'">'+[a,b].map(([k,t])=>'<button data-key="'+k+'">'+t+'</button>').join('')+'</div>'
 }
 pad.innerHTML=pair(['arrowleft','◀︎'],['arrowright','▶︎'])+pair(['arrowdown','Brake'],['arrowup','Gas'])+(manual?pair(['z','−'],['a','+'],'shift'):'')
 ui.append(pad)
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointerdown=e=>{
  if(!e.target.dataset.key)return
  e.preventDefault()
  pad.setPointerCapture(e.pointerId)
  finger(e.pointerId,e.target.dataset.key)
 }
 pad.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return
  if(!e.buttons)return finger(e.pointerId,null,true)
  let b=document.elementFromPoint(e.clientX,e.clientY)
  finger(e.pointerId,b?.dataset.key||null)
 }
 pad.onlostpointercapture=e=>{if(e.target===pad)finger(e.pointerId,null,true)}
}
for(let name of ['pointerup','pointercancel'])window.addEventListener(name,e=>finger(e.pointerId,null,true),true)
window.addEventListener('blur',clearTouches)
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTouches();pauseRace()}})
