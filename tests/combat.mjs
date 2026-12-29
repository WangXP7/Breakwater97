import assert from 'node:assert/strict'
import {createFight,step} from '../src/combat.js'
for(const [stage,mode] of [[1,'fight'],[5,'fight'],[3,'escort'],[4,'capture'],[6,'smash'],[7,'elite'],[9,'boss'],[18,'boss'],[27,'boss']]){
 const f=createFight({stage,mode,atk:1+stage/30,skill:stage%3,maxHp:200+stage*2.5,def:stage/150,crit:stage/180})
 let events=new Set()
 for(let i=0;i<6000 && !f.won && !f.lost;i++){
   const t=f.enemies.find(a=>a.hp>0)||f.objects.find(o=>['tower','zone','drone'].includes(o.kind))
   const d=t?Math.hypot(t.x-f.p.x,(t.y-f.p.y)*1.8):0
   const move=t && (d>218 || (t.kind==='zone'||t.kind==='drone')&&d>83)
   step(f,{x:move?t.x-f.p.x:0,y:move?(t.y-f.p.y)*1.8:0,attack:!move && !!t?.hp,heavy:i%80===0 && d<166,skill:i%120===0&&d<177,ult:f.p.energy===100&&d<251},1/60)
   for(const e of f.events.splice(0)) events.add(e.type)
   assert(Number.isFinite(f.p.hp))
 }
 console.log(stage,mode,f.time.toFixed(1),f.p.hp,f.kills,f.coins,f.best,f.won,f.lost,events)
 assert(f.won)
}
const afk=createFight()
for(let i=0;i<1500 && !afk.lost;i++) step(afk,{},.05)
assert(afk.lost)
console.log('AFK lost',afk.time)
const f=createFight({hp:90,heals:2})
step(f,{heal:true},.08)
step(f,{dash:true},.08)
assert.equal(f.p.heals,2)
step(f,{},1234)
assert(f.time<.3)
for(let i=0;i<100;i++)step(f,{heal:i===15},1/60)
assert.equal(f.p.heals,1)
assert(f.p.hp>90)
console.log('healing and delta cap passed')
for(const action of ['dash','guard','block']) {
  const f=createFight()
  f.enemies.length=1
  const a=f.enemies[0]
  a.x=f.p.x+90
  a.cooldown=0
  for(let i=0;i<42;i++) {
    const arrive=a.windup>.91
    step(f,{guard:action==='block'||action==='guard'&& arrive, dash:arrive&&action==='dash'},1/60)
  }
  assert.equal(f.p.hp,f.p.maxHp)
  if(action==='guard') assert.equal(f.p.counterKind,'parry')
  if(action==='dash') assert.equal(f.p.energy,19)
  if(action==='block') assert(f.p.stamina<100)
  console.log(action, f.p.counterKind,f.p.stamina,f.p.energy)
}
for(const skill of [0,1,2]) {
  const f=createFight({skill})
  f.enemies[0].x=f.p.x+137
  const before=f.enemies[0].hp
  for(let i=0;i<47;i++)step(f,{skill:i===0},1/60)
  assert(f.enemies[0].hp<before)
  assert(f.p.skillCd>0)
}
console.log('all specials passed')
const ranks=Array.from({length:5},(_,rank)=>createFight({rank,stage:17,mode:'fight'}))
assert(ranks[0].enemies[0].hp<ranks[1].enemies[0].hp)
assert(ranks[2].enemies[0].hp<ranks[3].enemies[0].hp)
assert.equal(ranks[4].enemies.length,1+ranks[3].enemies.length)
for(const r of ranks) {
  r.enemies[0].x=r.p.x+90
  r.enemies[0].cooldown=0
  for(let i=0;i<45;i++)step(r,{},1/60)
}
assert(ranks[1].p.hp>ranks[2].p.hp)
for(let variant=0;variant<3;variant++) {
  const f=createFight({stage:9,mode:'boss',heavy:variant,ult:variant,energy:100})
  const e=f.enemies[0]
  e.x=f.p.x+(variant===1?405:150)
  for(let i=0;i<50;i++) step(f,{heavy:i===0},1/60)
  assert(e.hp<e.maxHp)
  const before=e.hp
  for(let i=0;i<112;i++) step(f,{ult:i===0},1/60)
  assert(before-e.hp>150)
  console.log('variant',variant,'ultimate',before-e.hp,'heavy',e.maxHp-before)
}
