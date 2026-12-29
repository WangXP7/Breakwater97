import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { release } from '../scripts/publish.mjs'
import vm from 'node:vm'

const {manifest,assets,version}=release('dist')
const {html,files}=JSON.parse(manifest)
const expected=['cast.webp','cover.webp','dock.webp','logo.webp','market.webp','roof.webp','rush.mp3']
assert.deepEqual(Object.keys(files).sort(),expected)
const account=[process.env.GITHUB_REPOSITORY_OWNER,process.env.GITHUB_REPOSITORY?.split('/').at(-1)].filter(Boolean)
const inspect=(s,where)=>{
  const text=s.toLowerCase()
  assert.ok(!/github(?:usercontent)?\.(com|io)|source(?:mapping)?url=|git@|\.git\/|file:\/\/|x-game-proof|game_signing_key|game_publish_url|[a-z]:[\\/]users[\\/]/i.test(text),'Private development reference in '+where)
  assert.ok(!account.some(v=>text.includes(v.toLowerCase())),'Source reference in '+where)
}
inspect(html,'HTML')
assert.ok(!/\bhttps?:\/\/|\bdata:(?:image|audio)\//i.test(html),'Web build must load its own versioned resources')
assert.ok(!/\bdebugger\b|\.matchState\b|#test/.test(html),'Unexpected debug entry in web game')
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
assert.ok(scripts.length>0,'Expected a bundled game')
for (const match of scripts) new vm.Script(match[1])
for(const [name,digest] of Object.entries(files)){
  assert.ok(html.includes('_media/'+digest+'/'+name))
  const bytes=assets.get(digest)
  inspect(bytes.toString('latin1'),name)
  if(name.endsWith('.webp')){
    assert.equal(bytes.toString('ascii',0,4),'RIFF')
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length)
  }
  assert.equal(createHash('sha256').update(assets.get(digest)).digest('hex'),digest)
}
assert.ok(!html.includes('window.matchState'))
console.log('Verified web bundle: '+assets.size+' files, ID '+version)
