import {drawFighter} from './fighters.js'

const TAU=Math.PI*2, ink='#140f27', ice='#62f8ff', gold='#ffe263', red='#ff3b51'
const contexts=new WeakMap()
const unit=t=>Math.max(0,Math.min(1,t))
const ease=t=>1-(1-t)**3
const rand=n=>(Math.sin(n*103.81)*456.23)%1*.5+.5
const height=a=>({tank:189,girl:167,boss:201,punk:170}[a.kind]||176)

function poly(c,color,...points) {
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fillStyle=color
  c.fill()
}

function ellipse(c,x,y,r,fill,stroke,width=2,h=r/1.8) {
  c.beginPath()
  c.ellipse(x,y,r,h,0,0,TAU)
  if(fill) { c.fillStyle=fill; c.fill() }
  if(stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke() }
}

function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
}

function text(c,str,x,y,color,size,outline=4) {
  c.font=(/[^\x00-\x7f]/.test(str)?'bold ':'normal ')+size+'px Impact, "Arial Black", "Microsoft YaHei", sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineJoin='round'
  c.lineWidth=outline
  c.strokeStyle=ink
  c.strokeText(str,x,y)
  c.fillStyle=color
  c.fillText(str,x,y)
}

function shadow(c,x,y,r) {
  c.save()
  c.translate(x,y+1)
  c.scale(1,.21)
  glow(c,0,0,r*1.45,'#0f0a28f0')
  ellipse(c,0,0,r*.79,'#0b0b2272',null,0,r*.49)
  c.restore()
}

function meter(c,x,y,ratio,armor=0) {
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.transform(1,0,-.28,1,0,0)
  c.fillStyle=ink
  c.fillRect(-36,-4,72,9)
  c.fillStyle='#78263d'
  c.fillRect(-34,-2,68,5)
  c.fillStyle='#ff5263'
  c.fillRect(-34,-2,Math.ceil(68*unit(ratio)),5)
  c.fillStyle='#ffc5a4'
  c.fillRect(-34,-2,Math.ceil(68*unit(ratio)),1.6)
  for(let i=0;i<armor;i++) {
    c.fillStyle=ink; c.fillRect(-36+i*15,5,16,7)
    c.fillStyle=ice; c.fillRect(-34+i*15,6,12,4)
  }
  c.restore()
}

function warning(c,a,t) {
  const {x,y,r}=a.warn
  const k=unit(a.windup), tint=k>.77?'#ffcb75':red
  c.save()
  if(a.motion?.ranged) {
    c.strokeStyle='#ff506a'
    c.setLineDash([11,6])
    c.lineDashOffset=-t*60
    c.lineWidth=2.5
    c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(x,y); c.stroke()
    c.setLineDash([])
  }
  ellipse(c,x,y,r,'#ed173339','#75162d',6)
  ellipse(c,x,y,r,null,tint,2.5)
  ellipse(c,x,y,r*k,'#ff395343',tint,1)
  for(let n=0;n<8;n++) {
    const b=n*TAU/8
    c.save()
    c.translate(x,y)
    c.scale(1,1/1.8); c.rotate(b)
    poly(c,tint,r+6,-7,r+6,7,r-9,0)
    c.restore()
  }
  c.restore()
}

function area(c,o,time) {
  const {x,y,r,kind,progress}=o
  const bonus=kind==='bonus'
  const color=bonus?gold:ice
  c.save()
  c.translate(x,y)
  ellipse(c,0,0,r,bonus?'#ff9e1630':'#00eaff25',ink,6)
  ellipse(c,0,0,r,null,color,2.5)
  c.setLineDash([14,8])
  c.lineDashOffset=-time*24
  ellipse(c,0,0,r-10,null,color,1.8)
  c.setLineDash([])
  for(let n=0;n<14;n++) {
    const a=n*TAU/14
    const rise=(time*1.15+n*.41)%1
    c.globalAlpha=1-rise
    c.fillStyle=color
    c.fillRect((r-5)*Math.cos(a),(r-5)*Math.sin(a)/1.8-41*rise,3,10)
  }
  c.globalAlpha=1
  c.beginPath()
  c.ellipse(0,0,r-4,(r-4)/1.8,0,-TAU/4,TAU*(progress-.25))
  c.strokeStyle='#fffde8'; c.lineWidth=6; c.stroke()
  const title=bonus?'加赛  '+Math.ceil(o.left)+' 秒':kind==='zone'?'占领':'护送'
  const w=bonus?69:50
  const h=r/1.8-6
  poly(c,ink,-w,h-12,w+6,h-12,w,h+12,-w-6,h+12)
  text(c,title,-21,h,color,15,2)
  text(c,Math.floor(progress*100)+'%',w-23,h,color,16,2)
  c.restore()
}

function prop(c,o,time) {
  c.save()
  c.translate(o.x,o.y)
  if(o.kind==='coin') {
    shadow(c,0,0,20)
    c.translate(0,-20+4*Math.sin(time*6+o.x))
    glow(c,0,0,31,'#ffb231bb')
    c.scale(.34+.66*Math.abs(Math.cos(time*4+o.y)),1)
    ellipse(c,0,0,12,'#ec8820',ink,2,12)
    ellipse(c,0,-2,10,'#ffd54d','#ffffb4',2,10)
    text(c,'$',0,-1,'#ab5116',16,0.6)
  }
  if(o.kind==='tower') {
    shadow(c,0,0,53)
    poly(c,ink,-37,1,-37,-21,-26,-34,-19,-99,19,-99,26,-34,37,-21,37,1)
    poly(c,'#853348',-23,-26,-16,-96,16,-96,23,-26)
    for(let i=0;i<3;i++) {
      const y=-88+i*21
      poly(c,'#fb6641',-15,y,-2,y+7,16,y,16,y+6,-2,y+14,-15,y+6)
    }
    c.fillStyle='#433d58'; c.fillRect(-34,-19,68,15)
    c.fillStyle=gold
    for(let i=-30;i<27;i+=12) poly(c,gold,i,-16,i+7,-16,i+2,-7,i-5,-7)
    c.fillStyle=ink; c.fillRect(-28,-111,56,19)
    c.fillStyle='#e73743'; c.fillRect(-24,-107,48,10)
    glow(c,0,-104,37+11*Math.cos(time*10),'#ff6856ee')
    text(c,'!',0,-106,'#fff9c8',24)
    meter(c,0,-129,o.progress)
  }
  if(o.kind==='drone') {
    shadow(c,0,0,44)
    c.translate(0,-47+Math.sin(time*5)*6)
    c.fillStyle=ink; c.fillRect(-46,-7,92,10)
    for(const n of [-1,1]) {
      c.fillRect(n*38-6,-15,12,21)
      ellipse(c,n*38,-16,21,'#bbffffc9',ink,1,3)
    }
    poly(c,ink,-28,-14,28,-14,16,13,-16,13)
    poly(c,'#18999f',-24,-11,24,-11,14,9,-14,9)
    poly(c,ice,-24,-11,24,-11,19,-5,-19,-5)
    c.fillStyle=ink; c.fillRect(-11,-4,22,9)
    c.fillStyle='#fffce1'; c.fillRect(-6,-2,12,4)
    glow(c,0,5,30,'#4affffc9')
    for(let i=0;i<3;i++) {
      const x=60+i*18+Math.sin(8*time)*4
      poly(c,ice,x,-8,x+12,0,x,8,x+5,0)
    }
  }
  c.restore()
}

// Reuse a transparent sprite once for the body, hit tint and floor reflection.
function sprite(cache,a,t) {
  let tile=cache.tiles.get(a)
  if(!tile) {
    const surface=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(320,244) : document.createElement('canvas')
    surface.width=320; surface.height=244
    tile=surface.getContext('2d')
    cache.tiles.set(a,tile)
  }
  tile.clearRect(0,0,320,244)
  tile.save()
  tile.translate(160,212)
  drawFighter(tile,a,t)
  tile.restore()
  if(a.flash>0) {
    tile.save()
    tile.globalCompositeOperation='source-atop'
    tile.globalAlpha=Math.min(.78,a.flash*7)
    tile.fillStyle='#fff5c6'
    tile.fillRect(0,0,320,244)
    tile.restore()
  }
  return tile.canvas
}

function figure(c,a,isPlayer,frame,t) {
  c.save()
  c.translate(Math.round(a.x),Math.round(a.y))
  if(a.hp<=0 && !isPlayer) c.globalAlpha=unit((1-a.phase)*3.6)
  const active=a.hp>0 && (a.rage || isPlayer && (a.energy>=100 || a.counter>0 || a.anim==='ult'))
  const color=isPlayer?(a.counter>0?ice:gold):red
  if(active) {
    glow(c,0,-77,110,color+'6a')
    for(let j=0;j<12;j++) {
      const v=(t*1.3+j*.31)%1,x=(j%2?-1:1)*(30+rand(j)*34)
      const y=-v*149
      poly(c,color+'ce',x,y,x+3,y-11,x-1,y-27,x-2,y-6)
    }
  }
  c.drawImage(frame,-160,-212)
  if(a.anim==='guard') {
    c.scale(a.face,1)
    c.strokeStyle=ice; c.lineWidth=3
    c.beginPath(); c.arc(-2,-95,71,-.87,.87); c.stroke()
    poly(c,ice+'46',44,-149,68,-123,69,-69,43,-45)
    c.scale(a.face,1)
  }
  if(a.anim==='heal') {
    for(let j=0;j<4;j++) {
      const x=j%2?-37:38,y=-60-((t*115+j*39)%116)
      c.fillStyle='#75ff9b'; c.fillRect(x-6,y-2,12,4); c.fillRect(x-2,y-6,4,12)
    }
  }
  c.restore()
}

function marker(c,a,isPlayer,t) {
  if(a.hp<=0) return
  const y=Math.round(a.y-height(a))
  if(isPlayer) {
    const offset=y+Math.round(3*Math.sin(t*6))
    c.save(); c.translate(a.x,offset)
    poly(c,ink,-13,-6,13,-6,0,7)
    poly(c,gold,-8,-4,8,-4,0,4)
    c.transform(1,0,-.18,1,0,0)
    text(c,'1P',-3,-18,gold,23,5)
    c.restore()
  } else {
    if(a.kind!=='boss') meter(c,a.x,y-5,a.hp/a.maxHp,a.armor)
    if(a.windup>0) text(c,'!',a.x,y-28,a.windup>.76?gold:'#ff4554',24+6*a.windup)
  }
}

const durations={hit:.65,tag:.78,slash:.155,burst:.37,guard:.23,dash:.26,coin:.64,ko:.4,ult:.41,skill:.24}
function update(cache,f,dt,events) {
  cache.kick=Math.max(0,cache.kick-dt*53)
  cache.trail=Math.max(0,cache.trail-dt)
  for(const e of cache.fx) e.age+=dt
  cache.fx=cache.fx.filter(e=>e.age<e.life)
  for(const e of events) {
    if(!durations[e.type]) continue
    let side=0
    if(e.type==='hit' || e.type==='tag') {
      const n=cache.fx.filter(b=>b.type===e.type && Math.abs(e.x-b.x)<73 && Math.abs(e.y-b.y)<88 && b.age<.45).length
      side=n%3===1?-42:n%3===2?42:0
    }
    const kick=e.type==='ult'?10:e.type==='burst'?7:e.type==='hit'?(e.crit||e.value>45?6:3):e.type==='guard'?4:0
    cache.kick=Math.max(cache.kick,kick)
    cache.fx.push({...e,side,age:0,life:durations[e.type],seed:++cache.id})
  }
  const p=f.p
  if(!cache.trail && (p.anim==='dash'||p.anim==='heavy' && p.phase<.42 ||p.anim==='run' && p.regenDelay>.2)) {
    cache.fx.push({type:'echo',x:p.x,y:p.y,pose:{kind:p.kind,face:p.face,anim:p.anim,phase:p.phase},age:0,life:.17})
    cache.trail=.04
  }
}

function debugFloor(c,f) {
  c.strokeStyle=ice
  c.lineWidth=2
  c.strokeRect(72,395,1136,245)
  for(const a of [f.p,...f.enemies,...f.objects,...f.shots]) {
    ellipse(c,a.x,a.y,a.r||29,null,ice,1.5)
    c.fillStyle='#fff'
    c.fillRect(a.x-3,a.y-3,6,6)
  }
  c.setLineDash([6,4])
  ellipse(c,f.p.x,f.p.y,f.p.motion?.r||156,null,gold,2)
  c.setLineDash([])
}

/** Draw the simulation over the stage. Coordinates are the actors' ground contact. */
export function drawArena(c,f,time,dt,events=[],shake=true,debug=false) {
  let cache=contexts.get(c)
  if(cache?.fight!==f) {
    cache={fight:f,tiles:new WeakMap(),fx:[],id:0,kick:0,trail:0}
    contexts.set(c,cache)
  }
  update(cache,f,Math.min(.1,Math.max(0,dt)),events)
  c.save()
  c.imageSmoothingEnabled=false
  if(shake && cache.kick>0) {
    c.translate(Math.round(Math.sin(time*159)*cache.kick),Math.round(Math.cos(time*123)*cache.kick*.55))
  }
  const ultimate=cache.fx.find(e=>e.type==='ult')
  if(ultimate) {
    c.save()
    c.globalAlpha=.42*(1-ultimate.age/ultimate.life)
    c.fillStyle='#0c0a2c'
    c.fillRect(-12,-12,1304,744)
    c.restore()
  }
  const actors=[f.p,...f.enemies]
  const sprites=new Map()
  for(const a of actors) {
    const frame=sprite(cache,a,time)
    sprites.set(a,frame)
    c.save()
    c.translate(a.x,a.y)
    c.scale(1,-.52)
    c.globalAlpha=.135
    c.drawImage(frame,-160,-212)
    c.restore()
    shadow(c,a.x,a.y,74)
  }
  const items=[]
  for(const o of f.objects) {
    if(o.kind==='coin'||o.kind==='tower'||o.kind==='drone') items.push(o)
    if(o.kind!=='coin' && o.kind!=='tower') area(c,o,time)
  }
  for(const a of f.enemies) if(a.warn) warning(c,a,time)
  for(const e of cache.fx) if(e.type==='echo'||e.type==='dash') effect(c,e,time)
  for(const a of [...actors,...items].sort((a,b)=>a.y-b.y)) {
    if(sprites.has(a)) figure(c,a,a===f.p,sprites.get(a),time)
    else prop(c,a,time)
  }
  for(const s of f.shots) projectile(c,s,time)
  for(const a of actors) marker(c,a,a===f.p,time)
  for(const e of cache.fx) if(e.type!=='echo' && e.type!=='dash') effect(c,e,time)
  if(debug) debugFloor(c,f)
  c.restore()
}

function projectile(c,s,t) {
  c.save()
  c.translate(s.x,s.y)
  shadow(c,0,0,s.r)
  c.translate(0,-95)
  c.rotate(Math.atan2(s.vy,s.vx))
  const color=s.friendly?ice:'#ff5593'
  const r=s.r
  glow(c,0,0,r*2.5,color+'bc')
  poly(c,color,-r*4,0,-r*1.6,-r*.22,-r*2.1,-r*.71,r*.39,-r*.9,r,0,r*.39,r*.9,-r*2,r*.52,-r,r*.32)
  ellipse(c,0,0,r*.75,'#f8ffff',color,2,r*.64)
  for(let i=0;i<3;i++) {
    const y=(i-1)*r*.68
    const x=-r*(1.2+((t*8+i*.47)%1)*3)
    poly(c,'#fff9df',x,y,x+26,y-2,x+26,y+2)
  }
  c.restore()
}

function sparks(c,k,seed,count,color,radius) {
  if(k>=1) return
  c.save()
  c.globalAlpha*=unit(2-2*k)
  for(let n=0;n<count;n++) {
    c.save()
    c.rotate((n+rand(n+seed)*.87)*TAU/count)
    const range=radius*(.5+rand(n+seed*2)*.72)
    const head=(.22+.78*ease(k))*range
    const tail=head-(1-k)*range*.6
    const width=(1-k)*(n%3===0?7:3)
    poly(c,n%3===1?'#fffbdc':color,head,0,tail+8,-width,tail,0,tail+8,width)
    c.restore()
  }
  c.restore()
}

function effect(c,e,t) {
  const k=e.age/e.life
  c.save()
  c.translate(e.x,e.y)
  c.globalAlpha*=unit((1-k)*3.3)
  if(e.type==='echo') {
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=.42*(1-k)
    drawFighter(c,e.pose,t-e.age)
  }
  if(e.type==='dash') {
    c.scale(e.face||1,1)
    c.globalAlpha*=1-k
    for(let n=0;n<12;n++) {
      const y=-10-rand(n+7)*104,x=160*k-63*rand(n)
      poly(c,n%2?ice:'#fffef0',x-86,y,x+47,y-2,x+21,y+2)
    }
  }
  if(e.type==='slash' || e.type==='skill') {
    const heavy=e.value==='heavy',kick=e.value==='kick'
    const color=e.type==='skill'?ice:e.friendly?(heavy?'#ff953b':gold):'#ff315e'
    c.scale(e.face||1,1)
    c.translate(15+44*k,kick?-91:-109)
    c.rotate(kick?-.3:e.value==='cross'?.21:-.08)
    c.scale(heavy?1.36:1,heavy?1.46:1)
    c.globalAlpha*=1-k*.6
    c.beginPath()
    c.moveTo(-21,-10)
    c.quadraticCurveTo(80,-40,136,-3)
    c.quadraticCurveTo(83,23,5,10)
    c.quadraticCurveTo(95,8,112,-4)
    c.quadraticCurveTo(86,-19,-21,-10)
    c.fillStyle=color
    c.fill()
    poly(c,'#fffdea',13,-5,102,-11,146,-2,113,0,70,3)
    poly(c,color,18,18,95,17,48,22)
    poly(c,color,34,-26,124,-20,61,-29)
  }
  if(e.type==='hit'||e.type==='guard'||e.type==='ko') {
    const hit=e.type==='hit', block=e.type==='guard'
    const color=block?ice:e.friendly?(e.crit?'#ff9948':gold):'#ff4558'
    c.translate(block?e.face*51:0,-97)
    const v=hit?k*2.65:k
    if(v<1) {
      glow(c,0,0,91*(1-v),color+'d5')
      sparks(c,v,e.seed,block?10:15,color,e.crit?137:85)
      if(v<.58) {
        const r=29*(1-v)
        poly(c,'#fffef2',-2*r,0,-r*.29,-r*.25,0,-r*1.73,r*.28,-r*.23,r*2,0,r*.29,r*.26,0,r*1.5,-r*.25,r*.25)
      }
    }
    if(hit) {
      c.translate(e.side+(e.friendly?32:-33)+14*k,-54-80*ease(k)+16*k*k)
      c.transform(1,0,-.18,1,0,0)
      text(c,(e.crit?'! ':'')+Math.ceil(e.value),0,0,e.friendly?(e.crit?gold:'#fffbe4'):'#ff6966',
        Math.round((e.crit?39:28)*(1+.27*Math.exp(-k*12))),5)
    }
  }
  if(e.type==='tag'||e.type==='coin') {
    const coin=e.type==='coin'
    const color=coin?gold:String(e.value).startsWith('+')?'#7cffbd':ice
    text(c,coin?'$+'+e.value:e.value,e.side,(coin?-35:-217)-k*43,color,coin?19:22)
  }
  if(e.type==='burst') {
    const r=Math.max(5,e.value*(.18+ease(k)*.82))
    const color=e.friendly?ice:red
    c.globalAlpha*=1-k*.77
    ellipse(c,0,0,r,color+'18',color,4)
    ellipse(c,0,0,r*.95,null,'#fffce6',2)
    for(let n=0;n<17;n++) {
      const a=TAU*(n+rand(n))/17
      const x=Math.cos(a)*r,y=Math.sin(a)*r/1.8
      const h=(1-k)*(24+rand(n+e.seed)*81)
      poly(c,n%2?'#fff6d6':color,x-6,y,x+Math.cos(a)*h*.35,y-h,x+6,y)
    }
    if(e.friendly && e.value===159) {
      poly(c,'#71dfff',-37,-660,9,-327,-16,-310,28,-198,-9,-182,0,0,32,-210,17,-198,10,-297,26,-321)
      poly(c,'#fffdea',-28,-582,23,-319,0,-305,17,-204,9,-197,0,0,2,-193,11,-203,-5,-310,16,-321)
    }
  }
  if(e.type==='ult') {
    c.translate(0,-102)
    c.globalCompositeOperation='lighter'
    sparks(c,k,3,24,gold,296)
    glow(c,0,0,147*(1-k),'#ffd663da')
  }
  c.restore()
}
