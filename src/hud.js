import {fighters,bosses,area,areas,pos,decks,roomNames} from './data.js'
import {drawFighter} from './fighters.js'

const navy='#0b1024', slate='#202942', paper='#fffaeb', gold='#ffdf54', orange='#ff7426', cyan='#68f5fd'
const pad=n=>String(n).padStart(2,'0')
const compact=globalThis.matchMedia?.('(pointer:coarse),(max-width:800px)')
const portraits=new Map()

function commands(c,p,r) {
  const heavy=decks[0][r.heavy][0],skill=decks[1][r.skill][0],ult=decks[2][r.ult][0]
  const cells=[
    ['WASD','移动',131,56],
    ['J / 左键',p.counter>0?'追击':'连击',144,68,0,0,p.counter>0],
    ['F','防守',102,28,0,0,p.anim==='guard'],
    ['空格','闪避',129,48,p.dashCd,p.dashMax],
    ['C','疾跑',99,28],
    ['R',heavy,135,28,p.heavyCd,p.heavyMax],
    ['K / 右键',skill,178,72,p.skillCd,p.skillMax],
    ['Q',ult,150,28,0,0,p.energy>=100],
    ['E','汽水 ×'+p.heals,138,28,0,0,p.anim==='heal']
  ]
  let x=37
  cut(c,16,662,1235,47,'#060a1aeb',13)
  cut(c,29,662,1235,2,'#7587a6',0)
  cut(c,16,662,5,47,orange,13)
  cut(c,1246,662,5,47,orange,13)
  for(const [key,name,w,keyW,cd,max,lit] of cells) {
    const disabled=cd>0 || (key==='Q' && p.energy<100) || (key==='E' && !p.heals)
    const trigger=lit?gold:disabled?'#7786a3':paper
    cut(c,x,672,keyW,26,trigger,5)
    label(c,key,x+keyW/2+2,686,key.length===1?21:16,navy,'center')
    label(c,cd>0?cd.toFixed(1)+'s':name,x+keyW+14,686,cd>0?20:17,lit?gold:disabled?'#9baac7':paper)
    if(max) {
      const width=w-keyW-34
      cut(c,x+keyW+13,699,width,3,slate,1)
      cut(c,x+keyW+13,699,width*(1-cd/max),3,cd>0?orange:cyan,1)
    }
    x+=w
  }
}

export function drawHud(c,f,r,time) {
  c.save()
  c.fillStyle=fade(c,0,131,'#080b21ac','#080b2100')
  c.fillRect(0,0,1280,131)
  player(c,f.p,r,time)
  stage(c,r)
  goal(c,f,r)
  if(!compact?.matches) commands(c,f.p,r)
  c.restore()
}

function label(c,value,x,y,size,color,align='left',italic=false) {
  c.save()
  c.translate(x,y)
  if(italic) c.transform(1,0,-.17,1,0,0)
  const cn=/[^\x00-\x7f]/.test(String(value))
  c.font=(cn?'bold ':'normal ')+size+'px '+(cn?'"Microsoft YaHei", sans-serif':'Impact, "Arial Black", sans-serif')
  c.textAlign=align
  c.textBaseline='middle'
  c.fillStyle=color
  c.fillText(value,0,0)
  c.restore()
}

function cut(c,x,y,w,h,color,slant=6) {
  c.beginPath()
  c.moveTo(x+slant,y); c.lineTo(x+w+slant,y)
  c.lineTo(x+w,y+h); c.lineTo(x,y+h)
  c.closePath()
  c.fillStyle=color
  c.fill()
}

function fade(c,y,h,top,bottom) {
  const g=c.createLinearGradient(0,y,0,y+h)
  g.addColorStop(0,top); g.addColorStop(1,bottom)
  return g
}

function portrait(c,kind,variant,x,y,opponent=false) {
  const key=kind+variant
  if(!portraits.has(key)) {
    const tile=document.createElement('canvas')
    tile.width=104;tile.height=88
    const g=tile.getContext('2d')
    g.translate(51,39)
    const scale=kind==='tank'||opponent?1.71:kind==='girl'?2.1:1.93
    g.scale(scale,scale)
    const center={hero:[10,141],girl:[10,134],tank:[10,152],boss:[3,160]}[kind]||[10,141]
    g.translate(-center[0],center[1])
    drawFighter(g,{kind,variant,face:1,anim:'idle',phase:0},0)
    portraits.set(key,tile)
  }
  c.save()
  c.translate(x,y)
  if(opponent) c.scale(-1,1)
  cut(c,0,0,88,84,navy,17)
  cut(c,3,3,82,78,opponent?'#ff4d51':gold,16)
  cut(c,5,5,78,74,fade(c,5,74,opponent?'#e1415c':orange,opponent?'#5c1248':'#ac3125'),15)
  c.clip()
  for(let i=-20;i<144;i+=14) cut(c,i,0,4,84,'#48163755',-61)
  c.drawImage(portraits.get(key),0,1)
  c.restore()
}

function gauge(c,x,y,w,h,value,top,bot,steps=0) {
  c.save()
  c.translate(x,y)
  c.transform(1,0,-.23,1,0,0)
  c.fillStyle='#080a18'; c.fillRect(-2,-2,w+4,h+4)
  c.fillStyle='#414356'; c.fillRect(0,0,w,h)
  const fill=Math.ceil(w*Math.min(1,Math.max(0,value)))
  c.fillStyle=fade(c,0,h,top,bot); c.fillRect(0,0,fill,h)
  c.fillStyle='#ffffff83'; c.fillRect(0,0,fill,Math.min(2,h/3))
  if(steps) {
    c.fillStyle='#0b10248b'
    for(let j=1;j<steps;j++) c.fillRect(Math.round(j*w/steps),0,2,h)
  }
  c.restore()
}

function player(c,p,r,time) {
  cut(c,48,24,452,79,'#020517ad',21)
  cut(c,46,19,452,79,navy,21)
  cut(c,104,22,390,24,slate)
  cut(c,480,22,14,24,orange)
  cut(c,468,22,8,24,gold)
  portrait(c,p.kind,0,19,16)
  label(c,'1P',129,35,24,gold,'left',true)
  label(c,fighters[r.who]?.[0]||fighters.find(v=>v[1]===p.kind)?.[0],164,34,20,paper)
  label(c,'LV.'+(r.level||1),219,35,17,cyan,'left',true)
  label(c,Math.ceil(p.hp)+' / '+Math.ceil(p.maxHp),457,35,19,paper,'right',true)
  const low=p.hp<p.maxHp*.25
  gauge(c,126,50,376,17,p.hp/p.maxHp,low?'#ffa069':'#fff37a',low?'#eb1832':'#ff841f',12)
  label(c,'耐力',117,82,15,cyan)
  gauge(c,158,78,115,9,p.stamina/100,cyan,'#148fdc')
  label(c,'斗志',287,82,15,gold)
  const ready=p.energy>=100
  gauge(c,329,78,109,9,p.energy/100,ready?'#fff790':'#ffb72a',ready?orange:'#f0352d',5)
  label(c,ready?'MAX':Math.floor(p.energy)+'%',483,83,16,ready && Math.sin(time*8)>0?gold:paper,'right',true)
}

function stage(c,r) {
  cut(c,535,19,191,78,navy,17)
  cut(c,542,23,184,42,fade(c,23,42,gold,orange),10)
  for(let j=0;j<3;j++) {
    cut(c,516+j*8,23,5,42,j===2?gold:orange,10)
    cut(c,730+j*8,23,5,42,j===0?gold:orange,10)
  }
  label(c,'STAGE',624,45,28,navy,'right',true)
  label(c,pad(r.stage),643,47,43,navy,'left',true)
  label(c,areas[area(r.stage)],564,81,17,paper)
  label(c,pos(r.stage)+' / 9',702,82,18,gold,'right',true)
}

function combo(c,f,x,y) {
  if(f.combo<2) return
  c.save()
  c.translate(x,y)
  c.scale(1+Math.max(0,f.comboTime-1.5)*.6,1+Math.max(0,f.comboTime-1.5)*.6)
  cut(c,-52,-17,96,34,'#9a1c39',13)
  cut(c,-50,-17,92,30,'#ec4d20',13)
  label(c,f.combo,-3,0,29,paper,'right',true)
  label(c,'HIT',4,0,20,gold,'left',true)
  c.restore()
}

function goal(c,f,r) {
  const isBoss=r.mode==='boss'
  cut(c,781,24,371,79,'#020517ad',21)
  cut(c,780,19,371,79,navy,21)
  cut(c,796,22,365,26,slate)
  const money='$ '+(r.coins+f.coins)
  if(isBoss) {
    const b=f.enemies.find(a=>a.kind==='boss')
    const variant=area(r.stage)
    portrait(c,'boss',variant,1172,16,true)
    label(c,bosses[variant],1062,35,19,paper,'right')
    label(c,'BOSS',810,36,22,'#ff6358','left',true)
    gauge(c,800,51,256,15,(b?.hp||0)/(b?.maxHp||1),'#ff946b','#e61c51',10)
    label(c,b?.rage?'狂热爆发':'擂主决战',794,83,15,b?.rage?'#ff6d60':paper)
    label(c,money,1044,84,18,gold,'right',true)
    combo(c,f,1120,114)
  } else {
    cut(c,796,22,10,26,orange)
    label(c,roomNames[r.mode]||'街头混战',819,35,18,paper)
    label(c,money,1145,36,20,gold,'right',true)
    cut(c,799,63,13,13,cyan,4)
    cut(c,802,66,7,7,navy,2)
    const objective=f.objective.replace('护送飞梭','跟紧蓝圈').replace('抢占信标','站进蓝圈').replace('摧毁干扰器','攻击红色装置')
    label(c,objective,827,72,20,paper)
    if(f.combo>=2) combo(c,f,1095,72)
    else if(f.bonus) label(c,'加赛达成',1137,72,17,gold,'right')
    else label(c,'KO  '+f.kills,1137,72,20,cyan,'right',true)
  }
}
