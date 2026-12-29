import {fresh,newRun} from './data.js'

// Individual bouts always start from a known loadout. No reference to the
// campaign, its route, purchased talents or economy crosses this boundary.
export const trials=[
 ['铁臂重压','看准红圈将满时格挡，再按连击还手。','精准反击命中一次','replies'],
 ['骤雨连弹','迎着飞弹闪身，穿过弹幕贴身抢攻。','擦身躲过一次攻击','slips'],
 ['蚀日轮','留意脚下扩散的红圈，冲出范围再切入。','不喝汽水击败擂主','sips']
]
export function startDuel(picks,opponent) {
 const profile=fresh()
 profile.picks=[...picks]
 const r=newRun(profile,97+opponent)
 r.stage=(opponent+1)*9
 r.mode='boss'
 r.at='combat'
 r.practice=true
 r.energy=100
 r.heals=2
 r.atk+=[.25,.65,1.05][opponent]
 return r
}
export const clockText=ms=>(ms/1000).toFixed(2)+' 秒'
export function doneTrial(f,index) {
 const stat=trials[index][3]
 return stat==='sips'?f.tally.sips===0:f.tally[stat]>0
}
export function duelResult(f,index,records) {
 const ms=Math.round(f.time*1000)
 const prev=records[index]
 const record=f.won&&(!prev?.time||ms<prev.time)
 const medal=f.won&&doneTrial(f,index)
 if(f.won)records[index]={time:record?ms:prev.time,medal:medal||!!prev?.medal}
 return {index,won:f.won,record,ms,medal,best:f.best,...f.tally}
}
