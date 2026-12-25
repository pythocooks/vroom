// Two shared batches for the whole field. Sample by simulation time so a
// slow frame can contain several curved segments and pausing freezes the fade.
const markLife=.9,smokeLife=.3
const tireSamples=256 // 6 cars x 40 samples/s x .9s, plus headroom
let tireEffects
function tireMaterial(smoke){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const g=canvas.getContext('2d')
 if(smoke){
  // Overlapping soft lobes keep the expanding puffs irregular.
  for(let i=0;i<8;i++){
   const x=48+Math.sin(i*2.4)*i*4,y=48+Math.cos(i*2.4)*i*3.8
   const grad=g.createRadialGradient(x,y,0,x,y,30-i*2)
   grad.addColorStop(0,'#ffffffaa');grad.addColorStop(1,'#ffffff00')
   g.fillStyle=grad;g.fillRect(0,0,96,96)
  }
 }else{
  g.fillStyle='white'
  for(const x of [4,27,50,73])g.fillRect(x,0,19,96)
  for(let y=0;y<96;y+=16){
   g.clearRect(4,y,14,3);g.clearRect(78,y+8,14,3)
  }
 }
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),vertexColors:true,
  color:smoke?0xe1e4ec:0x100f18,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
}
const rubber=tireMaterial(false),vapor=tireMaterial(true)
function tireBatch(material,capacity){
 const geo=new T.BufferGeometry(),indices=[],uv=[]
 for(let i=0;i<capacity;i++){
  const j=i*4
  indices.push(j,j+1,j+2,j,j+2,j+3)
  uv.push(0,0,1,0,1,1,0,1)
 }
 geo.setIndex(indices)
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 for(const [name,size] of [['position',3],['color',4]]){
  const attr=new T.BufferAttribute(new Float32Array(capacity*4*size),size)
  attr.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,attr)
 }
 const mesh=new T.Mesh(geo,material)
 mesh.frustumCulled=false;mesh.visible=false
 mesh.renderOrder=material===rubber?1:2
 movers.add(mesh)
 return mesh
}
function resetTireEffects(){
 tireEffects={marks:tireBatch(rubber,tireSamples*2),smoke:tireBatch(vapor,720),
  samples:[],last:new WeakMap(),next:0}
}
function tireContact(r,b){
 const fx=tireEffects,player=b===r,speed=player?r.v*.447:b.speed
 const turn=isSpinning(r,b)?1:Math.abs(b.steering||0)
 if(b.wreck||b.finishedAt!=null||b.jump>0||b.onRamp||bumpHeight(r,b)>.04||
    !(speed>1)||turn<.12||(!player&&Math.abs(gap(b.d,r.d))>125)){
  fx.last.delete(b)
  return
 }
 const prev=fx.last.get(b)
 if(prev&&r.t-prev.at<.025)return
 const model=modelOf(r,b),q=sample(b.d)
 const yaw=(player?(b.yaw??q.ang)+(b.drift||0):q.ang)+spinAngle(r,b)
 const axle=lengths[model]*.312,track=widths[model]/2-.105
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const point=pos(q,b.x)
 point.x-=s*axle;point.z+=c*axle
 // Project the rear axle back down to the road on hills.
 point.y=sample(b.d-axle*Math.cos(yaw-q.ang)).p.y+.064
 // Build up from nothing, so gentle steering leaves the road clean.
 const power=Math.min(1,(turn-.12)/.6)*Math.min(1,speed/9)*(player?1:.62)
 const contact={point,c,s,track,at:r.t,power}
 fx.last.set(b,contact)
 if(!prev||r.t-prev.at>.1||prev.point.distanceToSquared(point)>36)return
 fx.samples[fx.next]={from:prev,to:contact}
 fx.next=(fx.next+1)%tireSamples
}
const smokeRight=V(),smokeUp=V()
function drawTireEffects(now){
 const {marks,smoke,samples}=tireEffects
 const road=marks.geometry.attributes,cloud=smoke.geometry.attributes
 let m=0,n=0
 smokeRight.set(1,0,0).applyQuaternion(cam.quaternion)
 smokeUp.set(0,1,0).applyQuaternion(cam.quaternion)
 function edge(p,side,start,reverse){
  const alpha=p.power*.42*Math.max(0,Math.min(1,(markLife-now+p.at)/.6))
  for(let j=0;j<2;j++){
   const offset=side*p.track+(j===reverse?-.17:.17)
   road.position.setXYZ(start+j,p.point.x+p.c*offset,p.point.y,p.point.z+p.s*offset)
   road.color.setXYZW(start+j,1,1,1,alpha)
  }
 }
 for(let i=0;i<samples.length;i++){
  const segment=samples[i]
  if(!segment)continue
  const {from,to}=segment,age=now-to.at
  if(age>=markLife||age<0){samples[i]=null;continue}
  for(let side=-1;side<=1;side+=2){
   edge(from,side,m,0);edge(to,side,m+2,1);m+=4
   // Fill gaps between samples at racing speed. Keep each puff just
   // above the road so the ground doesn't cut off its lower edge.
   if(age>=smokeLife)continue
   const distance=to.point.distanceTo(from.point)
   const steps=Math.min(5,Math.max(1,Math.ceil(distance/.56)))
   const density=Math.min(.26,.48*distance/steps)
   for(let k=0;k<steps;k++){
    const f=k/steps
    const t=(age+f*(to.at-from.at))/smokeLife
    if(t>=1||n>=cloud.position.count)break
    const noise=Math.sin(i*23+side*7+k*13)
    const spread=side*(to.track+.3*t)+noise*.1
    const x=to.point.x+to.c*spread+f*(from.point.x-to.point.x)
    const z=to.point.z+to.s*spread+f*(from.point.z-to.point.z)
    const radius=(.34+.7*t)*(.8+.34*to.power+noise*.22)
    const y=to.point.y+radius*.54+t*.25+f*(from.point.y-to.point.y)
    for(let j=0;j<4;j++){
     const u=(j===1||j===2?1:-1)*radius,v=(j<2?-1:1)*radius*.68
     cloud.position.setXYZ(n,x+u*smokeRight.x+v*smokeUp.x,y+u*smokeRight.y+v*smokeUp.y,z+u*smokeRight.z+v*smokeUp.z)
     cloud.color.setXYZW(n++,1,1,1,density*to.power*(1-t)**2)
    }
   }
  }
 }
 function finishBatch(mesh,count){
  mesh.visible=count>0
  mesh.geometry.setDrawRange(0,count*1.5)
  if(count)for(const key of ['position','color']){
   const attr=mesh.geometry.attributes[key]
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,count*attr.itemSize)
   attr.needsUpdate=true
  }
 }
 finishBatch(marks,m);finishBatch(smoke,n)
}
