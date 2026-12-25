// The Neon theme: the same course, cars and camera with synthwave lighting.
// Classic draws straight to the screen and never touches this file's passes.
const neonSupported=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
let neon=neonSupported&&localStorage.theme!=='classic'
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
function setTheme(name){
 write('theme',name)
 const next=neonSupported&&name!=='classic'
 if(next===neon)return
 neon=next
 // The course is cached between races, and its materials belong to one theme.
 builtRoute=null
}
const uNight={value:0},uTime={value:0},uStep={value:3}
const skyTop=['#643c99','#197fcf','#21103b','#5286ca','#050923','#de426f']
const skyHorizon=['#ffa887','#86d6fc','#633d86','#ffd6ad','#1d2e59','#ff9979']
const skyLow=['#ffd394','#dcf8ff','#ff6993','#fffbd5','#535eb3','#ffe795']
const isNight=i=>i===2||i===4,isSunset=i=>i===0||i===5
function neonLook(i){
 if(isNight(i))return {sun:[-.4,.75,-.5],color:0xb9a2ff,power:1.1,hemi:i===4?[0xb4c4ff,0x70459a,1.85]:[0xb9a8ff,0x7a3f8f,1.75],env:.4,bloom:.2,fill:1.5,fog:.0032}
 if(i===5)return {sun:[.5,.42,-.8],color:0xffd9b8,power:1.9,hemi:[0xf0e4ff,0x8f74d0,1.85],env:.2,bloom:.085,fill:1,fog:.0026}
 if(i===0)return {sun:[.5,.42,-.8],color:0xffc08c,power:3.6,hemi:[0xffe2ee,0x8d62b8,1.9],env:.3,bloom:.085,fill:1.15,fog:.0032}
 return {sun:[.5,.75,-.45],color:0xfff0d6,power:2.7,hemi:[0xe6eaff,0x8a7fc4,1.4],env:.14,bloom:.06,fill:.7,fog:.0021}
}

// ---------- Cars ----------
function resample(profile,count){
 // Monotone cubic, so extra stations never bulge past the original outline.
 const n=profile.length,out=[]
 const slope=(j,k)=>{
  if(!j||j===n-1){const a=j?j-1:0;return (profile[a+1][k]-profile[a][k])/(profile[a+1][0]-profile[a][0])}
  const l=(profile[j][k]-profile[j-1][k])/(profile[j][0]-profile[j-1][0]),r=(profile[j+1][k]-profile[j][k])/(profile[j+1][0]-profile[j][0])
  return l*r<=0?0:2*l*r/(l+r)
 }
 const stops=new Set(profile.map(p=>p[0]))
 for(let i=0;i<=count;i++)stops.add(profile[0][0]+(profile[n-1][0]-profile[0][0])*i/count)
 const sorted=[...stops].sort((a,b)=>a-b).filter((t,i,a)=>!i||t-a[i-1]>.012||profile.some(p=>p[0]===t))
 for(const t of sorted){
  let j=profile.findIndex(p=>p[0]>=t);if(j<1)j=1
  const a=profile[j-1],b=profile[j],h=b[0]-a[0],u=(t-a[0])/h
  const row=[t]
  for(const k of [1,2])row.push((2*u**3-3*u*u+1)*a[k]+(u**3-2*u*u+u)*h*slope(j-1,k)+(3*u*u-2*u**3)*b[k]+(u**3-u*u)*h*slope(j,k))
  out.push(row)
 }
 return out
}
let smoothCache
// The same body stations, joined by curves instead of straight panels.
const smoothDesigns=()=>smoothCache??=designs.map(d=>({...d,hull:resample(d.hull,34)}))
function roundSection(p){
 // Rounded shoulders: a Catmull-Rom sweep through the original corners.
 const out=[],m=4
 for(let k=0;k<p.length-1;k++){
  const a=p[Math.max(0,k-1)],b=p[k],c=p[k+1],d=p[Math.min(p.length-1,k+2)]
  for(let n=0;n<m;n++){
   const t=n/m
   out.push([0,1].map(i=>k<4?.5*(2*b[i]+(c[i]-a[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t*t+(3*b[i]-a[i]-3*c[i]+d[i])*t**3):b[i]+(c[i]-b[i])*t).concat(b[2]))
  }
 }
 out.push(p[p.length-1])
 return out
}
function creaseNormals(panels){
 const at=new Map(),faces=[],out=new Map()
 const key=(p,i)=>Math.round(p[i]*500)+','+Math.round(p[i+1]*500)+','+Math.round(p[i+2]*500)
 const a=V(),b=V(),c=V()
 for(const [k,p] of panels){
  for(let i=0;i<p.length;i+=9){
   a.fromArray(p,i);b.fromArray(p,i+3);c.fromArray(p,i+6)
   const n=b.sub(a).cross(c.sub(a)),area=n.length()
   const face={x:n.x,y:n.y,z:n.z,u:area?n.clone().divideScalar(area):V(0,1,0)}
   faces.push(face)
   for(let j=0;j<9;j+=3){const q=key(p,i+j);at.has(q)?at.get(q).push(face):at.set(q,[face])}
  }
 }
 let f=0
 for(const [k,p] of panels){
  const normal=[]
  for(let i=0;i<p.length;i+=9){
   const face=faces[f++]
   for(let j=0;j<9;j+=3){
    let x=0,y=0,z=0
    for(const o of at.get(key(p,i+j)))if(o.u.dot(face.u)>.72){x+=o.x;y+=o.y;z+=o.z}
    const l=Math.hypot(x,y,z)||1
    normal.push(x/l,y/l,z/l)
   }
  }
  out.set(k,normal)
 }
 return out
}
// roughness, metalness, clear coat, glow (negative for glass)
const finishes={
 '18283f':[.05,0,1,-1],'1a2d49':[.05,0,1,-1],'233c56':[.05,0,1,-1],
 'b0bfd0':[.18,1,0,0],'48546c':[.32,1,0,0],'69748b':[.24,1,0,0],'eff4ed':[.28,.9,0,0],
 '101528':[.42,0,.25,0],'080b15':[.6,0,0,0],'090b16':[1,0,0,0],'141623':[.88,0,0,0],'292d3e':[.92,0,0,0],
 'e5e0ca':[.8,0,0,0],'fff8d2':[.1,0,1,1],'cd132e':[.12,0,1,.2],'ff7041':[.12,0,1,.2],'ffa732':[.12,0,1,.12],'ffbd38':[.5,0,.3,0]
}
function finishOf(obj,part){
 const f=finishes[part.material.color.getHexString()]
 if(f)return f
 // The body is the only bake with wheels attached. Everything else is trim.
 return obj.wheels?[.36,.5,1,0]:[.78,0,0,0]
}
const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`
const carMat=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:1,clearcoatRoughness:.035})
carMat.onBeforeCompile=s=>{
 s.uniforms.uNight=uNight
 s.vertexShader='attribute vec4 aFin;varying vec4 vFin;varying vec3 vPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFin=aFin;vPos=position;')
 s.fragmentShader='varying vec4 vFin;varying vec3 vPos;uniform float uNight;\n'+NOISE+s.fragmentShader
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec3 raw=diffuseColor.rgb;bool body=vFin.y>.4&&vFin.y<.6;
   if(vFin.w<-.5)diffuseColor.rgb=vec3(.006,.008,.011);
   else if(vFin.w>.05)diffuseColor.rgb=min(raw,vec3(1.));
   diffuseColor.rgb*=mix(.8,1.,smoothstep(.05,.5,vPos.y));`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=vFin.x;
   if(body)roughnessFactor+=.1*(h21(floor(vPos.xz*420.)+floor(vPos.y*420.))-.5);`)
  .replace('#include <metalnessmap_fragment>','float metalnessFactor=body?.12:vFin.y;')
  .replace('#include <emissivemap_fragment>',`
   if(vFin.w>.5)totalEmissiveRadiance+=raw*mix(.35,7.,uNight);
   else if(raw.r>1.5)totalEmissiveRadiance+=vec3(6.5,.16,.06);
   else if(vFin.w>.05)totalEmissiveRadiance+=raw*mix(.05,1.3,uNight);`)
  .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat=vFin.z;')
}

// ---------- Road, sidewalks, water ----------
const roadMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
roadMat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{uNight,uStep,uTime})
 s.vertexShader='attribute vec2 aRoad;varying vec2 vRoad;varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoad=aRoad;vW=(modelMatrix*vec4(position,1.)).xyz;')
 s.fragmentShader='varying vec2 vRoad;varying vec3 vW;uniform float uNight,uStep,uTime;float rRough=.62,rWater=0.;vec3 rGlow=vec3(0.);\n'+NOISE+`
 vec3 lampPool(vec2 rd,float stepM){
  float period=6.*stepM,l=(fract(rd.y/period+.5)-.5)*period,s=0.;
  for(float k=-1.;k<=1.;k+=2.){float d=rd.x-k*11.5;s+=1./pow(1.+(d*d+l*l)/42.,2.);}
  return vec3(1.,.62,.48)*s;
 }
 `+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  // Flat arcade color with just enough surface to catch the light.
  vec3 raw=diffuseColor.rgb;float L=lum(raw),ax=abs(vRoad.x);
  float px=max(fwidth(vW.x),fwidth(vW.z));
  float fine=1.-smoothstep(.02,.16,px),mid=1.-smoothstep(.15,.9,px);
  float hi=max(raw.r,max(raw.g,raw.b)),sat=(hi-min(raw.r,min(raw.g,raw.b)))/(hi+1e-4);
  float big=fbm(vW.xz*.09),stone=h21(floor(vW.xz*42.))-.5;
  bool wood=raw.r>raw.b*2.2;
  if(ax>16.&&raw.b>raw.r*1.9){
   diffuseColor.rgb=raw*1.05;rRough=.3;rWater=1.;
   float glint=smoothstep(.6,.72,vn(vec2(vW.x*.16+uTime*.25,vW.z*.9))*.65+.35*vn(vec2(vW.x*.5-uTime*.3,vW.z*2.2)));
   rGlow=mix(raw,vec3(1.,.55,.5),.6)*glint*.55*mid;
  }else if(ax>13.02||L>.2||wood){
   bool stripe=ax<13.6&&(L>.55||sat>.5)&&!(wood&&L<.4&&ax<13.);
   vec2 slab=abs(fract(vRoad/3.)-.5);
   float joint=stripe||wood?0.:smoothstep(.486,.496,max(slab.x,slab.y))*mid;
   diffuseColor.rgb=raw*(1.-.22*joint)*(stripe?1.12:.96+.1*big+.05*stone*fine);
   if(stripe)rGlow=raw*(sat>.5?mix(.12,1.5,uNight):mix(.05,.3,uNight));
  }else{
   float lane=abs(fract((vRoad.x+13.)/8.67)-.5)*8.67;
   float track=exp(-pow((lane-.85)/.45,2.));
   float seam=1.-smoothstep(.0,.03+px,abs(fract(vRoad.y/24.)-.5)*24.);
   diffuseColor.rgb=raw*(1.02+.16*(big-.5)+.2*stone*fine)*(1.-.1*track)*(1.-.18*seam*mid);
   rRough=mix(.66,.5,track);
  }
  if(uNight>.5){
   // Signs on each side spill their own color across the street.
   vec3 pink=vec3(1.,.16,.52),cyan=vec3(.1,.8,1.),violet=vec3(.75,.22,1.);
   vec3 left=mix(pink,cyan,clamp(vn(vec2(vRoad.y*.035,9.5))*1.5-.25,0.,1.)),right=mix(cyan,violet,clamp(vn(vec2(vRoad.y*.035,3.5))*1.5-.25,0.,1.));
   rGlow+=diffuseColor.rgb*lampPool(vRoad,uStep)*1.5+raw*mix(left,right,smoothstep(-9.,9.,vRoad.x))*(.35+1.7*smoothstep(4.,16.,ax));
  }`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=rRough;')
 .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);')
 .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=rGlow;')
 .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nif(rWater>.5){material.specularColor=vec3(.012,.018,.022);material.specularF90=.3;}')
}
function roadCoordinates(geo){
 // Lateral offset and distance along the course for every surface vertex.
 const p=geo.attributes.position,data=new Float32Array(p.count*2),step=roadLength/N
 let j=0
 const project=(i,k)=>{const a=path[k],dx=p.getX(i)-a.p.x,dz=p.getZ(i)-a.p.z,s=Math.sin(a.ang),c=Math.cos(a.ang);return [dx*c+dz*s,dx*s-dz*c]}
 for(let i=0;i<p.count;i+=6){
  // Strips are written in course order, so the right section is always near.
  let best=Infinity,at=j
  for(let k=j-1;k<=j+2;k++){const n=(k+N)%N,[,l]=project(i,n);if(Math.abs(l)<best&&Math.hypot(p.getX(i)-path[n].p.x,p.getZ(i)-path[n].p.z)<160){best=Math.abs(l);at=n}}
  j=at
  for(let v=0;v<6;v++){const [x,l]=project(i+v,at);data[2*(i+v)]=x;data[2*(i+v)+1]=at*step+l}
 }
 geo.setAttribute('aRoad',new T.BufferAttribute(data,2))
 const up=new Float32Array(p.count*3);for(let i=1;i<up.length;i+=3)up[i]=1
 geo.setAttribute('normal',new T.BufferAttribute(up,3))
}

// ---------- Buildings, structures and street furniture ----------
const boxMat=new T.MeshStandardMaterial({color:0xffffff})
boxMat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{uNight,uTime})
 s.vertexShader='varying vec3 vB,vS,vN2,vW;varying float vSeed;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vS=vec3(1.);vSeed=0.;vec4 wp=vec4(position,1.);
  #ifdef USE_INSTANCING
   vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vSeed=fract(sin(dot(floor(instanceMatrix[3].xz),vec2(12.9898,78.233)))*43758.5453);
   wp=instanceMatrix*wp;
  #endif
  vB=position*vS;vN2=normal;vW=(modelMatrix*wp).xyz;`)
 s.fragmentShader='varying vec3 vB,vS,vN2,vW;varying float vSeed;uniform float uNight,uTime;float bRough=.6;vec3 bGlow=vec3(0.);\n'+NOISE+`
 float band(float x,float lo,float hi){float w=max(fwidth(x),1e-4);return smoothstep(lo-w,lo+w,x)*(1.-smoothstep(hi-w,hi+w,x));}
 `+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  vec3 raw=diffuseColor.rgb,an=abs(vN2);
  float hi=max(raw.r,max(raw.g,raw.b)),lo=min(raw.r,min(raw.g,raw.b)),sat=(hi-lo)/(hi+1e-4);
  float u=an.x>.5?vB.z:vB.x,v=vB.y+vS.y*.5;
  vec2 face=an.y>.5?vB.xz:vec2(u,v);
  float px=max(fwidth(face.x),fwidth(face.y)),mid=1.-smoothstep(.1,.7,px);
  // Boxes carry no labels, so their proportions say what they are.
  bool wall=an.y<.5&&vS.x>15.&&vS.y>12.&&vS.z>8.;
  bool ribbon=vS.x<.6&&vS.y>1.6&&vS.y<2.&&vS.z>7.&&an.x>.5;
  // Towers fade from deep violet at the street to their own color above.
  vec3 k=raw*(.95+.1*fbm(face*.35+vSeed*40.));
  if(an.y<.5&&vS.y>6.)k*=mix(vec3(.74,.66,.92),vec3(1.06),smoothstep(0.,26.,v));
  if(ribbon||(wall&&!(an.x>.5&&vS.x<19.))){
   vec2 g=ribbon?vec2(u/1.75,0.):vec2(u/2.9,v/4.1);
   vec2 id=floor(g),f=fract(g);
   if(ribbon){id.y=floor(vW.y/4.);f.y=clamp((vB.y+.9)/1.8,0.,1.);}
   float pane=ribbon?band(f.x,.05,.95)*band(f.y,.07,.93):band(f.x,.16,.84)*band(f.y,.24,.8);
   float r=h21(id+vSeed*91.),r2=h21(id*1.7+vSeed*33.+5.);
   bool bright=ribbon&&raw.r>.6;
   float lit=ribbon?(bright?step(.14,r):step(.93,r)):step(1.-mix(.1,.34,uNight),r);
   vec3 tone=r2<.68?vec3(1.,.72,.34):r2<.85?vec3(1.,.27,.6):vec3(.24,.84,1.);
   vec3 glass=ribbon&&!bright?raw:mix(raw,vec3(.02,.016,.06),.75);
   diffuseColor.rgb=mix(ribbon?raw*(bright?.35:.7):k,glass,pane);
   bRough=mix(.6,.1,pane);
   bGlow=tone*pane*lit*(.6+.4*smoothstep(1.,0.,f.y))*(ribbon?mix(.62,.95,uNight):mix(.3,.85,uNight));
  }else if(wall){
   diffuseColor.rgb=k*(1.-.22*mid*(1.-band(fract(v/4.),.018,.982)));
  }else{
   bool rust=raw.r>.6&&raw.g>.1&&raw.g<.25&&raw.b<.03;
   float lamp=step(.8,lo)*step(vS.y,6.)*step(vS.x,3.);
   diffuseColor.rgb=k;bRough=.45;
   if(uNight>.5&&sat>.72&&hi>.32&&!rust){
    // Bright tube around a softer lit face.
    vec2 size=an.y>.5?vS.xz*.5:vec2(an.x>.5?vS.z:vS.x,vS.y)*.5;
    vec2 c=an.y>.5?vB.xz:vec2(u,vB.y);
    float edge=min(size.x-abs(c.x),size.y-abs(c.y));
    float tube=1.-smoothstep(.1,.26+px,edge);
    diffuseColor.rgb=raw*.35;
    bGlow=raw*(.62*(.82+.18*sin(face.x*.55+uTime*2.2+vSeed*6.))+1.7*tube);
   }
   bGlow+=raw*lamp*3.2*uNight;
  }
  // Soft contact darkening where anything meets the ground.
  if(an.y<.5)diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,1.2,v));`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=bRough;')
 .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=bGlow;')
}

// ---------- Sky ----------
// Drawn per pixel, so the sun stays crisp and no large sky image is stored.
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false,
 uniforms:{uTop:{value:new T.Color()},uHorizon:{value:new T.Color()},uLow:{value:new T.Color()},
  uSun:{value:V(0,0,-1)},uMode:{value:0},uReflect:{value:0},uSpan:{value:.4}},
 vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 // uMode is 0 by day, 1 at sunset and 2 at night.
 fragmentShader:`varying vec3 vDir;uniform vec3 uTop,uHorizon,uLow,uSun;uniform float uMode,uReflect,uSpan;
 float hash(float n){return fract(abs(sin(n)*4375.85));}
 void main(){
  vec3 d=normalize(vDir);float y=d.y,az=atan(d.z,d.x),el=asin(clamp(y,-1.,1.));
  bool night=uMode>1.5,big=uMode>.5&&!night;
  vec3 c=mix(uHorizon,uTop,smoothstep(.02,uSpan,y));
  c=mix(c,uLow,exp(-max(0.,y)*9.)*(night?.32:.42));
  if(night){
   vec2 g=vec2(az,el)*70.,id=floor(g),f=fract(g)-.5;
   float r=hash(id.x*7.13+id.y*91.7);
   if(y>.05&&uReflect<.5)c+=vec3(.9,.85,1.)*step(.985,r)*(.35+45.*(r-.985))*(1.-smoothstep(.06,.2,length(f)));
   if(uReflect>.5&&y>-.03){
    // Neon signs along the street, seen only in glossy surfaces.
    float cell=(az+3.14159)*9.,s=hash(floor(cell)*91.7);
    if(y<.12+s*.28&&fract(cell)>.12){
     float t=floor(s*977.);t=mod(t,4.);
     vec3 hue=t<1.?vec3(2.6,.25,.95):t<2.?vec3(.2,1.8,2.6):t<3.?vec3(2.5,1.3,.25):vec3(1.2,.35,2.6);
     c=hue*(mod(floor(y*30.),3.)>.5?.55:.06);
    }
   }
  }else{
   // Long flat cloud bars, as in the Classic sky.
   float row=floor(el*34.),n=hash(row*12.9898),f=fract(el*34.),along=fract((az/6.28319+.5)*3.+n*7.);
   if(y>.12&&y<.6&&n>.42)c=mix(c,vec3(1.),.2*smoothstep(.36,.4,f)*(1.-smoothstep(.54,.58,f))*(1.-smoothstep(.12+n*.12,.13+n*.12,along)));
   float front=dot(d,uSun),radius=big?.185:.06;
   if(front>0.){
    vec3 right=normalize(cross(vec3(0.,1.,0.),uSun)),over=cross(uSun,right);
    vec2 p=vec2(dot(d,right),dot(d,over))/front;float r=length(p),w=max(fwidth(r),1e-4);
    c+=vec3(.9,.42,.38)*exp(-max(0.,r-radius)*(big?7.:9.))*.24;
    float h=(p.y/radius+1.)*.5,on=1.-smoothstep(radius-w,radius+w,r);
    if(big){
     // Stripes widen toward the bottom of the sun.
     float q=(.6-h)*11.5,wide=.12+(.6-h)*.72,e=w*11.5/radius*.5;
     if(h<.6)on*=smoothstep(wide-e,wide+e,fract(q))*(1.-smoothstep(1.-e,1.,fract(q)));
    }
    vec3 hot=big?vec3(1.25,mix(.13,.98,smoothstep(.05,.95,h)),mix(.52,.3,smoothstep(0.,.8,h))):vec3(1.3,1.24,1.);
    c=mix(c,hot*(1.+1.4*uReflect),on);
   }
  }
  if(y<0.)c=mix(c,uLow*.3+uHorizon*.12,smoothstep(0.,.15,-y));
  gl_FragColor=vec4(c,1.);
 }`})
const dome=new T.Mesh(new T.SphereGeometry(10,32,24),skyMat)
dome.frustumCulled=false;dome.renderOrder=-1
function neonSky(i){
 const u=skyMat.uniforms
 u.uTop.value.set(skyTop[i]);u.uHorizon.value.set(skyHorizon[i]);u.uLow.value.set(skyLow[i])
 u.uSpan.value=isNight(i)?.5:i===0?.4:.32
 u.uMode.value=isNight(i)?2:isSunset(i)?1:0
 u.uSun.value.set(.3,isSunset(i)?.25:.55,-.95).normalize()
 const maker=new T.PMREMGenerator(renderer),stage=new T.Scene()
 u.uReflect.value=1
 dome.position.set(0,0,0);stage.add(dome)
 const target=maker.fromScene(stage)
 u.uReflect.value=0
 maker.dispose()
 return target
}
function placeSky(camera){
 dome.position.copy(camera.position)
 if(isNight(race.id%6))return
 // As in Classic, the sun always hangs over the road ahead. It drifts across
 // the view with each turn instead of leaving the screen.
 const m=camera.matrixWorld.elements,heading=Math.atan2(-m[8],m[10])
 const half=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)
 const angle=heading+half*.55*Math.sin(.3-heading),h=isSunset(race.id%6)?.25:.55
 skyMat.uniforms.uSun.value.set(Math.sin(angle),h,-Math.cos(angle)).normalize()
}

// ---------- Scene ----------
const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight()
// A soft pink light from behind the camera keeps the car's rear bright.
const fill=new T.DirectionalLight(0xff9fd0)
// One beam per lamp, turned out slightly so the pair reads as two on the road.
const headlights=[-1,1].map(side=>{
 const beam=new T.SpotLight(0xffeed8,1150,95,.17,.75,1.6)
 beam.side=side
 beam.castShadow=true;beam.shadow.mapSize.set(512,512)
 beam.shadow.camera.near=.5;beam.shadow.bias=-.001
 return beam
})
const shadowSize=2048,shadowSpan=96
sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize)
Object.assign(sun.shadow.camera,{left:-shadowSpan/2,right:shadowSpan/2,top:shadowSpan/2,bottom:-shadowSpan/2,near:1,far:260})
sun.shadow.bias=-.0004;sun.shadow.normalBias=.05
let look,reflections
const signMats=new Map()
let neonRamp
function neonSign(o){
 if(o.name==='Launch ramps')return neonRamp??=new T.MeshStandardMaterial({map:o.material.map,roughness:.55,side:T.DoubleSide})
 if(!signMats.has(o.material)){
  const m=o.material.clone()
  m.color.setScalar(1.06)
  signMats.set(o.material,m)
 }
 return signMats.get(o.material)
}
function neonCourse(){
 const i=race.id%6
 look=neonLook(i)
 uStep.value=roadLength/N
 scene.remove(...scene.children.filter(o=>o.isLight))
 for(const o of [...scene.children]){
  if(!o.isMesh)continue
  if(o.isInstancedMesh){o.material=boxMat;o.castShadow=o.receiveShadow=true}
  else if(o.material.map){
   o.material=neonSign(o)
   if(o.name==='Launch ramps'){o.geometry.computeVertexNormals();o.castShadow=o.receiveShadow=true}
  }else{roadCoordinates(o.geometry);o.material=roadMat;o.receiveShadow=true}
 }
 scene.background=null
 scene.fog.density=look.fog
 reflections?.dispose()
 reflections=neonSky(i)
 scene.environment=reflections.texture
 scene.add(dome)
 sun.color.set(look.color);sun.intensity=look.power
 sun.shadow.radius=isNight(i)?6:2.2
 sun.offset=V(...look.sun).normalize().multiplyScalar(130)
 ambient.color.set(look.hemi[0]);ambient.groundColor.set(look.hemi[1]);ambient.intensity=look.hemi[2]
 fill.intensity=look.fill
 scene.add(sun,sun.target,ambient,fill,fill.target)
 if(isNight(i))for(const beam of headlights)scene.add(beam,beam.target)
 roadMat.envMapIntensity=boxMat.envMapIntensity=look.env
 if(neonRamp)neonRamp.envMapIntensity=look.env
}
function neonMovers(){
 movers.traverse(o=>{
  if(o.isInstancedMesh&&o.material===mat('#ffffff')){o.material=boxMat;o.castShadow=o.receiveShadow=true}
 })
 // Cast shadows do most of the work. Keep a lighter contact shadow below.
 for(const v of vehicles){v.shadow.material.opacity=.5;v.shadow.scale.multiplyScalar(.93)}
}

// ---------- Drawing ----------
const passScene=new T.Scene(),passCam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2))
quad.frustumCulled=false;passScene.add(quad)
const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
 uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,v])=>[k,{value:v}])),
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;\n'+fragmentShader})
// Soft shading in corners, estimated from the depth of nearby pixels.
const aoPass=pass(`uniform sampler2D tDepth;uniform mat4 uInv;uniform vec2 uSize;uniform mat4 uProj;
vec3 vp(vec2 uv){float z=texture2D(tDepth,uv).x;vec4 p=uInv*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
void main(){
 vec3 p=vp(vUv);if(p.z<-140.){gl_FragColor=vec4(1.,0.,0.,1.);return;}
 vec2 px=1./uSize;
 vec3 r=vp(vUv+vec2(px.x,0.))-p,l=p-vp(vUv-vec2(px.x,0.)),t=vp(vUv+vec2(0.,px.y))-p,b=p-vp(vUv-vec2(0.,px.y));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
 float radius=1.1,scale=clamp(radius*uProj[1][1]*.5/-p.z,.004,.16);
 float spin=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,occ=0.;
 for(int i=0;i<14;i++){
  float k=(float(i)+.5)/14.,a=spin+float(i)*2.39996;
  vec3 d=vp(vUv+vec2(cos(a)*uSize.y/uSize.x,sin(a))*scale*k)-p;
  float q=length(d)+1e-4;
  occ+=max(0.,dot(n,d)/q-.09)*smoothstep(radius*2.,radius*.4,q);
 }
 gl_FragColor=vec4(clamp(1.-occ/14.*2.3,0.,1.),-p.z/140.,0.,1.);
}`,{tDepth:null,uInv:new T.Matrix4(),uProj:new T.Matrix4(),uSize:new T.Vector2()})
const downPass=pass(`uniform sampler2D tMap;uniform vec2 uPx;uniform float uFirst;
void main(){vec3 s=vec3(0.);float w=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=texture2D(tMap,vUv+vec2(x,y)*uPx).rgb;
  if(uFirst>.5){c=min(c,vec3(14.));float l=dot(c,vec3(.2126,.7152,.0722));c*=smoothstep(.75,2.,l);}
  float k=float((2-abs(x))*(2-abs(y)));s+=c*k;w+=k;}
 gl_FragColor=vec4(s/w,1.);}`,{tMap:null,uPx:new T.Vector2(),uFirst:0})
const upPass=pass(`uniform sampler2D tMap,tAdd;uniform vec2 uPx;
void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture2D(tMap,vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));
 gl_FragColor=vec4(s/16.+texture2D(tAdd,vUv).rgb,1.);}`,{tMap:null,tAdd:null,uPx:new T.Vector2()})
const finalPass=pass(`uniform sampler2D tMap,tAO,tBloom;uniform vec2 uAO;uniform float uShade,uBloom,uBlur;
float ao(vec2 uv){float c=texture2D(tAO,uv).y,s=0.,w=0.;
 for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 a=texture2D(tAO,uv+(vec2(x,y)-.5)*uAO).xy;float k=exp(-abs(a.y-c)*300.)+1e-4;s+=a.x*k;w+=k;}
 return s/w;}
void main(){
 // Speed blur grows toward the edges and leaves the car sharp.
 vec2 d=vUv-vec2(.5,.56);
 vec2 stepv=d*smoothstep(.2,.75,length(d*vec2(1.,.8)))*uBlur;
 float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5;
 vec3 c=vec3(0.);
 for(int i=0;i<7;i++)c+=min(texture2D(tMap,vUv-stepv*((float(i)+j)/7.)).rgb,vec3(30.));
 c/=7.;
 if(uShade>.5)c*=mix(vec3(.42,.27,.62),vec3(1.),mix(ao(vUv),1.,smoothstep(.8,2.,dot(c,vec3(.2126,.7152,.0722)))));
 c+=texture2D(tBloom,vUv).rgb*uBloom;
 // Keep hues pure: linear through the midtones with a soft shoulder.
 c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.1),0.);
 c=mix(c,.72+.28*(1.-exp(-(c-.72)/.28)),step(.72,c));
 c*=mix(vec3(1.),vec3(.66,.5,.86),pow(length((vUv-.5)*vec2(1.,.9))*1.3,3.));
 c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 gl_FragColor=vec4(c+j/255.,1.);}`,{tMap:null,tAO:null,tBloom:null,uAO:new T.Vector2(),uShade:1,uBloom:.1,uBlur:0})
let targets
function dropTargets(){
 if(targets)for(const t of [targets.main,targets.ao,...targets.down,...targets.up]){t.depthTexture?.dispose();t.dispose()}
 targets=null
}
function makeTargets(w,h){
 if(targets?.w===w&&targets.h===h)return targets
 dropTargets()
 const plain={type:T.HalfFloatType,depthBuffer:false},levels=[1,2,3,4,5,6]
 const small=i=>new T.WebGLRenderTarget(Math.max(2,w>>i),Math.max(2,h>>i),plain)
 const main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})
 return targets={w,h,main,ao:small(1),down:levels.map(small),up:levels.slice(0,-1).map(small)}
}
function runPass(material,target){
 quad.material=material
 renderer.setRenderTarget(target)
 renderer.render(passScene,passCam)
}
const bufferSize=new T.Vector2()
function drawNeon(){
 const car=vehicles[0]
 uTime.value=race.t+(finishShot?.t||0)
 // The garage viewer lights the same car material differently.
 uNight.value=isNight(race.id%6)?1:0
 carMat.envMapIntensity=look.env*2.3
 cam.updateMatrixWorld()
 placeSky(cam)
 const ahead=V(0,0,-26).applyQuaternion(car.quaternion).setY(0).add(car.position)
 // Snap the shadow frustum to texels so edges don't shimmer at speed.
 const texel=shadowSpan/shadowSize
 ahead.set(Math.round(ahead.x/texel)*texel,Math.round(ahead.y),Math.round(ahead.z/texel)*texel)
 sun.target.position.copy(ahead);sun.position.copy(ahead).add(sun.offset)
 car.updateMatrixWorld()
 fill.position.copy(car.localToWorld(V(0,5,9)));fill.target.position.copy(car.position)
 for(const beam of headlights){
  beam.position.copy(car.localToWorld(V(beam.side*.74,.72,-2.35)))
  beam.target.position.copy(car.localToWorld(V(beam.side*3.1,-.55,-24)))
  beam.visible=car.visible
 }
 renderer.getDrawingBufferSize(bufferSize)
 const t=makeTargets(bufferSize.x,bufferSize.y)
 renderer.setRenderTarget(t.main)
 renderer.render(scene,cam)
 const shade=quality.scale>.65
 if(shade){
  const u=aoPass.uniforms
  u.tDepth.value=t.main.depthTexture;u.uInv.value.copy(cam.projectionMatrixInverse)
  u.uProj.value.copy(cam.projectionMatrix);u.uSize.value.set(t.ao.width,t.ao.height)
  runPass(aoPass,t.ao)
 }
 let from=t.main
 t.down.forEach((d,i)=>{
  const u=downPass.uniforms
  u.tMap.value=from.texture;u.uPx.value.set(1/from.width,1/from.height);u.uFirst.value=i?0:1
  runPass(downPass,d);from=d
 })
 for(let i=t.up.length-1;i>=0;i--){
  const u=upPass.uniforms
  u.tMap.value=from.texture;u.uPx.value.set(1/from.width,1/from.height);u.tAdd.value=t.down[i].texture
  runPass(upPass,t.up[i]);from=t.up[i]
 }
 const f=finalPass.uniforms
 f.tMap.value=t.main.texture;f.tAO.value=t.ao.texture;f.uAO.value.set(1/t.ao.width,1/t.ao.height)
 f.tBloom.value=t.up[0].texture;f.uBloom.value=look.bloom;f.uShade.value=shade?1:0
 f.uBlur.value=state==='race'?race.v/194*.03:0
 runPass(finalPass,null)
}
function drawScene(){
 if(neon)drawNeon()
 else renderer.render(scene,cam)
}

// ---------- Speed ----------
// Trade resolution for frame rate. If two steps don't help, the limit lies
// elsewhere (such as Low Power Mode's 30 fps), so go back to full quality.
const quality={scale:1,frames:0,total:0,slow:0,misses:0,settled:false}
function neonPixels(){
 const area=innerWidth*innerHeight
 return Math.min(devicePixelRatio||1,2,Math.sqrt(1.6e6/area))*quality.scale
}
function watchSpeed(ms){
 const q=quality
 if(!neon||q.settled||ms>250)return
 q.frames++;q.total+=ms
 if(q.frames<45)return
 const mean=q.total/q.frames
 q.frames=q.total=0
 if(q.slow)q.misses=mean>q.slow*.92?q.misses+1:0
 if(q.misses===2){q.scale=1;q.settled=true;resizeView();return}
 q.slow=0
 if(mean<22)return
 if(q.scale<.5){q.settled=true;return}
 q.slow=mean;q.scale*=.8
 resizeView()
}
