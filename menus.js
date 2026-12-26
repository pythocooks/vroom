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
const colors=['#ff293f','#ffac14','#26dce9','#9363ff','#e6eef6','#8bec36','#10131a']
const paints=['Red','Orange','Cyan','Violet','Pearl','Lime','Black']
const laps=3,score=[10,7,5,3,2,1]
const touchDevice=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches
let selectedRoute=0,car=0,paint=0,police=false,circuit=false,legacy=0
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
const revision=document.querySelector('meta[name="build"]')?.content
const buildLabel=/^[0-9a-f]{6}$/.test(revision)?'Build '+revision:revision==='offline'?'Offline build':'Local build'
function home(){
 setScreen('home')
 const logo=element('h1','logo',element('span','','NYC'),element('span','','Overdrive'))
 const nav=element('nav','',
   button('Single race',singleRace),
   button(saved()?'Resume circuit':'Circuit',cityCircuit),
   button('Leaderboard',()=>{legacy=0;board()}),
   button('Settings',settings))
 nav.addEventListener('pointermove',e=>{
   if(e.pointerType==='mouse'&&e.target.tagName==='BUTTON')focusButton(e.target)
 })
 ui.append(element('div','front',logo,nav))
 ui.append(element('footer','',element('span','build',buildLabel),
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
   box.append(note('Race '+(a.id+1)+' of 24'),text(routeLabel(a.id)),text(cars[a.car]+(a.police?' · Police':'')+' · '+a.points+' pts'),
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
  img.src='route'+i+'.jpg?v=13'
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
 const swatches=paintOptions(i=>{paint=i;show()})
 const inspect=button('3D view',showroom,'inspect')
 const toggle=policeButton(show)
 function show(){
  grid.classList.toggle('patrol',police)
  grid.style.setProperty('--atlas','url(cars'+(police?'Police':paint)+'.webp?v=13)')
  toggle.setAttribute('aria-pressed',String(police))
  for(const [group,index] of [[grid,car],[swatches,police?-1:paint]]){
   Array.from(group.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  }
  showStats(stats,car,inspect)
 }
 cars.forEach((name,i)=>{
   const art=element('span','model')
   art.style.backgroundPosition=(i%4*100/3)+'% '+(i<4?0:100)+'%'
   art.style.setProperty('--redRow',i<4?'0%':'33.33333%')
   art.style.setProperty('--blueRow',i<4?'66.66667%':'100%')
   const label=element('span','carName',name,element('small','',classes[i>>1]))
   const card=option(art,i===car,()=>{car=i;show()},'car')
   card.append(label)
   grid.append(card)
 })
 const launch=primary('Start race »',()=>start())
 const settings=element('div','settings',stats,swatches,toggle,launch)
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
const themes=[['neon','Neon','Glowing lights, long shadows and glossy paint'],['classic','Classic','Flat color. Smoothest on older devices']]
function themePicker(){
 const list=element('div','themes')
 for(const [id,name,about] of themes){
  const photo=element('img')
  photo.src='theme-'+id+'.jpg';photo.alt=''
  const b=option('',neon===(id==='neon'),()=>{
   setTheme(id)
   for(const other of list.children)other.setAttribute('aria-pressed',String(other===b))
  },'tile')
  b.append(photo,element('span','caption',name),element('small','',about))
  if(id==='neon'&&!neonSupported){b.disabled=true;b.lastChild.textContent='Not supported on this device'}
  list.append(b)
 }
 return list
}
function settings(){
 const heading=label=>element('h2','',label)
 const box=panel('Settings',home,'options')
 box.append(heading('Theme'),themePicker(),heading('Sound'),soundButtons(),heading('How to play'),
   text('Acceleration and gear changes are automatic. Release the brake to speed up.'),
   text(touchDevice?'Drag left or right to steer, or use the arrows. Lift to straighten. Hold Brake to slow down.':'Steer with ← and → or A and D. Hold ↓ or S to brake. Press Esc to pause.'),
   text('Yellow chevrons mark jumps. Avoid rainbow oil slicks and broken pavement. Brake for crossing animals.'),
   text('Wrenches repair 15% damage. Each lap repairs 25%. At 100%, you respawn after 3 seconds.'),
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
 times(selectedRoute,legacy).forEach(([t,i,,name,patrol],j)=>{
  entries.append(element('div','entry',element('span','','#'+(j+1)),element('span','',name||'Driver'),
   element('span','',cars[i]+(patrol?' · Police':'')),element('strong','',time(t))))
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
    soundButtons())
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
  // Leave the third slot unused to keep driver names compatible with older scores.
  table.push([race.t,car,null,name,race.police])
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
