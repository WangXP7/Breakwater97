// Run from the project directory with node tests/rules.mjs. No DOM or test-only cheats.
import assert from 'node:assert/strict'
import {
  area, pos, fighters, fresh, newRun, paths, chooseRoute, draft, learn, next, complete,
  purchase, gain, settle, goods, roomNames
} from '../src/data.js'
import {createFight, step} from '../src/combat.js'

function restore(value) {
  const copy = JSON.parse(JSON.stringify(value))
  assert.deepEqual(copy, value, 'Save contains non-JSON state')
  return copy
}

const coverage = { rooms:new Set(), queue:new Set(), moves:new Set(), waves:0, fights:0 }
const distance = (a,b) => Math.hypot(b.x-a.x, 1.8*(b.y-a.y))
const toward = (a,b) => ({
  x:Math.abs(b.x-a.x)<8 ? 0 : Math.sign(b.x-a.x),
  y:Math.abs(b.y-a.y)<5 ? 0 : Math.sign(b.y-a.y)
})

// Only send the inputs a player has. No direct writes to HP, cooldowns or enemies.
function play(f) {
  const {p} = f
  const targets = f.enemies.filter(a=>a.hp>0)
  const target = targets.sort((a,b)=>distance(p,a)-distance(p,b))[0]
    ?? f.objects.find(o=>o.kind==='tower' && o.hp>0)
  if(!target) {
    const point = f.objects.find(o=>['zone','drone'].includes(o.kind) && o.progress<1)
    return point ? toward(p,point) : {}
  }
  const move = toward(p,target)
  const d = distance(p,target)
  if(p.hp < .56*p.maxHp && p.heals) return {heal:true}
  if(p.energy>=100 && d<300) return {ult:true}
  const danger = targets.find(a=>a.warn && a.windup>.81 && distance(p,a.warn)<a.warn.r)
  if(danger && !p.counter && !p.inv) return {...toward(p,danger),guard:true}
  if(!p.skillCd && d < [600,225,210][f.opts.skill]) return {...move,skill:true}
  if(!p.heavyCd && d < [235,358,220][f.opts.heavy]) return {...move,heavy:true}
  if(d>212) return {...move,sprint:true}
  return {...move,attack:true}
}

function simulate(r,controller=play) {
  const f = createFight(r)
  assert.deepEqual(createFight(restore(r)),f,'Reload must restore the same room entry')
  for(let i=0; i<30*120 && !f.lost && !f.won; i++) {
    step(f,controller(f),1/30)
    coverage.moves.add(f.p.anim)
    assert.ok(f.p.hp>=0 && f.p.hp<=f.p.maxHp)
    assert.ok(f.p.energy>=0 && f.p.energy<=100)
    assert.ok(f.p.heals>=0)
    f.events.length=0
  }
  assert.notEqual(f.won, f.lost, `No result on ${r.stage} ${r.mode} (${f.objective})`)
  const stop = [f.time,f.kills,f.coins,f.p.hp]
  step(f,{attack:true},.1)
  assert.deepEqual([f.time,f.kills,f.coins,f.p.hp],stop,'Resolved fights must be inert')
  if(f.won) {
    assert.equal(f.wave,f.waveCount)
    assert.ok(f.enemies.every(a=>a.hp===0))
    assert.ok(f.objects.every(o=>o.kind!=='tower' && (!['drone','zone'].includes(o.kind)||o.progress===1)))
    if(f.wave>1) coverage.waves++
  }
  coverage.fights++
  return f
}

function shop(r) {
  for(const id of [2,3,0,1]) {
    const before = restore(r), price=goods[id][2]
    const paid = purchase(r,id)
    assert.equal(paid,before.coins>=price)
    if(!paid) {
      assert.deepEqual(r,before)
      continue
    }
    assert.equal(r.coins,before.coins-price)
    if(id===0) assert.equal(r.heals,before.heals+1)
    if(id===1) assert.equal(r.hp,Math.min(r.maxHp,before.hp+70))
    if(id===2) assert.equal(r.atk,before.atk+.12)
    if(id===3) assert.deepEqual(r.queue,[...before.queue,'card'])
    const paidState = restore(r)
    assert.equal(purchase(r,id),false)
    assert.deepEqual(r,paidState,'Only one purchase per item per room')
  }
}

// Mirror the route UI. Finish each reward before allowing the next room to open.
function collect(r) {
  const stage=r.stage
  while(r.queue.length) {
    assert.equal(r.at,'reward')
    assert.equal(r.stage,stage)
    const kind=r.queue[0]
    coverage.queue.add(kind)
    if(kind!=='badge') {
      const options=draft(r)
      assert.deepEqual(options,draft(restore(r)))
      assert.equal(new Set(options).size,kind==='level'?2:3)
      const id=[0,10,2,6,7,1,4,9,8,11,5,3].find(id=>options.includes(id))
      assert.notEqual(id,undefined)
      learn(r,id)
    }
    r.queue.shift()
    next(r)
  }
  assert.equal(r.stage, Math.min(stage+1,27))
  assert.equal(r.at,stage===27?'ending':'route')
}

function campaign(rank,picks,seed,story) {
  let m=fresh()
  m.rank=rank
  m.picks=picks
  m.run=newRun(m,seed)
  const visited = new Set()
  for(let stage=1; stage<=27; stage++) {
    m=restore(m)
    const r=m.run
    assert.equal(r.stage,stage)
    assert.equal(r.cleared,stage-1)
    assert.equal(r.at,'route')
    assert.equal(r.history.length,stage-1)
    assert.ok(!visited.has(stage))
    visited.add(stage)
    const choices=paths(r), i=pos(stage), region=area(stage)
    assert.equal(region,Math.floor((stage-1)/9))
    assert.equal(choices.length,i===9?1:2)
    assert.equal(new Set(choices.map(c=>c[0])).size,choices.length)
    for(const [index,[mode,prize]] of choices.entries()) {
      const branch=restore(r)
      chooseRoute(branch,index)
      assert.deepEqual([branch.mode,branch.prize],[mode,prize])
    }
    const second=(i===2 && region===0) || (i===4 && !story) || (i===6 && region===1)
    chooseRoute(r,second?1:0)
    coverage.rooms.add(r.mode)
    if(r.at==='combat') {
      const f=simulate(r)
      assert.ok(f.won,`${r.kind}, rank ${r.rank}, stage ${stage} ${r.mode}: bot KO after ${f.time.toFixed(1)}s`)
      const coinsBefore=r.coins, cash=r.prize==='cash'?45:0
      complete(r,f)
      assert.equal(r.coins,coinsBefore+f.coins+cash)
      if(i===9) assert.equal(r.badges.length,region+1)
      if(r.history.at(-1)==='elite') assert.deepEqual(r.queue.slice(0,2),['card','card'])
    } else {
      if(r.at==='shop') shop(r)
      else if(r.at==='story') {
        const [item,cost]=[['coins',25],['heals',1],['hp',12]][region]
        assert.ok(r[item]>=cost+(item==='hp'?1:0))
        gain(r,item,-cost)
        r.clues.push(region)
      } else assert.equal(r.at,'rest')
      complete(r)
    }
    if(r.queue.length) collect(r)
    assert.equal(r.cleared,stage)
    assert.equal(r.history.length,stage)
  }
  const r=m.run
  assert.equal(r.at,'ending')
  assert.equal(visited.size,27)
  assert.equal(r.badges.length,3)
  assert.equal(r.clues.length,story?3:0)
  assert.equal(r.queue.length,0)
  const result=settle(m,true,story?'clues':'regular')
  assert.equal(result.cleared,27)
  assert.equal(result.won,true)
  assert.equal(m.run,null)
  assert.equal(m.stars,result.stars)
  assert.deepEqual(restore(m).logs[0],result)
  console.log(`PASS ${r.kind} rank=${rank}: ${r.cleared} rooms, ${r.kills} KOs, ${r.badges.length} bosses, ${r.clues.length} clues, ${r.hp}/${r.maxHp} HP`)
}

// Stop at visible input windows so movement, recovery and timing mechanics are
// exercised in addition to the campaign bot's damage-oriented move selection.
function advance(f,until,input={}) {
  for(let i=0;i<600;i++) {
    if(until(f)) return
    assert.ok(!f.won && !f.lost)
    step(f,input,1/60)
    coverage.moves.add(f.p.anim)
  }
  assert.fail('An expected timing window did not appear')
}

function techniques() {
  const dash=createFight()
  advance(dash,f=>f.p.anim==='dash',{x:1,dash:true})
  assert.ok(dash.p.stamina<100 && dash.p.dashCd>0)
  advance(dash,f=>f.p.anim==='heavy',{attack:true})
  assert.ok(dash.p.x>300 && dash.p.counter===0)

  const block=createFight()
  advance(block,f=>f.enemies.some(a=>a.windup>.85))
  advance(block,f=>f.p.counterKind==='parry',{guard:true,x:1})
  assert.equal(block.p.hp,block.p.maxHp)
  assert.ok(block.p.energy>=22)
  advance(block,f=>f.p.anim==='heavy',{attack:true})
  assert.equal(block.p.counter,0)

  const heal=createFight()
  advance(heal,f=>f.p.hp<f.p.maxHp)
  const before=heal.p.hp
  advance(heal,f=>f.p.anim==='heal',{heal:true})
  advance(heal,f=>f.p.anim==='dash',{x:-1,dash:true})
  assert.equal(heal.p.heals,3,'Interrupted before the first sip')
  advance(heal,f=>f.p.anim==='heal',{heal:true})
  advance(heal,f=>f.p.heals===2)
  assert.ok(heal.p.hp>before)

  // A room may award a route prize and a time-limited objective together.
  const r=newRun(fresh(),17)
  chooseRoute(r,0)
  const f=simulate(r,f=>{
    const circle=f.objects.find(o=>o.kind==='bonus')
    if(!circle) return play(f)
    return distance(f.p,circle)<48 ? {guard:true,x:1} : toward(f.p,circle)
  })
  assert.ok(f.bonus && f.won)
  complete(r,f)
  assert.deepEqual(r.queue,['card','bonus'])
  const resumed=restore(r)
  collect(r)
  collect(resumed)
  assert.deepEqual(resumed,r)
  assert.equal(resumed.stage,2)
}

function persistence() {
  const m=fresh()
  m.ranks=[1,2,3,1,2,1]
  m.run=newRun(m,197)
  chooseRoute(m.run,0)
  assert.ok(simulate(m.run,()=>({})).lost)
  const loss=settle(m,false,'ko')
  assert.equal(loss.won,false)
  assert.equal(loss.cleared,0)
  assert.equal(m.run,null)
  assert.ok(m.stars>0)
  const saved=restore(m)
  assert.deepEqual(saved.logs,[loss])
  for (let rank=0; rank<5; rank++) {
    saved.rank=rank
    const r=newRun(saved,rank+99)
    assert.equal(r.hp,fighters[0][3]+15)
    assert.equal(r.atk,fighters[0][4]+.10)
    assert.equal(r.crit,.09)
    assert.equal(r.energy,15)
    assert.equal(r.coins,100)
    assert.equal(r.def,.03)
    assert.equal(r.heals,[4,3,3,2,1][rank])
    assert.equal(r.stage,1)
    assert.deepEqual(r.history,[])
    assert.deepEqual(r.cards,[])
    assert.equal(r.rank,rank)
  }
}

techniques()
persistence()
campaign(0,[0,0,0,0,0],1997,true)
campaign(1,[1,1,1,1,1],1998,false)
campaign(1,[2,2,2,2,2],1999,true)
assert.deepEqual(coverage.rooms,new Set(Object.keys(roomNames)))
assert.ok(coverage.waves>0)
for(const name of ['card','badge','level','bonus']) assert.ok(coverage.queue.has(name),name)
console.log(`PASS ${coverage.fights} battles · ${coverage.rooms.size} room types · actions: ${[...coverage.moves].join(', ')}`)
