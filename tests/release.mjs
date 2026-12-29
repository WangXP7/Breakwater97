import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { release } from '../scripts/publish.mjs'
import vm from 'node:vm'

const {manifest,assets,version}=release('dist')
const {html,files}=JSON.parse(manifest)
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
assert.ok(scripts.length>0,'Expected a bundled game')
for (const match of scripts) new vm.Script(match[1])
for(const [name,digest] of Object.entries(files)){
  assert.ok(html.includes('_media/'+digest+'/'+name))
  assert.equal(createHash('sha256').update(assets.get(digest)).digest('hex'),digest)
}
assert.ok(!html.includes('window.matchState'))
console.log('Verified web bundle: '+assets.size+' files, ID '+version)
