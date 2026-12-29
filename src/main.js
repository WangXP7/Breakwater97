import {fresh,area,pos,paths,areas,bosses,roomNames,loot,fighters,newRun,chooseRoute,gain,learn,complete,purchase,next,settle} from './data.js'
import {view} from './ui.js'
import {profileStore} from './profile.js'
import {startDuel,duelResult} from './duel.js'
import {refreshTouch} from './touch.js'
import {drawFighter,setCast,castReady,portraitArt} from './fighters.js'
import {createFight,step} from './combat.js'
import {drawArena} from './arena.js'
import {drawHud} from './hud.js'
import {initControls} from './input.js'
import {setupSound,sound} from './sound.js'

const canvas=document.querySelector('#game'), c=canvas.getContext('2d',{alpha:false})
const screen=document.querySelector('#screen'),layer=document.querySelector('#layer'),pop=document.querySelector('#pop')
const art={}
for(const [k,v] of Object.entries(window.art)){
 const img=art[k]=new Image()
 img.fetchPriority=k==='cover'||k==='logo'?'high':k==='cast'||k==='dock'?'auto':'low'
 img.src=v
}
setCast(art.cast)
delete window.art
const db=__WEB__?'liegang:97:1':'breakwater97:1'
let store,m=fresh(),notice='',locked=false
try{
 store=profileStore(localStorage,db)
 m=store.profile
 notice=store.notice
}catch{notice='存档无法读取，本次只临时保存，不覆盖原进度'}
const s={page:'home',tab:0,fight:null,result:null,spar:null,report:null,records:[],preview:null},trail=[]
const activeRun=()=>s.spar||m.run
function records(){
 try{
  const raw=JSON.parse(localStorage.getItem(db+':duels')||'[]')
  if(Array.isArray(raw))return raw.slice(0,3).map(item=>item&&Number.isFinite(item.time)&&item.time>0?{time:item.time,medal:!!item.medal}:null)
 }catch{}
 return []
}
s.records=records()
let hot,buttons=[],timer,walker,walking=null,round=0,finish=0,debug=false,last=0
const test=!__WEB__&&location.hash==='#test'
if(!__WEB__&&test)window.matchState=()=>({page:s.page,run:activeRun(),fight:s.fight})
function toast(msg){
 clearTimeout(timer);pop.innerText=msg;pop.style.opacity=1
 timer=setTimeout(()=>pop.style.opacity=0,1900)
}
function blockSave(message){
 locked=true
 const status=document.getElementById('save-warning')
 status.textContent=message
 status.hidden=false
}
const newer='其他标签页已更新存档，本页停止写入。刷新后可读取新进度。'
window.addEventListener('storage',event=>{
 if(!store||locked||event.key!==db&&event.key!==null)return
 try{if(!store.current())blockSave(newer)}
 catch{blockSave('无法确认存档状态，本次进度仅在当前页面保留')}
})
function save(){
 if(!store||locked)return
 try{
  if(!store.write()){
   blockSave(newer)
  }
 }catch{
  blockSave('浏览器无法写入，本次进度仅在当前页面保留')
 }
}
function resize(){
 const scale=Math.min(innerWidth/1280,innerHeight/720)
 const density=Math.max(1,Math.min(2,Math.ceil(scale*(window.devicePixelRatio||1)*4)/4))
 if(canvas.width!==1280*density){
  canvas.width=1280*density;canvas.height=720*density
  c.setTransform(density,0,0,density,0,0)
 }
 screen.style.transform=`translate(-50%, -50%) scale(${scale})`
}
resize();window.addEventListener('resize',resize)
function focus(el,beep=false){
 if(!el||el.disabled||hot===el)return
 hot?.classList.remove('hot')
 hot=el;el.classList.add('hot')
 if(s.page==='map'){
  const box=layer.querySelector('.route-detail')
  const r=m.run,j=Number(el.dataset.a.split(':')[1])||r.stage
  const label=(mode,prize)=>roomNames[mode]+' · '+loot[prize]
  const done=j<=r.cleared,chosen=done?r.history[j-1]:j===r.stage?r.mode:null
  const targets=paths(r,j)
  box.innerHTML=`<strong>第 ${j} 站</strong>`+targets.map(([mode,prize],k)=>`<span class="${chosen?chosen===mode?'planned':'':r.plan[j]===k?'planned':''}">${chosen===mode?'✓ ':!chosen&&r.plan[j]===k?'★ ':''}${label(mode,prize)}</span>`).join('')+`<small>${chosen?done?'已完成':'本站已确定':targets.length===1?'擂主战':'点击轮换预选路线'}</small>`
 }
 if(beep)sound('select')
}
function render(prefer=''){
 controls.clear()
 layer.innerHTML=view(s,m)
 const pause=layer.querySelector('.back[data-a="pause"]')
 if(pause)pause.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>暂停'
 if(s.page==='home')layer.querySelector('#logo').src=art.logo.src
 document.querySelector('#lines').hidden=!m.lines
 buttons=[...layer.querySelectorAll('button[data-a]:enabled')]
 if(s.page==='duels')paintPosters()
 if(s.page==='combat')refreshTouch(layer,s.fight.p)
 let first=buttons.find(b=>!b.classList.contains('back')&&!b.classList.contains('tool'))
 const main=layer.querySelector('button.main')
 if(s.page==='route')prefer='gate:'+(m.run.plan[m.run.stage]||0)
 if(s.page==='map'&&!prefer)prefer='plan:'+m.run.stage
 if(s.page==='duels'&&!prefer)prefer='duel:0'
 focus(buttons.find(b=>b.dataset.a===prefer)||main||first||buttons[0])
}
function paintPosters(){
 const posters=layer.querySelectorAll('[data-poster]')
 posters.forEach(node=>{
  const index=Number(node.dataset.poster)
  const ctx=node.getContext('2d')
  ctx.clearRect(0,0,node.width,node.height)
  if(!portraitArt(ctx,index,0,0,node.width)){
   ctx.save();ctx.translate(node.width*.48,node.height*1.8);ctx.scale(2.7,2.7)
   drawFighter(ctx,{kind:'boss',variant:index-3,anim:'idle',face:1},0);ctx.restore()
  }
 })
}
art.cast.addEventListener('load',()=>{if(s.page==='duels')paintPosters()})
function open(page,prefer){
 // Pause preserves the committed move. Drop queued taps from the previous input context.
 if(s.page==='combat'&&s.fight)s.fight.queue={}
 if(s.page==='route')walking=null
 trail.push({page:s.page,selected:hot?.dataset.a})
 s.page=page;render(prefer)
}
function go(page,prefer){
 trail.length=0;s.page=page;render(prefer)
}
function back(){
 if(s.page==='duelResult')return showDuels(s.report.index)
 const item=trail.pop()
 if(item){s.page=item.page;render(item.selected)}
 else home()
}
function home(){
 s.fight=null;s.spar=null;walking=null;walker=null;save();go('home')
}
function showDuels(index=0){
 s.fight=null;s.spar=null
 go('duels','duel:'+index)
}
function startSpar(index){
 s.spar=startDuel(m.picks,index)
 s.fight=createFight(s.spar)
 round=0;finish=0
 go('combat')
}
function endSpar(){
 const index=area(s.spar.stage)
 const disk=records()
 for(let i=0;i<3;i++)if(disk[i])s.records[i]={
  time:Math.min(s.records[i]?.time||Infinity,disk[i].time),medal:disk[i].medal||!!s.records[i]?.medal
 }
 s.report=duelResult(s.fight,index,s.records)
 if(s.report.won)try{localStorage.setItem(db+':duels',JSON.stringify(s.records))}
 catch{toast('本次成绩仅在当前页面保留')}
 s.fight=null;s.spar=null
 go('duelResult')
}
function ready(){
 const r=m.run
 save()
 s.fight=null
 if(r.at==='route'){
  walking=null;walker={kind:r.kind,anim:'idle',phase:0,face:1,x:640,y:579,variant:0}
 }
 if(r.at==='combat'){
  s.fight=createFight(r);round=0;finish=0
 }
 go(r.at)
}
function resolve(){
 complete(m.run,null);ready()
}
function result(win,name){
 const r=m.run,f=s.fight
 if(f){r.kills+=f.kills;r.best=Math.max(r.best,f.best);r.time+=f.time}
 s.result=settle(m,win,name);s.fight=null;save()
 sound(win?'win':'lose');go('result')
}
function gateX(j){return pos(m.run.stage)===9?640:j?940:340}
function startPath(j){
 if(s.page!=='route'||!paths(m.run)[j])return
 walking=null;chooseRoute(m.run,j);ready()
}
function trigger(command){
 const [a,b,d]=command.split(':'),j=Number(b),r=activeRun()
 if(!command||s.page==='combat'&&finish)return
 if(a==='back'||a==='home')sound('back')
 else if(!['mute','toggle','full'].includes(a))sound('confirm')
 switch(a){
 case 'home':home();break
 case 'back':back();break
 case 'duels':showDuels(s.spar?area(s.spar.stage):s.report?.index||0);break
 case 'duel':startSpar(j);break
 case 'resume':ready();break
 case 'begin':
  if(!r){m.run=newRun(m,Math.floor(Math.random()*1000000));ready()}
  break
 case 'rank':
  if(b===undefined)open('rank')
  else{m.rank=j;save();render(command)}
  break
 case 'pick':
  m.picks[j]=Number(d)
  s.preview=j<4?{anim:[['punch','kick','heavy'][Number(d)],'heavy','cast','ult'][j],tech:j?Number(d):-1,at:performance.now()}:null
  save();render(command);break
 case 'tab':s.tab=j;render(command);break
 case 'log':s.result=m.logs[j];open('detail');break
 case 'buy':{
  const cost=4+3*m.ranks[j]
  if(m.stars<cost)return toast('还差 '+(cost-m.stars)+' 声望')
  if(m.ranks[j]>=5)return
  m.stars-=cost;m.ranks[j]++;save();render(command);sound('coin');break
 }
 case 'gate':walking=j;focus(buttons.find(k=>k.dataset.a===command));break
 case 'rest':
  if(j===0){gain(r,'hp',100);r.heals++}
  if(j===1)r.atk+=.14
  if(j===2)r.queue.push('card')
  resolve();break
 case 'story':{
  const i=area(r.stage)
  if(j===0){
   if(i===0)r.coins-=25
   if(i===1)r.heals--
   if(i===2)r.hp-=12
   r.clues.push(i);toast('收集到线索　'+r.clues.length+' / 3')
  }else if(i===0)r.coins+=45
  else gain(r,i===1?'hp':'energy',i===1?45:50)
  resolve();break
 }
 case 'shop':if(purchase(r,j)){save();sound('coin');render();toast(j===3?'已购讲义，离店后研习':'已购入补给')}break
 case 'leave':resolve();break
 case 'reward':
  if(r.queue[0]!=='badge')learn(r,j)
  r.queue.shift();next(r);ready();break
 case 'end':result(true,j?'全城停播':'孤拳破晓');break
 case 'quit':result(false,'提前退赛');break
 case 'plan':
  if(j<=r.cleared||j===r.stage&&r.mode)return toast('该站已确定')
  if(paths(r,j).length===1)return toast('擂主战必须参加')
  if(r.plan[j]===1)delete r.plan[j]
  else r.plan[j]=r.plan[j]===0?1:0
  save();render(command);break
 case 'full':
  if(document.fullscreenElement)document.exitFullscreen()
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('当前窗口无法全屏'))
  else toast('请使用浏览器全屏')
  break
 case 'mute':case 'toggle':
  if(a==='mute'){m.music=m.sfx=!(m.music||m.sfx)}
  else m[b]=!m[b]
  save();setupSound(m.music,m.sfx);sound('select');render(command);break
 case 'guide':s.tab=0;open(a);break
 case 'pause':if(s.page!=='pause')open('pause');break
 default:open(a)
 }
}
layer.addEventListener('focusin',e=>{const el=e.target.closest('button[data-a]:enabled');if(el)focus(el)})
layer.addEventListener('click',e=>{
 const target=e.target.closest('button[data-a]:enabled')
 if(target)trigger(target.dataset.a)
})
layer.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||!e.movementX&&!e.movementY)return
 const target=e.target.closest('button[data-a]:enabled')
 if(target&&!(s.page==='route'&&!target.classList.contains('gate')))focus(target,true)
})
function menuMove(code){
 const dir=code==='ArrowLeft'||code==='ArrowUp'?-1:1
 const vert=['ArrowUp','ArrowDown'].includes(code)
 const set=s.page==='route'?buttons.filter(x=>x.classList.contains('gate')):buttons
 if(!set.length)return
 if(s.page==='route')walking=null
 let idx=set.indexOf(hot)
 if(idx>=0&&s.page!=='route'&&!(s.page==='home'&&vert)){
  const box=hot.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2
  let score=Infinity,pick
  for(const el of set){
   const b=el.getBoundingClientRect(),dx=b.x+b.width/2-x,dy=b.y+b.height/2-y
   const dist=(vert?dy:dx)*dir,cross=Math.abs(vert?dx:dy)
   if(dist>4&&dist+cross*1.8<score){pick=el;score=dist+cross*1.8}
  }
  if(pick)return focus(pick,true)
 }
 focus(set[(idx+dir+set.length)%set.length],true)
}
function key(code){
 const page=s.page
 if(test&&code==='F2'){debug=!debug;return}
 if(page==='combat'&&finish)return
 if(code==='Escape'||code==='KeyP'){
  if(['combat','route','shop','rest','story','reward','ending'].includes(page))trigger('pause')
  else if(page!=='home')trigger('back')
  return
 }
 if(code==='KeyB'||code==='KeyM'){
  const p=code==='KeyB'?'bag':'map'
  if(s.spar&&p==='map')return
  if(['combat','route','pause'].includes(page))trigger(p)
  else if(page===p)trigger('back')
  return
 }
 if(page==='combat')return
 if(code.startsWith('Arrow'))return menuMove(code)
 if(code==='Enter'||page==='route'&&code==='KeyE'){
  if(hot?.isConnected)trigger(hot.dataset.a)
 }
}
const controls=initControls(canvas,{mode:()=>['route','combat'].includes(s.page)?s.page:'menu',key})
window.addEventListener('blur',()=>{if(s.page==='combat'&&!finish)trigger('pause')})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&s.page==='combat'&&!finish)trigger('pause')})
setupSound(m.music,m.sfx)
go('home')
if(notice){if(store)toast(notice);else blockSave(notice)}
const shades=(height,strength)=>{
 const g=c.createLinearGradient(0,0,0,height)
 g.addColorStop(0,'rgba(4,9,22,'+strength+')');g.addColorStop(1,'rgba(4,9,22,0)')
 c.fillStyle=g;c.fillRect(0,0,1280,height)
}
function backdrop(k,t){
 const img=art[k]
 if(!img.naturalWidth)return
 if(k==='roof'){
  const cut=Math.round(.61*img.height)
  c.drawImage(img,0,0,img.width,cut,0,0,1280,389)
  c.drawImage(img,0,cut,img.width,img.height-cut,0,389,1280,331)
 }else c.drawImage(img,0,0,1280,720)
 if(k==='cover'){
  const g=c.createLinearGradient(0,0,620,0)
  g.addColorStop(0,'rgba(4,11,25,.44)');g.addColorStop(1,'rgba(2,8,23,0)')
  c.fillStyle=g;c.fillRect(0,0,620,720)
 }else shades(145,.78)
 for(let j=0;j<(k==='roof'?16:45);j++){
  const x=(j*367+t*(22+j%8))%1300,y=740-((t*(40+j%11)+j*129)%790)
  c.fillStyle=k==='roof'?'#e46cff':k==='market'?'#6af2ff':'#ffb53a'
  c.globalAlpha=.38+.32*Math.sin(t*2+j)
  c.beginPath();c.moveTo(x,y);c.lineTo(x+1,y+2);c.lineTo(x-3-j%6,y+5+j%6);c.fill()
 }
 c.globalAlpha=1
}
function words(text,x,y,size,color='#fff',align='center'){
 c.save();c.fillStyle=color;c.textAlign=align;c.font='italic 1000 '+size+'px "Arial Black","Microsoft YaHei",sans-serif'
 c.lineJoin='round';c.strokeStyle='#070e1e';c.lineWidth=size*.19;c.strokeText(text,x,y);c.fillText(text,x,y);c.restore()
}
function route(input,dt,t){
 const r=m.run, p=walker, count=paths(r).length
 const manual=Math.hypot(input.x,input.y)>.1
 if(manual)walking=null
 let dx=input.x,dy=input.y
 if(walking!==null){
  dx=gateX(walking)-p.x;dy=(494-p.y)*1.8
  let dist=Math.hypot(dx,dy)
  if(dist<35){startPath(walking);return}
  dx/=dist;dy/=dist
 }
 const speed=walking!==null?920:410
 p.x=Math.max(72,Math.min(1208,p.x+dx*dt*speed))
 p.y=Math.max(410,Math.min(640,p.y+dy*dt*speed/1.8))
 p.anim=manual||walking!==null?'run':'idle';if(dx)p.face=Math.sign(dx)
 if(p.anim==='run')p.stride=(p.stride||0)+dt*16
 c.fillStyle='rgba(5,11,27,.2)';c.fillRect(0,0,1280,720)
 shades(184,.65)
 words('STAGE  '+String(r.stage).padStart(2,'0')+'  /  27',43,60,30,'#ffd742','left')
 words(areas[area(r.stage)]+'   ·   第 '+pos(r.stage)+' 站',43,93,21,'#f7eeee','left')
 words('选择下一站',640,98,44)
 words('SELECT  ROUTE',640,130,18,'#ffd844')
 words('HP  '+r.hp+' / '+r.maxHp+'     HK$  '+r.coins,1233,103,18,'#ffdc63','right')
 for(let j=0;j<count;j++){
  const x=gateX(j),isHot=hot?.dataset.a==='gate:'+j
  if(manual&&Math.abs(p.x-x)<178)focus(buttons.find(b=>b.dataset.a==='gate:'+j),true)
  c.save();c.translate(x,476);c.scale(1,.33)
  c.strokeStyle=isHot?'#ffce36':'#57efff';c.lineWidth=6
  c.fillStyle=isHot?'#ff960648':'#45ddec28'
  c.beginPath();c.arc(0,0,113,0,7);c.fill();c.stroke()
  c.setLineDash([65,14]);c.rotate(t*.65);c.beginPath();c.arc(0,0,125,0,7);c.stroke()
  c.restore()
 }
 c.save();c.translate(p.x,p.y);c.fillStyle='#0009';c.beginPath();c.ellipse(0,0,69,13,0,0,7);c.fill();c.scale(1.12,1.12);drawFighter(c,p,t);c.restore()
 if(debug){c.strokeStyle='#0f8';c.strokeRect(72,395,1136,245)}
}
function battle(inp,dt,t){
 const f=s.fight,r=activeRun()
 round+=dt
 const showdown=r.mode==='boss'
 const banner=s.spar?.76:showdown?1.95:.78
 if(round>banner&&!finish)step(f,inp,dt)
 const fx=f.events.splice(0)
 for(const e of fx)if(['hit','guard','coin','dash','skill','ult','ko','perfect','reply','bounty'].includes(e.type))sound(e.type==='hit'&&!e.friendly?'hurt':e.type)
 drawArena(c,f,t,dt,fx,m.shake,debug)
 drawHud(c,f,r,t,fx,dt)
 refreshTouch(layer,f.p)
 if(round<banner+.36){
  c.globalAlpha=Math.min(1,(banner+.36-round)*4)
  if(showdown&&!s.spar&&round<banner-.24){
   c.fillStyle='#050722bb';c.fillRect(0,172,1280,143)
   words(bosses[area(r.stage)],640,239,51,'#ffce36')
   words(['「想上岸？先打穿我这双铁臂。」','「电台归我管。你听得见，躲得开吗？」','「全城的欢呼声，正好唤醒海底的它。」'][area(r.stage)],640,287,24)
  }else{
   words(round<.62?(s.spar?'DUEL':'ROUND  '+String(r.stage).padStart(2,'0')):'FIGHT !',640,325,82,'#ffcf28')
   words(s.spar?bosses[area(r.stage)]:roomNames[r.mode],640,371,29)
  }
  c.globalAlpha=1
 }
 if(f.won||f.lost){
  if(!finish)sound(f.won?'win':'ko')
  finish+=dt
  words(f.won?'K.O.':'DOWN',640,328,110,f.won?'#ffdd43':'#ff5944')
  const earnings=f.coins+(r.prize==='cash'?45:0)
  if(f.won&&f.bounty)words('含精准还击奖励 +'+f.bounty+' 港币',640,429,21,'#82fff1')
  if(s.spar)words('最高连击 '+f.best+'　·　精准格挡 '+f.tally.parries+'　·　擦身 '+f.tally.slips,640,388,26)
  else words(f.won?('击倒 '+f.kills+' 人　·　获得 '+earnings+' 港币'+(r.prize==='heal'?'　·　汽水 +1':'')):'本场落败',640,388,26)
  if(finish>1.32){
   if(s.spar)return endSpar()
   if(f.lost)return result(false,'止步擂台')
   complete(r,f);ready()
  }
 }
}
function frame(ms){
 const dt=Math.min(.05,(ms-last)/1000),t=ms/1000;last=ms
 const inp=controls.read(s.fight?.p||walker||null)
 const r=activeRun()
 const scene=s.page==='duelResult'?['dock','market','roof'][s.report.index]:r&&s.page!=='home'?['dock','market','roof'][area(r.stage)]:'cover'
 if(__WEB__&&(!art[scene].naturalWidth&&!art[scene].complete || !castReady()&&!art.cast.complete&&['combat','route'].includes(s.page))){
  backdrop('cover',t)
  if(s.page==='combat'||s.page==='route'){
   words('正在进入赛场…',640,505,29)
   requestAnimationFrame(frame)
   return
  }
 }else backdrop(scene,t)
 if(s.page==='route')route(inp,dt,t)
 else if(s.page==='combat')battle(inp,dt,t)
 else if(s.page==='setup'){
  const g=document.querySelector('#portrait').getContext('2d')
  g.setTransform(2,0,0,2,0,0)
  g.clearRect(0,0,356,345);g.save()
  const phase=s.preview?(ms-s.preview.at)/880:1
  const anim=phase>=0&&phase<1?s.preview.anim:'idle'
  const motion=anim==='idle'?null:{tech:s.preview.tech,slam:s.preview.tech===2}
  const weight=motion?Math.sin(Math.PI*phase):0
  const x=168-46*weight
  g.fillStyle='#040923bd'
  g.beginPath();g.ellipse(x,330,111,12,0,0,Math.PI*2);g.fill()
  g.translate(x,328);g.scale(1.55,1.55)
  drawFighter(g,{kind:fighters[m.picks[0]][1],anim,variant:0,phase:motion?phase:0,face:1,motion},t);g.restore()
 }
 requestAnimationFrame(frame)
}
const firstFrame=__WEB__?[art.cover,art.logo]:Object.values(art)
Promise.all(firstFrame.map(i=>i.decode().catch(()=>{}))).then(()=>requestAnimationFrame(frame))
