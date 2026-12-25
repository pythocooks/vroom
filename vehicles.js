// Section coordinates run from the nose (-1) to the tail (+1).
// Hull and canopy stations specify height in metres and fraction of half-width.
// The two roof indices separate the windshield, painted roof and rear glass.
const designs=[
 {body:'Sedan',w:1.86,l:4.84,roof:[1,3],spokes:7,
  hull:[[-1,.82,.86],[-.91,.88,.965],[-.61,.933,1],[-.36,.99,.99],[.16,1.01,.99],[.64,1.065,1],[.92,1.03,.97],[1,.977,.9]],
  glass:[[-.455,.95,.867],[-.18,1.456,.76],[.065,1.487,.753],[.305,1.464,.753],[.568,1.026,.854]]},
 {body:'Minivan',w:2.01,l:5.13,roof:[1,4],spokes:6,
  hull:[[-1,.876,.855],[-.91,.965,.965],[-.68,1.02,1],[-.5,1.06,.996],[.23,1.076,1],[.38,.99,1],[.93,1.03,1],[1,1.046,.945]],
  glass:[[-.65,1.04,.86],[-.305,1.766,.79],[-.15,1.82,.805],[.53,1.82,.806],[.878,1.76,.824],[.994,1.033,.913]]},
 {body:'Sport sedan',w:1.91,l:4.75,roof:[2,4],spokes:10,
  hull:[[-1,.77,.82],[-.92,.842,.958],[-.65,.927,1],[-.39,.962,.977],[.07,.958,.952],[.5,1.047,1],[.805,1.045,.995],[1,.932,.87]],
  glass:[[-.418,.95,.84],[-.196,1.304,.735],[-.066,1.408,.7],[.127,1.439,.676],[.274,1.389,.696],[.495,1.248,.75],[.765,1.019,.851]]},
 {body:'Sport sedan',w:1.89,l:4.86,roof:[1,3],spokes:5,
  hull:[[-1,.726,.81],[-.875,.797,.965],[-.626,.917,1],[-.31,.94,.984],[.16,.99,.959],[.606,1.077,1],[.946,1.015,.943],[1,.955,.91]],
  glass:[[-.5,.927,.857],[-.133,1.397,.73],[.04,1.433,.718],[.295,1.39,.721],[.73,1.031,.858]]},
 {body:'Fastback',w:1.93,l:4.38,roof:[2,3],spokes:6,
  hull:[[-1,.671,.825],[-.91,.758,.925],[-.65,.878,1],[-.22,.893,.925],[.12,.914,.936],[.642,.995,1],[.927,.973,.969],[1,.94,.9]],
  glass:[[-.323,.871,.823],[-.073,1.215,.712],[.08,1.333,.651],[.29,1.329,.65],[.517,1.19,.723],[.792,.976,.816]]},
 {body:'Rear-engine coupe',w:1.99,l:4.49,roof:[2,4],spokes:8,
  hull:[[-1,.618,.726],[-.947,.71,.879],[-.803,.794,.972],[-.613,.827,.983],[-.42,.83,.935],[0,.878,.878],[.41,.933,.96],[.62,.972,1],[.813,.942,.992],[.948,.868,.922],[1,.811,.825]],
  glass:[[-.505,.816,.8],[-.273,1.171,.727],[-.115,1.335,.672],[.074,1.381,.631],[.242,1.341,.642],[.414,1.237,.661],[.564,1.112,.726],[.726,.946,.797]]},
 {body:'Winged supercar',w:2.08,l:4.41,roof:[1,2],spokes:5,
  hull:[[-1,.486,.861],[-.873,.623,.948],[-.64,.778,1],[-.32,.822,.94],[.1,.816,.934],[.334,.856,.976],[.6,.942,1],[.948,.962,1],[1,.91,.956]],
  glass:[[-.495,.789,.841],[-.084,1.228,.63],[.209,1.226,.625],[.816,.937,.694]]},
 {body:'Wedge supercar',w:2.06,l:4.56,roof:[1,3],spokes:5,
  hull:[[-1,.438,.74],[-.866,.581,.963],[-.641,.731,1],[-.34,.803,.955],[.11,.816,.935],[.425,.97,1],[.722,.973,1],[.942,.906,.938],[1,.859,.848]],
  glass:[[-.629,.724,.851],[-.089,1.178,.67],[.058,1.207,.652],[.208,1.192,.64],[.548,.964,.705]]}
]
const widths=designs.map(d=>d.w),lengths=designs.map(d=>d.l)
function modelOf(r,b){return b===r?r.car:(r.car+b.i+1)%8}
// Positive steering points right in road space. Cars face local -Z.
function steerWheels(obj,input){
 const lock=Math.max(-1,Math.min(1,input))
 // Make small drag inputs legible and reach 44 degrees at full lock.
 const angle=-.77*lock*(1+.32*(1-Math.abs(lock)))
 for(const wheel of obj.frontWheels){
  wheel.rotation.y=angle
  // Keep the rim clear of the flat body panels at high steering angles.
  wheel.position.x=wheel.hubX+Math.sign(wheel.hubX)*.1*angle*angle
 }
}
function rollWheels(obj,meters){
 // Roll around local X after steering around Y. Use distance, so redrawing
 // a paused frame or restoring a circuit doesn't advance the wheels.
 const angle=-(1.3*meters/obj.tireRadius)%(2*Math.PI)
 for(const wheel of obj.wheels)wheel.rotation.x=angle
}
function vehicle(i,paint,patrol=false){
 if(patrol)paint=patrolBlue
 const spec=(neon?smoothDesigns():designs)[i],{hull,glass,roof}=spec,w=spec.w/2,z=spec.l/2
 const obj=new T.Group(),ink='#101528',black='#080b15',metal='#b0bfd0',steel='#48546c'
 const windowColor='#18283f',red='#cd132e',white='#fff8d2',amber='#ffa732'
 const sides=[-1,1],up=[0,1,0],rear=[0,0,1],nose=[0,0,-1]
 const box=(...args)=>block(obj,...args)
 const shade=f=>'#'+new T.Color(paint).multiplyScalar(f).getHexString()
 const shadow=shade(.55),shine=patrol?'#34415b':paint==='#10131a'?'#3b424f':shade(1.25)
 const at=(profile,t)=>{
  const j=profile.findIndex(v=>v[0]>=t)
  if(j<0)return profile[profile.length-1]
  if(!j)return profile[0]
  const a=profile[j-1],b=profile[j],u=(t-a[0])/(b[0]-a[0])
  return [t,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]
 }
 // Merge flat panels by tint before the final vehicle bake.
 obj.wheels=[];obj.frontWheels=[]
 obj.tireRadius=i===1?.38:i>=4?.351:.348
 const panels=new Map()
 function face(k,points,out){
  if(!panels.has(k))panels.set(k,[])
  const data=panels.get(k)
  const a=V(...points[0])
  for(let j=1;j<points.length-1;j++){
   const b=V(...points[j]),c=V(...points[j+1])
   const flip=b.sub(a).cross(c.sub(a)).dot(V(...out))<0
   data.push(...points[0],...points[flip?j+1:j],...points[flip?j:j+1])
  }
 }
 function line(k,p,q,thickness,depth=thickness){
  const a=V(...p),b=V(...q),delta=b.clone().sub(a)
  const part=box(k,...a.lerp(b,.5).toArray(),delta.length()+.008,thickness,depth)
  part.quaternion.setFromUnitVectors(V(1,0,0),delta.normalize())
  return part
 }
 function disc(k,x,y,d,r,depth,axis='x',count=neon?36:16){
  const part=new T.Mesh(new T.CylinderGeometry(r,r,depth,count),mat(k))
  part.position.set(x,y,d)
  if(axis==='x')part.rotation.z=Math.PI/2
  else part.rotation.x=Math.PI/2
  obj.add(part)
  return part
 }
 function section([t,h,r],s){
  const x=s*r*w,d=z*t
  const outline=[[0,h,d],[x*.76,h-.012,d],[x*.956,h-.067,d],[x,h-.155,d],
    [x*.995,.35,d],[x*.926,.179,d],[0,.179,d]]
  return neon?roundSection(outline):outline
 }
 for(const s of sides){
  const side=[s,0,0]
  const rings=hull.map(station=>section(station,s))
  for(let j=1;j<rings.length;j++){
   const a=rings[j-1],b=rings[j]
   const hues=[paint,neon?paint:shine,paint,paint,shadow,ink]
   const parts=(a.length-1)/6
   for(let n=0;n<a.length-1;n++){
    const k=Math.floor(n/parts)
    face(hues[k],[a[n],a[n+1],b[n+1],b[n]],k<2?up:k===5?[0,-1,0]:side)
   }
  }
  face(paint,rings[0],nose);face(paint,rings[rings.length-1],rear)
  function rail(t){
   const [,h,r]=at(glass,t),[,belt,width]=at(hull,t)
   const low=Math.min(belt-.074,h-.027)
   return [[s*width*w*.916,low,z*t],[s*r*w,h-.035,z*t],[s*r*w*.93,h,z*t],[0,h+.019,z*t]]
  }
  // The roof follows its own longitudinal curve. Side glass follows the
  // door sill, including the cargo-window step on the van.
  const divisions=[...new Set([...glass.map(v=>v[0]),...hull.map(v=>v[0]).filter(t=>t>glass[0][0]&&t<glass.at(-1)[0])])].sort((a,b)=>a-b)
  for(let j=1;j<divisions.length;j++){
   const ta=divisions[j-1],tb=divisions[j],a=rail(ta),b=rail(tb)
   const roofPanel=ta>=glass[roof[0]][0]&&tb<=glass[roof[1]][0]
   const rearPillar=ta>=glass[roof[1]][0]&&i!==1
   const pillar=i===7&&ta>=.208||i===6&&ta>=.334||i===5&&ta>=.425||i===2&&ta>=.495
   face(pillar?paint:windowColor,[a[0],b[0],b[1],a[1]],side)
   face(i===3||i===4?ink:paint,[a[1],b[1],b[2],a[2]],[s,1,0])
   face(roofPanel?(patrol?patrolWhite:[3,4].includes(i)?ink:paint):rearPillar?'#1a2d49':'#233c56',
     [a[2],b[2],b[3],a[3]],[0,1,rearPillar?1:0])
   line(i<3?metal:ink,a[0],b[0],.021)
   if(!roofPanel||i===1)line(i===1?ink:paint,a[1],b[1],i===1?.065:rearPillar?.103:.056)
  }
  for(const t of [[.085],[.04,.387,.866],[.13],[.08],[.273],[.214],[.194],[.176]][i]){
   const [bot,top]=rail(t)
   line(ink,bot,top,i===1?.087:.057)
  }
  if(i<4){
   const a=rail(glass[roof[1]][0])[1],b=rail(i===1?.94:.534)[0]
   if(i!==1)face(i===3?ink:paint,[a,b,rail(glass.at(-1)[0])[0]],side)
   line(i===1?ink:paint,a,b,i===1?.086:.106)
  }
  const [,belt,r]=at(hull,-.236)
  box(ink,s*r*w,belt,-.236*z,.22,.052,.09)
  box(i===3||i===7?ink:paint,s*(r*w+.116),belt+.04,-.236*z,.207,.103,.164)
  box(steel,s*(r*w+.118),belt+.036,-.236*z+.085,.17,.072,.023)
  // Door pulls, lower sills and model-specific side intakes.
  for(const t of patrol?[]:i<4?[.06,.412]:[.227]){
   const [,h,wide]=at(hull,t)
   box(i<3?metal:shadow,s*wide*w,h-.181,t*z,.035,.04,.184)
  }
  box(i>3?ink:shadow,s*w*.966,.209,0,.102,.092,1.95)
  if(i<4){
   const bottom=s*w*at(hull,.09)[2]
   line(shadow,[bottom,.279,.09*z],[bottom,.833,.09*z],.014)
  }
  if(i===0&&!patrol){
   box(ink,s*w*.995,.535,0,.038,.051,2.07)
   box(steel,s*w*.992,.286,0,.042,.046,2.046)
  }
  if((i===2||i===3)&&!patrol){
   line(i===2?metal:ink,[s*w*.996,.297,-.948],[s*w*.996,.325,.969],.04)
   line(shine,[s*w*.998,.737,-1.288],[s*w*.963,.795,.376],.022)
  }
  if(i===1){
   box(ink,s*w, .848,1.33,.027,.046,1.97)
   box(steel,s*.721,1.837,.67,.072,.073,2.774)
   if(!patrol)box(ink,s*w*.998,.583,.853,.028,.68,.023)
  }
  if(i>=6){
   const intake=patrol?.477:.077
   face(ink,[[s*w*.964,.316,intake],[s*w*.976,.626,.49],[s*w*.997,.761,.909],[s*w*.99,.317,.896]],side)
   line(shine,[s*w*.969,.314,intake],[s*w*1.002,.744,.919],.043)
   if(i===6&&!patrol)box(ink,s*w*.971,.479,0,.055,.048,1.98)
  }
  // Axle locations and tire widths are shared with the ramp contact test.
  for(const end of sides){
   const d=end*z*.624,R=obj.tireRadius
   const x=s*w
   disc('#090b16',x*.885,R,d,R+.045,.278)
   const tireStart=obj.children.length
   disc('#141623',s*(w-.105),R,d,R,.34)
   const rim=i>=4?.261:.239
   disc(i>5?steel:metal,x+s*.069,R,d,rim+.015,.018)
   disc(ink,x+s*.081,R,d,rim-.006,.018)
   const n=spec.spokes
   for(let j=0;j<n;j++){
    const angle=j*2*Math.PI/n
    const k=i===7||i===3?'#69748b':i===6?'#eff4ed':metal
    const spoke=box(k,x+s*.094,R+rim*.49*Math.cos(angle),d+rim*.49*Math.sin(angle),.02,rim,i===6?.085:.041)
    spoke.rotation.x=angle+(i===7?.29:0)
   }
   disc(steel,x+s*.105,R,d,.073,.024,'x',10)
   disc(i>=4?amber:metal,x+s*.12,R,d,.036,.012,'x',8)
   // Shallow tread bars remain visible when a turned tire faces the camera.
   for(let j=0;j<16;j++){
    const a=(j+.5)*Math.PI/8
    const tread=box('#292d3e',s*(w-.105),R+R*.98*Math.cos(a),d+R*.98*Math.sin(a),.309,.009,.046)
    tread.rotation.x=a
   }
   // Asymmetric sidewall marks reveal rotation even on evenly spaced spokes.
   for(const a of [.32,.61]){
    const r=(R+rim+.015)/2
    const mark=box('#e5e0ca',x+s*.068,R+r*Math.cos(a),d+r*Math.sin(a),.012,.031,.064)
    mark.rotation.x=a
   }
   // The stationary arch stays with the body, both axles turn at their hubs.
   const wheel=new T.Group()
   wheel.rotation.order='YXZ'
   wheel.hubX=s*(w-.105)
   wheel.position.set(wheel.hubX,R,d)
   for(const part of obj.children.slice(tireStart)){
    part.position.sub(wheel.position)
    wheel.add(part)
   }
   bake(wheel)
   wheel.fixture=true
   obj.wheels.push(wheel)
   if(end<0)obj.frontWheels.push(wheel)
   obj.add(wheel)
  }
 }
 const lamp=(x,y,width,height,angle=0,depth=.046)=>{
  const lens=box(red,x,y,z+depth,width,height,.035)
  lens.rotation.z=angle;lens.tail=true
 }
 function grille(y,top,base,h,depth=.025){
  face(black,[[-top,y+h/2,-z-depth],[top,y+h/2,-z-depth],[base,y-h/2,-z-depth],[-base,y-h/2,-z-depth]],nose)
 }
 function exhaust(x,y,r){
  disc(metal,x,y,z+.045,r,.105,'z',10)
  disc(black,x,y,z+.104,r*.74,.017,'z',10)
 }
 const rearY=[.798,.858,.794,.8,.747,.704,.692,.726][i]
 // Distinct rear light signatures, deck furniture and fascias.
 if(i===0){
  box(metal,0,.798,z+.018,1.34,.046,.033)
  box(shadow,0,.301,z+.01,1.52,.081,.058)
  box(ink,0,.412,z+.01,1.635,.061,.045)
  grille(.542,.63,.52,.39)
  for(let j=0;j<3;j++)box(steel,0,.45+.078*j,-z-.036,1.075,.016,.021)
  box(metal,0,.728,-z-.052,1.44,.062,.074)
 }else if(i===1){
  box(windowColor,0,1.316,z-.076,1.51,.523,.075).rotation.x=-.166
  box(paint,0,1.754,z-.197,1.853,.092,.414)
  box(ink,0,1.691,z-.127,1.664,.042,.236)
  box(metal,0,.898,z+.019,1.769,.084,.061)
  box(ink,.182,1.156,z+.029,.717,.032,.028).rotation.z=.078
  box(black,0,.331,z+.02,1.821,.093,.088)
  box(ink,0,.546,z+.028,.65,.245,.054)
  grille(.638,.53,.38,.39)
  for(let j=0;j<3;j++)box(metal,0,.543+.099*j,-z-.057,.808+j*.079,.03,.047)
 }else if(i===2){
  box(metal,0,.765,z+.014,1.219,.049,.04)
  box(ink,0,.994,z-.095,1.718,.085,.266)
  box(shadow,0,1.056,z-.083,1.733,.043,.269).rotation.x=-.069
  box(ink,0,.304,z+.025,1.516,.152,.046)
  grille(.498,.524,.432,.519,.023)
  for(let j=0;j<5;j++)box(steel,0,.333+j*.073,-z-.041,.83,.021,.024)
 }else if(i===3){
  box(black,0,.816,z+.02,1.622,.163,.033)
  box(ink,0,1.036,z-.051,1.753,.057,.231)
  box(ink,0,.267,z+.015,1.667,.173,.067)
  grille(.439,.382,.801,.405,.054)
  for(let j=0;j<4;j++)box(steel,0,.291+j*.087,-z-.07,1.31-j*.181,.016,.022)
 }else if(i===4){
  box(black,0,.743,z+.013,1.782,.302,.067)
  box(ink,0,.99,z-.072,1.716,.076,.278)
  box(ink,0,.334,z+.02,1.63,.226,.06)
  grille(.46,.53,.53,.393)
  for(let j=0;j<3;j++)box(steel,0,.332+j*.114,-z-.045,1.012,.024,.028)
 }else if(i===5){
  box(ink,0,.706,z+.028,1.654,.148,.072)
  lamp(0,.727,1.588,.055,0,.078)
  box(black,0,.308,z+.024,1.504,.166,.056)
  for(let j=0;j<7;j++){
   const t=.69+j*.031
   box(ink,0,at(hull,t)[1]+.015,t*z,1.166,.037,.046).rotation.x=.173
  }
  box(paint,0,.935,z-.121,1.59,.068,.213).rotation.x=-.1
  grille(.343,.49,.454,.219)
 }else if(i===6){
  box(black,0,.673,z+.02,1.96,.39,.059)
  box(ink,0,.36,z+.021,1.393,.199,.04)
  for(let j=0;j<3;j++)exhaust((j-1)*.156,.307,.072)
  for(let j=0;j<7;j++){
   const t=.296+.071*j
   box(black,0,at(glass,t)[1]+.039,z*t,1.158,.035,.091).rotation.x=.2
  }
  box(paint,0,1.482,z-.132,2.063,.1,.347).rotation.x=-.115
  box(ink,0,1.421,z-.122,1.839,.032,.305)
  grille(.337,.559,.633,.191)
 }else{
  box(black,0,.681,z+.027,1.742,.318,.072)
  box(black,0,.301,z+.033,1.712,.257,.064)
  for(let j=-3;j<=3;j++)box(steel,j*.167,.231,z+.068,.029,.21,.148)
  for(let j=0;j<5;j++)box(ink,0,.999,.979+j*.184,1.193,.041,.124).rotation.x=.06
  box(ink,0,.94,z-.097,1.595,.05,.241)
  grille(.244,.392,.503,.146)
 }
 for(const s of sides){
  const y=rearY,x=s*w
  if(i<4){
   box(ink,x*.633,y,z+.018,.539,.194,.043).rotation.z=s*(i===0?.047:.13)
   if(i===0){
    lamp(x*.623,y+.041,.494,.066,s*.065)
    lamp(x*.864,y-.019,.077,.176)
    lamp(x*.732,y-.093,.286,.056,-s*.05)
   }else if(i===1){
    box(ink,x*.848,1.21,z-.039,.151,.612,.127).rotation.x=-.14
    const blade=box(red,x*.845,1.181,z+.033,.115,.571,.041)
    blade.rotation.x=-.14;blade.tail=true
    lamp(x*.653,.813,.51,.105)
   }else if(i===2){
    lamp(x*.615,y,.524,.087,s*.144)
    lamp(x*.79,y-.026,.201,.081,-s*.372)
    exhaust(x*.674,.287,.102)
   }else{
    lamp(x*.625,y+.037,.552,.056,s*.115)
    lamp(x*.719,y-.043,.313,.057,s*.424)
    box(ink,x*.846,.533,z+.027,.071,.238,.051).rotation.z=-s*.29
    for(let j=0;j<2;j++)exhaust(s*(.568+j*.153),.252,.071)
   }
   const h=[.647,.706,.604,.607][i]
   const angle=i===0?.06:.135
   box(ink,x*.609,h,-z-.005,.466,.152,.075).rotation.set(0,-s*.144,s*angle)
   box(white,x*.609,h+.005,-z-.049,.43,.077,.029).rotation.set(0,-s*.144,s*angle)
   box(amber,x*.836,h+.024,-z-.021,.046,.079,.023)
   if(i<3)box(ink,x*.685,.377,-z-.012,.302,.101,.049)
   if(i===2)line(metal,[s*.519,.754,-z-.056],[s*.431,.239,-z-.056],.043)
   if(i===3)line(shadow,[s*.361,.624,-z-.063],[s*.804,.24,-z-.063],.061)
  }else if(i===4){
   for(const dy of [-.058,.058])lamp(x*.606,.75+dy,.438,.051,0,.059)
   exhaust(x*.647,.312,.104)
   for(const j of [0,1]){
    box(ink,x*.699,.689+j*.039,-z+.147+j*.108,.362,.071,.247).rotation.x=-.41
    box(white,x*.704,.72+j*.043,-z+.144+j*.107,.271,.035,.169).rotation.x=-.41
   }
  }else if(i===5){
   lamp(x*.679,.694,.294,.082,s*.124,.08)
   exhaust(x*.578,.303,.11)
   // Rounded raised fenders flow into recessed oval headlamps.
   const pod=new T.Mesh(new T.SphereGeometry(1,12,8),mat(paint))
   pod.position.set(s*.724,.675,-1.422);pod.scale.set(.245,.26,.644);obj.add(pod)
   const flare=new T.Mesh(new T.SphereGeometry(1,12,8),mat(paint))
   flare.position.set(s*.79,.675,1.381);flare.scale.set(.226,.326,.718);obj.add(flare)
   for(const [tint,radius,offset] of [[ink,.167,0],[white,.127,.024]]){
    const light=disc(tint,s*.703,.799,-1.992-offset,radius,.056,'z')
    light.rotation.x+=.521
   }
   box(ink,s*.676,.367,-z+.021,.254,.174,.11)
  }else if(i===6){
   for(let j=0;j<2;j++){
    const u=x*(.562+j*.241)
    disc(steel,u,.719,z+.052,.117,.041,'z',12)
    disc(red,u,.719,z+.081,.098,.036,'z',12).tail=true
    disc('#ff7041',u,.719,z+.104,.046,.02,'z',10).tail=true
   }
   box(paint,x*.903,1.163,z-.211,.117,.691,.389).rotation.x=.232
   box(paint,x*.782,1.012,1.141,.063,.214,1.168).rotation.x=.166
   box(ink,x*.712,.563,-z+.163,.388,.061,.323).rotation.x=-.438
   box(white,x*.713,.568,-z+.119,.328,.042,.173).rotation.x=-.438
   box(black,x*.546,.808,-1.329,.265,.04,.374).rotation.x=-.104
   for(let j=0;j<3;j++)box(black,x*.998,.64,z-.303-j*.124,.038,.269,.059).rotation.x=.31
  }else{
   for(let j=0;j<2;j++){
    const u=x*(.395+j*.219)
    lamp(u,.72,.207,.055,s*.273,.084)
    lamp(u+.077*s,.662,.106,.045,-s*.515,.084)
   }
   for(let j=0;j<2;j++)exhaust(x*(.579+j*.165),.389,.078)
   box(ink,x*.659,.543,-z+.215,.433,.089,.338).rotation.set(-.392,s*.173,s*.162)
   box(white,x*.653,.563,-z+.156,.393,.044,.124).rotation.set(-.34,s*.182,s*.166)
   line(white,[x*.567,.583,-z+.151],[x*.626,.687,-z+.382],.044)
   face(black,[[x*.472,.372,-z-.056],[x*.795,.417,-z+.029],[x*.898,.216,-z+.231],[x*.534,.19,-z-.039]],nose)
  }
 }
 const plateY=[.563,.545,.553,.569,.483,.499,.652,.476][i]
 if(patrol)fitPoliceKit(obj,i,at,box,plateY)
 else{
  box(black,0,plateY,z+.076,.481,.191,.055)
  box('#ffbd38',0,plateY,z+.111,.421,.144,.021)
  box(ink,0,plateY,z+.126,.287,.052,.016)
 }
 box(ink,0,.157,-z+.092,w*1.763,.071,.314)
 if(i<6)lamp(0,hull.at(-1)[1]-.054,.356,.033)
 const smooth=neon&&creaseNormals(panels)
 for(const [k,points] of panels){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  if(smooth)geo.setAttribute('normal',new T.Float32BufferAttribute(smooth.get(k),3))
  else geo.computeVertexNormals()
  obj.add(new T.Mesh(geo,mat(k)))
 }
 const floor=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x101123,transparent:true,opacity:.55}))
 floor.rotation.x=-Math.PI/2;floor.scale.set(w*1.33,z*1.164,1);floor.position.y=.06
 obj.shadow=floor;obj.add(floor)
 return obj
}
