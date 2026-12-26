const regionMaterial=new T.MeshLambertMaterial({flatShading:true})
// Boxes share the course batches. Tapered shapes (peaks, trees and cliffs)
// use a second instanced batch with vertex colors and flat-shaded faces.
let regionShapes
function finishRegion(){
 const material=regionMaterial
 const group=new T.Group()
 group.name='Regional scenery'
 for(const [ratio,pieces] of regionShapes){
  const shape=new T.CylinderGeometry(ratio,1,1,8)
  const mesh=new T.InstancedMesh(shape,material,pieces.length)
  for(let k=0;k<pieces.length;k++){
   mesh.setMatrixAt(k,pieces[k].matrix)
   mesh.setColorAt(k,pieces[k].color)
  }
  mesh.receiveShadow=neon
  group.add(mesh)
 }
 scene.add(group)
 regionShapes=null
}
function regionScenery(i,box,strip){
 regionShapes=new Map()
 const {region:id}=districts[i]
 const snow=['aspen','peak','divide'].includes(id)
 const desert=['mesa','red','mojave'].includes(id)
 const coast=['gate','coast','sur','marina'].includes(id)
 const city=['empire','denver','strip'].includes(id)
 const forest=['aspen','creek','peak','divide','woods'].includes(id)
 const water=id==='marina'?'#2877bb':'#217899'
 const step=roadLength/N
 function shape(q,x,y,r,h,k,ratio=0,tilt=0){
  const o=new T.Object3D()
  o.position.copy(pos(q,x,y))
  o.rotation.set(0,-q.ang,tilt,'YXZ')
  o.scale.set(r,h,r)
  o.updateMatrix()
  if(!regionShapes.has(ratio))regionShapes.set(ratio,[])
  regionShapes.get(ratio).push({matrix:o.matrix,color:new T.Color(k)})
 }
 // Keep the distant skyline outside the course, even on long straights.
 const reach=Math.max(...path.map(q=>Math.hypot(q.p.x,q.p.z)))+215
 for(let j=0;j<65;j++){
  const angle=j*2*Math.PI/65,r=reach+rnd()*230
  const q={p:V(r*Math.sin(angle),0,r*Math.cos(angle)),ang:angle}
  if(city&&id!=='denver'){
   const h=45+rnd()*190
   box(q,0,h/2-15,53,h,65,'#45405e')
   box(q,0,h-12,20,17,22,'#443e61')
  }else{
   const h=(coast?85:155)+rnd()*(desert?165:305)
   const color=desert?'#a45d54':coast?'#687690':'#65779c'
   shape(q,0,h/2-42,186,h,color,desert?.4:0)
   if(snow||id==='denver')shape(q,0,h*.84-42,62,h*.328,'#f3faff')
  }
 }
 function pine(q,x,h){
  const base=id==='woods'?h*.38:h*.14
  box(q,x,base*.5,1.2,base+2,1.25,'#643d30')
  for(let k=0;k<3;k++){
   const length=(h-base)*.57,bottom=base+k*(h-base)*.225
   const radius=(1-k*.18)*Math.min(5,h*.245)
   shape(q,x,bottom+length/2,radius,length,['#123e3d','#1a5851','#277354'][k])
   if(snow)shape(q,x,bottom+length*.66,radius*.73,length*.7,'#effaff')
  }
 }
 function palm(q,x,h){
  shape(q,x,h/2,.44,h,'#775344',.55)
  for(let j=0;j<7;j++){
   const a=j*2*Math.PI/7
   const leaf={ang:a,p:pos(q,x,h)}
   box(leaf,2,.35,4.5,.28,1.04,j%2?'#26856c':'#3c9e64',0,.18)
   box(leaf,4.5,0,2.4,.25,.75,'#206748',0,-.79)
  }
 }
 function mesa(q,x,n){
  const h=13+rnd()*(id==='mesa'?33:48),lean=id==='red'?Math.sign(x)*-.17:0
  const width=7+rnd()*4
  shape(q,x,h*.5-2,width,h,n%3?'#b64c32':'#cb6641',.69,lean)
  for(let k=0;k<3;k++){
   const y=h*(.48+k*.24)-2
   shape(q,x-lean*(y-h/2),y,width*(.87-k*.068),k===2?2.3:1.1,k===2?'#fcac6d':'#e98753',.98)
  }
 }
 function zone(n){
  if(id==='empire')return n<154?'el':n<350?'brick':n<502?'bridge':'avenue'
  if(id==='gate'&&(n<156||n>694))return 'gate'
  if(id==='divide'&&n>278&&n<332||id==='sur'&&n>445&&n<493||id==='red'&&n>224&&n<265)return 'tunnel'
  return 'open'
 }
 function side(a,b,s,rel,n,zone){
  if(id==='empire')return false
  if(id==='denver'){
   if(n>193&&n<303&&rel===1){
    if(n%4===0)pine(a,s*24,9+rnd()*5)
    return true
   }
   if(n%36===0){
    const x=s*42
    box(a,x,57,19,114,20,'#51758e')
    for(let y=12;y<=114;y+=9)box(a,x,y,20,.55,21,'#8fc7ff')
    box(a,x,120,1,15,1,F)
   }
   return false
  }
  if(zone==='gate'){
   strip(a,b,16*s,180*s,-.08,water)
   const t=((n+60)%90)/45-1,h=9+32*t*t
   box(a,17*s,h/2,.26,h,.26,'#b22a24')
   box(a,17*s,h,1,.93,step*1.8,'#ee4327',Math.atan(t*1.42*(reversed(race.id)?-1:1)))
   if(n===30||n===120){
    box(a,18*s,22,4.2,55,6,'#df3925')
    for(const y of [18,31,43])box(a,s*9,y,18.2,3,5,'#f04a2d')
    box(a,18*s,50,3,1.2,4,'#fff5ae')
   }
   return true
  }
  if(coast&&rel<0||id==='creek'&&rel>0){
   strip(a,b,16*s,(id==='creek'?39:135)*s,-.09,water)
   if(id==='creek'){
    if(n%4===0)pine(a,44*s,14+rnd()*6)
    if(n%7===0)shape(a,s*24,.03,2,2,'#90948b',.6)
   }else if(n%32===0){
    const x=s*(42+rnd()*27)
    box(a,x,.75,3,1.6,9,'#fff9e4')
    box(a,x,6,.16,12,.15,D)
    for(let k=0;k<7;k++)box(a,x+s*(k*.38+.5),10.9-k*1.4,k*.74+.8,1.5,.17,k===4?'#ff7444':F)
   }
   return true
  }
  if(forest){
   if(n%3===0)pine(a,s*(23+rnd()*10),(id==='woods'?26:10)+rnd()*15)
   if(n%7===0)pine(a,s*(38+rnd()*22),24+rnd()*18)
   if(id==='aspen'&&n%60===16){
    box(a,s*21,10,.6,20,.6,'#424465')
    box(a,s*10,19,22,.24,.24,D)
    box(a,s*8,17,.28,4,.28,D)
    box(a,s*8,15,4,3,3,'#ed3543')
    box(a,s*8,15.5,4.1,1.35,3.1,'#212136')
   }
   if(id==='woods'&&n%30===0)box(a,s*26,1.3,4,3,18,'#8e4e37')
   return true
  }
  if(desert){
   if(id!=='mojave'&&n%(id==='red'?3:6)===0)mesa(a,s*(33+rnd()*12),n)
   if(id==='mojave'&&n%15===0){
    const x=s*(38+rnd()*30),phase=rnd()*6
    shape(a,x,19,1.6,38,F,.4)
    for(let j=0;j<3;j++){
     const t=phase+j*2.094
     box(a,x-8*Math.sin(t),38+8*Math.cos(t),1.25,17,.54,F,0,t)
    }
    box(a,x,38,2,2,2,'#dc4a35')
   }
   if(n%5===0){
    const x=s*(19+rnd()*5)
    shape(a,x,.64,1.65,1.6,n%3?'#938346':'#e29360',.45)
    if(n%20===0){
     box(a,x,2,.55,4,.56,'#49804b')
     box(a,x+.69,1.8,1.4,.36,.44,'#49804b')
     box(a,x+1.25,2.5,.4,1.7,.44,'#49804b')
    }
   }
   return true
  }
  if(id==='strip'||id==='marina'||id==='gate'){
   if(n%6===0)palm(a,s*20,9+rnd()*6)
   if(n%5===0){
    const h=id==='strip'?10+rnd()*30:6+rnd()*9,x=s*34
    box(a,x,h/2,18,h,step*4.8,id==='strip'?'#4b325a':'#edbe89')
    const tint=id==='strip'?['#ff2586','#34faff','#aa53ff'][n/5%3]:'#cd543a'
    box(a,x,h,20,1.2,step*5,tint)
    for(let y=4;y<h;y+=4)box(a,s*25,y,.45,1.7,step*4.4,id==='strip'?tint:'#406384')
    if(id==='strip')box(a,s*24,5,1.4,10,1,tint)
   }
   return true
  }
  if(n%3===0)shape(a,s*36,6,14,18+rnd()*19,id==='sur'?'#865445':'#937c68',.58)
  if(n%6===0){
   if(id==='sur')pine(a,s*21,11+rnd()*7)
   else palm(a,s*21,10+rnd()*6)
  }
  return true
 }
 return {side,zone,lamps:city||id==='marina'||id==='gate'}
}
