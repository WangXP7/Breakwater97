// Usage: PLAYWRIGHT_LIB=/path/to/playwright node tests/browser.cjs [--full]
// Fresh, isolated Edge contexts. The #test hook is only read, never mutated.
const assert = require('node:assert/strict')
const {mkdirSync} = require('node:fs')
const {join, resolve} = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require(process.env.PLAYWRIGHT_LIB || 'playwright')
const root = resolve(__dirname, '..')
const out = join(root, '.review', 'browser')
const url = pathToFileURL(join(root,'index.html')).href + '#test'
const errors = []
mkdirSync(out,{recursive:true})

async function session(browser, mobile=false) {
  const context = await browser.newContext({
    viewport:mobile ? {width:844,height:390} : {width:1280,height:720},
    hasTouch:mobile, isMobile:mobile, deviceScaleFactor:1
  })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(String(e.stack || e)))
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()) })
  page.on('requestfailed',r=>errors.push(r.url().slice(0,150)+' '+r.failure()?.errorText))
  const expectPage = async (name,timeout=12000) => {
    try {
      await page.waitForFunction(name=>window.matchState?.().page===name,name,{timeout})
    } catch(error) {
      const actual=await page.evaluate(()=>window.matchState?.().page)
      throw new Error(`Expected ${name} but got ${actual}. ${errors.join('\n')}`,{cause:error})
    }
  }
  const button = key=>page.locator('button[data-a="'+key+'"]').first()
  const click = async (key,next) => {
    if(mobile) await button(key).tap()
    else await button(key).click()
    if(next) await expectPage(next)
  }
  const key = async (k,next)=>{
    await page.keyboard.press(k)
    if(next) await expectPage(next)
  }
  const shot = async name=>{
    await page.screenshot({path:join(out,name+'.png'),animations:'disabled'})
  }
  const read = () => page.evaluate(()=>{
    const {page,run,fight:f}=window.matchState()
    // Return only the current targets and player state. Projectiles can contain
    // nested references that do not need to be transported over the test bridge.
    return {page,run,fight:f&&{p:f.p,enemies:f.enemies,objects:f.objects,
      won:f.won,lost:f.lost,time:f.time,kills:f.kills}}
  })
  await page.goto(url)
  await expectPage('home')
  await page.waitForFunction(()=>document.querySelector('#logo')?.naturalWidth>0)
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForFunction(()=>document.querySelector('#game').getContext('2d').getImageData(640,350,1,1).data[2]>0)
  return {page,read,expectPage,button,key,click,shot}
}

const distance=(a,b)=>Math.hypot(b.x-a.x,1.8*(b.y-a.y))
async function win(ui,snapshot) {
  const {page,shot,read,key}=ui
  const held=new Set()
  async function setHeld(next=[]) {
    for(const k of held) if(!next.includes(k)) {
      await page.keyboard.up(k)
      held.delete(k)
    }
    for(const k of next) if(!held.has(k)) {
      await page.keyboard.down(k)
      held.add(k)
    }
  }
  const start=Date.now()
  let shotTaken=false
  try {
    while(Date.now()-start<120000) {
      const {page:screen,run,fight:f}=await read()
      if(screen!=='combat') {
        assert.notEqual(screen,'result','Lost fight in autoplay')
        return
      }
      if(!f || f.won || f.lost) {
        await setHeld()
        await page.waitForTimeout(40)
        continue
      }
      const {p}=f
      const enemy=f.enemies.filter(a=>a.hp>0).sort((a,b)=>distance(p,a)-distance(p,b))[0]
        ?? f.objects.find(o=>o.kind==='tower'&&o.hp>0)
      const target=enemy ?? f.objects.find(o=>['drone','zone'].includes(o.kind)&&o.progress<1)
      const heldNext=[]
      let tap
      if(target) {
        const d=distance(p,target)
        if(!enemy || d>205) {
          if(Math.abs(target.x-p.x)>18) heldNext.push(target.x>p.x?'d':'a')
          if(Math.abs(target.y-p.y)>10) heldNext.push(target.y>p.y?'s':'w')
          if(d>220) heldNext.push('c')
        }
        if(enemy) {
          if(p.hp<p.maxHp*.50 && p.heals) tap='e'
          else if(p.energy>=100 && d<300) tap='q'
          else if(!p.skillCd && d<[610,226,202][run.skill]) tap='k'
          else if(!p.heavyCd && d<[225,340,218][run.heavy]) tap='r'
          else if(d<=205) heldNext.push('j')
        }
      }
      await setHeld(heldNext)
      if(tap) await key(tap)
      if(snapshot && !shotTaken && f.time>.8 && p.anim!=='run') {
        await shot(snapshot)
        shotTaken=true
      }
      await page.waitForTimeout(54)
    }
    throw new Error('120 second fight timeout')
  } finally {await setHeld()}
}

async function award(ui) {
  const {button,click,read}=ui
  while(true) {
    const {page,run}=await read()
    if(page!=='reward') return
    if(run.queue[0]==='badge') {
      await click('reward')
    } else {
      const count=run.queue.length
      let picked=false
      for(const id of [0,10,2,6,7,1,4,9,8,11,5,3]) {
        if(await button('reward:'+id).isVisible()) {
          await click('reward:'+id)
          picked=true
          break
        }
      }
      assert.ok(picked,'No draft choices available')
      assert.equal((await read()).run.queue.length,count-1)
    }
  }
}

async function desktop(browser) {
  const ui=await session(browser)
  const {page,read,expectPage,button,key,click,shot}=ui
  await shot('01-title')
  await key('ArrowDown')
  await key('Enter','setup')
  await click('pick:0:1')
  assert.match(await page.locator('.showcase').innerText(),/叶澜/)
  await click('pick:0:2')
  await click('pick:1:1')
  await click('pick:2:0')
  await click('pick:3:2')
  await click('pick:4:1')
  await shot('02-fighters')
  await key('Escape','home')
  await click('guide','guide')
  await click('tab:1')
  await shot('03-guide')
  await click('tab:2')
  await key('Escape','home')
  await click('settings','settings')
  await click('toggle:shake')
  assert.match(await button('toggle:shake').innerText(),/OFF/)
  await click('toggle:shake')
  await shot('04-settings')
  await key('Escape','home')
  await click('rank','rank')
  await click('rank:3')
  await shot('05-rank')
  await click('begin','route')
  const run=(await read()).run
  assert.deepEqual([run.kind,run.heavy,run.skill,run.ult,run.charm,run.rank],['tank',1,0,2,1,3])
  await shot('06-route')
  await key('m','map')
  assert.equal(await page.locator('[data-a^="plan:"]').count(),27)
  await click('plan:2')
  const planned=(await read()).run.plan[2]
  assert.notEqual(planned,undefined)
  await shot('07-map')
  await key('Escape','route')
  await key('b','bag')
  await shot('08-bag')
  await key('Escape','route')
  await click('gate:0','combat')
  await page.keyboard.down('d')
  await page.waitForFunction(()=>window.matchState().fight?.p.x>300)
  await page.keyboard.up('d')
  await key('Space')
  await page.waitForFunction(()=>window.matchState().fight?.p.x>414)
  await shot('09-arena')
  await key('Escape','pause')
  const before=(await read()).fight.time
  await shot('10-pause')
  await page.waitForTimeout(250)
  assert.equal((await read()).fight.time,before,'Pause must freeze combat')
  await key('Escape','combat')
  await page.waitForFunction(t=>window.matchState().fight.time>t+.18,before)
  await key('p','pause')
  await click('home','home')
  await click('resume','combat')
  await page.reload()
  await expectPage('home')
  await shot('11-continue')
  await click('resume','combat')
  const loaded=await read()
  assert.equal(loaded.run.seed,run.seed)
  assert.equal(loaded.run.stage,1)
  assert.equal(loaded.fight.p.x,242)
  assert.equal(loaded.fight.p.hp,run.hp)
  assert.deepEqual(loaded.run.plan[2],planned)
  await win(ui,'12-action')
  await expectPage('reward')
  await shot('13-reward')
  await award(ui)
  await expectPage('route')
  assert.equal((await read()).run.stage,2)
  assert.ok((await read()).run.cards.length>=1)
  await shot('14-round-two')
  console.log('PASS keyboard menu, setup, route, map, movement, pause, resume, reload, victory and rewards')
  await click('gate:0','combat')
  // Standing still lets the CPU win without editing the match state.
  await expectPage('result',90000)
  assert.equal((await read()).run,null)
  assert.match(await page.locator('.stats').innerText(),/1\s*\/\s*27/)
  await shot('15-knockout')
  await click('gym','gym')
  await click('buy:0')
  assert.match(await button('buy:0').innerText(),/LV\.\s*1/)
  await shot('16-training')
  await key('Escape')
  if((await read()).page==='result') await click('home')
  await expectPage('home')
  await click('logs','logs')
  await click('log:0','detail')
  await shot('17-record')
  await key('Escape','logs')
  await key('Escape','home')
  await click('rank','rank')
  await click('rank:0')
  await click('begin','route')
  const second=(await read()).run
  assert.equal(second.maxHp,run.maxHp+15)
  assert.equal(second.stage,1)
  assert.equal(second.cleared,0)
  assert.deepEqual(second.cards,[])
  await shot('18-rematch')
  await click('pause','pause')
  await click('retire','retire')
  await click('quit','result')
  await page.context().close()
  console.log('PASS defeat, records, permanent training, rematch and retirement')
}

async function mobile(browser) {
  const {page,click,read,shot}=await session(browser,true)
  await click('rank','rank')
  await click('begin','route')
  await shot('19-touch-route')
  await click('gate:0','combat')
  const pads=page.locator('[data-press]')
  assert.equal(await pads.count(),8)
  for(const pad of await pads.all()) {
    const rect=await pad.boundingBox()
    assert.ok(rect && rect.x>=0 && rect.y>=0 && rect.x+rect.width<=844 && rect.y+rect.height<=390,'Mobile button outside viewport')
  }
  await page.waitForFunction(()=>window.matchState().fight?.time>.1)
  await page.locator('[data-press="skill"]').tap()
  await page.waitForFunction(()=>window.matchState().fight?.p.skillCd>0)
  await shot('20-touch-fight')
  await click('pause','pause')
  assert.ok((await read()).fight.time>0)
  await page.context().close()
  console.log('PASS mobile landscape controls, touch cast and pause')
}

async function full(browser) {
  const ui=await session(browser)
  const {page,click,read,expectPage,shot,button}=ui
  await click('setup','setup')
  await click('pick:0:2')
  await click('pick:1:2')
  await click('back','home')
  await click('rank','rank')
  await click('rank:0')
  await click('begin','route')
  for(let i=1;i<=27;i++) {
    await expectPage('route')
    assert.equal((await read()).run.stage,i)
    await click('gate:0')
    await page.waitForFunction(()=>window.matchState().page!=='route')
    const {page:stage,run}=await read()
    const tag='full-'+String(i).padStart(2,'0')+'-'+run.mode
    if(stage==='combat') {
      await win(ui,[5,7,9,18,27].includes(i)?tag:null)
    } else if(stage==='story') {
      await shot(tag)
      await click('story:0')
    } else if(stage==='rest') {
      await shot(tag)
      await click('rest:1')
    } else if(stage==='shop') {
      for(const id of [2,3,0,1]) if(await button('shop:'+id).isEnabled()) await click('shop:'+id)
      await shot(tag)
      await click('leave')
    } else throw new Error('Unexpected stage '+stage)
    await award(ui)
    console.log('PASS campaign room',i,run.mode)
  }
  await expectPage('ending')
  assert.equal((await read()).run.clues.length,3)
  await shot('full-finale')
  await click('end:1','result')
  assert.match(await page.locator('h1').innerText(),/全城停播/)
  await shot('full-champion')
  await page.context().close()
}

async function main() {
  const browser=await chromium.launch({headless:true,channel:'msedge'})
  try {
    if(process.argv.includes('--full')) await full(browser)
    else if(process.argv.includes('--duels')) await require('./duels.cjs')(browser,session,win)
    else {await desktop(browser);await mobile(browser)}
    assert.deepEqual(errors,[])
    console.log('PASS no page errors. Screenshots:',out)
  } catch (err) {
    for (const context of browser.contexts()) for (const page of context.pages()) {
      await page.screenshot({path:join(out,'failure.png')}).catch(()=>{})
      console.error(await page.evaluate(()=>window.matchState?.().page).catch(()=>''),errors)
    }
    throw err
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
