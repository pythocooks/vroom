// The garage viewer borrows the race renderer. Only the selected car is live.
function showStats(node,index,inspect){
 const item=(name,value)=>element('span','metric',element('small','',name),element('strong','',value))
 node.replaceChildren(
  item('Top speed',speeds[index]+' mph'),
  item('Accel',6+index%2+(index>>1)),
  item('Grip',handling[index].rating)
 )
 if(inspect)node.append(inspect)
}
function policeButton(refresh){
 const b=option('Police',police,()=>{police=!police;refresh()},'policeSwitch')
 b.title='Switch your car to police colors and flashing roof lights'
 return b
}
function paintOptions(select){
 const swatches=element('div','swatches')
 colors.forEach((color,i)=>{
  const b=option('',!police&&i===paint,()=>{police=false;select(i)},'paint')
  b.style.setProperty('--paint',color)
  b.setAttribute('aria-label',paints[i]+' paint')
  swatches.append(b)
 })
 return swatches
}
function showroom(){
 const original=[car,paint,police]
 const stage=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2,-2,.1,60)
 lights(stage)
 const studio=neon&&neonSky(0)
 if(studio){
  stage.environment=studio.texture
  carMat.envMapIntensity=.4;uNight.value=0
 }
 const backdrop=document.createElement('canvas')
 backdrop.width=512;backdrop.height=256
 const bg=backdrop.getContext('2d')
 const gradient=bg.createRadialGradient(256,132,0,256,160,308)
 gradient.addColorStop(0,'#6c5e9c')
 gradient.addColorStop(.52,'#333055')
 gradient.addColorStop(1,'#131329')
 bg.fillStyle=gradient;bg.fillRect(0,0,512,256)
 stage.background=new T.CanvasTexture(backdrop)
 stage.background.colorSpace=T.SRGBColorSpace
 const pad=new T.Group()
 stage.add(pad)
 for(const [inner,outer,color,y] of [[0,3.4,'#282744',-.02],[3.36,3.4,'#a39ec0',-.016],[3.18,3.2,'#746c98',-.012]]){
  const ring=new T.Mesh(new T.RingGeometry(inner,outer,80),new T.MeshBasicMaterial({color}))
  ring.rotation.x=-Math.PI/2;ring.position.y=y;pad.add(ring)
 }
 let model,angle=.92,hold=null,frame,previous=0,spin=!matchMedia('(prefers-reduced-motion: reduce)').matches
 function leave(keep){
  if(!keep)[car,paint,police]=original
  cancelAnimationFrame(frame)
  stage.background.dispose()
  if(studio)studio.dispose()
  for(const o of pad.children)o.material.dispose()
  release(stage)
  document.body.insertBefore(view,c)
  garage()
 }
 const panelBox=panel('3D view',()=>leave(false),'showroom','')
 const area=element('div','turntable')
 const hint=element('span','rotateHint','Drag to rotate')
 const spec=element('div','spec')
 const stats=element('div','stats')
 const swatches=paintOptions(i=>{paint=i;loadCar()})
 const toggle=policeButton(loadCar)
 function change(direction){car=(car+direction+cars.length)%cars.length;loadCar()}
 const prev=button('‹',()=>change(-1),'previous'),next=button('›',()=>change(1),'next')
 prev.setAttribute('aria-label','Previous car');next.setAttribute('aria-label','Next car')
 const choose=primary('Use car »',()=>leave(true))
 const index=note('')
 panelBox.querySelector('.bar').append(index)
 area.append(view,hint)
 view.style.display='block'
 panelBox.append(area,element('div','pager',prev,spec,next),stats,swatches,row(toggle,choose))
 function loadCar(){
  if(model){release(model);stage.remove(model)}
  model=vehicle(car,colors[paint],police);dents(model,0)
  model.shadow.position.y=.015
  stage.add(model)
  index.textContent='Car '+(car+1)+' / 8'
  spec.replaceChildren(element('strong','',cars[car]),element('small','',classes[car>>1]+' · '+designs[car].body))
  showStats(stats,car)
  toggle.setAttribute('aria-pressed',String(police))
  Array.from(swatches.children).forEach((b,i)=>b.setAttribute('aria-pressed',!police&&i===paint))
  render()
 }
 function render(){
  const width=area.clientWidth,height=area.clientHeight
  if(!width||!height)return
  const scale=Math.min(Math.max(1.55,devicePixelRatio||1),2,1300/width)
  const pixels=Math.round(width*scale),rows=Math.round(height*scale)
  if(view.width!==pixels||view.height!==rows)renderer.setSize(pixels,rows,false)
  const ratio=width/height,span=Math.max(3.32,ratio*2.02)
  camera.left=-span;camera.right=span
  camera.top=span/ratio;camera.bottom=-camera.top
  camera.position.set(10*Math.sin(angle),4.45,10*Math.cos(angle))
  camera.lookAt(0,car===1?.85:.695,0)
  camera.updateProjectionMatrix()
  flashLightbar(model,performance.now()/1000)
  renderer.render(stage,camera)
 }
 function tick(now){
  if(now-previous>=32){
   if(spin)angle+=Math.min(now-previous,64)*.00037
   if(spin||police||area.clientWidth!==area.lastWidth||area.clientHeight!==area.lastHeight)render()
   area.lastWidth=area.clientWidth;area.lastHeight=area.clientHeight
   previous=now
  }
  frame=requestAnimationFrame(tick)
 }
 area.onpointerdown=e=>{
  if(hold)return
  spin=false
  area.setPointerCapture(e.pointerId)
  hold={id:e.pointerId,x:e.clientX,start:angle}
 }
 area.onpointermove=e=>{
  if(hold?.id!==e.pointerId)return
  angle=hold.start-(e.clientX-hold.x)*Math.PI*1.65/area.clientWidth
  render()
 }
 area.onlostpointercapture=e=>{if(e.pointerId===hold?.id)hold=null}
 loadCar();focusButton(choose)
 frame=requestAnimationFrame(tick)
}
