import assert from 'node:assert/strict'
import {createFight,step,shotAngle,volleySpread} from '../src/combat.js'
import {fresh,newRun,chooseRoute,settle,complete,paths} from '../src/data.js'
import {startDuel,duelResult,doneTrial} from '../src/duel.js'
import {profileStore,decodeProfile} from '../src/profile.js'

function runUntil(f,done,input={},frames=1200) {
 for(let i=0;i<frames&&!done(f);i++){
  if(f.won||f.lost)break
  step(f,typeof input==='function'?input(f,i):input,1/60)
 }
 assert.ok(done(f),'State not reached: '+f.p.anim+' t='+f.time)
}
function closeFight(options={}) {
 const f=createFight({stage:9,mode:'boss',...options})
 const b=f.enemies[0]
 b.x=f.p.x+111;b.y=f.p.y;b.cooldown=0
 return f
}
function precision(f,dodge=false) {
 const b=f.enemies[0]
 runUntil(f,x=>x.p.precise&&x.p.counter>0,()=>b.windup>.91?dodge?{dash:true,x:1}:{guard:true}:{})
 assert.equal(f.p.hp,f.p.maxHp)
 assert.equal(f.p.counterKind,dodge?'dodge':'parry')
 assert.equal(f.tally[dodge?'slips':'parries'],1)
 assert.equal(f.events.filter(e=>e.type==='perfect').length,1)
}
for(const dodge of [false,true]){
 const f=closeFight()
 precision(f,dodge)
 runUntil(f,x=>x.tally.replies>0,{attack:true})
 assert.equal(f.bounty,12)
 assert.equal(f.coins,0,'Conditional reward is not paid early')
 assert.equal(f.events.filter(e=>e.type==='reply').length,1)
 runUntil(f,x=>x.won,()=>({attack:true,heavy:!f.p.heavyCd,skill:!f.p.skillCd,ult:f.p.energy>=100}),3000)
 assert.equal(f.coins,80)
 const before=JSON.stringify(f.tally)
 step(f,{attack:true},.1)
 assert.equal(f.coins,80)
 assert.equal(JSON.stringify(f.tally),before)
 const other=closeFight({practice:true})
 precision(other,dodge)
 runUntil(other,x=>x.tally.replies>0,{attack:true})
 assert.equal(other.bounty,0)
 const miss=closeFight()
 precision(miss,dodge)
 miss.enemies[0].x=1160
 runUntil(miss,x=>x.p.counter===0,{attack:true})
 runUntil(miss,x=>!x.p.motion)
 assert.equal(miss.bounty,0)
 assert.equal(miss.tally.replies,0)
}
{
 const f=closeFight()
 step(f,{dash:true},.016)
 runUntil(f,x=>x.combo>0,{attack:true})
 assert.equal(f.tally.slips,0)
 assert.equal(f.tally.replies,0)
 assert.equal(f.bounty,0,'A normal dash must not pay a precision reward')
}
{
 const f=closeFight()
 const b=f.enemies[0]
 runUntil(f,x=>x.tally.replies===2,()=>f.p.counter>0?{attack:true}:b.windup>.9?{guard:true}:{})
 assert.equal(f.bounty,12)
 assert.equal(f.events.filter(e=>e.type==='bounty').length,1)
}
{
 const f=closeFight()
 const b=f.enemies[0]
 runUntil(f,x=>x.events.some(e=>e.type==='slash'))
 assert.ok(Math.abs(b.phase-.395)<.035,'Contact pose must coincide with the strike')
 assert.equal(b.warn,null)
 assert.equal(f.tally.hurt,1)
}
for(let i=0;i<3;i++){
 const f=createFight(startDuel([0,0,0,0,0],i))
 const b=f.enemies[0]
 const count=volleySpread(b)
 assert.equal(count,i===1?2:1)
 if(i===1){
  runUntil(f,x=>x.shots.length>0)
  assert.equal(f.shots.length,5)
  for(const [j,s] of f.shots.entries()){
   const theta=shotAngle(b.motion.angle,j-count)
   assert.ok(Math.abs(s.vx-425*Math.cos(theta))<.001)
   assert.ok(Math.abs(s.vy*1.8-425*Math.sin(theta))<.001)
  }
 }
}
console.log('PASS defense, contact frames, five-lane volley, missed counters and single victory payout')

for(const hz of [30,60,90,120]){
 for(const [key,anim] of [['ult','ult'],['heavy','heavy'],['skill','cast'],['dash','dash']]){
  const f=closeFight({energy:100})
  runUntil(f,x=>x.p.anim==='hurt')
  const struck=f.time
  step(f,{[key]:true},1/hz)
  assert.equal(f.p.anim,'hurt','An input must not interrupt hit-stun')
  for(let i=0;i<hz&&f.p.anim==='hurt';i++)step(f,{},1/hz)
  assert.ok(f.time-struck>=.205,'Hit-stun was shortened')
  assert.equal(f.p.anim,anim,key+' pressed at impact '+hz+' Hz')
  if(key==='ult'){
   runUntil(f,x=>x.tally.ultimates>0)
   assert.equal(f.tally.ultimates,1)
  }
 }
}
console.log('PASS first-frame recovery for 4 ready moves at 30/60/90/120 Hz')

const records=[]
for(const opponent of [0,1,2]){
 const profile=fresh()
 profile.ranks.fill(5)
 profile.picks=[2,2,0,1,1]
 profile.run=newRun(profile,897)
 const campaign=structuredClone(profile)
 const r=startDuel(profile.picks,opponent)
 assert.equal(r.stage,9*(opponent+1))
 assert.equal(r.maxHp,235)
 assert.equal(r.energy,100)
 assert.equal(r.heals,2)
 const f=createFight(r)
 const tape=[]
 for(let n=0;n<4800&&!f.won&&!f.lost;n++){
  const p=f.p,b=f.enemies[0],d=Math.hypot(p.x-b.x,1.8*(p.y-b.y))
  let input={}
  if(opponent===0&&!f.tally.replies){
   if(p.counter>0)input.attack=true
   else if(b.windup>.88)input.guard=true
  }else if(opponent===1&&!f.tally.slips){
   if(f.shots.some(s=>Math.hypot(p.x-s.x,1.8*(p.y-s.y))<72))input={dash:true,x:1}
  }else if(d>212)input={x:b.x-p.x,y:1.8*(b.y-p.y),sprint:true}
  else if(p.energy>=100)input.ult=true
  else if(!p.heavyCd)input.heavy=true
  else if(!p.skillCd)input.skill=true
  else input.attack=true
  step(f,input,1/60)
  tape.push(input)
 }
 assert.ok(f.won,'Could not win duel '+opponent)
 assert.ok(doneTrial(f,opponent),'Challenge not reached '+opponent)
 const replay=createFight(r)
 for(const input of tape)step(replay,input,1/60)
 assert.equal(replay.time,f.time)
 assert.deepEqual(replay.tally,f.tally)
 assert.ok(replay.won)
 const first=duelResult(f,opponent,records)
 assert.ok(first.record&&first.medal)
 const old=structuredClone(records)
 const worse=duelResult({...f,time:f.time+1},opponent,records)
 assert.ok(!worse.record)
 duelResult({...f,won:false,time:.01},opponent,records)
 assert.deepEqual(records,old)
 if(opponent===2){
  const better=duelResult({...f,time:f.time-.1,tally:{...f.tally,sips:1}},opponent,records)
  assert.ok(!better.medal&&better.record)
  assert.ok(records[2].medal,'A faster unstarred run must retain its earlier medal')
 }
 assert.deepEqual(profile,campaign)
 console.log('PASS duel',opponent+1,'win + challenge + deterministic input replay',first.ms,'ms')
}

function memory(){
 const map=new Map()
 return {getItem:key=>map.get(key)??null,setItem:(k,v)=>map.set(k,v)}
}
{
 const m=fresh()
 m.run=newRun(m,1234)
 const st=memory(),key='test'
 st.setItem(key,JSON.stringify(m))
 const a=profileStore(st,key),b=profileStore(st,key)
 assert.deepEqual(a.profile,m)
 a.profile.run.plan[2]=1
 assert.equal(a.write(),true)
 assert.equal(b.current(),false)
 b.profile.run.hp=12
 assert.equal(b.write(),false)
 assert.equal(JSON.parse(st.getItem(key)).run.hp,200)
 assert.deepEqual(JSON.parse(st.getItem(key+':backup')),m)
 st.setItem(key,'{')
 const recovery=profileStore(st,key)
 assert.ok(recovery.notice)
 assert.deepEqual(recovery.profile,m)
 assert.ok(recovery.write())
 assert.deepEqual(JSON.parse(st.getItem(key)),m)
 assert.deepEqual(JSON.parse(st.getItem(key+':backup')),m)
 st.setItem(key,'null')
 st.setItem(key+':backup','{')
 assert.throws(()=>profileStore(st,key))
 assert.equal(st.getItem(key),'null')
 for(const invalid of [{at:'reward',queue:[]},{stage:28},{seed:.35},{plan:{9:1}},{cards:[13]},{hp:-3},{kind:'bad'},{at:'combat',mode:null},{history:[['fight']]}]){
  assert.throws(()=>decodeProfile(JSON.stringify({...m,run:{...m.run,...invalid}})))
 }
 const logs=fresh()
 logs.run=newRun(logs,58)
 settle(logs,false,'提前退赛')
 assert.deepEqual(decodeProfile(JSON.stringify(logs)),logs)
 const old=structuredClone(m)
 delete old.run.plan
 assert.deepEqual(decodeProfile(JSON.stringify(old)),m)
 for(let n=1;n<=27;n++)for(const [j] of paths(m.run,n).entries()){
  const v=structuredClone(m)
  const r=v.run;r.stage=n;chooseRoute(r,j)
  assert.deepEqual(decodeProfile(JSON.stringify(v)),v)
  if(r.at==='combat'){
   complete(r,{kills:2,best:8,time:8,p:r,bonus:r.mode==='fight',coins:42})
   assert.deepEqual(decodeProfile(JSON.stringify(v)),v)
  }
 }
 console.log('PASS old progress, all route entry types, corrupt save recovery and concurrent tab guard')
}
