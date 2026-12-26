let obstacles=[]
function hazards(){
 obstacles=[]
 for(const [station,lane,type] of districts[trackOf(race.id)].obstacles){
  let d=roadLength*(reversed(race.id)?1-station/N:station/N)
  let x=lane*direction(),q=sample(d),obj=new T.Group()
  obj.position.copy(pos(q,x,.04));obj.rotation.set(q.slope,-q.ang,0,'YXZ')
  movers.add(obj)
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
  }else if(type===3)for(let u of [-1.6,0,1.6]){
   part(D,u,.09,1,.18,1)
   let cone=new T.Mesh(new T.ConeGeometry(.57,1.56,8),mat('#ff5612'))
   cone.position.set(u,.87,0);obj.add(cone);part(F,u,.8,.59,.21,.59)
  }
  else if(type===6)animalModel(obj,trackOf(race.id)===1||['aspen','creek','peak','woods','divide','sur'].includes(districts[trackOf(race.id)].region))
  else surfaceHazard(obj,type===4)
  bake(obj)
  const id=obstacles.length,o={obj,d,x,type,id,origin:x}
  obstacles.push(o)
  if(type===6)obj.visible=false
  if(race.broken?.[id]){
   Object.assign(o,race.broken[id])
   obj.visible=false
  }
 }
}
// Width from center to edge of each roadside model, in meters.
const obstacleWidths=[2.5,1.95,2.23,2.17,2.65,1.65,1.45]
const clearance=[1.6,1.9,1.85,1.45,.09,.09,2.4]
function surfaceHazard(obj,oil){
 // Low, irregular ledges and colored highlights stay readable at road level.
 function disc(x,z,y,w,d,k){
  const part=new T.Mesh(new T.CylinderGeometry(1,1,.021,11),mat(k))
  part.scale.set(w,1,d)
  part.position.set(x,y,z)
  obj.add(part)
 }
 if(oil){
  disc(0,0,.034,2.65,3.6,'#09081b')
  disc(-1.3,1.9,.04,1.25,1.5,'#09081b')
  disc(.7,-2,.045,1.6,2,'#09081b')
  disc(.18,.2,.064,2.19,2.87,'#5241c6')
  disc(0,.43,.078,1.95,2.52,'#22b6bb')
  disc(-.14,.61,.094,1.79,2.21,'#121129')
  disc(.86,-1.23,.109,.8,.44,'#fa67cc')
  disc(-.8,1.87,.117,.53,.19,'#cfddff')
 }else{
  disc(0,0,.035,1.85,1.92,'#c1a577')
  disc(.06,0,.052,1.67,1.72,'#645455')
  disc(0,.25,.076,1.45,1.39,'#110e1b')
  for(let n=0;n<8;n++){
   const a=n*Math.PI/4
   block(obj,n%2?'#766350':'#b9aa90',Math.sin(a)*1.82,.11,Math.cos(a)*1.86,.63,.21,.31).rotation.y=a
  }
 }
}
function animalModel(obj,deer){
 // Crossing animals dart clear of approaching cars. They are never struck.
 const fur=deer?'#bc7340':'#e79b44',cream='#fff3d1',dark='#321f25'
 const body=(x,y,z,w,h,d,k=fur,rot=0)=>block(obj,k,x,y,z,w,h,d).rotation.z=rot
 body(0,1.3,0,1.75,.83,.62)
 body(0,1.03,0,1.32,.34,.64,cream)
 body(-1,1.6,0,.65,.22,.23,cream,-.7)
 body(.73,1.76,0,.51,1,.53,fur,-.43)
 body(1,2.15,0,.72,.64,.65)
 body(1.41,2,0,.42,.28,.5,cream)
 body(1.64,2.08,0,.17,.16,.27,dark)
 for(const side of [-1,1]){
  for(const end of [-1,1]){
   const dx=side*end
   body(end*.57+dx*.14,.6,side*.21,.19,1.1,.2,fur,dx*.32)
   body(end*.57+dx*.3,.12,side*.21,.23,.22,.24,dark)
  }
  body(.81,2.49,.24*side,.23,.42,.14,deer?fur:dark,.4)
  body(1.18,2.23,.334*side,.1,.12,.05,dark)
  if(deer){
   body(.7,2.74,side*.23,.095,.92,.1,dark,.6)
   body(.7,2.87,side*.23,.088,.44,.09,dark,-.5)
  }else body(.81,1.84,0,.6,.18,.59,'#e71e44')
 }
 if(!deer)obj.scale.setScalar(.71)
 const shade=new T.Mesh(new T.CircleGeometry(1,14),new T.MeshBasicMaterial({color:0x181322,transparent:true,opacity:.48}))
 shade.rotation.x=-Math.PI/2
 shade.scale.set(1.38,.55,1)
 obj.shadow=shade;obj.add(shade)
}
function updateHazards(r){
 for(const o of obstacles){
  if(o.type===6){
   if(o.crossAt==null){
    const nearby=b=>{
     const ahead=gap(o.d,b.d),speed=b===r?b.v*.447:b.speed
     return !b.wreck&&ahead>0&&ahead<Math.max(50,speed*1.5)
    }
    if(!nearby(r)&&!r.bots.some(nearby))continue
    o.crossAt=r.t
    o.dir=Math.sign(o.origin)
   }
   const t=r.t-o.crossAt
   o.x=o.dir*(t*10-15)+o.origin
   if(o.fleeAt!=null)o.x+=o.dir*(r.t-o.fleeAt)*24
   o.obj.visible=Math.abs(o.x)<16
   if(t>3.7){
    o.crossAt=o.fleeAt=null
    continue
   }
   const q=sample(o.d)
   const jump=o.fleeAt!=null?2.6:0
   const y=.09+Math.abs(Math.sin(t*12))*.29+jump
   o.obj.position.copy(pos(q,o.x,y))
   o.obj.shadow.position.y=(.07-y)/o.obj.scale.y
   o.obj.rotation.set(q.slope,-q.ang+(o.dir<0?Math.PI:0),.065*Math.sin(t*12),'YXZ')
  }else if(o.hit!=null){
   const t=r.t-o.hit
   if(t>=4&&Math.abs(gap(o.d,r.d))>55&&r.bots.every(b=>Math.abs(gap(o.d,b.d))>12)){
    o.hit=null;o.obj.visible=true
    delete r.broken?.[o.id]
    const q=sample(o.d)
    o.obj.position.copy(pos(q,o.x,.04));o.obj.rotation.set(q.slope,-q.ang,0,'YXZ')
   }else if(t<.84){
    const q=sample(o.d+t*9)
    o.obj.visible=true
    o.obj.position.copy(pos(q,o.x-o.side*t*16,.08+Math.max(0,7*t-10*t*t)))
    o.obj.rotation.set(q.slope-t*3,-q.ang+t*4,t*o.side*6,'YXZ')
   }else o.obj.visible=false
  }
 }
}
function isSpinning(r,b){return b.spin&&r.t-b.spin.at<1.06}
function spinAngle(r,b){
 if(!isSpinning(r,b))return 0
 const t=(r.t-b.spin.at)/1.06
 return b.spin.side*2*Math.PI*t*(1.6-.6*t)
}
function bumpHeight(r,b){
 const t=(r.t-(b.bumpAt??-10))/.34
 return t<0||t>=1?0:.38*Math.sin(t*Math.PI)
}
function contacts(r,b,dt){
 if(r.t<b.safeUntil)return
 const player=b===r,model=modelOf(r,b),half=widths[model]/2
 const speed=player?b.v*.447:b.speed
 for(const o of obstacles){
  if(o.hit!=null||!o.obj.visible||o.fleeAt!=null)continue
  const dist=gap(o.d,b.d),dx=b.x-o.x
  if(Math.abs(dist)>7||Math.abs(dx)>obstacleWidths[o.type]+half||(b.jump||0)>=clearance[o.type])continue
  const surface=o.type===4||o.type===5
  const depth=[.42,1,.74,.6,3.45,1.77,1.9][o.type]
  if(Math.abs(dist)>lengths[model]*(surface?.312:.5)+depth)continue
  if(surface){
   // Each patch affects a driver exactly once per pass, including at low speed.
   const pass=o.id+':'+Math.round((b.d-o.d)/roadLength)
   if(b.lastPatch===pass)continue
   b.lastPatch=pass
  }
  const side=dx>=0?1:-1
  let power=0,slow=1
  if(o.type===4){
   if(speed>8)b.spin={at:r.t,side}
   slow=.59;b.kick=side*13
  }else if(o.type===5){
   b.bumpAt=r.t;slow=.83;power=5;b.kick=side*6
  }else if(o.type===6){
   o.fleeAt=r.t
   // Emergency evasive braking. The animal bounds out of the lane.
   slow=.68;b.kick=-o.dir*9
   o.obj.position.y+=2.6
   o.obj.shadow.position.y-=2.6/o.obj.scale.y
   b.brakeUntil=r.t+.38
  }else{
   o.hit=r.t;o.side=side
   r.broken??={}
   r.broken[o.id]={hit:o.hit,side}
   power=[26,18,24,7][o.type];slow=[.55,.72,.62,.88][o.type]
   b.kick=side*(o.type===3?4:11)
  }
  if(player){
   if(power)crash(r,power,true)
   r.v*=slow
  }else{
   b.damage=Math.min(100,(b.damage||0)+Math.ceil(power*(.3+speed/.447/170)))
   b.speed*=slow*(1-power*.012)
   if(power&&Math.abs(gap(b.d,r.d))<40&&localStorage.Effects!=='off')sound('impact',.14)
   if(b.damage>=100)explode(r,b)
  }
  if(b.wreck)break
 }
 b.x+=(b.kick||0)*dt
 b.kick=(b.kick||0)*Math.exp(-6*dt)
}
