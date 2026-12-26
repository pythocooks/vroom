// Clear stretches near halfway, measured on the standard course in path stations.
// Offset slightly on courses with a ramp or barricade at the midpoint.
const repairStations=[366,361,365,360,360,360]
const wrenchGold=new T.MeshBasicMaterial({color:0xffdf53})
const wrenchEdge=new T.MeshBasicMaterial({color:0xe48014})
const repairMint=new T.MeshBasicMaterial({color:0x44ffca})
const repairBacking=new T.MeshBasicMaterial({color:0x062635})
let repairs=[]

function wrenchShape(){
 const outline=new T.Shape()
 outline.moveTo(-.13,-.56)
 outline.lineTo(-.13,.27)
 outline.bezierCurveTo(-.46,.39,-.51,.86,-.21,1.03)
 outline.lineTo(-.21,.67)
 outline.lineTo(0,.55)
 outline.lineTo(.21,.67)
 outline.lineTo(.21,1.03)
 outline.bezierCurveTo(.51,.86,.46,.39,.13,.27)
 outline.lineTo(.13,-.56)
 outline.absarc(0,-.79,.265,Math.PI/3,2*Math.PI/3,true)
 outline.closePath()
 const hole=new T.Path()
 hole.absarc(0,-.79,.11,0,Math.PI*2)
 outline.holes.push(hole)
 return new T.ExtrudeGeometry(outline,{depth:.12,bevelSize:.022,bevelThickness:.022,bevelSegments:1,curveSegments:12})
}

function buildRepairs(){
 const j=canonical(repairStations[trackOf(race.id)]??N/2),q=path[j]
 const tool=wrenchShape(),disc=new T.CircleGeometry(1.19,48)
 const rim=new T.RingGeometry(1.13,1.21,48)
 repairs=[-4.3,4.3].map((lane,id)=>{
  const x=lane*direction(),root=new T.Group(),badge=new T.Group()
  root.position.copy(pos(q,x))
  root.rotation.y=-q.ang
  const ring=new T.Mesh(rim,repairMint)
  ring.rotation.x=q.slope-Math.PI/2
  ring.position.y=.08
  const border=new T.Mesh(rim,repairMint)
  border.position.z=.02
  const wrench=new T.Mesh(tool,[wrenchGold,wrenchEdge])
  wrench.rotation.z=-.74
  wrench.position.z=.06
  badge.add(new T.Mesh(disc,repairBacking),border,wrench)
  root.add(ring,badge)
  movers.add(root)
  return {id,d:j*roadLength/N,x,root,badge}
 })
}

// Each driver's two bits per lap live in their saved race data. A rival
// collecting a wrench never makes it disappear for the player.
function repairBit(driver,p){
 return 1<<(2*Math.floor(driver.d/roadLength)+p.id)
}
function collectRepair(r,driver){
 if(!driver.damage||driver.wreck||driver.finishedAt!=null||driver.jump>2.8)return
 const model=modelOf(r,driver)
 for(const p of repairs){
  if(Math.abs(gap(driver.d,p.d))>lengths[model]/2+.15||
     Math.abs(driver.x-p.x)>widths[model]/2+1.2)continue
  const bit=repairBit(driver,p)
  if(driver.repairs&bit)continue
  driver.repairs=(driver.repairs||0)|bit
  driver.damage=Math.max(0,driver.damage-15)
  if(driver===r)r.repairedAt=r.t
 }
}
function drawRepairs(r){
 for(const p of repairs){
  p.root.visible=!(r.repairs&repairBit(r,p))
  const phase=3*r.t+p.id
  p.badge.position.y=1.85+.18*Math.sin(phase)
  p.badge.rotation.y=.36*Math.cos(phase*.67)
 }
}
