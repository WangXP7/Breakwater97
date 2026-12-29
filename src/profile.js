import {fresh,newRun,cards,roomNames,paths,loot} from './data.js'

const between=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
const validList=(v,length,max)=>Array.isArray(v)&&v.length===length&&v.every(n=>between(n,0,max))
const allowedLog=z=>z && ['孤拳破晓','全城停播','提前退赛','止步擂台'].includes(z.ending)
 && between(z.who,0,2)&&between(z.rank,0,4)&&typeof z.won==='boolean'
 && ['cleared','stars','kills','best','bonuses','time'].every(k=>Number.isFinite(z[k]))
function runFrom(v,m){
 if(!v||!between(v.stage,1,27)||!between(v.who,0,2)||!between(v.rank,0,4))throw Error('Invalid saved round')
 const sample=newRun({...m,rank:v.rank,picks:[v.who,v.heavy,v.skill,v.ult,v.charm]},v.seed)
 if(!validList([v.heavy,v.skill,v.ult,v.charm],4,2)||v.kind!==sample.kind||
   !['route','combat','reward','ending','shop','rest','story'].includes(v.at)||
   !(v.mode===null||Object.hasOwn(roomNames,v.mode))||
   !between(v.seed,0,Number.MAX_SAFE_INTEGER)||!Number.isFinite(v.hp)||v.hp<=0||v.hp>v.maxHp)throw Error('Unknown run')
 const r={...sample}
 for(const k of Object.keys(sample)){
  if(!Object.hasOwn(v,k))continue
  if(typeof sample[k]==='number'&&!Number.isFinite(v[k]))throw Error('Invalid number')
  if(Array.isArray(sample[k])&&!Array.isArray(v[k]))throw Error('Invalid inventory')
  r[k]=v[k]
 }
 if(!r.plan||typeof r.plan!=='object'||Array.isArray(r.plan)
    ||Object.entries(r.plan).some(([k,x])=>!between(+k,1,27)||!between(x,0,paths(r,+k).length-1))
    ||!r.clues.every(x=>between(x,0,2))||!r.bought.every(x=>between(x,0,3))
    ||!(r.prize===null||typeof r.prize==='string'&&Object.hasOwn(loot,r.prize))
    ||!(r.mode===null||typeof r.mode==='string'&&Object.hasOwn(roomNames,r.mode))
    ||(r.at==='combat'&&!['fight','elite','escort','capture','smash','boss'].includes(r.mode))
    ||(!between(r.cleared,0,27)||!between(r.heals,0,Number.MAX_SAFE_INTEGER)||r.energy<0||r.energy>100)
    ||!r.cards.every(x=>between(x,0,cards.length-1))||!r.badges.every(x=>['锚心','雷芯','红日'].includes(x))
    ||!r.history.every(x=>typeof x==='string'&&Object.hasOwn(roomNames,x))
    ||!r.queue.every(x=>['card','level','badge','bonus'].includes(x))
    ||(r.at==='reward'&&!r.queue.length))throw Error('Invalid route')
 return r
}

export function decodeProfile(raw) {
 const m=fresh()
 if(raw==null)return m
 const v=JSON.parse(raw)
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid profile')
 if(validList(v.picks,5,2))m.picks=v.picks
 if(validList(v.ranks,6,5))m.ranks=v.ranks
 if(between(v.rank,0,4))m.rank=v.rank
 if(between(v.stars,0,Number.MAX_SAFE_INTEGER))m.stars=v.stars
 if(Array.isArray(v.logs))m.logs=v.logs.filter(allowedLog).slice(0,20)
 for(const k of ['music','sfx','shake','lines'])if(typeof v[k]==='boolean')m[k]=v[k]
 if(v.run!=null)m.run=runFrom(v.run,m)
 return m
}

// Keep the previous valid JSON. A stale browser tab must not replace a newer run.
export function profileStore(storage,key){
 let last=storage.getItem(key),profile,notice=''
 try{profile=decodeProfile(last)}catch{
  const backup=storage.getItem(key+':backup')
  if(!backup)throw Error('Corrupt save')
  profile=decodeProfile(backup)
  notice='已从上次备份恢复进度'
 }
 let healthy=!notice
 return {
  profile,notice,
  current(){return storage.getItem(key)===last},
  write(){
   const raw=JSON.stringify(profile)
   if(storage.getItem(key)!==last)return false
   if(raw===last)return true
   if(last&&healthy){
    try{storage.setItem(key+':backup',last)}catch{/* The primary save has priority. */}
   }
   storage.setItem(key,raw)
   last=raw;healthy=true
   return true
  }
 }
}
