// Render the shipped texture and rig at play size. Check every action and both directions.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const out=process.argv[2]||'.review/figures'
mkdirSync(out,{recursive:true})
const supplied=['cast','dock','market','roof'].map(n=>'data:image/webp;base64,'+readFileSync('dist/assets/'+n+'.webp','base64'))
const bundle=buildSync({stdin:{contents:`
 import {setCast,drawFighter,pose} from './src/fighters.js'
 import {createFight,step} from './src/combat.js'
 import {drawArena} from './src/arena.js'
 import {drawHud} from './src/hud.js'
 Object.assign(window,{setCast,drawFighter,pose,createFight,step,drawArena,drawHud})
`,resolveDir:process.cwd()},bundle:true,write:false})
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await b.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<style>body{margin:0;background:#101626}</style><canvas id="show"></canvas>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 await page.evaluate(async sources=>{
  const pictures=await Promise.all(sources.map(async s=>{const i=new Image();i.src=s;await i.decode();return i}))
  window.scenes=pictures.slice(1);setCast(pictures[0])
  const ctx=show.getContext('2d',{willReadFrequently:true})
  window.actors=['hero','girl','tank','punk','guard','shooter','boss','boss','boss'].map((kind,i)=>({kind,variant:Math.max(0,i-6),face:1,anim:'idle',phase:0}))
  window.lineup=(names,from,n,scale,light=false)=>{
   const width=names.length===9?260:226
   show.width=width*scale*names.length
   show.height=222*scale*n
   ctx.fillStyle=light?'#ded8c5':'#283145'
   ctx.fillRect(0,0,show.width,show.height);ctx.scale(scale,scale)
   actors.slice(from,from+n).forEach((a,i)=>{
    ctx.fillStyle=light?'#92836b':'#526083'
    ctx.fillRect(0,i*222+207,show.width,1)
    names.forEach(([anim,phase=.4,time=.15,tech=-1],j)=>{
     ctx.save();ctx.translate(j*width+103,i*222+207)
     drawFighter(ctx,{...a,anim,phase,motion:{tech,slam:tech===2}},time)
     ctx.restore()
    })
   })
  }
  window.scene=(who,mode,stage,sec,scale=1.5)=>{
   show.width=1280*scale;show.height=720*scale
   ctx.setTransform(scale,0,0,scale,0,0)
   const r={kind:actors[who].kind,who,stage,mode,rank:1,level:1,coins:30,skill:0,ult:0,heavy:0}
   const f=createFight(r)
   for(let i=0;i<sec*60;i++)step(f,{x:1,attack:i>59,heavy:i===84},1/60)
   ctx.drawImage(scenes[Math.floor((stage-1)/9)],0,0,1280,720)
   drawArena(ctx,f,sec,1/60,f.events.splice(0),false)
   drawHud(ctx,f,r,sec)
  }
  window.effectScene=(mode,who=2)=>{
   show.width=1600;show.height=900
   ctx.setTransform(1.25,0,0,1.25,0,0)
   const r={kind:actors[who].kind,who,stage:mode==='volley'?18:9,mode:'boss',rank:1,level:1,coins:30,skill:0,ult:1,heavy:0,energy:100,practice:mode!=='bounty',heals:mode==='bounty'?3:2}
   const f=createFight(r)
   const e=f.enemies[0]
   if(mode!=='volley'){f.p.x=544;e.x=670;e.y=f.p.y}
   for(let i=0;i<360;i++){
    const arm=e.windup>.88,guard=arm&&mode!=='ult'
    step(f,{guard,attack:mode!=='guard'&&f.p.counter>0,ult:mode==='ult'&&i===10},1/60)
    const events=f.events.splice(0)
    ctx.drawImage(scenes[Math.floor((r.stage-1)/9)],0,0,1280,720)
    drawArena(ctx,f,i/60,1/60,events,false)
    drawHud(ctx,f,r,i/60,events,1/60)
    if(mode==='volley'?e.windup>.86:mode==='ult'?f.time>.56:mode==='guard'?f.tally.parries&&f.time>1.29:f.bounty&&f.time>1.58)return
   }
   throw Error(mode+' cue missing')
  }
  window.bounds=()=>{
   const results=[], motions=['idle','run','dash','punch','cross','kick','heavy','guard','cast','ult','heal','ko','hurt']
   show.width=368;show.height=248
   for(const [id,a] of actors.entries()){
    let minX=368,minY=248,maxX=0,maxY=0,bottom=0
    for(const anim of motions)for(const tech of ['heavy','cast','ult'].includes(anim)&&id<3?[-1,0,1,2]:[-1])for(let i=0;i<=16;i++){
     ctx.clearRect(0,0,368,248)
     ctx.save();ctx.translate(184,220)
     const actor={...a,anim,phase:i/16,face:i%2?-1:1,motion:{tech,slam:tech===2}}
     drawFighter(ctx,actor,i/16)
     ctx.restore()
     const data=ctx.getImageData(0,0,368,248).data
     let count=0,last=0
     for(let j=3;j<data.length;j+=4)if(data[j]>100){
      count++
      const x=(j>>2)%368,y=(j>>2)/368|0
      minX=Math.min(minX,x);minY=Math.min(minY,y)
      maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);last=y
     }
     if(count<1900)throw Error('Missing actor '+id+' '+anim)
     if(anim==='idle')bottom=Math.max(bottom,Math.abs(last-219))
    }
    results.push({id,minX,minY,maxX,maxY,groundDrift:bottom})
   }
   return results
  }
 },supplied)
 async function snap(name){await page.locator('#show').screenshot({path:join(out,name+'.png')})}
 await page.evaluate(()=>lineup([['idle'],['run'],['guard'],['punch'],['cross'],['kick'],['dash']],0,9,1))
 await snap('cast')
 await page.evaluate(()=>lineup([['idle'],['dash',.4],['heavy'],['guard']],0,4,2,true))
 await snap('big')
 await page.evaluate(()=>lineup([['cast'],['ult'],['hurt',.14],['heal'],['ko',.45],['ko',1]],0,9,1,true))
 await snap('actions')
 await page.evaluate(()=>scene(2,'fight',1,.73))
 await snap('street')
 await page.evaluate(()=>scene(1,'boss',27,.52))
 await snap('roof')
 await page.evaluate(()=>scene(0,'elite',7,1.14))
 await snap('attack')
 await page.evaluate(()=>lineup(['heavy','cast','ult'].flatMap(anim=>[0,1,2].map(tech=>[anim,.395,.2,tech])),0,3,1))
 await snap('techniques')
 for(const mode of ['volley','guard','bounty','ult']){
  await page.evaluate(mode=>effectScene(mode),mode)
  await snap(mode)
 }
 const bounds=await page.evaluate(()=>bounds())
 console.table(bounds)
 assert.ok(bounds.every(({minX,minY,maxX,maxY,groundDrift})=>minX>0&&minY>0&&maxX<367&&maxY<247&&groundDrift<=2),'Check clipping and ground')
 assert.deepEqual(errors,[])
 console.log('PASS 9 characters, 13 actions plus 9 techniques per player, 17 phases, mirrored poses, HUD and contact')
}finally{await b.close()}
