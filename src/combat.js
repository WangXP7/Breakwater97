// All distances are measured on the arena floor. Depth is foreshortened by 1.8.
const DEPTH = 1.8
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const dist = (a, b) => Math.hypot(b.x - a.x, (b.y - a.y) * DEPTH)
const aim = (a, b) => Math.atan2((b.y - a.y) * DEPTH, b.x - a.x)
const live = a => a.hp > 0
const event = (f, type, a, value, extra) => f.events.push({type, x:a.x, y:a.y, value, face:a.face, variant:a.variant, kind:a.kind, ...extra})
const tag = (f, a, text) => event(f, 'tag', a, text)
const restore = (p, amount) => { if(!live(p))return; p.hp = Math.min(p.maxHp, p.hp + amount) }
const charge = (p, amount) => { p.energy = Math.min(100, p.energy + amount) }

function translate(a, angle, distance) {
  a.x = clamp(a.x + Math.cos(angle)*distance, 72, 1208)
  a.y = clamp(a.y + Math.sin(angle)*distance / DEPTH, 395, 640)
}

function fighter(kind,x,y,maxHp) {
  return {kind,x,y,maxHp,hp:maxHp,armor:0,variant:0,anim:'idle',phase:0,face:1,
    stride:0, flash:0, windup:0, warn:null, motion:null, inv:0, stagger:0}
}

export const volleySpread=a=>a.kind==='boss'?(a.variant===1?2:1):0
export const shotAngle=(center,index)=>center+index*.28

function motion(a,anim,duration,extra) {
  a.anim = anim
  a.phase = 0
  a.windup = 0
  a.warn = null
  a.motion = {duration,elapsed:0,fired:false,...extra}
}

function roomObjects(mode,stage) {
  const objs = []
  const place = (kind,x,y,r,extra) => objs.push({kind,x,y,r,progress:0,...extra})
  if(mode==='capture') place('zone',815,508,149)
  if(mode==='escort') place('drone',312,505,166)
  if(mode==='smash') {
    const hp = 65 + 4*stage
    for (const [x,y] of [[587,430],[985,572]]) place('tower',x,y,42,{hp,maxHp:hp,progress:1})
  }
  if(mode==='fight' || mode==='elite') place('bonus',652,511,126,{left:11})
  return objs
}

// Spawn order and crit rolls are seeded per room for consistent retries.
function roll(f) {
  f.seed = (Math.imul(f.seed,1664525)+1013904223) >>> 0
  return f.seed / 4294967296
}

function spawnWave(f) {
  const {stage, mode,rank} = f.opts
  const tier = Math.floor((stage-1)/9)
  const patterns = [
    ['punk','punk'], ['punk','guard'], ['punk','shooter','punk'],
    ['guard','shooter','punk'], ['guard','punk','guard'], ['punk','punk','shooter','guard']
  ]
  let kinds = patterns[Math.min(5, Math.floor((stage-1)/2)+f.wave)]
  if(stage>8) kinds = patterns[3+(stage+f.wave)%3]
  if(mode==='elite') kinds = ['guard','shooter','guard']
  if(mode==='boss') kinds = ['boss']
  if(rank===4) kinds = [...kinds,mode==='boss'?'shooter':'punk']
  f.wave++
  const points = [[765,532],[1022,452],[964,607],[611,421],[1168,532]]
  for(const [i,kind] of kinds.entries()) {
    const boss=kind==='boss'
    const hp = boss ? 1100 + tier*516 : (101 + stage*4.1)
      * ({punk:1,guard:1.32,shooter:.82}[kind]) * (mode==='elite' ? 1.2 : 1)
    const [x,y] = points[i]
    const a = fighter(kind,x,y,Math.round(hp * [.75,1,1,1.25,1.25][rank]))
    a.id = f.nextId++
    a.variant = tier
    a.armor = kind === 'guard' || boss && tier===0 ? 3 : 0
    a.face = -1
    a.cooldown = .5+i*.38
    a.turn = 0
    a.rage = false
    a.coin = boss ? 68 + tier*10 : Math.round((mode==='elite' ? 42 : 24+tier*4) / (kinds.length*f.waveCount))
    f.enemies.push(a)
  }
}

export function createFight(opts={}) {
  const opt = {stage:1,mode:'fight',kind:'hero',energy:0,heals:3,atk:1,def:0,speed:1,
    cool:1,crit:0,leech:0,skill:0,heavy:0,ult:0,easy:false,...opts}
  opt.rank=clamp(Math.trunc(opts.rank ?? (opts.easy?0:1)),0,4)
  opt.easy=opt.rank===0
  const p = fighter(opt.kind,242,518,opt.maxHp ?? ({girl:175,tank:235}[opt.kind] || 200))
  const cd = Math.max(.28,opt.cool)
  Object.assign(p,{hp:opt.hp ?? p.maxHp, energy:opt.energy,heals:opt.heals,stamina:100,
    skillCd:0,skillMax:[4,5,4.5][opt.skill]*cd, heavyCd:0,heavyMax:[2.3,2.6,3.1][opt.heavy]*cd,dashCd:0,dashMax:.47*cd,
    counter:0,counterKind:'', guardTime:0, chain:0,chainTime:0,regenDelay:0,locked:false})
  const f = {opts:opt,p,enemies:[],shots:[],objects:roomObjects(opt.mode,opt.stage),events:[],
    combo:0,comboTime:0,best:0,kills:0,time:0,won:false,lost:false,bonus:false,coins:0,
    tally:{parries:0,slips:0,replies:0,sips:0,hurt:0,ultimates:0},bounty:0,
    objective:'',stop:0,queue:{},waves:[],nextId:1,wave:0,seed:39817+opt.stage*179,
    waveCount:opt.stage>=5 && opt.stage%3===2 && opt.mode==='fight' ? 2 : 1}
  spawnWave(f)
  objective(f,0)
  return f
}

function targets(f) {
  return f.enemies.filter(live).concat(f.objects.filter(a => a.kind==='tower' && live(a)))
}

function nearest(f,i,reach) {
  const p=f.p
  let target, best=Infinity
  const pointer = i.aimX!=null && i.aimY!=null
  const theta = pointer ? aim(p,{x:i.aimX,y:i.aimY}) : Math.atan2(i.y,i.x)
  for(const a of targets(f)) {
    const d=dist(p,a)
    if(d>reach) continue
    const penalty = pointer || i.x || i.y ? (1-Math.cos(aim(p,a)-theta))*51 : 0
    const score = d+penalty+(d>158 ? 56 : 0)
    if(score<best) { target=a; best=score }
  }
  return target
}

function counter(p,kind,duration,perfect=false) {
  p.precise=perfect
  p.counter = duration
  p.counterKind = kind
}

function stagger(a,duration) {
  a.stagger = duration
  motion(a,'hurt',duration)
}

function hitEnemy(f,a,power,impact='light',origin=f.p) {
  if(!live(a)) return
  const p=f.p, tower=a.kind==='tower'
  const crit=roll(f)<f.opts.crit
  let damage = Math.round(power*f.opts.atk*(crit?1.65:1)*(f.opts.easy?1.15:1))
  const heavy=impact==='heavy'
  const behind=(origin.x-a.x)*a.face < -12
  let broken=false
  if(a.armor>0 && impact!=='magic') {
    a.armor = Math.max(0,a.armor - (behind ? 3 : heavy ? 2 : 1))
    if(!a.armor) {
      broken=true
      tag(f,a,'破防')
    } else {
      damage=Math.ceil(damage*.3)
    }
  }
  damage = Math.min(a.hp,Math.max(1,damage))
  a.hp-=damage
  a.flash=.105
  event(f,'hit',a,damage,{friendly:true,crit})
  f.stop=Math.max(f.stop, heavy || crit ? .055 : .024)
  f.combo++
  f.best=Math.max(f.best,f.combo)
  f.comboTime=1.7
  charge(p,impact==='magic'?4:heavy?10:7)
  if(!tower && f.opts.leech) restore(p,damage*f.opts.leech)
  if(!live(a)) {
    event(f,'ko',a)
    if(tower) { a.progress=0; return }
    f.kills++
    motion(a,'ko',.59)
    a.deadTime=.59
    f.objects.push({kind:'coin',x:a.x,y:a.y,r:26,value:a.coin,progress:0})
  } else if(!tower) {
    const boss=a.kind==='boss'
    if(!boss && !a.armor && (broken || heavy || !a.windup)) {
      stagger(a,broken?.83:heavy?.41:.155)
      translate(a,aim(origin,a),heavy?42:8)
    } else if(boss && heavy && a.windup && !a.rage && a.turn%3===0) {
      stagger(a,.42)
      tag(f,a,'截招')
    }
  } else {
    a.progress=a.hp/a.maxHp
  }
}

function hurt(f,source,damage,from,projectile) {
  const p=f.p
  if(!live(p)) return
  if(p.anim==='dash') {
    if(!p.motion.grazed) {
      p.motion.grazed=true
      p.stamina=Math.min(100,p.stamina+24)
      charge(p,19)
      tag(f,p,'擦身')
      counter(p,'dodge',.68,true)
      f.tally.slips++
      event(f,'perfect',p,'闪身')
    }
    return
  }
  if(p.inv>0) return
  if(p.anim==='guard' && (from.x-p.x)*p.face>=-22) {
    event(f,'guard',p)
    if(p.guardTime < .205) {
      counter(p,'parry',1.08,true)
      f.tally.parries++
      event(f,'perfect',p,'格挡')
      tag(f,p,'精准防守')
      p.inv=.28
      charge(p,22)
      p.stamina=Math.min(100,p.stamina+18)
      if(live(source)) {
        source.armor=0
        stagger(source,source.kind==='boss'?.74:1.05)
      }
      if(projectile) shoot(f,p,aim(p,source),true,59,710,17)
      f.stop=.072
      return
    }
    p.stamina=Math.max(0,p.stamina-15)
    p.regenDelay=.6
    if(p.stamina>0) {
      charge(p,5)
      p.inv=.15
      translate(p,aim(from,p),11)
      return
    }
    p.locked=true
    tag(f,p,'防线崩溃')
  }
  const d = Math.max(1,Math.round(damage*(1-clamp(f.opts.def,0,.83))*[.55,1,1.28,1.4,1.4][f.opts.rank]))
  p.hp=Math.max(0,p.hp-d)
  f.tally.hurt++
  p.inv=.52
  p.flash=.18
  charge(p,8)
  f.combo=0
  f.stop=.059
  event(f,'hit',p,d,{friendly:false})
  translate(p,aim(from,p),24)
  if(live(p)) stagger(p,.22)
  else { motion(p,'ko',.56); event(f,'ko',p) }
}

function shoot(f,source,angle,friendly,damage,speed,r,pierce=false) {
  f.shots.push({x:source.x,y:source.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed/DEPTH,
    r,friendly,damage,source,life:2.3,pierce,hit:[]})
}

function updateShots(f,dt) {
  // Snapshot the initial count so a reflected shot starts on the next tick.
  const count=f.shots.length
  for(let i=0;i<count;i++) {
    const s=f.shots[i]
    if(s.life<=0) continue
    s.x+=s.vx*dt
    s.y+=s.vy*dt
    s.life-=dt
    if(s.friendly) {
      for(const a of targets(f)) {
        if(dist(a,s)>s.r+40 || s.hit.includes(a)) continue
        hitEnemy(f,a,s.damage,'magic',s)
        if(!s.pierce) { s.life=0; break }
        s.hit.push(a)
      }
    } else if(dist(s,f.p)<s.r+29) {
      hurt(f,s.source,s.damage,{x:s.x-.02*s.vx,y:s.y-.02*s.vy},true)
      s.life=0
    }
    if(s.x<0 || s.x>1280 || s.y<340 || s.y>708) s.life=0
  }
  f.shots=f.shots.filter(s=>s.life>0)
}

function deflectShots(f,radius) {
  for(const s of f.shots) {
    if(!s.friendly && s.life>0 && dist(s,f.p)<radius+s.r) {
      s.life=0
      charge(f.p,5)
      event(f,'guard',s)
    }
  }
}

function burst(f,at,r,power) {
  event(f,'burst',at,r,{friendly:true})
  for(const a of targets(f)) if(dist(a,at)<=r+22) hitEnemy(f,a,power,'magic',at)
  for(const s of f.shots) if(!s.friendly && dist(at,s)<r) s.life=0
}

function strike(f,m) {
  const p=f.p
  event(f,'slash',p,p.anim,{friendly:true})
  if(m.slam) event(f,'burst',p,m.r,{friendly:true})
  deflectShots(f,m.r)
  let hitRival=false
  for(const a of targets(f)) {
    if(dist(p,a)>m.r) continue
    const angle=Math.cos(aim(p,a)-m.angle)
    if(angle<-.12 && dist(p,a)>58 && !m.round) continue
    if(a.kind!=='tower')hitRival=true
    if(m.slam && a.armor) a.armor=1
    hitEnemy(f,a,m.power,m.heavy ? 'heavy' : 'light')
  }
  if(m.precise && hitRival) {
    f.tally.replies++
    event(f,'reply',p,f.tally.replies)
    if(!f.opts.practice && !f.bounty){
      f.bounty=12
      event(f,'bounty',p,f.bounty)
    }
  }
  if(m.finisher) {
    counter(p,'follow',.91)
    tag(f,p,'接招')
  }
}

function impactPlayer(f,m) {
  const p=f.p
  if(p.anim==='cast') {
    if(f.opts.skill===0) shoot(f,p,m.angle,true,72,810,31,true)
    else if(f.opts.skill===1) burst(f,p,246,81)
    else {
      for(let k=0;k<3;k++) f.waves.push({wait:k*.15,r:175,power:26,follow:true})
    }
    event(f,'skill',p,f.opts.skill)
    p.skillCd=p.skillMax
  } else if(p.anim==='ult') {
    event(f,'ult',p,f.opts.ult)
    f.tally.ultimates++
    if(f.opts.ult===1) {
      for(let k=0;k<5;k++) f.waves.push({wait:k*.27,r:159,power:45,lock:true})
    } else if(f.opts.ult===2) {
      f.waves.push({wait:0,r:655,power:179})
    } else {
      for(let k=0;k<4;k++) f.waves.push({wait:k*.235,r:349,power:k===3?76:41,follow:true})
    }
    p.inv=1.05
  } else strike(f,m)
}

function advancePlayer(f,dt) {
  const p=f.p, m=p.motion
  if(!m) return
  m.elapsed+=dt
  p.phase=clamp(m.elapsed/m.duration,0,1)
  if(p.anim==='dash') translate(p,m.angle,dt*884)
  else if(p.anim==='heal') {
    if(m.sips<3 && m.elapsed>=[.235,.545,.875][m.sips]) {
      if(!m.sips) { p.heals--; f.tally.sips++ }
      m.sips++
      const before=p.hp
      restore(p,Math.ceil(p.maxHp*.145))
      tag(f,p,'+'+Math.ceil(p.hp-before))
    }
  } else if(m.strike) {
    if(p.phase<.4 && m.travel) translate(p,m.angle,dt*m.travel/(m.duration*.4))
    if(!m.fired && p.phase>=.395) {
      m.fired=true
      impactPlayer(f,m)
    }
  }
  if(p.phase>=1 && live(p)) { p.motion=null; p.anim='idle'; p.phase=0 }
}

function trigger(f,i,dt) {
  const p=f.p,q=f.queue
  if(!live(p)) return
  const moving = !!(i.x||i.y), dir=moving ? Math.atan2(i.y,i.x) : p.face===1?0:Math.PI
  const foe=nearest(f,i,480)
  const angle = foe ? aim(p,foe) : i.aimX!=null && i.aimY!=null ? aim(p,{x:i.aimX,y:i.aimY}) : dir
  const face = Math.cos(angle)>=0?1:-1
  const m=p.motion
  const cancelable = !m || p.anim==='heal' || (p.anim==='cast' && !m.fired) || (m.strike && p.phase>.5 && p.anim!=='ult')
  if(q.dash && !p.dashCd && p.stamina>=24 && cancelable) {
    p.dashCd=p.dashMax
    p.stamina-=24
    p.regenDelay=.38
    q.dash=0
    if(moving && i.x) p.face=Math.sign(i.x)
    motion(p,'dash',.195,{angle:dir})
    counter(p,'dodge',.55)
    p.inv=.222
    event(f,'dash',p)
    return
  }
  const followNow=p.anim==='dash' && (i.attack || q.attack) && p.phase>.42
  if((i.guard || q.guard) && !p.locked && cancelable && !((i.attack || q.attack) && p.counter>0)) {
    q.guard=0
    if(p.anim!=='guard') p.guardTime=0
    p.motion=null
    p.anim='guard'
    p.guardTime+=dt
    p.face=i.x ? Math.sign(i.x) : face
    return
  }
  const linkHeavy = q.heavy && !p.heavyCd && m?.strike && m.fired && p.anim!=='ult'
  if(m && !followNow && !linkHeavy) return
  p.anim='idle'
  p.phase=0
  p.face=face
  if(q.ult && p.energy>=100) {
    q.ult=0
    p.energy=0
    motion(p,'ult',[.53,.46,.79][f.opts.ult],{strike:true,angle,tech:f.opts.ult})
    p.inv=.56
    return
  }
  if(q.skill && !p.skillCd) {
    q.skill=0
    motion(p,'cast',.52,{strike:true,angle,tech:f.opts.skill,travel:f.opts.skill===2?99:0})
    return
  }
  if(q.heal && p.heals>0 && p.hp<p.maxHp) {
    q.heal=0
    motion(p,'heal',1.05,{sips:0})
    return
  }
  const heavy=q.heavy && !p.heavyCd
  if(heavy || i.attack || q.attack) {
    const bonus=!heavy && p.counter>0 && p.counterKind
    const special=heavy ? f.opts.heavy : -1
    const reach = heavy ? [193,162,232][special] : bonus ? 189 : 156
    const d=foe ? dist(p,foe) : 0
    const travel=bonus?170:heavy?[113,334,72][special]:78
    if(!heavy && !bonus && foe && d>reach+travel-15 && (!moving || Math.cos(dir-angle)>.7)) {
      p.anim='run'
      translate(p,angle,dt*316*f.opts.speed)
      return
    }
    q.attack=0
    const n=heavy || bonus ? 3 : p.chainTime>0 ? p.chain : 0
    const power=heavy?[53,64,76][special]:bonus==='parry'?76:bonus==='dodge'?50:bonus==='follow'?59:[21,23,30,43][n]
    const dur=(heavy?[.475,.401,.714][special]:[.287,.312,.363,.475][n])*({girl:.91,tank:1.09}[p.kind] || 1)
    const chain=p.kind==='girl'?['kick','cross','kick','heavy']:p.kind==='tank'?['punch','cross','heavy','heavy']:['punch','cross','kick','heavy']
    const anim=chain[n]
    motion(p,anim,dur,{strike:true,angle,r:reach,power:power*({girl:.94,tank:1.14}[p.kind] || 1),
      travel:foe?clamp(d-96,0,travel):special===1?travel:17, heavy:n===3, round:n>=2 && special!==1,
      tech:special,slam:special===2,finisher:!!heavy,precise:!!bonus && p.precise})
    if(special===1) p.inv=.2
    p.chain=(n+1)%4
    p.chainTime=dur+.58
    if(heavy) { q.heavy=0; p.heavyCd=p.heavyMax }
    if(bonus) { p.counter=0; tag(f,p,bonus==='parry'?'反击':'追击') }
    return
  }
  if(moving) {
    const sprint=i.sprint && p.stamina>0 && !p.locked
    if(sprint) {
      p.stamina=Math.max(0,p.stamina-dt*25)
      p.regenDelay=.26
      if(!p.stamina) p.locked=true
    }
    p.anim='run'
    if(i.x) p.face=Math.sign(i.x)
    translate(p,dir,dt*(sprint?485:296)*f.opts.speed)
  }
}

function cpu(f,a,dt) {
  const p=f.p, m=a.motion, boss=a.kind==='boss'
  a.cooldown=Math.max(0,a.cooldown-dt)
  if(m) {
    m.elapsed+=dt
    // Hold the anticipation until the warning fills. The painted strike peaks
    // at the same instant as the simulation's impact, at every difficulty.
    a.phase=m.delay
      ? m.elapsed<m.delay ? .17*Math.min(1,m.elapsed/.19)+.225*clamp((m.elapsed-m.delay+.12)/.12,0,1)
        : Math.min(1,.395+.605*(m.elapsed-m.delay)/(m.duration-m.delay))
      : Math.min(1,m.elapsed/m.duration)
    if(a.warn) {
      a.windup=Math.max(.01,m.elapsed/m.delay)
      if(a.windup>=1) {
        const center=a.warn
        a.warn=null
        a.windup=0
        const damage=(boss?18:11)+Math.floor(f.opts.stage*.26)
        if(m.ranged) {
          const spread=volleySpread(a)
          for(let j=-spread;j<=spread;j++)
            shoot(f,a,shotAngle(m.angle,j),false,damage,385+(boss?40*a.variant:0),17)
        } else {
          event(f,m.ring?'burst':'slash',m.ring?center:a,m.ring?center.r:a.anim,{friendly:false})
          if(dist(center,p)<=center.r) hurt(f,a,damage,a)
          if(m.ring && a.variant===2 && a.rage) {
            for(let j=0;j<10;j++) shoot(f,a,j*Math.PI/5,false,damage,300,15)
          }
        }
      }
    }
    if(a.phase>=1) { a.motion=null; a.anim='idle' }
    return
  }
  const d=dist(a,p), angle=aim(a,p)
  a.face=p.x>a.x?1:-1
  if(boss && !a.rage && a.hp<a.maxHp*.5) {
    a.rage=true
    tag(f,a,['钢臂重铸','骤雨连弹','蚀日轮'][a.variant])
    if(a.variant===0) a.armor=3
    a.cooldown=0
  }
  // The three district champions favour close pressure, ranged volleys and shock waves.
  const pattern = boss ? [['heavy','heavy','ring'],['shot','heavy','shot','ring'],['ring','shot','heavy']][a.variant] : null
  const move = pattern?.[a.turn%pattern.length]
  const ranged = a.kind==='shooter' || move==='shot'
  const ring = move==='ring'
  const reach=ranged?595:ring?210:boss?155:122
  if(!a.cooldown && d<reach) {
    const delay=(ranged?.76:ring?.92:.66)*(a.rage?.82:1)*(f.opts.rank>=3?.86:1)
    motion(a,ranged?'cast':ring?'ult':boss?'heavy':'punch',delay+.38,{angle,delay,ranged,ring})
    a.warn={x:ring?a.x:p.x,y:ring?a.y:p.y,r:ring?(a.variant===2?279:226):boss?115:86}
    a.windup=.01
    a.turn++
    a.cooldown=delay+(a.rage?.61:boss?.91:ranged?1.64:1.29)
  } else if(d>reach*.84 || d<73) {
    a.anim='run'
    const speed=(boss?185:126)+f.opts.stage*1.4
    translate(a,angle,dt*(d<73?-85:speed))
  } else a.anim='idle'
}

function objective(f,dt) {
  const p=f.p
  let mission='',complete=true
  const alive=f.enemies.filter(live)
  const clear=!alive.length && f.wave===f.waveCount
  for(const o of f.objects) {
    const inside=dist(p,o)<o.r
    if(o.kind==='coin') {
      if(inside || clear) {
        o.progress=1
        f.coins+=o.value
        event(f,'coin',o,o.value)
      } else if(dist(p,o)<215) translate(o,aim(o,p),dt*461)
    } else if(o.kind==='bonus') {
      o.left-=dt
      if(inside) o.progress+=dt/1.68
      if(o.progress>=1) {
        f.bonus=true
        tag(f,p,'加赛奖励')
      }
    } else if(o.kind==='tower') {
      if(o.hp>0) { mission='摧毁干扰器'; complete=false }
    } else {
      const escort=o.kind==='drone'
      if(inside) o.progress=Math.min(1,o.progress+dt/(escort?5.5:3.75))
      if(escort) o.x=312+o.progress*715
      if(o.progress<1) {
        complete=false
        mission=(escort?'护送飞梭':'抢占信标')+' '+Math.floor(o.progress*100)+'%'
      }
    }
  }
  f.objects=f.objects.filter(o=>o.kind==='tower'?live(o):o.kind==='bonus'?o.left>0&&!f.bonus:o.kind!=='coin'||!o.progress)
  if(!alive.length && !clear){
    spawnWave(f)
    tag(f,p,'增援到场')
  }
  if(complete && clear && live(p)) {
    f.won=true
    f.coins+=f.bounty
    f.shots=[]
    f.objective='全场制胜'
  } else f.objective=mission || (f.opts.mode==='boss'?'击败擂主':'击倒对手')+' · '+f.enemies.filter(live).length
}

function tick(f,i,dt) {
  const p=f.p
  if(f.stop>0) { f.stop-=dt; return }
  f.time+=dt
  for(const a of [p,...f.enemies]) {
    a.inv=Math.max(0,a.inv-dt)
    a.flash=Math.max(0,a.flash-dt)
  }
  for(const k of ['counter','chainTime','dashCd','skillCd','heavyCd','regenDelay'])
    p[k]=Math.max(0,p[k]-dt)
  if(!p.regenDelay) p.stamina=Math.min(100,p.stamina+dt*23)
  if(p.stamina>19) p.locked=false
  f.comboTime-=dt
  if(f.comboTime<=0) f.combo=0
  const oldX=p.x,oldY=p.y
  advancePlayer(f,dt)
  trigger(f,i,dt)
  if(p.anim==='run')p.stride+=Math.hypot(p.x-oldX,(p.y-oldY)*DEPTH)*.047
  for(const k in f.queue) f.queue[k]=Math.max(0,f.queue[k]-dt)
  for(const w of f.waves) {
    w.wait-=dt
    if(w.wait<=0) {
      const target=w.lock ? nearest(f,{x:0,y:0},1500) : p
      if(target) burst(f,target,w.r,w.power)
    }
  }
  f.waves=f.waves.filter(w=>w.wait>0)
  for(const a of f.enemies) {
    if(!live(a)) {
      a.deadTime-=dt
      a.phase=clamp(1-a.deadTime/.59,0,1)
      continue
    }
    const beforeX=a.x,beforeY=a.y
    cpu(f,a,dt)
    if(a.anim==='run')a.stride+=Math.hypot(a.x-beforeX,(a.y-beforeY)*DEPTH)*.058
    for(const b of f.enemies) {
      if(b.id>=a.id || !live(b)) continue
      const d=dist(a,b)
      if(d<79) {
        const dir=aim(a,b)
        translate(a,dir,-(79-d)*dt*5)
        translate(b,dir,(79-d)*dt*5)
      }
    }
  }
  f.enemies=f.enemies.filter(a=>live(a)||a.deadTime>0)
  updateShots(f,dt)
  if(!live(p)) {
    p.phase=1
    f.lost=true
    f.objective='倒地'
    return
  }
  objective(f,dt)
}

// Buffer taps across hit-stop. Limit catch-up after tab switches and substep
// slow frames so that a projectile cannot skip through the player.
export function step(f,input={},dt=0) {
  if(f.won || f.lost) return f
  const i={x:0,y:0,...input}
  const p=f.p
  for(const key of ['attack','heavy','skill','ult','dash','heal','guard']){
    if(!i[key])continue
    let keep=key==='attack'||key==='guard'?.064:.16
    // A ready technique tapped during impact can execute on the first free tick.
    // Do not cancel hit-stun or queue an unavailable ability until it recharges.
    if(p.anim==='hurt'&&p.motion&&(
       key==='ult'&&p.energy>=100 || key==='skill'&&!p.skillCd ||
       key==='heavy'&&!p.heavyCd || key==='dash'&&!p.dashCd&&p.stamina>=24)){
      keep=Math.max(keep,p.motion.duration-p.motion.elapsed+1/90)
    }
    f.queue[key]=keep
  }
  const elapsed=clamp(dt,0,.12)
  const n=Math.ceil(elapsed*90)
  for(let k=0;k<n && !f.won && !f.lost;k++) tick(f,i,elapsed/n)
  return f
}
