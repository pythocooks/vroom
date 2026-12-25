// Station bins are rebuilt with the course. Each fixture supplies both its
// collision footprint and the parts that pivot together when it is struck.
let roadside,fixtures,streetMesh,falling,sparks
function beginRoadside(){
 roadside=Array.from({length:N},()=>[])
 fixtures=[]
}
function streetFixture(j,side,lamp,sign){
 const x=side*(lamp?14:15),q=path[j]
 const parts=[]
 function part(dx,y,w,h,d,color,roll=0){
  const m=new T.Object3D()
  m.position.set(side*dx,y,0)
  m.scale.set(w,h,d);m.rotation.z=roll;m.updateMatrix()
  parts.push({matrix:m.matrix,color})
 }
 if(lamp){
  part(0,4,.17,8,.17,D)
  part(0,.39,.32,.78,.32,'#45465e')
  part(-1,8,2.2,.18,.36,F)
 }else part(0,1,.16,2,.16,D)
 if(sign){
  const dx=lamp?1:0
  part(dx,2.7,3.4,3.4,.24,Y)
  for(const z of [-1,1])part(dx,2.7+z*.53,1.8,.47,.31,D,side*z*.73)
 }
 const prop={j,side,x,parts,lamp,sign,id:j*2+(side>0?1:0),base:pos(q,x)}
 roadside[j].push(prop);fixtures.push(prop)
}
const pivot=new T.Object3D(),piece=new T.Matrix4()
function tiltFixture(p,t){
 const u=Math.min(1,t/.61)
 // Snap at the footing, swing forward and out of the lane, then settle.
 const angle=1.49*(1-(1-u)**1.6)-.11*Math.sin(Math.PI*u**9)
 const travel=p.speed*.19*(1-Math.exp(-5*u))
 const a=path[p.j].ang
 const outward=p.side*2.6*u
 pivot.position.copy(p.base)
 pivot.position.x+=Math.sin(a)*travel+Math.cos(a)*outward
 pivot.position.z+=-Math.cos(a)*travel+Math.sin(a)*outward
 pivot.position.y+=1.8*u*(1-u)+travel*path[p.j].slope
 pivot.rotation.set(-angle,-path[p.j].ang,-p.side*angle*.57,'YXZ')
 pivot.updateMatrix()
 for(const part of p.parts)streetMesh.setMatrixAt(part.index,piece.multiplyMatrices(pivot.matrix,part.matrix))
 streetMesh.instanceMatrix.needsUpdate=true
}
function resetRoadside(){
 falling=[];sparks=null
 streetMesh=new T.InstancedMesh(cube,mat('#ffffff'),fixtures.reduce((n,p)=>n+p.parts.length,0))
 streetMesh.frustumCulled=false
 let index=0
 for(const p of fixtures){
  for(const part of p.parts){
   part.index=index++
   streetMesh.setColorAt(part.index,new T.Color(part.color))
  }
  const hit=race.fallen?.[p.id]
  p.hit=hit?.at;p.speed=hit?.speed||0
  const age=p.hit==null?0:race.t-p.hit
  tiltFixture(p,age)
  if(p.hit!=null&&age<.61)falling.push(p)
 }
 if(index)movers.add(streetMesh)
}
function drawRoadside(time){
 if(sparks)sparks.visible=false
 if(!falling.length)return
 if(!sparks){
  sparks=new T.InstancedMesh(cube,blastMaterial,144)
  sparks.frustumCulled=false;movers.add(sparks)
 }
 let count=0
 for(let k=falling.length-1;k>=0;k--){
  const p=falling[k],t=time-p.hit
  tiltFixture(p,t)
  if(t>=.61){falling.splice(k,1);continue}
  for(let i=0;i<18&&count<sparks.instanceMatrix.count;i++){
   const a=i*2.4,y=.48+t*(3+i%7-16*t)
   if(y<0)continue
   const distance=p.speed*(.32+i%6*.1)*t
   const heading=path[p.j].ang
   fragment.position.set(p.base.x+Math.cos(a)*t*8+Math.sin(heading)*distance,
    p.base.y+y,p.base.z+Math.sin(a)*t*8-Math.cos(heading)*distance)
   fragment.rotation.set(a,t*11,t*9)
   fragment.scale.set(.045,.045,.23)
   fragment.updateMatrix()
   sparks.setMatrixAt(count,fragment.matrix)
   sparks.setColorAt(count++,blastTint.set(i%3?'#ffae22':'#ffffda'))
  }
 }
 sparks.count=count;sparks.visible=count>0
 sparks.instanceMatrix.needsUpdate=true
 if(count)sparks.instanceColor.needsUpdate=true
}
function roadsideContact(r,b){
 if(b.wreck||Math.abs(b.x)<9)return
 const player=b===r,model=modelOf(r,b),q=sample(b.d)
 const yaw=(player?(b.yaw??q.ang)+(b.drift||0):q.ang)+spinAngle(r,b)
 const c=Math.cos(yaw),s=Math.sin(yaw),side=Math.sign(b.x)
 const w=widths[model]/2,l=lengths[model]/2
 const center=pos(q,b.x),station=Math.round(b.d*N/roadLength)
 const angle=yaw-q.ang
 const across=w*Math.abs(Math.cos(angle))+l*Math.abs(Math.sin(angle))
 const along=l*Math.abs(Math.cos(angle))+w*Math.abs(Math.sin(angle))
 let limit=Math.min(14.45,15.76-across)
 for(let n=station-2;n<=station+2;n++){
  const j=(n%N+N)%N
  for(const p of roadside[j]){
   if(p.edge!=null){
    const a=path[j],dx=center.x-a.p.x,dz=center.z-a.p.z
    const distance=dx*Math.sin(a.ang)-dz*Math.cos(a.ang)
    if(Math.abs(distance)<along+p.depth)limit=Math.min(limit,p.edge-across)
    continue
   }
   if(p.side!==side||p.hit!=null)continue
   // Transform the post into the car's frame so either bumper corner can clip it.
   const dx=p.base.x-center.x,dz=p.base.z-center.z
   const x=dx*c+dz*s,z=dx*s-dz*c
   const radius=p.lamp&&(b.jump||0)<=.78 ? .16 : .085
   const post=Math.abs(x)<=w+radius&&Math.abs(z)<=l+radius&&(b.jump||0)<(p.lamp?8.1:2)
   // The sign board projects farther into the lane than its post.
   const sign=p.sign&&(b.jump||0)<4.4&&Math.abs(b.x-side*15)<=across+1.7&&
    Math.abs(dx*Math.sin(path[j].ang)-dz*Math.cos(path[j].ang))<=along+.16
   if(!post&&!sign)continue
   p.hit=r.t;falling.push(p)
   p.speed=player?r.v*.447:b.speed||0
   r.fallen??={};r.fallen[p.id]={at:r.t,speed:p.speed}
   const power=p.lamp?7:4
   if(player)crash(r,power,true)
   else{
    b.speed*=.92;b.damage=Math.min(100,(b.damage||0)+power)
    if(b.damage>=100)explode(r,b)
   }
   if(b.wreck)return
  }
 }
 if(Math.abs(b.x)<=limit)return
 b.x=side*limit
 if(player){
  b.yaw=q.ang-side*.12;b.slide=b.yaw;b.drift=0
  crash(r,15)
 }else if(b.hitAt==null||r.t-b.hitAt>.46){
  b.hitAt=r.t;b.speed*=.82;b.damage=Math.min(100,(b.damage||0)+15)
  if(b.damage>=100)explode(r,b)
 }
}
