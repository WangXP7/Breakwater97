// All persistent run data is plain JSON. The fight simulation is recreated from a round entry.
export const fighters = [
 ['陆骁','hero','拳馆出身，攻守均衡',200,1,1],
 ['叶澜','girl','快腿游击，擅长绕背',175,.96,1.22],
 ['岳磐','tank','近身重拳，耐打力强',235,1.15,.86]
]
export const decks=[
 [['崩山肘','短距肘击，截断蓄力'],['破浪冲','向前冲拳，长距离突进'],['碎锚落','蓄力砸地，击碎护甲']],
 [['鸣潮弹','气劲离拳，远处压制'],['震街','原地猛击，逼退围攻'],['卷风腿','转身扫腿，横击近敌']],
 [['狂潮连震','跟随拳手，连续震击四次'],['霓虹雷阵','锁定对手，落下五道雷光'],['断港一击','瞬间迸发，重创身边敌人']],
 [['旧拳证','破劲类招式更常出现'],['铜哨','身法类招式更常出现'],['船厂铭牌','韧性类招式更常出现']]
]
export const areas=['赤湾货港','弥光夜市','绝响天台']
export const bosses=['铁臂 · 樊钊','电光 · 卓鸦','噬日 · 阎彻']
export const ranks=['新秀','街头','职业','宗师','无冕']
export const rankTips=['敌人血量与伤害降低，带四瓶汽水','标准对局，带三瓶汽水','敌人出手更重，带三瓶汽水','敌人更强更耐打，带两瓶汽水','强敌增援，开场仅一瓶汽水']
export const talents=[
 ['强身','初始体力上限 +15'],['寸劲','每次攻击伤害 +5%'],['读招','初始暴击率 +3%'],['备战','开场斗志 +15'],['赞助','随身港币 +35'],['铁布衫','所受伤害降低 3%']
]
export const events=[
 ['船坞里的录音带','守夜人从水里捞出半盘录音带。失踪的拳手在里面反复念着一个门牌号。','借出车费，送他去找人','港币 −25，获得录音带','接下今晚的值班','获得 45 港币'],
 ['午夜点唱机','摊主按下退币键，掉出一张写满频率的纸。远处广播塔的红灯也跟着闪了一下。','留下来帮她调准电台','消耗 1 瓶汽水，获得频率表','买一份热面就走','恢复 45 点体力'],
 ['天线下的孩子','少年想把一条失落的比赛实况发到全城。配电箱里的保险丝已经烧断了。','用拳套里的铜线接通电路','损失 12 点体力，获得传输码','护送他搭上末班车','斗志 +50']
]
export const roomNames={fight:'街头混战',elite:'围堵突袭',capture:'抢占信标',smash:'摧毁干扰器',escort:'护送飞梭',shop:'街角商店',rest:'拳馆中场',story:'暗线委托',boss:'擂主决战'}
export const loot={cash:'奖金 45 港币',heal:'补给汽水 ×1',card:'研习新招',elite:'研习两招',boss:'擂主徽章',shop:'港币换物',rest:'三项特训择一',story:'改写终局'}
export const cards=[
 ['逆流拳','伤害 +12%','atk',.12,0],['压轴','暴击率 +8%','crit',.08,0],['回火','每次伤害回复 1.5% 体力','leech',.015,0],
 ['电掣','移动速度 +9%','speed',.09,1],['急转','招式冷却缩短 10%','cool',-.10,1],['沸点','斗志立即 +65，恢复 30 体力','energy',65,1],
 ['沉肩','所受伤害降低 6%','def',.06,2],['根基','体力上限与当前体力 +28','maxHp',28,2],['冰柜','补给两瓶汽水','heals',2,2],
 ['卸力','受伤减免 4%，移速 +5%','def',.04,1],['猎隼','伤害 +6%，暴击率 +4%','atk',.06,0],['再起','恢复 85 体力，最大体力 +10','maxHp',10,2]
]
export const goods=[['冰镇汽水','补给一瓶',35],['牛肉车仔面','体力恢复 70',40],['钛合金拳扣','造成伤害 +12%',85],['散打讲义','研习一招',65]]
export const fresh=()=>({picks:[0,0,0,0,0],ranks:[0,0,0,0,0,0],rank:1,stars:0,logs:[],music:true,sfx:true,shake:true,lines:true,run:null})
export const area=stage=>Math.min(2,Math.floor((stage-1)/9))
export const pos=stage=>(stage-1)%9+1
export function newRun(m,seed){
 const [who,heavy,skill,ult,charm]=m.picks, [a,b,c,d,e,g]=m.ranks
 const [,kind,,health,attack,speed]=fighters[who], maxHp=health+a*15
 return {seed,who,kind,heavy,skill,ult,charm,rank:m.rank,easy:m.rank===0,stage:1,mode:null,prize:null,at:'route',
 hp:maxHp,maxHp,energy:15*d,heals:[4,3,3,2,1][m.rank],atk:attack+.05*b,def:g*.03,speed,cool:1,crit:.03*c,leech:0,
 coins:30+35*e,kills:0,best:0,time:0,bonuses:0,xp:0,level:1,cleared:0,clues:[],cards:[],history:[],queue:[],bought:[],badges:[],plan:{}}
}
export function rng(n){let z=n|0;return ()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296}}
export function paths(r,n=r.stage){
 const i=pos(n), rand=rng(r.seed+n*23731), pick=arr=>arr[Math.floor(rand()*arr.length)]
 if(i===9)return [['boss','boss']]
 if(i===8)return [['shop','shop'],['rest','rest']]
 if(i===4)return [['story','story'],['elite','elite']]
 if(i===6)return [['rest','rest'],[pick(['capture','smash','escort']),'card']]
 const choices=['capture','smash','escort'], special=choices[(i+area(n)+r.seed)%3]
 return [[i===7?'elite':i===5?choices[(i+1+area(n)+r.seed)%3]:'fight',i===7?'elite':i===1?'card':pick(['cash','heal','card'])],[special,i===1?'heal':pick(['card','cash','heal'])]]
}
export function chooseRoute(r,index){
 const [mode,prize]=paths(r)[index]
 r.mode=mode;r.prize=prize;r.bought=[]
 r.at=['story','shop','rest'].includes(mode)?mode:'combat'
}
export function gain(r,key,n){
 r[key]+=n
 if(key==='maxHp')r.hp+=n
 r.hp=Math.min(r.maxHp,r.hp);r.energy=Math.min(100,r.energy)
 r.def=Math.min(.54,r.def);r.crit=Math.min(.85,r.crit);r.leech=Math.min(.09,r.leech)
 r.cool=Math.max(.38,r.cool);r.speed=Math.min(1.75,r.speed)
}
export function learn(r,id){
 const card=cards[id];gain(r,card[2],card[3])
 if(id===5)gain(r,'hp',30)
 if(id===9)gain(r,'speed',.05)
 if(id===10)gain(r,'crit',.04)
 if(id===11)gain(r,'hp',85)
 r.cards.push(id)
}
export function draft(r){
 const rand=rng(r.seed+r.stage*5279+r.cards.length*751+r.level*13541)
 const ids=cards.map((_,i)=>i).filter(i=>!(['crit','def','leech','cool','speed'].includes(cards[i][2])&&(
   {crit:r.crit>=.85,def:r.def>=.54,leech:r.leech>=.09,cool:r.cool<=.38,speed:r.speed>=1.75}[cards[i][2]])))
 const out=[]
 while(out.length<(r.queue[0]==='level'?2:3)){
  const pool=ids.filter(i=>!out.includes(i)), favored=pool.filter(i=>cards[i][4]===r.charm)
  const list=favored.length&&rand()<.45?favored:pool
  out.push(list[Math.floor(rand()*list.length)])
 }
 return out
}
export function next(r){
 if(r.queue.length){r.at='reward';return}
 if(r.stage===27){r.at='ending';return}
 r.stage++;r.at='route';r.mode=null;r.prize=null
}
export function complete(r,f){
 r.history.push(r.mode);r.cleared++
 if(f){
  r.kills+=f.kills;r.best=Math.max(r.best,f.best);r.time+=f.time
  r.hp=Math.ceil(f.p.hp);r.heals=f.p.heals;r.energy=Math.floor(f.p.energy)
  r.coins+=f.coins;r.xp+=r.mode==='boss'?90:r.mode==='elite'?65:40
  if(r.prize==='heal')r.heals++
  if(r.prize==='cash')r.coins+=45
  if(r.prize==='card')r.queue.push('card')
  if(r.prize==='elite')r.queue.push('card','card')
  if(f.bonus){r.bonuses++;r.queue.push('bonus')}
  if(r.mode==='boss'){
   r.badges.push(['锚心','雷芯','红日'][area(r.stage)])
   if(r.stage!==27){r.atk+=.12;gain(r,'maxHp',20);r.hp=r.maxHp;r.heals++;r.queue.push('badge')}
   else {if(r.xp>=100){r.level++;r.xp-=100}r.at='ending';return}
  }
  if(r.xp>=100){r.level++;r.xp-=100;r.queue.push('level')}
 }
 next(r)
}
export function purchase(r,id){
 if(r.bought.includes(id)||r.coins<goods[id][2])return false
 r.coins-=goods[id][2];r.bought.push(id)
 if(id===0)r.heals++
 if(id===1)gain(r,'hp',70)
 if(id===2)r.atk+=.12
 if(id===3)r.queue.push('card')
 return true
}
export function settle(m,won,ending){
 const r=m.run,stars=Math.ceil((2+r.cleared+r.badges.length*4+(won?10:0))*(.75+r.rank*.25))
 const log={won,stars,ending,who:r.who,stage:r.stage,rank:r.rank,best:r.best,kills:r.kills,cleared:r.cleared,time:Math.floor(r.time),seed:r.seed,bonuses:r.bonuses}
 m.stars+=stars;m.logs=[log,...m.logs].slice(0,20);m.run=null;return log
}
