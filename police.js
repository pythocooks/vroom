// All police cars share one set of graphics. The UVs below follow each car's
// own side panels and hood, so the lettering stays flush on sloping surfaces.
const patrolBlue='#101929',patrolWhite='#f8faff'
const softLights=matchMedia('(prefers-reduced-motion: reduce)')
let policeDecalMaterial,beaconTexture
function patrolGraphics(){
 if(policeDecalMaterial)return policeDecalMaterial
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const g=canvas.getContext('2d')
 g.fillStyle=patrolWhite;g.fillRect(0,0,1024,256)
 g.fillStyle='#174ca5'
 g.fillRect(0,0,1024,23);g.fillRect(0,224,1024,18)
 g.fillStyle='#0c1d3b'
 g.fillRect(0,243,1024,13)
 g.textAlign='center'
 g.font='italic 900 196px Arial'
 g.fillText('POLICE',593,192,787)
 g.beginPath()
 g.moveTo(111,44);g.lineTo(189,64);g.lineTo(179,144)
 g.quadraticCurveTo(176,180,111,207)
 g.quadraticCurveTo(46,180,43,144);g.lineTo(33,64);g.closePath()
 g.fillStyle='#1450aa';g.fill()
 g.strokeStyle='#dba540';g.lineWidth=8;g.stroke()
 g.beginPath()
 for(let j=0;j<10;j++){
  const r=j%2?23:54,a=j*Math.PI/5
  g.lineTo(111+r*Math.sin(a),122-r*Math.cos(a))
 }
 g.fillStyle='#ffe578';g.closePath();g.fill()
 g.fillStyle=patrolBlue;g.fillRect(0,256,1024,256)
 g.font='900 250px Arial';g.fillStyle='white'
 g.fillText('POLICE',512,474,978)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 policeDecalMaterial=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide})
 const glow=document.createElement('canvas')
 glow.width=glow.height=96
 const c=glow.getContext('2d'),gradient=c.createRadialGradient(48,48,0,48,48,48)
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.24,'#ffffff8a')
 gradient.addColorStop(.6,'#ffffff30');gradient.addColorStop(1,'#ffffff00')
 c.fillStyle=gradient;c.fillRect(0,0,96,96)
 beaconTexture=new T.CanvasTexture(glow)
 return policeDecalMaterial
}
function fitPoliceKit(obj,i,at,box,plateY){
 const {hull,glass,roof,w,l}=designs[i],z=l/2
 const verts=[],uv=[]
 function panel(points,u0=0,u1=1,door=false){
  const low=door?.507:.007,high=door?.993:.493
  for(const n of [0,1,2,0,2,3]){
   verts.push(...points[n])
   uv.push(n===0||n===3?u0:u1,n<2?low:high)
  }
 }
 for(const s of [-1,1]){
  const end=i>=6?.19:.414,start=i>=6?-.425:-.414
  const edge=t=>{
   const [,h,width]=at(hull,t)
   const x=s*(width*w/2+.009)
   return [[x,.292,t*z],[x,Math.min(h-.146,.803),t*z]]
  }
  const points=[start,...hull.map(a=>a[0]).filter(t=>t>start&&t<end),end]
  if(s===1)points.reverse()
  const u=t=>(t-points[0])/(points.at(-1)-points[0])
  for(let j=1;j<points.length;j++){
   const a=points[j-1],b=points[j],p=edge(a),q=edge(b)
   panel([p[0],q[0],q[1],p[1]],u(a),u(b),true)
  }
 }
 // Replace the civilian rear plate with a wide, high-contrast unit marking.
 const h=i===6?.646:i===4?.476:i===7?.483:plateY
 const size=i===6?.871:.98,d=z+.126
 box(patrolBlue,0,h,d-.052,size+.045,.224,.108)
 panel([[-size/2,h-.106,d+.006],[size/2,h-.106,d+.006],
  [size/2,h+.106,d+.006],[-size/2,h+.106,d+.006]])
 const front=i>=4?-.818:-.894,back=i>=4?-.665:-.726
 const deck=t=>at(hull,t)[1]+.026
 panel([[.498,deck(front),front*z],[-.498,deck(front),front*z],
        [-.498,deck(back),back*z],[.498,deck(back),back*z]])
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const decals=new T.Mesh(geo,patrolGraphics())
 decals.fixture=true
 obj.decals=decals
 obj.add(decals)
 // Center the light bar between the roof pillars, including the low wedges.
 const center=(glass[roof[0]][0]+glass[roof[1]][0])*.5*z
 const y=at(glass,center/z)[1]+.162
 const mount=i===1?center-.59:center
 obj.beacons=[]
 for(const s of [-1,1])box('#171c2d',s*.41,y-.11,mount,.105,.123,.209)
 box('#181c2a',0,y-.057,mount,1.31,.064,.33)
 box('#cad4e1',0,y+.024,mount,1.263,.11,.291)
 for(const s of [-1,1]){
  const red=s<0
  const lens=box(red?'#f51227':'#1465ff',s*.371,y+.047,mount,.543,.154,.315)
  lens.beacon=s
  const glow=new T.Sprite(new T.SpriteMaterial({map:beaconTexture,
   color:red?0xff2437:0x2789ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  glow.position.set(s*.37,y+.15,mount)
  glow.scale.set(1.16,.81,1);glow.fixture=true;obj.add(glow)
  obj.beacons.push(glow)
 }
}
function flashLightbar(obj,seconds){
 if(!obj.beacons)return
 // One alternating pair at a time. Ease the contrast for reduced motion.
 const soft=softLights.matches
 const side=Math.floor((seconds+(obj.flashOffset||0))*(soft?1.25:2.5))%2===0?-1:1
 if(side===obj.flashSide)return
 obj.flashSide=side
 const rgb=obj.batch.geometry.attributes.color
 for(const [first,count,lens] of obj.lightRanges){
  const on=side===lens
  const light=on?(soft?1.55:3.9):.32
  for(let n=first;n<first+count;n++){
   if(lens<0)rgb.setXYZ(n,light,on?.047:.002,on?.057:.009)
   else rgb.setXYZ(n,on?.018:.002,on?.37:.037,light)
  }
 }
 rgb.needsUpdate=true
 obj.beacons[0].material.opacity=side<0?(soft?.38:.95):.04
 obj.beacons[1].material.opacity=side>0?(soft?.38:.95):.04
}
