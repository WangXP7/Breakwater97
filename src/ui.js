import {fighters, ranks,rankTips, talents,events,areas,bosses,decks,roomNames,loot,cards,goods,draft,pos,area,paths} from './data.js'
const shapes={
 start:'M4 15V9l3-3 2 1 2-4h6l4 5v5l-5 5v3H7v-4Z M9 7l3 4m0-7 3 4m1-5 2 3M7 17h10M4 10h5l-1 4',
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
const touch=()=>`<div id="stick"><i></i></div><div class="touch">${join([['attack','连击',14,16],['guard','防',120,4],['dash','闪',132,90],['heavy','重',42,128],['skill','技',217,22],['heal','药',222,113],['ult','超',300,53],['sprint','冲',312,139]],([a,t,x,y])=>`<button data-press="${a}" style="--x:${x}px;--y:${y}px">${t}</button>`)}</div>`
const hands=[
 [['WASD','自由走位，鼠标选方向。靠近后会自动瞄准。'],['左键 / J','按住打出连段，可用拳脚击落飞弹。'],['Shift / F','面向攻击防守，命中前一刻格挡可接反击。'],['空格','闪身后接拳追击。擦过攻击能恢复耐力和斗志。'],['按住 C','消耗耐力加速跑动，松开恢复。'],['R','使出重招，打断蓄力，接连击追打。'],['右键 / K','释放绝技，不消耗斗志，冷却结束后可再用。'],['Q','斗志满 100 后发动超杀，出招后仍能移动。'],['E','分段喝汽水回血。闪身可以中断。'],['B / M / Esc','查看本局、赛程或暂停。按 P 也可暂停。']],
 [['街头混战','清空敌人。站在金圈内攒满进度可加选一招。'],['抢占信标','在信标圈内站稳，完成占领后击败剩余对手。'],['围堵突袭','用重招、背击或精准防守打碎护甲，赢两招。'],['摧毁干扰器','靠近红色信号塔，按住连击击毁两座塔。'],['护送飞梭','跟紧飞梭才能前进，抵达终点后清场。'],['擂主决战','每赛区第九站对阵擂主，留意红色预警区。'],['三地连战','赛前点击路线，或走到标记处按 E。M 可规划。'],['拳馆特训','结算后带回声望，换取下届比赛的永久加成。'],['暗线委托','每区第四站可寻找线索。集齐三份能改变结局。'],['自动存档','选路与领奖后记录进度。战斗中途退出从本关重打。']],
 [['左摇杆','八向移动'],['右摇杆','控制出招方向，松开自动选敌'],['X / Y','连击 / 绝技'],['A / B','闪身 / 喝汽水'],['LB / RB','防守 / 重招'],['LT / RT','疾跑 / 超杀'],['Start / View','暂停 / 随身物品'],['方向键','菜单中切换选项，A 确认，B 返回'],['触屏移动','横屏使用左侧摇杆，点路线牌直接进场。'],['触屏战斗','右侧按钮长按连击、格挡和疾跑，其余点按。']]
]
export function view(s,m){
 const r=m.run,n=r?.stage,i=n?area(n):0
 switch(s.page){
 case 'home':{
  const nav=[[r?'resume':'rank',r?'继续比赛':'街机闯关',r?'CONTINUE':'ARCADE','start'],['setup','拳手整备','FIGHTERS','setup'],['gym','拳馆特训','TRAINING','gym'],['logs','赛事档案','RECORDS','logs'],['guide','出招指南','HOW TO PLAY','guide']]
  return `<div class="brand"><img id="logo" alt="烈港 ’97"></div><div class="west">BREAKWATER　’97</div><nav class="menu">${join(nav,([a,t,en,k])=>`<button data-a="${a}"><i>»</i>${icon(k)}<strong>${t}</strong><small>${en}</small>${a==='gym'&&m.ranks.some(q=>q<5&&m.stars>=4+q*3)?'<span class="dot"></span>':''}</button>`)}</nav>
  <div class="tools">${tool('mute',m.music||m.sfx?'sound':'mute',m.music||m.sfx?'静音':'开启声音')}${tool('full','full','全屏')}${tool('settings','config','设置')}</div>
  ${foot(`<span>${key('↑')} ${key('↓')} 选择</span><span>${key('ENTER')} 确认</span>${r?`<span class="gold">${areas[i]} · 第 ${pos(n)} 站</span>`:''}`)}`
 }
 case 'rank':return panel('街机闯关','ARCADE MODE',`<div class="title">一九九七年　赤湾自由格斗大赛</div><p class="copy">满城都在收看地下拳赛。每一记重拳，都让港底的封印松动一分。<br>带着失踪拳手留下的传呼机，闯过三大赛区，在月蚀前切断转播。</p>
 ${row(join(ranks,(v,j)=>pill('rank:'+j,v,j===m.rank)))}
 <div class="slip"><b class="gold">${ranks[m.rank]}难度</b>${rankTips[m.rank]}<span style="margin-left:auto">声望 × ${.75+m.rank*.25}</span></div>
 <div class="center sub">出赛拳手　<em>${fighters[m.picks[0]][0]}</em>　　${join(decks.slice(0,3),(d,j)=>d[m.picks[j+1]][0]+'　')}</div>
 ${actions(act('setup','更换拳手'),act('begin','出发参赛　»',true))}`)
 case 'setup':return panel('拳手整备','FIGHTERS',`<div class="load"><div class="showcase"><canvas id="portrait" width="300" height="345"></canvas><h2>${fighters[m.picks[0]][0]}</h2><div>${fighters[m.picks[0]][2]}</div><small>体力 ${fighters[m.picks[0]][3]}</small></div>
 <div><div class="moves"><b class="gold">拳手</b>${join(fighters,(ch,j)=>pill('pick:0:'+j,ch[0],m.picks[0]===j))}
 ${join(decks,(list,j)=>`<b class="gold">${['重招 R','绝技 K','超杀 Q','信物'][j]}</b>${join(list,([name],k)=>pill('pick:'+(j+1)+':'+k,name,m.picks[j+1]===k))}<div class="sub">${list[m.picks[j+1]][1]}</div>`)}</div>
 ${actions(act('back','整备完成',true))}${r?'<p class="center sub">整备将在下一届比赛生效</p>':''}</div></div>`)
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
  return `<div class="stageUI">${tool('map','map','赛程 M')}${tool('bag','guide','随身物品 B')}${tool('pause','pause','暂停 Esc')}</div>${join(list,([a,l],j)=>`<button class="gate" data-a="gate:${j}" style="left:${list.length===1?640:j?940:340}px"><em>${r.plan[n]===j?'★ PLAN　':''}${a==='boss'?'BOSS STAGE':'ROUTE　0'+(j+1)}</em><strong>${a==='boss'?bosses[i]:roomNames[a]}</strong><small>${loot[l]}</small></button>`)}
  ${foot(`<span>${key('WASD')} 移动</span><span>${key('←')} ${key('→')} 选路</span><span>${key('E')} 入场</span><span>或直接点击路线牌</span>`)}<div id="stick"><i></i></div>`
 }
 case 'combat':return `<div class="stageUI">${tool('pause','pause','暂停 Esc')}</div>${touch()}`
 case 'pause':return panel('比赛暂停','PAUSE',stats(r)+`<div class="grid">${join([['back','继续比赛'],['bag','随身物品'],['map','赛程规划'],['guide','出招指南'],['settings','游戏设置'],['home','保存并退出']],([a,t])=>pill(a,t))}</div><div class="sub center">战斗中退出时保留本关入场进度。</div>`+actions(act('retire','放弃本届比赛')))
 case 'retire':return panel('提前退赛','RETIRE',`<p class="copy center">本届将按已通过的关卡结算，当前进度无法继续。</p>${actions(act('back','继续参赛',true),act('quit','确认退赛'))}`)
 case 'bag':{
  const f=s.fight,p=f?.p||r
  return panel('随身物品','INVENTORY',stats({...r,hp:p.hp,energy:p.energy,heals:p.heals,coins:r.coins+(f?.coins||0)})+`<div class="cell copy">重招　${decks[0][r.heavy][0]}　　 绝技　${decks[1][r.skill][0]}　　 超杀　${decks[2][r.ult][0]}　　 信物　${decks[3][r.charm][0]}<br>攻击 ${Math.round(r.atk*100)}%　减伤 ${Math.round(r.def*100)}%　暴击 ${Math.round(r.crit*100)}%　移速 ${Math.round(r.speed*100)}%　经验 ${r.xp} / 100</div><div class="title">本届研习</div><p class="copy">${[...new Set(r.cards)].map(j=>cards[j][0]+' ×'+r.cards.filter(x=>x===j).length).join('　')||'尚未研习新招'}</p><div class="sub">擂主徽章　${r.badges.join('　')||'尚未获得'}</div>`)
 }
 case 'map':return panel('赛程规划','ROUTE MAP',join(areas,(a,k)=>`<div><h3 class="gold" style="margin-bottom:9px">${a}</h3><div class="map">${join(Array.from({length:9},(_,l)=>k*9+l+1),t=>{let list=paths(r,t),done=t<=r.cleared,cur=t===n;return pill('plan:'+t,`<small>${pad(t)} ${done?'✔':cur?'NOW':r.plan[t]!=null?'★':''}</small>${roomNames[r.history[t-1]||(cur&&r.mode)||list[r.plan[t]||0][0]]}`,cur||r.plan[t]!=null)})}</div></div>`)+`<p class="sub">点击未开始的关卡可轮换预选路线。星标只作提示，抵达后仍可自由选择。</p>`)
 case 'story':{
  const [title,d,a,a1,b,b1]=events[i]
  return panel(title,'SIDE STORY',stats(r)+`<p class="copy">${d}</p>`+row(opt('story:0','01',a,a1,[r.coins<25,r.heals<1,r.hp<=12][i])+opt('story:1','02',b,b1)),'pause')
 }
 case 'shop':return panel('街角商店','NIGHT STORE',stats(r)+`<div class="grid two">${join(goods,([t,d,c],j)=>opt('shop:'+j,r.bought.includes(j)?'已售出':'HK$ '+c,t,d,r.bought.includes(j)||r.coins<c||(j===1&&r.hp>=r.maxHp)))}</div>`+actions(act('leave','离开商店',true)),'pause')
 case 'rest':return panel('拳馆中场','CORNER TIME',stats(r)+row(join([['随队医师','恢复 100 体力，补给汽水 ×1'],['器材师','攻击伤害 +14%'],['陪练教头','研习一招']],([t,d],j)=>opt('rest:'+j,'0'+(j+1),t,d)))+`<p class="center sub">下一场铃响之前，只够接受一项支援。</p>`,'pause')
 case 'reward':{
  const kind=r.queue[0]
  if(kind==='badge')return panel('擂主徽章','AREA CLEAR',stats(r)+`<h2 class="title center gold">「${r.badges.at(-1)}」</h2><div class="copy center">攻击 +12%　体力上限 +20　恢复全部体力　汽水 +1</div>`+actions(act('reward','收下徽章',true)),'pause')
  return panel(({level:'突破极限',bonus:'加赛奖励',card:'研习新招'})[kind],'POWER UP',stats(r)+row(join(draft(r),(k,j)=>opt('reward:'+k,'0'+(j+1)+'　/　'+['破劲','身法','韧性'][cards[k][4]],cards[k][0],cards[k][1])))+`<p class="center sub">挑一项带入之后的比赛　·　剩余 ${r.queue.length} 次选择</p>`,'pause')
 }
 case 'ending':return panel('最后的转播','FINAL SIGNAL',stats(r)+`<p class="copy">阎彻倒地了。数百万台电视里，你的最后一拳正一遍遍重播。距离月蚀只剩十秒。</p>`+row(opt('end:0','01','击穿主天线','终止这场比赛')+opt('end:1','02','向全城发出停播密钥',r.clues.length===3?'三份线索已集齐':'需要集齐三份暗线线索',r.clues.length<3)),'pause')
 }
}
