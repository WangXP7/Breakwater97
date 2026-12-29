import { createHash, createPrivateKey, sign } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const types = /^[\w-]+(?:\.[\w-]+)*\.(?:webp|mp3|png|jpg|ogg|woff2|css|js|json)$/

// The digest describes the built files, never a source control revision.
export function release(dir) {
  let html = readFileSync(dir+'/index.html', 'utf8')
  const assets = new Map()
  const files = Object.create(null)
  if (!html.startsWith('<!doctype html>') || !html.includes('</html>') || !html.includes('id="game"'))
    throw new Error('Incomplete game entry')
  for (const file of readdirSync(dir+'/assets').sort()) {
    if (!types.test(file)) throw new Error('Unexpected file in distribution')
    const bytes = readFileSync(dir+'/assets/'+file)
    if (!bytes.length || bytes.length>16*1024*1024) throw new Error('Asset size outside upload bounds')
    const id = hash(bytes)
    files[file]=id
    assets.set(id,bytes)
    html=html.replaceAll('assets/'+file,'_media/'+id+'/'+file)
  }
  if (!assets.size || /(?:["'`(])(?:\.\/)?assets\//i.test(html))
    throw new Error('Unresolved game asset')
  const owner = process.env.GITHUB_REPOSITORY_OWNER?.toLowerCase()
  const repo = process.env.GITHUB_REPOSITORY?.split('/').pop()?.toLowerCase()
  if (/github\.com|githubusercontent\.com|github\.io|sourceMappingURL|file:\/\/|git@/i.test(html) ||
      [owner,repo].some(value=>value && html.toLowerCase().includes(value)))
    throw new Error('Distribution contains an account, repository or development reference')
  const manifest=Buffer.from(JSON.stringify({html,files}))
  return {assets,manifest,version:hash(manifest)}
}

export function signedUpload(action, data, sequence, privateKey, time=Date.now()) {
  const digest=hash(data)
  const message=['game-1',action,sequence,time,digest].join('\n')
  const signature=sign('sha256',Buffer.from(message),{key:privateKey,dsaEncoding:'ieee-p1363'})
  return {method:'POST',redirect:'error',body:data,headers:{
    'content-type':'application/octet-stream',
    'x-game-proof':signature.toString('base64'),
    'x-game-time':String(time),'x-game-digest':digest,'x-game-sequence':String(sequence)
  }}
}

async function publish() {
  const { GAME_PUBLISH_URL, GAME_SIGNING_KEY, GITHUB_RUN_NUMBER, GITHUB_REF }=process.env
  if (GITHUB_REF!=='refs/heads/main' || !/^[1-9]\d*$/.test(GITHUB_RUN_NUMBER) ||
      !GAME_PUBLISH_URL || !GAME_SIGNING_KEY) throw new Error('Publish configuration missing')
  const origin=new URL(GAME_PUBLISH_URL).origin
  if (!origin.startsWith('https://')) throw new Error('HTTPS required')
  const key=createPrivateKey({key:Buffer.from(GAME_SIGNING_KEY,'base64'),format:'der',type:'pkcs8'})
  const bundle=release('dist')
  const post=async (action,data)=>{
    let status=0
    for(let attempt=0;attempt<4;attempt++){
      if(attempt)await delay(1200*2**attempt)
      try{
        const response=await fetch(origin+'/_publish/'+action,{
          ...signedUpload(action,data,GITHUB_RUN_NUMBER,key),signal:AbortSignal.timeout(45000)
        })
        status=response.status
        const text=await response.text()
        if(response.ok && text.trim()===hash(data))return
        if(status<500 && status!==429)break
      }catch{status=0}
    }
    throw new Error(action+' not accepted (HTTP '+status+')')
  }
  for(const bytes of bundle.assets.values()) await post('asset',bytes)
  console.log('All '+bundle.assets.size+' game resources accepted')
  await post('activate',bundle.manifest)
  // Use a fresh query to verify the origin even with cached browser tabs.
  for(let i=0;i<5;i++){
    try{
      const res=await fetch(origin+'/?check='+bundle.version.slice(0,20)+'-'+i,
        {redirect:'error',signal:AbortSignal.timeout(18000),cache:'no-store'})
      const text=await res.text()
      if(res.ok && res.headers.get('x-game-version')===bundle.version && text.includes('id="game"')){
        console.log('Live game verified. Content ID '+bundle.version)
        return
      }
    }catch{}
    await delay(2500)
  }
  throw new Error('Unable to verify live release')
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  publish().catch(err=>{console.error('Release failed:',err.message.slice(0,140));process.exitCode=1})
}
