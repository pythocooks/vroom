// Afterglow uses a sky and road shared by Classic and Neon. The grid is
// measured in course meters so it bends, climbs and reverses with the route.
function buildGrid(box,strip){
 const step=roadLength/N
 for(let j=0;j<N;j++){
  const a=path[j],b=path[(j+1)%N],n=canonical(j)
  strip(a,b,-56,56,0,'#27143d')
  for(const side of [-1,1]){
   box(a,16*side,.35,.46,.7,step*1.28,'#27103a',a.slope)
   box(a,16*side,.73,.47,.085,step*1.28,'#ff29a8',a.slope)
   const turn=wrap(path[(j+10)%N].ang-a.ang)
   if(n%5===0&&side*turn<-.15)streetFixture(j,side,false,true)
   if(n%10===0)box(a,16*side,1.16,.34,1.68,.32,'#55edff')
  }
  if(!j){
   roadside[j].push({edge:13.5,depth:.5})
   for(const side of [-1,1])box(a,14*side,5,1,10,1,'#201830')
   for(let x=-14;x<14;x++)for(let y=0;y<2;y++)box(a,x,9.5+y,1,1,1,(x+y)%2?F:D)
  }
 }
}

const sunsetSky=new T.ShaderMaterial({
 depthWrite:false,depthTest:false,
 vertexShader:`
 varying vec3 ray;varying float aspect;
 void main(){
  aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
  ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
  gl_Position=vec4(position.xy,1.,1.);
 }`,
 fragmentShader:`
 varying vec3 ray;varying float aspect;
 float noise21(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 void main(){
  vec3 d=normalize(ray*mat3(viewMatrix));
  float h=d.y;
  vec2 sky=vec2(atan(d.x,-d.z),asin(h));
  // The sun stays over the vanishing point as the camera rounds a bend.
  float radius=mix(.143,.177,smoothstep(.45,1.,aspect));
  vec2 p=vec2(ray.x/length(ray),h-.146)/radius;
  float r=length(p);
  vec3 c=mix(vec3(.32,.012,.4),vec3(.017,.007,.115),smoothstep(.01,.32,h));
  c+=vec3(.63,.03,.22)*exp(-abs(h)*18.);
  c+=vec3(.12,.03,.33)*exp(-abs(sin(sky.x*4.+sin(h*8.))+.4)*3.)*.28;
  vec2 stars=sky*57.,cell=floor(stars);
  vec2 f=abs(fract(stars)-.18-.64*vec2(noise21(cell),noise21(cell+4.2)));
  float b=noise21(cell-17.);
  float spark=exp(-length(f)*28.)*step(.73,b);
  if(b>.96)spark+=exp(-min(f.x,f.y)*78.-max(f.x,f.y)*7.);
  c+=vec3(.86,.84,1.)*spark*2.8;
  c+=vec3(.85,.23,.08)*exp(-max(0.,r-1.)*4.2)+vec3(.34,.025,.17)*exp(-r*.88);
  float y=.5+.5*p.y;
  float band=(.64-y)*10.;
  float stripe=y>.64?1.:smoothstep(.09,.12,fract(band))*(1.-smoothstep(.81-.088*band,.85-.088*band,fract(band)));
  vec3 sun=mix(vec3(1.8,.04,.71),vec3(2.,1.12,.64),smoothstep(.04,.52,y));
  sun=mix(sun,vec3(1.85,1.44,.058),smoothstep(.49,.89,y));
  c=mix(c,sun,stripe*(1.-smoothstep(.992,1.004,r)));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
})

const sunsetRoad=new T.ShaderMaterial({
 uniforms:{tail:{value:new T.Vector3()}},
 side:T.DoubleSide,
 vertexShader:`
 attribute vec2 lane;
 varying vec2 vLane;
 varying vec3 eye;
 void main(){
  vec4 v=modelViewMatrix*vec4(position,1.);
  vLane=lane;eye=v.xyz;
  gl_Position=projectionMatrix*v;
 }`,
 fragmentShader:`
 varying vec2 vLane;
 varying vec3 eye;
 uniform vec3 tail;
 float line(float x,float width){
  float edge=clamp(fwidth(x)*.52,.002,.42);
  return 1.-smoothstep(width-edge,width+edge,abs(x));
 }
 void main(){
  float x=abs(vLane.x),z=vLane.y,dist=length(eye);
  float ripple=.92+.08*sin(z*23.+sin(x*11.));
  vec2 q=abs(fract(vLane/4.+.5)-.5)*4.;
  float grid=max(line(q.x,.023),line(q.y,.027))*(1.-smoothstep(34.,146.,dist));
  vec3 c=vec3(.019,.008,.046);
  float hot=exp(-abs(eye.x)*6./dist);
  c+=vec3(.73,.09,.27)*hot*smoothstep(4.,64.,dist)*ripple;
  c+=vec3(.14,.01,.14)*exp(-abs(x-12.)*.5);
  c+=grid*(x>12.?vec3(1.4,.21,.89):vec3(.17,.061,.21));
  // Short red reflections under the two rear lamp clusters.
  float behind=tail.y-z;
  float dx=abs(vLane.x-tail.x)-.73;
  c+=vec3(1.,.012,.048)*tail.z*exp(-dx*dx*5.-abs(behind-2.1)*.64)*ripple;
  float edge=abs(x-12.3);
  c+=vec3(2.6,1.19,.055)*(line(edge,.137)+.3*exp(-edge*2.9));
  c+=vec3(.02,.63,1.1)*line(x-14.,.063);
  c+=vec3(.26,.1,.33)*line(x-4.25,.047)*(1.-step(.4,fract(z/10.)));
  if(z<2.&&x<13.)c=vec3(mix(.02,1.,mod(floor(vLane.x)+floor(z),2.)));
  c=mix(c,vec3(.68,.034,.55),smoothstep(94.,325.,dist));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
})

// Draw feathered fronds once. Instanced silhouettes give each palm real
// depth and parallax, without rendering hundreds of individual leaflets.
function palmMask(){
 const canvas=document.createElement('canvas')
 canvas.width=384;canvas.height=512
 const ctx=canvas.getContext('2d')
 ctx.translate(190,125)
 ctx.fillStyle='#100922';ctx.strokeStyle='#100922'
 const trunk=new Path2D('M-5 0 Q-33 165 -15 390 L11 390 Q-21 165 6 0Z')
 ctx.fill(trunk)
 for(const side of [-1,1]){
  for(let k=0;k<6;k++){
   const reach=side*[45,110,157,181,138,81][k]
   const end=[-100,-63,-5,51,92,111][k]+11*side
   const lift=[105,124,103,60,24,-4][k]
   const x=t=>reach*t
   const y=t=>end*t*t-2*lift*t*(1-t)
   ctx.beginPath();ctx.moveTo(0,0)
   ctx.quadraticCurveTo(reach*.5,-lift,reach,end)
   ctx.lineWidth=2;ctx.stroke()
   for(let j=0;j<21;j++){
    const t=j/21,h=Math.sin(Math.PI*(t+.08)*.91)
    const size=(23+5*Math.sin(34*t+side))*h
    for(const sign of [-1,1]){
     const tip=x(t)+side*(14+10*h),bottom=y(t)+size*(sign===1?1.57:-.48)+.11*end
     ctx.beginPath();ctx.moveTo(x(t),y(t))
     ctx.quadraticCurveTo(tip-side*5,bottom-11,tip,bottom)
     ctx.lineTo(x(t+.044),y(t+.044));ctx.fill()
    }
   }
  }
 }
 const mask=new T.CanvasTexture(canvas)
 mask.colorSpace=T.SRGBColorSpace
 return mask
}
const palmInk=new T.MeshBasicMaterial({map:palmMask(),alphaTest:.4,side:T.DoubleSide})
const ridgeInk=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const violetTube=new T.MeshBasicMaterial({color:new T.Color(.96,.021,2.4)})
const cyanTube=new T.MeshBasicMaterial({color:new T.Color(.03,1.65,2.5)})

function afterglowScene(geo){
 scene.remove(dome)
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),sunsetSky)
 sky.frustumCulled=false;sky.renderOrder=-2;scene.add(sky)
 const road=scene.children.find(o=>o.geometry===geo)
 const lanes=[]
 for(let j=0;j<N;j++){
  const z=j*roadLength/N,next=(j+1)*roadLength/N
  lanes.push(-56,z,56,z,56,next,-56,z,56,next,-56,next)
 }
 geo.setAttribute('lane',new T.Float32BufferAttribute(lanes,2))
 road.material=sunsetRoad
 road.onBeforeRender=()=>{
  const d=race.d%roadLength,active=state!=='finish'&&!race.wreck&&!(race.jump>.1)
  sunsetRoad.uniforms.tail.value.set(race.x,d,active?(vehicles[0].lit?.85:.32):0)
 }
 scene.fog.color.set('#b528a3');scene.fog.density=.0066
 if(neon){
  look.bloom=.26
  ambient.color.set('#c48bff')
  sun.color.set('#ff59ac')
 }
 const palms=[],peaks=[],colors=[],arches=[[],[]],o=new T.Object3D()
 function face(a,b,c,tint){
  peaks.push(...a.toArray(),...b.toArray(),...c.toArray())
  const color=new T.Color(tint)
  for(let k=0;k<3;k++)colors.push(color.r,color.g,color.b)
 }
 for(let j=0;j<N;j++){
  const q=path[j],n=canonical(j)
  const tunnel=n>=228&&n<=272||n>=498&&n<=547
  if(tunnel&&n%3===0){
   for(const s of [-1,1]){
    o.position.copy(pos(q,s*8.3,9.45))
    o.scale.set(.35,25,.46)
    o.rotation.set(0,-q.ang,s*.735,'YXZ')
    o.updateMatrix()
    arches[n%2].push(o.matrix.clone())
   }
  }
  for(const s of [-1,1]){
   if(!tunnel&&n%5===0){
    const h=17+rnd()*10
    o.position.copy(pos(q,s*(19+rnd()*4),h*.5-.18))
    o.rotation.set(0,-q.ang+s*.32,0)
    o.scale.set(h*.75*(rnd()<.5?1:-1),h,1)
    o.updateMatrix();palms.push(o.matrix.clone())
   }
   if(n%4===0){
    const a=pos(q,s*23,-1),b=pos(path[(j+4)%N],s*23,-1)
    const top=pos(q,s*(36+rnd()*9),4+rnd()*(tunnel?42:17))
    const rear=pos(path[(j+4)%N],s*51,3+rnd()*16)
    face(a,b,top,n%8?'#39175e':'#251049')
    face(top,b,rear,n%8?'#692598':'#441268')
    face(top,a,pos(q,s*50,-1),'#7a2279')
   }
  }
 }
 for(const [index,matrices] of arches.entries()){
  const tubes=new T.InstancedMesh(cube,index?violetTube:cyanTube,matrices.length)
  matrices.forEach((m,j)=>tubes.setMatrixAt(j,m))
  scene.add(tubes)
 }
 const trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),palmInk,palms.length)
 palms.forEach((m,j)=>trees.setMatrixAt(j,m))
 const hills=new T.BufferGeometry()
 hills.setAttribute('position',new T.Float32BufferAttribute(peaks,3))
 hills.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 scene.add(trees,new T.Mesh(hills,ridgeInk))
}
