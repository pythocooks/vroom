const ui=document.getElementById('ui')
const names=['Brooklyn Bridge','Central Park','Times Square','Hudson Run','Midtown Night','Coney Island']
const variants=['Standard','Mirror','Reverse','Mirror + Rev']
const cars=['Comet','Pico','Falcon','Viper GT','Specter','Blaze','Cyclone','Apex X']
const classes=['Beginner','Intermediate','Expert','Extreme']
const speeds=[128,134,145,151,164,171,182,194]
// Ordered as in the garage. Higher grip means faster lateral recovery.
const handling=[
 {rating:10,grip:44,assist:.82,center:12,turn:1.66,limit:.235,slip:0},
 {rating:9, grip:38,assist:.78,center:11,turn:1.68,limit:.24, slip:0},
 {rating:8, grip:23,assist:.63,center:9, turn:1.72,limit:.245,slip:.025},
 {rating:7, grip:20,assist:.59,center:8.7,turn:1.74,limit:.25,slip:.035},
 {rating:6, grip:15,assist:.48,center:8,turn:1.79,limit:.255,slip:.075},
 {rating:5, grip:12,assist:.44,center:7.4,turn:1.84,limit:.26,slip:.095},
 {rating:4, grip:8.3,assist:.35,center:6.2,turn:1.98,limit:.27,slip:.18},
 {rating:3, grip:7,assist:.32,center:6,turn:2.04,limit:.28,slip:.22}
]
const colors=['#ff293f','#ffac14','#26dce9','#9363ff','#e6eef6','#8bec36']
const paints=['Red','Orange','Cyan','Violet','Pearl','Lime']
const laps=3,score=[10,7,5,3,2,1]
const touchDevice=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches
let selectedRoute=0,car=0,paint=0,manual=false,circuit=false,legacy=0
let autoGas=localStorage.nycAutoGas==null ? touchDevice : localStorage.nycAutoGas==='on'
let state,race,keys={},backAction,garageBack
const trackName=route=>names[route%6]
const variantName=route=>variants[Math.floor(route/6)]
const routeLabel=route=>trackName(route)+' · '+variantName(route)
// Unreadable data or full storage must not take down the menu or the race loop.
function read(key,fallback){
 try{return JSON.parse(localStorage[key]||'null')??fallback}catch{return fallback}
}
function write(key,value){
 try{localStorage[key]=value}catch{}
}
const saved=()=>read('nyc3Circuit',null)
const timeKeys=['nyc7lap-','nyc3lap-','nyc']
const times=(route,archive=0)=>read(timeKeys[archive]+route,[])
function time(t){
 const ticks=Math.round(t*100)
 return Math.floor(ticks/6000)+':'+(Math.floor(ticks/100)%60).toString().padStart(2,'0')+'.'+String(ticks%100).padStart(2,'0')
}
function element(tag,cls='',...children){
 const el=document.createElement(tag)
 el.className=cls
 el.append(...children)
 return el
}
function button(text,fn,cls=''){
 const el=element('button',cls,text)
 el.type='button'
 el.addEventListener('click',fn)
 return el
}
function option(label,selected,fn,cls=''){
 const b=button(label,fn,cls)
 b.setAttribute('aria-pressed',String(selected))
 return b
}
const row=(...items)=>element('div','row',...items)
const actions=(...items)=>element('div','actions',...items)
const primary=(label,fn)=>button(label,fn,'primary')
const back=(fn)=>button('‹ Back',fn,'back')
const text=t=>element('p','',t)
const note=t=>element('div','eyebrow',t)
function setScreen(type,goBack){
 clearTouches()
 state=type
 ui.className=type
 view.style.display=type==='race'?'block':'none'
 c.hidden=type!=='race'
 backAction=goBack
 ui.replaceChildren()
}
function panel(title,goBack,cls='',subtitle=''){
 setScreen('panel',goBack)
 const bar=element('div','bar',element('h1','',title))
 if(goBack)bar.prepend(back(goBack))
 if(subtitle)bar.append(note(subtitle))
 const box=element('section',cls,bar)
 ui.append(box)
 return box
}
function focusButton(el){
 if(el)el.focus({preventScroll:true})
}
function home(){
 setScreen('home')
 const logo=element('h1','logo',element('span','','NYC'),element('span','','Overdrive'))
 const nav=element('nav','',
   button('Single race',singleRace),
   button(saved()?'Resume circuit':'Circuit',cityCircuit),
   button('Leaderboard',()=>{legacy=0;board()}),
   button('Controls & sound',controls))
 nav.addEventListener('pointermove',e=>{
   if(e.pointerType==='mouse'&&e.target.tagName==='BUTTON')focusButton(e.target)
 })
 ui.append(element('div','front',logo,nav))
 ui.append(element('footer','',element('span','','6 tracks  /  24 routes  /  8 cars'),
   element('span','',touchDevice?'Tap to select':'↑ ↓ Select   ·   Enter Confirm')))
 focusButton(nav.firstChild)
}
function singleRace(){
 circuit=false
 tracks()
}
function cityCircuit(){
 const a=saved()
 function choose(){
   circuit=true
   selectedRoute=0
   garageBack=cityCircuit
   garage()
 }
 const box=panel('City circuit',home)
 if(!a){
   box.append(note('24 races   /   3 laps each'),text('Race all six tracks in four configurations. Beat five rivals on points to win the circuit.'),
     text('Earn 10, 7, 5, 3, 2 or 1 point per race. Progress saves automatically on this browser.'),
     actions(primary('Choose car »',choose)))
 }else{
   box.append(note('Race '+(a.id+1)+' of 24'),text(routeLabel(a.id)),text(cars[a.car]+' · '+a.points+' pts'),
    actions(button('New circuit',()=>{
      const confirm=panel('New circuit',cityCircuit)
      confirm.append(text('Starting the first race will replace your saved circuit.'),actions(button('Cancel',cityCircuit),primary('Choose car',choose)))
    }),primary('Resume »',resume)))
 }
 focusButton(box.querySelector('.primary'))
}
// Selection belongs to the menu. Starting a race copies it into race.id.
function variantsBar(refresh){
 return element('div','variants',...variants.map((label,n)=>
   option(label,Math.floor(selectedRoute/6)===n,()=>{
     selectedRoute=selectedRoute%6+6*n
     refresh()
     focusButton(ui.querySelectorAll('.variants button')[n])
   })))
}
// Preview the actual line and direction of the selected variant.
function routePreview(route){
 const curve=courseCurve(route)
 const line=Array.from({length:180},(_,i)=>curve.getPointAt(i/180))
 const bounds=mapBounds(line)
 const map=element('canvas','mini')
 map.width=map.height=144
 map.setAttribute('aria-hidden','true')
 const ctx=map.getContext('2d')
 ctx.translate(72,72)
 ctx.scale(103/bounds.size,103/bounds.size)
 ctx.translate(-bounds.x,-bounds.z)
 ctx.beginPath()
 for(const p of line)ctx.lineTo(p.x,p.z)
 ctx.closePath()
 ctx.strokeStyle=F;ctx.lineWidth=bounds.size*.056
 ctx.stroke()
 const tip=line[0]
 ctx.translate(tip.x,tip.z)
 ctx.rotate(route>=12?Math.PI:0)
 ctx.scale(bounds.size*.1,bounds.size*.1)
 ctx.beginPath()
 ctx.moveTo(0,-1.55);ctx.lineTo(1.02,1);ctx.lineTo(-1.02,1);ctx.closePath()
 ctx.strokeStyle=D;ctx.lineWidth=.34;ctx.stroke()
 ctx.fillStyle=Y;ctx.fill()
 return map
}
function tracks(){
 const box=panel('Single race',home,'routes','3 laps')
 const grid=element('div','courses')
 names.forEach((name,i)=>{
  const route=6*Math.floor(selectedRoute/6)+i
  const img=element('img')
  img.src='route'+i+'.jpg?v=8'
  img.alt=''
  const tile=button(element('span','preview',img,routePreview(route)),()=>{
    selectedRoute=route
    garageBack=tracks
    garage()
  },'tile')
  tile.dataset.route=route
  tile.append(element('span','caption',name),element('span','theme',districts[i].theme+' · '+districts[i].ramps.length+' ramps'),element('span','number',miles(lapLength(route))+' / lap'))
  const best=times(route)[0]
  if(best)tile.append(element('span','best',time(best[0])))
  grid.append(tile)
 })
 box.append(variantsBar(tracks),grid)
 focusButton(grid.children[selectedRoute%6])
}
function garage(){
 const box=panel('Garage',garageBack,'garage',miles(lapLength(selectedRoute)*laps)+' total')
 const route=element('div','routeLine',element('strong','',trackName(selectedRoute)),element('span','',variantName(selectedRoute)+' · 3 laps'))
 const grid=element('div','cars')
 const stats=element('div','stats')
 const swatches=element('div','swatches')
 const gears=row()
 function show(){
  grid.style.setProperty('--atlas','url(cars'+paint+'.webp)')
  for(const [group,index] of [[grid,car],[swatches,paint],[gears,+manual]]){
   Array.from(group.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  }
  stats.replaceChildren(element('strong','',speeds[car]+' mph'),element('span','','Accel '+(6+car%2+(car>>1))),element('span','','Grip '+handling[car].rating))
 }
 cars.forEach((name,i)=>{
   const art=element('span','model')
   art.style.backgroundPosition=(i%4*100/3)+'% '+(i<4?0:100)+'%'
   const label=element('span','carName',name,element('small','',classes[i>>1]))
   const card=option(art,i===car,()=>{car=i;show()},'car')
   card.append(label)
   grid.append(card)
 })
 colors.forEach((color,i)=>{
  const b=option('',i===paint,()=>{paint=i;show()},'paint')
  b.style.setProperty('--paint',color)
  b.setAttribute('aria-label',paints[i]+' paint')
  swatches.append(b)
 })
 gears.append(option('Automatic',!manual,()=>{manual=false;show()}),option('Manual',manual,()=>{manual=true;show()}))
 const launch=primary('Start race »',()=>start())
 const settings=element('div','settings',stats,swatches,gears,launch)
 box.append(route,element('div','garageBody',grid,settings))
 show()
 focusButton(launch)
}
function soundButtons(){
 return row(...['Music','Effects'].map(k=>{
  const b=button('',()=>{
    write(k,localStorage[k]==='off'?'on':'off')
    label()
  })
  function label(){b.textContent=k+' '+(localStorage[k]==='off'?'off':'on')}
  label()
  return b
 }))
}
function setAutoGas(enabled){
 if(autoGas===enabled)return
 autoGas=enabled
 write('nycAutoGas',enabled?'on':'off')
 ui.querySelectorAll('.autoGas').forEach(showThrottle)
}
function showThrottle(b){
 b.textContent='Auto gas '+(autoGas?'on':'off')
 b.setAttribute('aria-pressed',String(autoGas))
}
function throttleButton(){
 const b=button('',()=>setAutoGas(!autoGas),'autoGas')
 showThrottle(b)
 return b
}
function controls(){
 const box=panel('Controls & sound',home)
 box.append(soundButtons(),throttleButton(),
   text(touchDevice?'Drag left or right on the road to steer. Drag farther for a tighter turn. Lift to straighten, or use the arrows.':'With auto gas on, hold the down arrow to brake.'),
   text(touchDevice?'Hold Brake to slow down. Touch Gas to take over, then hold to accelerate or release to coast. Tap Auto gas to switch it back on.':'↑ Gas   /   ↓ Brake   /   ← → Steer   /   Esc Pause'),
   text(touchDevice?'Manual transmission uses + to shift up and − to shift down.':'Manual transmission uses A to shift up and Z to shift down.'),
   text('Yellow chevrons mark jumps. Avoid rainbow oil slicks and broken pavement. Brake for crossing animals.'),
   text('Each lap repairs 25% damage. At 100%, your car explodes and returns after 3 seconds.'),
   text('Times and circuit progress save on this browser.'))
}
function board(){
 const box=panel(legacy?'Archive':'Leaderboard',home,'board',['3 laps','Old layouts','1 lap'][legacy])
 function step(n){
  selectedRoute=6*Math.floor(selectedRoute/6)+(selectedRoute%6+n+6)%6
  board()
  focusButton(ui.querySelector(n<0?'.previous':'.next'))
 }
 const prev=button('‹',()=>step(-1),'previous'),next=button('›',()=>step(1),'next')
 prev.setAttribute('aria-label','Previous track')
 next.setAttribute('aria-label','Next track')
 const entries=element('div','entries')
 times(selectedRoute,legacy).forEach(([t,i,m,name],j)=>{
  entries.append(element('div','entry',element('span','','#'+(j+1)),element('span','',name||'Driver'),
   element('span','',cars[i]+' · '+(m?'MT':'AT')),element('strong','',time(t))))
 })
 if(!entries.childElementCount)entries.append(text('No times yet'))
 const raceRoute=primary('Race this route »',()=>{circuit=false;garageBack=board;garage()})
 box.append(variantsBar(board),element('div','pager',prev,trackName(selectedRoute),next),entries,
   actions(button(['Old layouts','1 lap archive','Current times'][legacy],()=>{legacy=(legacy+1)%3;board()}),raceRoute))
 focusButton(raceRoute)
}
function pauseRace(){
 if(state!=='race')return
 save()
 const box=panel('Paused',null,'paused')
 const play=primary('Resume »',continueRace)
 backAction=continueRace
 box.append(note(routeLabel(race.id)),text('Lap '+Math.min(laps,Math.floor(race.d/roadLength)+1)+' / 3 · '+miles(laps*roadLength-race.d)+' left · '+time(Math.max(0,race.t))),
    play,row(button('Restart race',()=>start(race.points,race.stand)),button(circuit?'Save & exit':'Change track',circuit?home:singleRace)),
    soundButtons(),throttleButton())
 if(!circuit)box.append(button('Main menu',home))
 focusButton(play)
}
function finish(){
 legacy=0
 if(race.transferred)return results()
 const table=times(race.id)
 if(table.length>=10&&race.t>=table[9][0])return results()
 const box=panel('Top 10',null,'records',time(race.t))
 const field=element('input')
 field.id='driver';field.maxLength=12;field.required=true;field.autocomplete='off'
 field.value=localStorage.nycDriver||'';field.placeholder='Your name'
 const submit=element('button','primary','Save time')
 submit.type='submit'
 const form=element('form','',element('label','','Driver name',field),actions(button('Skip',results),submit))
 form.onsubmit=e=>{
  e.preventDefault()
  const name=field.value.trim().toUpperCase().slice(0,12)
  if(!name){field.value='';field.reportValidity();return}
  write('nycDriver',name)
  table.push([race.t,car,manual,name])
  write(timeKeys[0]+race.id,JSON.stringify(table.sort((a,b)=>a[0]-b[0]).slice(0,10)))
  results()
 }
 box.append(text(routeLabel(race.id)+' · Finish #'+place()),form)
 if(!touchDevice){field.focus();field.select()}
}
function results(){
 const r=race,p=place()
 const box=panel('Finish #'+p,null,'results',time(r.t))
 box.append(note(routeLabel(r.id)))
 if(circuit){
  if(r.transferred)box.append(text('Circuit points earned. Times require a full race on this layout.'))
  r.points+=score[p-1]
  standings(r).forEach((b,i)=>{if(b!==r)r.stand[b.i]+=score[i]})
  box.append(text('Race '+(r.id+1)+' / 24  ·  '+r.points+' pts  ·  Rank #'+(1+r.stand.filter(v=>v>r.points).length)))
  if(r.id<23){
   selectedRoute=r.id+1
   race=newRace(r.points,r.stand)
   save()
   box.append(text('Next: '+routeLabel(selectedRoute)),primary('Next race »',drive))
  }else{localStorage.removeItem('nyc3Circuit');box.append(text('Circuit complete'))}
 }else{
  box.append(row(primary('Retry',()=>start()),button('Change track',singleRace)),button('Leaderboard',board))
 }
 box.append(button('Main menu',home))
 focusButton(box.querySelector('.primary'))
}
