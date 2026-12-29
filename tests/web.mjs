// Exercise the exact signed release payload. Serve only manifest entries on loopback.
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {release} from '../scripts/publish.mjs'
import {fresh,newRun,chooseRoute} from '../src/data.js'

const out=process.argv[2]||'.review/web'
mkdirSync(out,{recursive:true})
const {manifest,version,assets}=release('dist')
const {html,files}=JSON.parse(manifest)
const routes=new Map(Object.entries(files).map(([name,id])=>['/_media/'+id+'/'+name,assets.get(id)]))
const server=createServer((req,res)=>{
 const path=req.url.split('?')[0]
 if(path==='/'){
  res.writeHead(200,{'x-game-version':version,'cache-control':'no-store','content-type':'text/html; charset=UTF-8'})
  return res.end(html)
 }
 if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(!routes.has(path)){res.writeHead(404);return res.end()}
 const bytes=routes.get(path)
 res.writeHead(200,{'cache-control':'public,max-age=31536000,immutable','content-length':bytes.length,'content-type':path.endsWith('.mp3')?'audio/mpeg':'image/webp'})
 res.end(bytes)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
let browser
const errors=[],seen=new Set()
const key='liegang:97:1'
async function load(options={},fallback=false){
 const context=await browser.newContext({...options,serviceWorkers:'block'})
 const page=await context.newPage()
 page.setDefaultTimeout(18000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{
  const url=new URL(r.url())
  if(url.origin!==base)errors.push('Nonlocal asset')
  if(url.pathname.startsWith('/_media/'))seen.add(url.pathname)
 })
 page.on('response',response=>{
  if(response.status()>=400)errors.push('HTTP '+response.status())
 })
 if(fallback)await page.route('**/cast.webp',r=>r.abort())
 const res=await page.goto(base+'/#test')
 assert.equal(res.headers()['x-game-version'],version)
 assert.equal(await page.evaluate(()=>typeof window.matchState),'undefined')
 await page.waitForFunction(()=>document.querySelector('#logo').naturalWidth>0)
 return {page,click:action=>page.locator('[data-a="'+action+'"]').first().click(),snap:name=>page.screenshot({path:join(out,name+'.png'),animations:'disabled'})}
}
async function frameBounds(page){
 const info=await page.evaluate(()=>{
  const box=document.getElementById('game').getBoundingClientRect()
  return {left:box.left,top:box.top,right:innerWidth-box.right,bottom:innerHeight-box.bottom,
    scroll:[scrollX,scrollY],container:[document.body.scrollLeft,document.body.scrollTop],
    screen:[document.querySelector('#screen').scrollLeft,document.querySelector('#screen').scrollTop]}
 })
 assert.ok(Math.abs(info.left-info.right)<1&&Math.abs(info.top-info.bottom)<1&&info.left>=-1&&info.top>=-1,'Off-center arena '+JSON.stringify(info))
}
const waitCombat=page=>page.locator('.touch [data-press="attack"]').waitFor({state:'attached'})
async function checkCanvas(page) {
 const sample=await page.evaluate(()=>{
  const c=document.getElementById('game'),g=c.getContext('2d')
  const ratio=c.width/1280
  function tones(x,y,w,h){
   const data=g.getImageData(x*ratio,y*ratio,w*ratio,h*ratio).data
   const colors=new Set()
   for(let j=0;j<data.length;j+=4)colors.add((data[j]>>3)*1024+(data[j+1]>>3)*32+(data[j+2]>>3))
   return colors.size
  }
  return {ratio,portrait:tones(43,32,54,47),stage:tones(130,325,267,209)}
 })
 assert.ok(sample.portrait>30&&sample.stage>100,'Expected rendered fighter and arena')
 return sample
}
try{
 browser=await chromium.launch({channel:'msedge',headless:true})
 {
  const {page,click,snap}=await load({viewport:{width:1920,height:1080}})
  await snap('home')
  await click('setup')
  await click('pick:0:2')
  await click('pick:1:2')
  await click('pick:3:1')
  await page.waitForTimeout(970)
  await snap('fighter')
  await click('back')
  await click('rank')
  await click('begin')
  await click('gate:0')
  await waitCombat(page)
  await page.waitForTimeout(1300)
  const scene=await checkCanvas(page)
  assert.equal(scene.ratio,1.5)
  await page.keyboard.down('d')
  await page.waitForTimeout(485)
  await page.keyboard.up('d')
  await snap('dock')
  await frameBounds(page)
  await page.keyboard.press('k')
  await page.waitForTimeout(310)
  await page.keyboard.press('Escape')
  assert.match(await page.locator('h1').innerText(),/比赛暂停/)
  await click('home')
  const live=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  assert.equal(live.run.kind,'tank')
  const old=fresh()
  old.run=newRun(old,77651)
  old.run.stage=17
  old.run.cleared=16
  old.run.badges=['锚心']
  old.run.clues=[0,1]
  old.run.plan[19]=1
  old.run.coins=128
  chooseRoute(old.run,0)
  await page.evaluate(([key,value])=>localStorage.setItem(key,value),[key,JSON.stringify(old)])
  await page.reload()
  await click('resume')
  assert.match(await page.locator('h1').innerText(),/街角商店/)
  await click('shop:2')
  await click('leave')
  await page.locator('.gate').waitFor()
  await snap('route')
  await frameBounds(page)
  const next=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  assert.equal(next.run.coins,43)
  assert.equal(next.run.plan[19],1)
  assert.equal(next.run.stage,18)
  assert.deepEqual(next.run.clues,[0,1])
  await page.context().close()
  console.log('PASS web payload, hi-DPI, stage 1, sound request, entry saves and resuming at a later store')
 }
 {
  const {page,click,snap}=await load({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:3})
  await click('duels')
  await click('duel:1')
  await waitCombat(page)
  await page.waitForTimeout(1720)
  assert.equal((await checkCanvas(page)).ratio,1.75)
  await snap('mobile')
  await frameBounds(page)
  const skill=page.locator('[data-press="skill"]')
  await skill.tap()
  await page.waitForFunction(()=>Number(document.querySelector('[data-press=skill] small').innerText)>0)
  await click('pause')
  assert.match(await page.locator('h1').innerText(),/对练暂停/)
  await click('duels')
  await click('duel:2')
  await waitCombat(page)
  await page.waitForTimeout(1300)
  await snap('roof-mobile')
  await frameBounds(page)
  await page.context().close()
  console.log('PASS high-density touch, skill cooldown, duel switch and all three backdrops')
 }
 {
  const {page,click,snap}=await load({viewport:{width:1280,height:720}},true)
  await click('duels')
  await click('duel:0')
  await waitCombat(page)
  await page.waitForTimeout(1550)
  await checkCanvas(page)
  await snap('fallback')
  await click('pause')
  assert.match(await page.locator('h1').innerText(),/对练暂停/)
  await page.context().close()
  console.log('PASS playable fallback after intentionally blocking the cast atlas')
 }
 assert.deepEqual(errors,[])
 assert.deepEqual([...seen].sort(),[...routes.keys()].sort())
 console.log('PASS all',routes.size,'release files, same origin, debug entry absent, no page errors')
}finally{
 await browser?.close()
 server.close()
 server.closeAllConnections()
}
