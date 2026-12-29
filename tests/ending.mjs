// Verify both ending choices in separate throwaway browser profiles.
import {chromium} from 'playwright'
import {fresh,newRun} from '../src/data.js'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true})
try {
 for (const secret of [false,true]){
  const page=await b.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const external=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())})
  const m=fresh()
  m.run={...newRun(m,97),stage:27,cleared:27,mode:'boss',at:'ending',badges:['锚心','雷芯','红日'],clues:secret?[0,1,2]:[0,2]}
  await page.goto(new URL('../index.html',import.meta.url).href)
  assert.equal(await page.evaluate(()=>typeof window.matchState),'undefined')
  await page.evaluate(save=>localStorage.setItem('breakwater97:1',JSON.stringify(save)),m)
  await page.reload()
  await page.locator('[data-a="resume"]').click()
  assert.equal(await page.locator('[data-a="end:1"]').isEnabled(),secret)
  await page.locator('[data-a="end:'+Number(secret)+'"]').click()
  const ending=secret?'全城停播':'孤拳破晓'
  assert.equal(await page.locator('h1').innerText(),ending)
  await page.reload()
  await page.locator('[data-a="logs"]').click()
  await page.locator('[data-a="log:0"]').click()
  assert.equal(await page.locator('h1').innerText(),ending)
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
  console.log('PASS',ending,'saved, no HTTP requests')
  await page.context().close()
 }
} finally {await b.close()}
