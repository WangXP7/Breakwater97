import {fresh,area,pos,paths,areas,bosses,roomNames,fighters,newRun,chooseRoute,gain,learn,complete,purchase,next,settle} from './data.js'
import {view} from './ui.js'
import {drawFighter} from './fighters.js'
import {createFight,step} from './combat.js'
import {drawArena} from './arena.js'
import {drawHud} from './hud.js'
import {initControls} from './input.js'
import {setupSound,sound} from './sound.js'

const canvas=document.querySelector('#game'), c=canvas.getContext('2d',{alpha:false})
const screen=document.querySelector('#screen'),layer=document.querySelector('#layer'),pop=document.querySelector('#pop')
const art={}
for(const [k,v] of Object.entries(window.art)){art[k]=new Image();art[k].src=v}
delete window.art
const db=__WEB__?'liegang:97:1':'breakwater97:1'
let m=fresh(),disk=true
try{Object.assign(m,JSON.parse(localStorage.getItem(db)||'{}'))}catch{disk=false}
const s={page:'home',tab:0,fight:null,result:null},trail=[]
let hot,buttons=[],timer,walker,walking=null,round=0,finish=0,debug=false,last=0
const test=!__WEB__&&location.hash==='#test'
if(!__WEB__&&test)window.matchState=()=>({page:s.page,run:m.run,fight:s.fight})
function toast(msg){
 clearTimeout(timer);pop.innerText=msg;pop.style.opacity=1
 timer=setTimeout(()=>pop.style.opacity=0,1900)
}
function save(){
 try{localStorage.setItem(db,JSON.stringify(m))}
 catch{if(disk)toast('浏览器存储不可用，本次进度只能临时保留');disk=false}
}
function resize(){
 const scale=Math.min(innerWidth/1280,innerHeight/720)
 screen.style.transform=`translate(-50%, -50%) scale(${scale})`
}
resize();window.addEventListener('resize',resize)
function focus(el,beep=false){
 if(!el||el.disabled||hot===el)return
 hot?.classList.remove('hot')
 hot=el;el.classList.add('hot')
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
 let first=buttons.find(b=>!b.classList.contains('back')&&!b.classList.contains('tool'))
 const main=layer.querySelector('button.main')
 if(s.page==='route')prefer='gate:'+(m.run.plan[m.run.stage]||0)
 focus(buttons.find(b=>b.dataset.a===prefer)||main||first||buttons[0])
}
function open(page,prefer){
 trail.push({page:s.page,selected:hot?.dataset.a})
 s.page=page;render(prefer)
}
function go(page,prefer){
 trail.length=0;s.page=page;render(prefer)
}
function back(){
 const item=trail.pop()
 if(item){s.page=item.page;render(item.selected)}
 else home()
}
function home(){
 s.fight=null;walking=null;save();go('home')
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
 const [a,b,d]=command.split(':'),j=Number(b),r=m.run
 if(!command||s.page==='combat'&&finish)return
 if(a==='back'||a==='home')sound('back')
 else if(!['mute','toggle','full'].includes(a))sound('confirm')
 switch(a){
 case 'home':home();break
 case 'back':back();break
 case 'resume':ready();break
 case 'begin':
  if(!r){m.run=newRun(m,Math.floor(Math.random()*1000000));ready()}
  break
 case 'rank':
  if(b===undefined)open('rank')
  else{m.rank=j;save();render(command)}
  break
 case 'pick':m.picks[j]=Number(d);save();render(command);break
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
if(!disk)toast('暂时无法保存到本地')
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
 for(let j=0;j<45;j++){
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
 const f=s.fight,r=m.run
 round+=dt
 const showdown=r.mode==='boss'
 const banner=showdown?1.95:.78
 if(round>banner&&!finish)step(f,inp,dt)
 const fx=f.events.splice(0)
 for(const e of fx)if(['hit','guard','coin','dash','skill','ult','ko'].includes(e.type))sound(e.type==='hit'&&!e.friendly?'hurt':e.type)
 drawArena(c,f,t,dt,fx,m.shake,debug)
 drawHud(c,f,r,t)
 if(round<banner+.36){
  c.globalAlpha=Math.min(1,(banner+.36-round)*4)
  if(showdown&&round<banner-.24){
   c.fillStyle='#050722bb';c.fillRect(0,172,1280,143)
   words(bosses[area(r.stage)],640,239,51,'#ffce36')
   words(['「想上岸？先打穿我这双铁臂。」','「电台归我管。你听得见，躲得开吗？」','「全城的欢呼声，正好唤醒海底的它。」'][area(r.stage)],640,287,24)
  }else{
   words(round<.62?'ROUND  '+String(r.stage).padStart(2,'0'):'FIGHT !',640,325,82,'#ffcf28')
   words(roomNames[r.mode],640,371,29)
  }
  c.globalAlpha=1
 }
 if(f.won||f.lost){
  if(!finish)sound(f.won?'win':'ko')
  finish+=dt
  words(f.won?'K.O.':'DOWN',640,328,110,f.won?'#ffdd43':'#ff5944')
  const earnings=f.coins+(r.prize==='cash'?45:0)
  words(f.won?('击倒 '+f.kills+' 人　·　获得 '+earnings+' 港币'+(r.prize==='heal'?'　·　汽水 +1':'')):'本场落败',640,388,26)
  if(finish>1.32){
   if(f.lost)return result(false,'止步擂台')
   complete(r,f);ready()
  }
 }
}
function frame(ms){
 const dt=Math.min(.05,(ms-last)/1000),t=ms/1000;last=ms
 const inp=controls.read(s.fight?.p||walker||null)
 const scene=m.run&&s.page!=='home'?['dock','market','roof'][area(m.run.stage)]:'cover'
 if(__WEB__&&!art[scene].naturalWidth&&!art[scene].complete){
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
  g.clearRect(0,0,300,345);g.save();g.translate(143,324);g.scale(1.86,1.86)
  drawFighter(g,{kind:fighters[m.picks[0]][1],anim:'idle',variant:0,phase:0,face:1},t);g.restore()
 }
 requestAnimationFrame(frame)
}
const firstFrame=__WEB__?[art.cover,art.logo]:Object.values(art)
Promise.all(firstFrame.map(i=>i.decode().catch(()=>{}))).then(()=>requestAnimationFrame(frame))
