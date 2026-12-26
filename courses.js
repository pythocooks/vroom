// Each plan is a sequence of (east, south, corner setback)
// control points in meters. A setback of zero preserves a straight.
const districts=[
 {
  theme:'Bridge sprint',
  corners:[[-330,130,0],[-330,-310,140],[50,-310,105],[50,-100,92],[360,-100,138],[360,310,150],[-330,310,74]],
  elevation:[[0,5],[38,5],[96,14],[135,14],[195,0],[373,0],[422,10],[493,10],[548,1],[670,1],[720,5]],
  ramps:[[54,-6],[161,6],[287,-6],[461,5],[519,-5],[616,4]],
  obstacles:[[95,0,1],[147,8,3],[210,-7,0],[245,2,2],[323,7,3],[392,-4,1],[411,8,1],[495,-8,0],[568,4,2],[640,0,3],[683,-7,0],
    [28,7,5],[119,-7,4],[180,5,5],[353,-2,4],[435,-6,5],[590,7,5],[663,-4,4]]
 },
 {
  theme:'Reservoir bends',
  corners:[[-260,154,0],[-260,-195,150],[-420,-520,128],[-5,-580,145],[292,-435,175],[70,-75,147],[360,220,174],[275,505,118],[-88,565,165],[-260,330,82]],
  elevation:[[0,2],[198,2],[268,17],[305,17],[379,0],[507,0],[553,8],[604,0],[676,0],[720,2]],
  ramps:[[107,6],[345,-6],[578,6],[655,-4]],
  obstacles:[[66,-6,3],[170,3,1],[230,-8,2],[298,0,3],[406,-6,2],[480,7,1],[546,-6,3],[613,5,2],[685,2,3],
    [34,5,5],[137,-1,6],[210,7,5],[265,-4,6],[376,6,4],[445,2,6],[511,-5,5],[636,5,6]]
 },
 {
  theme:'City grid',
  corners:[[-330,122,0],[-330,-305,106],[-50,-305,110],[-50,-64,105],[340,-64,102],[340,145,98],[86,145,93],[86,315,76],[-330,315,94]],
  elevation:[[0,0],[720,0]],
  ramps:[[75,-5],[259,6],[385,-6],[603,6]],
  obstacles:[[42,5,3],[116,-4,0],[179,8,2],[224,-6,3],[308,1,1],[355,8,0],[434,-5,1],[510,3,3],[553,8,2],[635,-3,1],[685,3,0],
    [98,7,4],[154,-4,5],[202,4,5],[285,-7,4],[335,0,5],[408,-2,4],[468,7,5],[578,6,5],[660,-6,4]]
 },
 {
  theme:'Flat-out freeway',
  corners:[[-200,410,0],[-200,-570,166],[240,-570,184],[240,-105,118],[82,104,120],[82,650,129],[-200,650,135]],
  elevation:[[0,4],[297,4],[355,16],[439,16],[525,0],[656,0],[720,4]],
  ramps:[[149,5],[301,-6],[436,6],[628,-6]],
  obstacles:[[100,-7,3],[203,5,0],[280,-6,2],[383,-3,1],[466,8,3],[530,-6,0],[591,2,2],[672,-8,1],
    [54,3,5],[127,-5,4],[176,-8,5],[241,2,4],[330,6,5],[412,-5,4],[493,-4,5],[562,6,4],[699,4,5]]
 },
 {
  theme:'Night viaduct',
  corners:[[-385,140,0],[-385,-116,98],[-128,-363,108],[270,-363,112],[270,-107,106],[16,-107,103],[16,104,96],[335,104,111],[335,366,117],[-385,366,125]],
  elevation:[[0,1],[133,1],[208,23],[312,23],[381,0],[548,0],[617,11],[667,11],[720,1]],
  ramps:[[68,6],[180,-5],[268,6],[429,-6],[515,5],[647,-6]],
  obstacles:[[34,0,0],[137,-7,3],[227,3,2],[305,-4,0],[348,8,1],[398,-7,1],[477,0,2],[569,4,3],[598,-5,0],[684,5,1],
    [112,6,4],[159,-5,5],[207,-4,4],[287,6,5],[373,4,4],[456,7,5],[494,-3,5],[542,2,4],[625,5,5]]
 },
 {
  theme:'Boardwalk jumps',
  corners:[[-490,70,0],[-490,-210,120],[-193,-210,103],[-35,-68,94],[130,-210,83],[465,-210,147],[465,260,147],[-490,260,92]],
  elevation:[[0,0],[133,0],[183,8],[231,0],[315,0],[359,7],[410,0],[720,0]],
  ramps:[[43,-6],[94,6],[184,-6],[247,5],[318,0],[412,6],[510,-6],[577,6],[648,-5]],
  obstacles:[[72,0,3],[150,6,2],[217,-7,1],[275,6,3],[375,-5,0],[470,6,1],[545,0,3],[612,8,2],[686,0,1],
    [20,4,5],[122,-1,6],[169,-5,4],[300,-6,5],[347,4,6],[447,5,4],[490,-5,5],[553,2,6],[667,-4,4]]
 }
]

const planCache=[]
function planFor(index){
 if(planCache[index])return planCache[index]
 const {corners,elevation}=districts[index]
 const points=[]
 let distance=0
 function append(p){
  const length=points.length?p.distanceTo(points[points.length-1].p):0
  distance+=length
  points.push({p,d:distance})
 }
 corners.forEach(([x,z,cut],i)=>{
  const mid=V(x,0,z)
  if(!cut)return append(mid)
  const end=offset=>{
   const [u,v]=corners[(i+offset+corners.length)%corners.length]
   return V(u-x,0,v-z).normalize().multiplyScalar(cut).add(mid)
  }
  const bend=new T.QuadraticBezierCurve3(end(-1),mid,end(1))
  bend.getPoints(40).forEach(append)
 })
 append(points[0].p)
 function at(t){
  t=(t%1+1)%1
  const d=t*distance
  let l=0,h=points.length-1
  while(h-l>1){
   const m=(l+h)>>1
   if(points[m].d>d)h=m
   else l=m
  }
  const a=points[l],b=points[h]
  const p=a.p.clone().lerp(b.p,(d-a.d)/(b.d-a.d))
  const u=t*N,j=elevation.findIndex(([n])=>n>u)
  const [n0,y0]=elevation[j-1],[n1,y1]=elevation[j]
  const f=(u-n0)/(n1-n0)
  p.y=y0+(y1-y0)*f*f*(3-2*f)
  return p
 }
 let length=0,last=at(0)
 for(let i=1;i<=N;i++){
  const next=at(i/N)
  length+=last.distanceTo(next)
  last=next
 }
 return planCache[index]={at,length}
}
function courseCurve(route){
 const plan=planFor(trackOf(route)),mirror=variantOf(route)%2?-1:1,reverse=reversed(route)?-1:1
 function position(t){
  const p=plan.at(reverse*t)
  p.x*=mirror
  return p
 }
 return {getLength:()=>plan.length,getPointAt:position,
   getTangentAt:t=>position(t+.5/N).sub(position(t-.5/N)).normalize()}
}
function canonical(j){return reversed(race.id)?(N-j)%N:j}
let launches=[]
function setLaunches(){
 launches=districts[trackOf(race.id)].ramps.map(([j,x])=>({j:reversed(race.id)?N-j-4:j,x:x*direction()}))
}
function nearbyLaunch(n,lead=0){
 n%=N
 return launches.find(r=>n>=r.j-lead&&n<r.j+4)
}

let mapExtent,mapLine
function mapBounds(points){
 const x=points.map(p=>p.x),z=points.map(p=>p.z)
 const left=Math.min(...x),right=Math.max(...x),top=Math.min(...z),bottom=Math.max(...z)
 return {x:(left+right)/2,z:(top+bottom)/2,size:Math.max(bottom-top,right-left)}
}
function skyline(index,horizon){
 const sky=document.createElement('canvas')
 sky.width=1024;sky.height=512
 const ctx=sky.getContext('2d')
 const gradient=ctx.createLinearGradient(0,0,0,315)
 gradient.addColorStop(0,['#643c99','#197fcf','#21103b','#5286ca','#050923','#de426f'][index])
 gradient.addColorStop(.85,horizon)
 gradient.addColorStop(1,['#ffd394','#dcf8ff','#ff6993','#fffbd5','#535eb3','#ffe795'][index])
 ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,512)
 ctx.fillStyle=index===4?'#cee5ff':'#fff8c3'
 ctx.beginPath();ctx.arc(710,154,index===4?25:49,0,2*Math.PI);ctx.fill()
 if(index===4||index===2)for(let j=0;j<120;j++)ctx.fillRect((j*71)%1024,((j+21)*163)%210,2,2)
 else for(let j=0;j<10;j++){
  ctx.fillStyle='#fffdf333';ctx.fillRect((j*391)%1024,j*19+27,90+15*j,5)
 }
 const tex=new T.CanvasTexture(sky);tex.colorSpace=T.SRGBColorSpace
 return tex
}

// Authored location bands follow distance around the standard course. Reverse
// reads those bands backward and mirroring swaps the corresponding road sides.
function area(i,n){
 switch(i){
 case 0:return n<158?'bridge':n<266?'brick':n<356?'el':n<452?'city':n<540?'bridge':n<643?'docks':'brick'
 case 1:return n<115?'lake':n<176?'grove':n<201?'stone':n<330?'hills':n<398?'grove':n<513?'garden':n<555?'stone':n<640?'lake':'grove'
 case 2:return n<130?'square':n<207?'avenue':n<302?'theater':n<395?'city':n<494?'square':n<615?'theater':'avenue'
 case 3:return n<249?'river':n<340?'docks':n<461?'highway':n<550?'tunnel':n<632?'city':'river'
 case 4:return n<122?'el':n<178?'city':n<300?'highway':n<365?'avenue':n<483?'tunnel':n<553?'city':n<653?'el':'avenue'
 case 5:return n<133?'fair':n<207?'brick':n<351?'coaster':n<424?'fair':n<592?'beach':n<649?'coaster':'beach'
 }
}
// A single atlas and mesh keep all the light boxes to one draw call.
let signMaterial
function theaterSigns(){
 if(!signMaterial){
  const atlas=document.createElement('canvas')
  atlas.width=1024;atlas.height=1024
  const g=atlas.getContext('2d')
  const ads=[
   ['BROADWAY','TONIGHT','#ff346c','#2a0839'],
   ['NYC','OVERDRIVE','#221c3c','#ffbc28'],
   ['42ND','STREET','#4ef6ff','#192454'],
   ['GO!','GO! GO!','#faffc5','#ef2d56'],
   ['MIDNIGHT','ON STAGE','#ffb8f0','#6120ac'],
   ['EXPRESS','7 AVENUE','#183545','#76ffc2'],
   ['ARCADE','OPEN 24 HRS','#ffe059','#9f164b'],
   ['JAZZ','ALL NIGHT','#362263','#86d6ff']
  ]
  ads.forEach(([title,sub,ink,bg],i)=>{
   g.save();g.translate(i%2*512,Math.floor(i/2)*256)
   g.fillStyle=bg;g.fillRect(0,0,512,256)
   g.strokeStyle=ink;g.lineWidth=6;g.strokeRect(10,10,492,236)
   g.fillStyle=ink;g.textAlign='center'
   g.font='italic 900 132px Arial';g.fillText(title,251,148,442)
   g.font='bold 40px Arial';g.fillText(sub,256,214)
   for(let x=32;x<490;x+=24)g.fillRect(x,25,10,7)
   g.restore()
  })
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  signMaterial=new T.MeshBasicMaterial({map})
 }
 const points=[],uv=[]
 function add(a,s,y,w,index){
  const forward=V(Math.sin(a.ang),0,-Math.cos(a.ang))
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   const offset=(u-.5)*w
   const p=pos(a,16.5*s+offset*.12,y+(v-.5)*w*.5)
   p.addScaledVector(forward,-s*offset*.993)
   points.push(p.x,p.y,p.z)
   uv.push((index%2+.005+u*.99)/2,1-(Math.floor(index/2)+.995-v*.99)/4)
  }
 }
 function finish(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  scene.add(new T.Mesh(geo,signMaterial))
 }
 return {add,finish}
}
function decorate(i,box,strip){
 const region=i>=6?regionScenery(i,box,strip):null
 const signs=i===2?theaterSigns():null
 const step=roadLength/N,sideDir=direction()
 const night=isNight(lighting(race.id))
 const stone='#aa9788',steel='#343654',blue='#29ecff',pink='#ff3782'
 function cross(a,x,h,length,k,slope=0){box(a,x,h,length,.35,.65,k,0,slope)}
 // Paired supports use the rendered dimensions for both sides of the road.
 function column(j,x,y,w,h,d,k,tilt=0){
  box(path[j],x,y,w,h,d,k,tilt)
  if(x>0)roadside[j].push({edge:x-w/2,depth:d/2})
 }
 function portal(j,zone){
  const a=path[j]
  const arch=zone==='stone'
  const k=arch?'#968279':zone==='el'?'#274358':'#222940'
  const h=arch?10:zone==='el'?12:9
  for(const s of [-1,1]){
   column(j,15*s,h/2,2,h,step*1.3,k,a.slope)
   box(a,13.85*s,1.75,.29,.32,step*1.2,arch?'#f2be72':i===4?blue:'#ffa522',a.slope)
   box(a,12.7*s,h-1.3,4.1,1.3,step*1.24,k,a.slope,s*.74)
  }
  box(a,0,h,33,1.5,step*1.24,k,a.slope)
 }
 function trees(a,s,h,leaf){
  const x=s*(21+7*rnd())
  box(a,x,h*.31,1,h*.78,1,'#69462e')
  box(a,x,h*.69,6,h*.55,5,leaf)
  box(a,x,h,4,h*.27,3.8,'#8dbb49')
 }
 function tower(a,s,zone,n){
  const low=['brick','docks','theater','fair'].includes(zone)
  const h=low?8+rnd()*15:19+rnd()*62
  const x=s*(29+rnd()*4),w=step*4.55
  const k=low?'#a95947':night?['#2d3154','#282042','#382b56'][n%3]:['#96a2b4','#74708d','#5f7994'][n%3]
  box(a,x,h/2-4,18,h+8,w,k)
  box(a,x,h+1,10,2,7,k)
  for(let y=3;y<h;y+=4){
   const lit=rnd()<(night?.47:.24)
   box(a,x-s*9,y,.42,1.8,w*.82,lit?'#ffdc92':night?'#11172e':'#354559')
  }
  if(zone==='brick'){
   box(a,x-s*9,2,.5,4,w*.34,'#352547')
   box(a,x-s*9.6,5,2,.65,w*.86,'#b72e2f')
   if(n%15===0){
    box(a,x,h+4,3,6,3,steel);box(a,x,h+8,6,6,6,'#844937');box(a,x,h+11,7,.7,7,steel)
   }
  }
  if(zone==='square'||zone==='theater'||zone==='avenue'){
   const tint=[pink,blue,'#ffbe1e','#934dff','#35f1a4'][(n/5+(s>0?2:0))%5]
   box(a,x-s*9.4,8,1.1,8,w*.9,tint)
   for(let m=0;m<3;m++)box(a,x-s*10,6+2*m,.45,1,w*(.73-.14*m),D)
   if(signs&&(zone!=='avenue'||n%10===0)){
    const id=(n/5+(s>0?3:0))%8
    box(a,s*18.7,8.8,2.8,7.2,12.5,steel)
    signs.add(a,s,8.8,12,id)
   }
   if(zone==='square'){
    box(a,x-s*10,18,1.8,10,w*.65,steel)
    box(a,x-s*11,18,.4,8,w*.55,tint)
    box(a,x-s*11.3,18,.3,5,w*.38,'#292446')
   }
   if(zone==='theater'){
    box(a,x-s*11,4,5,1.2,w,tint)
    box(a,x-s*13.6,4,.4,.53,w,F)
   }
  }
 }
 function wheel(a,x){
  for(let j=0;j<40;j++){
   let t=j*Math.PI/20,dx=32*Math.sin(t),dy=32*Math.cos(t)
   box(a,x+dx,37+dy,5.5,1,1,'#ffefc8',0,-t)
   if(j%2===0){
    box(a,x+dx/2,37+dy/2,.42,32,.42,'#be2546',0,-t)
    box(a,x+dx,36+dy,3.4,3.4,3,[Y,blue,pink,F][j/2%4])
   }
  }
  for(const side of [-1,1])box(a,x+side*8,18,2.4,41,3,'#b33548',0,side*.41)
  box(a,x,37,7,7,4,Y)
 }
 for(let j=0;j<N;j++){
  const n=canonical(j),zone=region?region.zone(n):area(i,n)
  const a=path[j],b=path[(j+1)%N],crossing=i===2&&n%32<4
  const park=i===1,board=i===5&&['beach','fair'].includes(zone)
  const tunnel=zone==='tunnel'||zone==='stone'
  const span=zone==='bridge'||zone==='highway'
  const color=board?(j%2?'#b3714a':'#bc8251'):tunnel?'#242538':park?'#505956':night?'#32324b':'#4b4b58'
  strip(a,b,-13,13,0,color)
  strip(a,b,-48,48,-.2,districts[i].ground??(span?'#456f93':park?'#659345':i===5?'#e5bc81':'#57596b'))
  if(crossing){
   for(let l=-11;l<=11;l+=2)strip(a,b,l,l+1,.026,'#dacfd8')
  }else if(board){
   for(let l=0;l<3;l++){
    const q=sample((j+l/3)*step),u=sample((j+l/3+.023)*step)
    strip(q,u,-13,13,.03,'#91533f')
   }
  }
  for(const side of [-1,1]){
   const relative=side*sideDir,x=13*side
   const edge=park?'#d5d0b6':night?'#6c6079':board?'#e8b662':'#a5a3ab'
   strip(a,b,x,x+side*3,.014,edge)
   strip(a,b,x,x+side*.48,.035,j%4<2?(park?'#469352':i===4?blue:'#f04547'):F)
   strip(a,b,x*.94,x*.94+.14,.03,F)
   if(!crossing&&j%4<2)strip(a,b,x*.33,x*.33+.19,.035,board?Y:F)
   if(park||zone==='river')strip(a,b,side*.12,side*.22,.025,Y)
   box(a,side*16,.43,.48,.92,step*1.25,board?'#633a33':night?'#434463':j%6<3?'#e3ded4':'#30374a',a.slope)
   if(n%6===0&&j!==0&&!(zone==='fair'&&n%8===0)&&!(zone==='el'&&n%4===0)){
    const lamp=(!region||region.lamps)&&!tunnel&&zone!=='el'&&!park
    const sign=!tunnel&&wrap(path[(j+9)%N].ang-a.ang)*side<-.13
    if(lamp||sign)streetFixture(j,side,lamp,sign)
   }
   if(tunnel)continue
   if(region&&region.side(a,b,side,relative,n,zone))continue
   if(zone==='bridge'){
    let t=(n%40)/20-1,h=7+21*t*t
    box(a,side*16.9,h/2,.19,h,.19,steel)
    const rise=t*2.1*(reversed(race.id)?-1:1)+a.slope*step
    box(a,side*16.9,h,.67,.67,Math.hypot(step,rise)*1.16,'#af4b3e',Math.atan(rise/step))
    if(n%40===0){
     column(j,side*17,14,3,36,5,'#8f433c')
     cross(a,0,28,37,'#b25844')
     box(a,0,21,36,2.8,4,'#ae5746')
     cross(a,side*8,24,18,'#d9906d',side*.33)
    }
   }else if(zone==='highway'){
    box(a,side*16,1.1,.21,.16,step*1.3,i===4?pink:F,a.slope)
    if(n%10===0)tower(a,side,'brick',n)
   }else if(park){
    if(zone==='lake'&&relative===-1){
     strip(a,b,side*18,side*100,.01,'#3f9abe')
     if(n%13===0)box(a,side*43,.6,3,1,7,F)
    }else if(n%2===0){
     trees(a,side,zone==='hills'?17:9+rnd()*4,zone==='garden'?'#ff9aaa':n%6?'#286544':'#5c9a38')
     if(n%8===0)box(a,side*19,1.3,3,2.6,8,zone==='garden'?pink:'#487d45')
    }
   }else if(zone==='river'&&relative===-1){
    strip(a,b,side*16,side*140,-.05,'#398da9')
    if(n%54===26){
     box(a,side*61,1.1,7,2.1,17,F)
     box(a,side*61,10,.4,19,.4,D)
     for(let k=0;k<8;k++)box(a,side*(61-k*.44),18-k*2,k*.9+.7,2,.36,k<2?pink:F)
    }
   }else if(zone==='docks'&&relative===-1){
    if(n%7===0)for(let k=0;k<3;k++)box(a,side*26,k*4+2,14,3.9,7,['#b34d39','#278094','#df9833'][(k+n)%3])
    if(n%32===0){
     box(a,side*30,14,3,30,4,'#da6723')
     box(a,side*30,29,36,2,2,'#ffad45')
     box(a,side*17,23,.3,12,.3,D)
    }
   }else if(i===5&&relative===-1&&zone!=='brick'){
    strip(a,b,side*33,side*110,-.03,'#399bbf')
    if(zone==='beach')strip(a,b,side*32,side*35,.01,'#ffdcb0')
    if(zone==='coaster'){
     const top=20+10*Math.sin(n*.19)
     box(a,side*24,top,2,1.4,step*1.3,'#fc3347',Math.atan(1.9*Math.cos(n*.19)*(reversed(race.id)?-1:1)/step))
     if(n%2===0)box(a,side*24,top/2,.73,top,.73,F)
    }else if(n%5===0){
     box(a,side*22,1.8,.22,3.6,.22,stone)
     box(a,side*22,3.7,6,.67,5,[pink,F,blue,Y][n%4])
    }
   }else if(i===5&&zone!=='brick'){
    if(n%5===0){
     box(a,side*25,3,12,6,17,'#efb56e')
     box(a,side*25,6,14,1,19,[pink,blue,Y][n%3])
     box(a,side*19,3,.8,2,12,D)
    }
   }else if(n%5===0)tower(a,side,zone,n)
  }
  if(tunnel){
   portal(j,zone)
   if(n%4===0)box(a,0,zone==='stone'?9.12:8.12,19,.2,1,zone==='stone'?F:n%8?blue:pink)
  }
  if(zone==='el'){
   box(a,0,12,25,1.4,step*1.27,steel,a.slope)
   if(n%4===0){
    for(const s of [-1,1])column(j,14*s,6,1.3,12,1.4,'#28706c')
    box(a,0,11,30,1.3,1.5,'#27746c')
    box(a,0,10.23,9,.2,.8,Y)
   }
  }
  if(i===5&&(n===32||n===399))wheel(a,-sideDir*35)
  if(i===5&&zone==='fair'&&n%8===0){
   cross(a,0,12,30,'#9a3249')
   for(let u=-14;u<=14;u+=2)box(a,u,11.5,1,1,1,[Y,pink,blue][(u+14)%3])
   for(const s of [-1,1])column(j,14*s,6,.5,12,.5,'#9a3249')
  }
  if(i===2&&n%32===5){
   for(const side of [-1,1])column(j,14.4*side,4.5,.35,9,.35,D)
   cross(a,0,9,29,D)
   for(let l of [-8,0,8]){
    box(a,l,8.6,1.6,3.6,1.6,'#e07717')
    box(a,l,7.5,.94,.84,1.7,'#31ff92')
   }
  }
  if(j===0){
   for(let x=-13;x<13;x++)strip(a,b,x,x+1,.055,x%2?D:F)
   for(const x of [-14,14])column(j,x,5,1,10,1,D)
   box(a,0,10,29,3,1,D)
   for(let x=-14;x<14;x++)for(let y=0;y<2;y++)box(a,x,9.5+y,1,1,1.1,(x+y)%2?F:D)
  }
 }
 signs?.finish()
}
