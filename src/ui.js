import {trials,clockText,doneTrial} from './duel.js'
import {learn,fighters, ranks,rankTips, talents,events,areas,bosses,decks,roomNames,loot,cards,goods,draft,pos,area,paths} from './data.js'
const shapes={
 start:'M4 15V9l3-3 2 1 2-4h6l4 5v5l-5 5v3H7v-4Z M9 7l3 4m0-7 3 4m1-5 2 3M7 17h10M4 10h5l-1 4',
 duels:'M3 3l4 1 12 12-3 3L4 7z M14 20l6-6m-2 4 3 3M14 8l4-4 3-1-1 4-4 4M3 21l6-6m-5-2 6 6',
 setup:'M19 21v-2c0-4-3-6-7-6s-7 2-7 6v2Z M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M9 14l3 4 3-4',
 gym:'M3 13l1 7h16l1-7-5 2-4-8-4 8z M3 5l3 3m15-3-3 3M12 1v2',
 logs:'M7 3h10v6c0 8-10 8-10 0zM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5M12 15v5m-5 1h10',
 guide:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M6 9l2 .5m8 0 2-.5M6 13l2 .5m8 0 2-.5',
 sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8M19 5q6 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
 full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 config:'M10 2h4l1 3 3 1 3-1 2 4-3 2v3l2 2-2 4-3-1-3 1-1 2h-3l-1-3-3-1-2 1-2-4 2-2v-3L2 8l2-3 3 1 2-1zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
 back:'M21 12H3m8-8-8 8 8 8',pause:'M8 5v14M16 5v14',
 map:'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2z M9 3v16m6-14v16'
}
function icon(k){return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[k]}"/></svg>`}
const tool=(a,k,t)=>`<button class="tool" data-a="${a}" aria-label="${t}" title="${t}">${icon(k)}</button>`
const row=v=>`<div class="row">${v}</div>`
const act=(a,t,on=false)=>`<button class="action ${on?'main':''}" data-a="${a}">${t}</button>`
const pill=(a,t,on)=>`<button class="pill ${on?'picked':''}" data-a="${a}">${t}</button>`
const opt=(a,n,t,d,disable=false)=>`<button data-a="${a}" class="option" ${disable?'disabled':''}><span class="num">${n}</span>${t}<small>${d}</small></button>`
const actions=(...v)=>`<div class="actions">${v.join('')}</div>`
const key=t=>`<kbd>${t}</kbd>`
const pad=n=>String(n).padStart(2,'0')
const join=(a,fn)=>a.map(fn).join('')
function foot(note=''){return `<div class="foot">${note||`<span>${key('↑')} ${key('↓')} 选择</span><span>${key('ENTER')} 确认</span><span>${key('ESC')} 返回</span>`}<b>FREE PLAY</b></div>`}
function panel(title,en,body,back='back',note=''){
 return `<div class="veil"></div><div class="panel"><header><h1>${title}</h1><span class="english">${en}</span>${back?`<button class="back" data-a="${back}">${icon('back')}返回</button>`:''}</header><div class="body">${body}</div></div>${foot(note)}`
}
const stats=r=>`<div class="stats"><strong>${fighters[r.who][0]}　LV.${r.level}</strong><span>体力<em>${Math.ceil(r.hp)} / ${r.maxHp}</em></span><span>斗志<em>${Math.floor(r.energy)}</em></span><span>汽水<em>× ${r.heals}</em></span><span>港币<em>${r.coins}</em></span><span>线索<em>${r.clues.length} / 3</em></span></div>`
const touch=()=>`<div id="stick"><i></i></div><div class="touch">${join([['attack','连击',14,16],['guard','防',120,4],['dash','闪',132,90],['heavy','重',42,128],['skill','技',217,22],['heal','饮',222,113],['ult','超',300,53],['sprint','冲',312,139]],([a,t,x,y])=>`<button data-press="${a}" style="--x:${x}px;--y:${y}px"><span>${t}</span><small></small></button>`)}</div>`
const liveStats=(r,f)=>r.practice?`<div class="stats"><strong>${fighters[r.who][0]}</strong><span>体力<em>${Math.ceil(f.p.hp)} / ${f.p.maxHp}</em></span><span>斗志<em>${Math.floor(f.p.energy)}</em></span><span>汽水<em>× ${f.p.heals}</em></span><span>对练计时<em>${clockText(f.time*1000)}</em></span><span>最高连击<em>${f.best}</em></span></div>`:stats(f?{...r,hp:f.p.hp,energy:f.p.energy,heals:f.p.heals,coins:r.coins+f.coins}:r)
function trialLabel(f,i){
 if(i===2)return f.tally.sips?'已使用汽水':'尚未使用汽水'
 return doneTrial(f,i)?'已完成，获胜可得星标':'进行中'
}
const task={
 fight:'清场取胜，金圈内站稳可加选一招',elite:'小心重甲，重招与背击可破防',capture:'站进蓝圈完成占领，再清场',smash:'击毁两座红色干扰器并清场',escort:'贴近飞梭送到终点并清场',
 shop:'本店限购，讲义离店后研习',rest:'恢复体力、强化攻击或学招',story:'交换线索，解开另一种结局',boss:'半血后擂主会变招'
}
function routeNote(mode,r) {
 if(mode==='story')return ['取线索需 25 港币','取线索需 1 瓶汽水','取线索需体力高于 12'][area(r.stage)]
 if(mode==='boss')return trials[area(r.stage)][1]
 return task[mode]
}
function cardDelta(r,k) {
 const preview={...r,cards:[]}
 learn(preview,k)
 const values=[]
 for(const [key,label] of Object.entries({atk:'攻击',crit:'暴击',def:'减伤',speed:'移速',cool:'冷却',leech:'吸血',heals:'汽水',maxHp:'上限',hp:'体力',energy:'斗志'})){
  if(r[key]===preview[key])continue
  const fmt=n=>['heals','maxHp','hp','energy'].includes(key)?Math.ceil(n):Math.round(n*1000)/10+'%'
  values.push(label+' '+fmt(r[key])+' → '+fmt(preview[key]))
 }
 return values.join('<br>')||'当前数值已满'
}
const hands=[
 [['WASD','自由走位，鼠标选方向。靠近后会自动瞄准。'],['左键 / J','按住打出连段，也能击落飞弹。'],['Shift / F','临近命中时格挡，再按连击反击。'],['空格','闪身擦过攻击可回耐力和斗志，接拳追击。'],['按住 C','消耗耐力加速跑动，松开恢复。'],['R','使出重招，打断蓄力，接连击追打。'],['右键 / K','释放绝技，不消耗斗志，冷却结束后可再用。'],['Q','斗志满 100 后发动超杀，出招后仍能移动。'],['E','分段喝汽水回血。闪身可以中断。'],['B / M / Esc','查看本局、赛程或暂停。按 P 也可暂停。']],
 [['街头混战','站稳金圈加选一招。闯关精准还击获胜加 12 港币。'],['抢占信标','在信标圈内站稳，完成占领后击败剩余对手。'],['围堵突袭','用重招、背击或精准防守打碎护甲，赢两招。'],['摧毁干扰器','靠近红色信号塔，按住连击击毁两座塔。'],['护送飞梭','跟紧飞梭才能前进，抵达终点后清场。'],['擂主决战','每赛区第九站对阵擂主，留意红色预警区。'],['三地连战','赛前点击路线，或走到标记处按 E。M 可规划。'],['拳馆特训','结算后带回声望，换取下届比赛的永久加成。'],['暗线委托','每区第四站可寻找线索。集齐三份能改变结局。'],['自动存档','选路与领奖后记录进度。战斗中途退出从本关重打。']],
 [['左摇杆','八向移动'],['右摇杆','控制出招方向，松开自动选敌'],['X / Y','连击 / 绝技'],['A / B','闪身 / 喝汽水'],['LB / RB','防守 / 重招'],['LT / RT','疾跑 / 超杀'],['Start / View','暂停 / 随身物品'],['方向键','菜单中切换选项，A 确认，B 返回'],['触屏移动','横屏使用左侧摇杆，点路线牌直接进场。'],['触屏战斗','右侧按钮长按连击、格挡和疾跑，其余点按。']]
]
export function view(s,m){
 const r=s.spar||m.run,n=r?.stage,i=n?area(n):0
 switch(s.page){
 case 'home':{
  const nav=[[r?'resume':'rank',r?'继续比赛':'街机闯关',r?'CONTINUE':'ARCADE','start'],['setup','拳手整备','FIGHTERS','setup'],['duels','擂主对练','DUEL','duels'],['gym','拳馆特训','TRAINING','gym'],['logs','赛事档案','RECORDS','logs'],['guide','出招指南','HOW TO PLAY','guide']]
  return `<div class="brand"><img id="logo" alt="烈港 ’97"></div><div class="west">BREAKWATER　’97</div><nav class="menu">${join(nav,([a,t,en,k])=>`<button data-a="${a}"><i>»</i>${icon(k)}<strong>${t}</strong><small>${en}</small>${a==='gym'&&m.ranks.some(q=>q<5&&m.stars>=4+q*3)?'<span class="dot"></span>':''}</button>`)}</nav>
  <div class="tools">${tool('mute',m.music||m.sfx?'sound':'mute',m.music||m.sfx?'静音':'开启声音')}${tool('full','full','全屏')}${tool('settings','config','设置')}</div>
  ${foot(`<span>${key('↑')} ${key('↓')} 选择</span><span>${key('ENTER')} 确认</span>${r?`<span class="gold">${areas[i]} · 第 ${pos(n)} 站</span>`:''}`)}`
 }
 case 'duels':return panel('擂主对练','BOSS DUEL',`<div class="duel-top"><span class="title">${fighters[m.picks[0]][0]}</span><span>${decks[0][m.picks[1]][0]}　 /　${decks[1][m.picks[2]][0]}　 /　${decks[2][m.picks[3]][0]}</span>${pill('setup','更换拳手')}</div>
 <div class="posters">${join(bosses,(name,j)=>{
  const rec=s.records[j]
  return `<button class="poster" data-a="duel:${j}"><div class="snapshot"><canvas data-poster="${3+j}" width="250" height="250"></canvas><b>${areas[j]}</b></div>
  <div class="poster-info"><strong>${name}</strong><span class="challenge">${rec?.medal?'★':'☆'} ${trials[j][2]}</span><small>${trials[j][1]}</small>
  <div class="record"><b>${rec?'最佳 '+clockText(rec.time):'尚未获胜'}</b><em>开战</em></div></div></button>`
 })}</div>
 <div class="duel-note">点选对手直接开战　·　满斗志开局　·　独立计时，不消耗闯关资源，不计声望</div>`)
 case 'duelResult':{
  const z=s.report,t=trials[z.index],best=s.records[z.index]
  return panel(z.won?'对练获胜':'再接再厉',z.won?'VICTORY':'TRY AGAIN',`<div class="title">${fighters[m.picks[0]][0]}　<em>VS</em>　${bosses[z.index]}</div>
   <div class="duel-score"><b class="gold">${clockText(z.ms)}</b><span>${z.record?'个人新纪录':best?'最佳 '+clockText(best.time):'对练计时'}</span><span>最高连击　${z.best}</span><span>精准还击　${z.replies}</span><span>受击　${z.hurt}</span></div>
   <div class="split-stats"><span>精准格挡　<em>${z.parries}</em></span><span>擦身　<em>${z.slips}</em></span><span>超杀　<em>${z.ultimates}</em></span><span>汽水　<em>${z.sips} / 2</em></span></div>
   <div class="cell copy"><em>${z.medal?'★ 挑战达成':'☆ 胜场挑战'}　${t[2]}</em><br>${z.medal?'已拿到本场星标。再试一次，看看能否更快。':t[1]}</div>`+
   actions(act('home','回到标题'),act('duels','更换对手'),act('duel:'+z.index,'再战一场',true)),'duels')
 }
 case 'rank':return panel('街机闯关','ARCADE MODE',`<div class="title">一九九七年　赤湾自由格斗大赛</div><p class="copy">满城都在收看地下拳赛。每一记重拳，都让港底的封印松动一分。<br>带着失踪拳手留下的传呼机，闯过三大赛区，在月蚀前切断转播。</p>
 ${row(join(ranks,(v,j)=>pill('rank:'+j,v,j===m.rank)))}
 <div class="slip"><b class="gold">${ranks[m.rank]}难度</b>${rankTips[m.rank]}<span style="margin-left:auto">声望 × ${.75+m.rank*.25}</span></div>
 <div class="center sub">出赛拳手　<em>${fighters[m.picks[0]][0]}</em>　　${join(decks.slice(0,3),(d,j)=>d[m.picks[j+1]][0]+'　')}</div>
 ${actions(act('setup','更换拳手'),act('begin','出发参赛　»',true))}`)
 case 'setup':return panel('拳手整备','FIGHTERS',`<div class="load"><div class="showcase"><div class="model-id">1P　/　0${m.picks[0]+1}</div><canvas id="portrait" width="712" height="690"></canvas><h2>${fighters[m.picks[0]][0]}</h2><div>${fighters[m.picks[0]][2]}</div><div class="base-stats"><span>体力 <em>${fighters[m.picks[0]][3]}</em></span><span>攻击 <em>${Math.round(fighters[m.picks[0]][4]*100)}%</em></span><span>移速 <em>${Math.round(fighters[m.picks[0]][5]*100)}%</em></span></div></div>
 <div><div class="moves"><b class="gold">拳手</b>${join(fighters,(ch,j)=>pill('pick:0:'+j,ch[0],m.picks[0]===j))}
 ${join(decks,(list,j)=>`<b class="gold">${['重招 R','绝技 K','超杀 Q','信物'][j]}</b>${join(list,([name],k)=>pill('pick:'+(j+1)+':'+k,name,m.picks[j+1]===k))}<div class="sub">${list[m.picks[j+1]][1]}</div>`)}</div>
 ${actions(act('back','整备完成',true))}${r?'<div class="setup-hint">对练立即生效，闯关从下一届生效</div>':''}</div></div>`)
 case 'gym':return panel('拳馆特训','TRAINING',`<div class="bank">${icon('gym')} 可用声望　${m.stars}</div><div class="grid">${join(talents,([name,d],j)=>opt('buy:'+j,'LV. '+m.ranks[j]+' / 5',name,d+'<br>'+(m.ranks[j]===5?'已满级':'消耗 '+(4+3*m.ranks[j])+' 声望'),m.ranks[j]===5))}</div><p class="sub">每届比赛结束获得声望，特训成果从下一届起永久生效。</p>`)
 case 'guide':return panel('出招指南','HOW TO PLAY',row(join(['键鼠出招','赛制与对策','手柄与触屏'],(k,j)=>pill('tab:'+j,k,j===s.tab)))+`<div class="guide">${join(hands[s.tab],([k,v])=>`<div><b>${k}</b>${v}</div>`)}</div>`)
 case 'settings':return panel('游戏设置','OPTIONS',`<div class="grid two">${join([['music','背景音乐'],['sfx','击打与界面音效'],['shake','震屏反馈'],['lines','复古扫描线']],([a,t])=>opt('toggle:'+a,m[a]?'ON　━━━━ ●':'OFF　● ━━━━',t,m[a]?'已开启':'已关闭'))}</div>${actions(act('full','切换全屏'),act('back','完成',true))}`)
 case 'logs':return panel('赛事档案','RECORDS',`<div class="flex"><h2>近五届战绩</h2><span class="sub">${m.logs.length?'点击战绩查看赛况':'首次参赛后，这里会保留你的战绩。'}</span></div>
 ${join(m.logs.slice(0,5),(z,j)=>pill('log:'+j,`${pad(j+1)}　　 ${fighters[z.who][0]}　　 ${ranks[z.rank]}　　 ${z.cleared} / 27 站　　 ${z.ending}　　 声望 +${z.stars}`))}
 ${m.logs.length?'':'<div class="cell copy">1997 年，烈港电视台收到三张空白参赛证。每到午夜，旧赛场的喇叭便会播出一段从未发生过的决赛。<br>拳馆的三名拳手决定入局，追查转播背后的黑手。</div>'}`)
 case 'result':case 'detail':{
  const z=s.result
  return panel(z.ending,z.won?'CHAMPION':'GAME OVER',`<div class="title">${fighters[z.who][0]}　<em>${ranks[z.rank]}级</em></div>
  <p class="copy">${z.won?(z.ending==='全城停播'?'三段密钥在荧幕上相遇。所有的电视同时熄灭，港底再无回响。清晨，失踪的拳手们从码头走来。':'最后一拳击穿天线。拳王金腰带留在了天台，远处却有一台电视重新亮起。'):'终场铃声被潮水盖过。旧拳馆的灯还亮着，下一张邀请函已从门缝塞了进来。'}</p>
  <div class="stats">闯关 ${z.cleared}/27　击倒 ${z.kills}　最高连击 ${z.best}　加赛 ${z.bonuses}　用时 ${Math.floor(z.time/60)}分${z.time%60}秒 <em>声望 +${z.stars}</em></div>
  ${s.page==='detail'?actions(act('back','返回档案',true)):actions(act('home','回到标题'),act('gym','拳馆特训'),act('rank','再次参赛',true))}`,s.page==='detail'?'back':'')
 }
 case 'route':{
  const list=paths(r)
  return `<div class="stageUI">${tool('map','map','赛程 M')}${tool('bag','guide','随身物品 B')}${tool('pause','pause','暂停 Esc')}</div>${join(list,([a,l],j)=>`<button class="gate" data-a="gate:${j}" style="left:${list.length===1?640:j?940:340}px"><em>${r.plan[n]===j?'★ PLAN　':''}${a==='boss'?'BOSS STAGE':'ROUTE　0'+(j+1)}</em><strong>${a==='boss'?bosses[i]:roomNames[a]}</strong><small>${loot[l]}</small><span class="gate-tip">${routeNote(a,r)}</span></button>`)}
  ${foot(`<span>${key('WASD')} 移动</span><span>${key('←')} ${key('→')} 选路</span><span>${key('E')} 入场</span><span>或直接点击路线牌</span>`)}<div id="stick"><i></i></div>`
 }
 case 'combat':return `<div class="stageUI">${tool('pause','pause','暂停 Esc')}</div>${touch()}`
 case 'pause':{
  if(s.spar)return panel('对练暂停','TIME OUT',liveStats(r,s.fight)+`<div class="cell copy"><em>${bosses[i]}　·　${trials[i][2]}　/　${trialLabel(s.fight,i)}</em><br>${trials[i][1]}</div>
  <div class="grid">${join([['back','继续对练'],['duel:'+i,'重新挑战'],['duels','更换对手'],['guide','出招指南'],['settings','游戏设置'],['home','回到标题']],([a,t])=>pill(a,t))}</div>`)
  return panel('比赛暂停','PAUSE',liveStats(r,s.fight)+`<div class="grid">${join([['back','继续比赛'],['bag','随身物品'],['map','赛程规划'],['guide','出招指南'],['settings','游戏设置'],['home','保存并退出']],([a,t])=>pill(a,t))}</div><div class="sub center">${s.fight?'战斗中退出，续关时回到本场入场状态。':'已记录赛程。下次可以从这里继续。'}</div>`+actions(act('retire','放弃本届比赛')))
 }
 case 'retire':return panel('提前退赛','RETIRE',`<p class="copy center">本届将按已通过的关卡结算，当前进度无法继续。</p>${actions(act('back','继续参赛',true),act('quit','确认退赛'))}`)
 case 'bag':{
  const f=s.fight
  if(r.practice)return panel('对练招式','MOVE LIST',liveStats(r,f)+row(join(decks.slice(0,3),(list,k)=>{
   const move=list[[r.heavy,r.skill,r.ult][k]]
   return `<div class="cell duel-move"><em>${['重招 R','绝技 K','超杀 Q'][k]}</em><h2>${move[0]}</h2><p>${move[1]}</p></div>`
  }))+`<div class="cell copy"><em>${trials[i][2]}　·　${trialLabel(f,i)}</em><br>${trials[i][1]}</div>`)
  return panel('随身物品','INVENTORY',liveStats(r,f)+`<div class="cell copy">重招　${decks[0][r.heavy][0]}　　 绝技　${decks[1][r.skill][0]}　　 超杀　${decks[2][r.ult][0]}　　 信物　${decks[3][r.charm][0]}<br>攻击 ${Math.round(r.atk*100)}%　减伤 ${Math.round(r.def*100)}%　暴击 ${Math.round(r.crit*100)}%　移速 ${Math.round(r.speed*100)}%　经验 ${r.xp} / 100</div><div class="title">本届研习</div><p class="copy">${[...new Set(r.cards)].map(j=>cards[j][0]+' ×'+r.cards.filter(x=>x===j).length).join('　')||'尚未研习新招'}</p><div class="sub">擂主徽章　${r.badges.join('　')||'尚未获得'}</div>`)
 }
 case 'map':return panel('赛程规划','ROUTE MAP',join(areas,(a,k)=>`<div><h3 class="gold" style="margin-bottom:9px">${a}</h3><div class="map">${join(Array.from({length:9},(_,l)=>k*9+l+1),t=>{let list=paths(r,t),done=t<=r.cleared,cur=t===n;return pill('plan:'+t,`<small>${pad(t)} ${done?'✔':cur?'NOW':r.plan[t]!=null?'★':''}</small>${roomNames[r.history[t-1]||(cur&&r.mode)||list[r.plan[t]||0][0]]}`,cur||r.plan[t]!=null)})}</div></div>`)+`<div class="route-detail" aria-live="polite"></div>`)
 case 'story':{
  const [title,d,a,a1,b,b1]=events[i]
  return panel(title,'SIDE STORY',stats(r)+`<p class="copy">${d}</p>`+row(opt('story:0','01',a,a1,[r.coins<25,r.heals<1,r.hp<=12][i])+opt('story:1','02',b,b1)),'pause')
 }
 case 'shop':return panel('街角商店','NIGHT STORE',stats(r)+`<div class="grid two">${join(goods,([t,d,c],j)=>opt('shop:'+j,r.bought.includes(j)?'已售出':'HK$ '+c,t,d,r.bought.includes(j)||r.coins<c||(j===1&&r.hp>=r.maxHp)))}</div>`+actions(act('leave','离开商店',true)),'pause')
 case 'rest':return panel('拳馆中场','CORNER TIME',stats(r)+row(join([['随队医师','恢复 100 体力，补给汽水 ×1'],['器材师','攻击伤害 +14%'],['陪练教头','研习一招']],([t,d],j)=>opt('rest:'+j,'0'+(j+1),t,d)))+`<p class="center sub">下一场铃响之前，只够接受一项支援。</p>`,'pause')
 case 'reward':{
  const kind=r.queue[0]
  if(kind==='badge')return panel('擂主徽章','AREA CLEAR',stats(r)+`<h2 class="title center gold">「${r.badges.at(-1)}」</h2><div class="copy center">攻击 +12%　体力上限 +20　恢复全部体力　汽水 +1</div>`+actions(act('reward','收下徽章',true)),'pause')
  return panel(({level:'突破极限',bonus:'加赛奖励',card:'研习新招'})[kind],'POWER UP',stats(r)+row(join(draft(r),(k,j)=>opt('reward:'+k,'0'+(j+1)+'　/　'+['破劲','身法','韧性'][cards[k][4]],cards[k][0],cards[k][1]+'<span class="delta">'+cardDelta(r,k)+'</span>')))+`<p class="center sub">挑一项带入之后的比赛　·　剩余 ${r.queue.length} 次选择</p>`,'pause')
 }
 case 'ending':return panel('最后的转播','FINAL SIGNAL',stats(r)+`<p class="copy">阎彻倒地了。数百万台电视里，你的最后一拳正一遍遍重播。距离月蚀只剩十秒。</p>`+row(opt('end:0','01','击穿主天线','终止这场比赛')+opt('end:1','02','向全城发出停播密钥',r.clues.length===3?'三份线索已集齐':'需要集齐三份暗线线索',r.clues.length<3)),'pause')
 }
}
