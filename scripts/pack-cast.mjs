// Bake the inspected character attachment atlases. Source cels are never modified.
// Run from the game directory. Needs ffmpeg & ffprobe. No third-party JS dependencies.
import {execFileSync} from 'node:child_process'
import {existsSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,dirname} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2] || 'art/refit/sources'
const out=process.argv[3] || '.review/packed'
const W=1536,H=1328,rgba=Buffer.alloc(W*H*4)
const config={maxBuffer:64*1024*1024,windowsHide:true}
const slots={},sources={}
const sha=buf=>createHash('sha256').update(buf).digest('hex')

function source(name) {
  const file=join(dir,name+'.png')
  const [w,h]=execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height','-of','csv=p=0',file],config).toString().trim().split(',').map(Number)
  const img=execFileSync('ffmpeg',['-v','error','-i',file,'-f','rawvideo','-pix_fmt','rgba','pipe:1'],config)
  assert.equal(img.length,w*h*4)
  sources[name]={w,h,sha256:sha(readFileSync(file)),frames:[]}
  // Some image routes supply native alpha. Unmatte the opaque green plates only.
  if(name!=='portraits' && img[3]===255){
    assert.ok(img[1]>210 && img[0]<40 && img[2]<40,'Unexpected matte on '+name)
    for(let i=0;i<img.length;i+=4) {
      const r=img[i],g=img[i+1],b=img[i+2]
      const excess=g-Math.max(r,b)
      if(excess<=38)continue
      const a=Math.max(0,Math.min(1,(220-excess)/182))
      img[i+3]=Math.round(a*255)
      if(a>0) {
        img[i]=Math.min(255,Math.round(r/a))
        img[i+1]=Math.max(0,Math.min(255,Math.round((g-255*(1-a))/a)))
        img[i+2]=Math.min(255,Math.round(b/a))
      }
    }
  }
  return {name,w,h,img}
}

function cell(src,l,t,r,b) {
  const {name,w,img}=src
  let x0=r,y0=b,x1=l,y1=t
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
    const i=(y*w+x)*4
    if(img[i+3]<104)continue
    x0=Math.min(x0,x);y0=Math.min(y0,y)
    x1=Math.max(x1,x);y1=Math.max(y1,y)
  }
  const touch=x0<=l || y0<=t || x1>=r-1 || y1>=b-1
  assert.ok(x1-x0>36 && y1-y0>24,'empty cell '+name)
  if(touch&&name!=='portraits')throw Error('Cell contact '+name+' '+JSON.stringify([l,t,r,b,x0,y0,x1,y1]))
  const box=[x0,y0,x1-x0+1,y1-y0+1]
  sources[name].frames.push(box)
  return box
}

function pack(src,box,key,x0,y0,maxW,maxH) {
  const {img,w}=src
  const [left,top,cw,ch]=box
  const scale=Math.min(maxW/cw,maxH/ch)
  const dw=Math.round(cw*scale),dh=Math.round(ch*scale)
  const ox=x0+Math.floor((maxW-dw)/2),oy=y0+Math.floor((maxH-dh)/2)
  assert.ok(ox>=0 && oy>=0 && ox+dw<=W && oy+dh<=H)
  slots[key]=[ox,oy,dw,dh]
  // Premultiplied area sampling avoids a green/black fringe at subpixel edges.
  for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
    const u0=x*cw/dw,u1=(x+1)*cw/dw,v0=y*ch/dh,v1=(y+1)*ch/dh
    let a=0,r=0,g=0,b=0
    for(let j=Math.floor(v0);j<v1;j++)for(let i=Math.floor(u0);i<u1;i++){
      const xy=((top+j)*w+left+i)*4
      const weight=(Math.min(u1,i+1)-Math.max(u0,i))*(Math.min(v1,j+1)-Math.max(v0,j))*img[xy+3]
      a+=weight;r+=weight*img[xy];g+=weight*img[xy+1];b+=weight*img[xy+2]
    }
    const p=((oy+y)*W+ox+x)*4
    if(a>0) {
      rgba[p]=Math.round(r/a);rgba[p+1]=Math.round(g/a);rgba[p+2]=Math.round(b/a)
      rgba[p+3]=Math.round(a/((u1-u0)*(v1-v0)))
    }
  }
}

function row(src,cols,rows,index,key,x,y,dx,dy,bounds={}){
  const {w,h}=src
  for(let i=0;i<cols;i++){
    const xs=bounds.x||[],ys=bounds.y||[]
    const m=src.name==='portraits'?4:0
    const box=cell(src,(xs[i]??Math.round(w*i/cols))+m,(ys[index]??Math.round(h*index/rows))+m,
      (xs[i+1]??Math.round(w*(i+1)/cols))-m,(ys[index+1]??Math.round(h*(index+1)/rows))-m)
    pack(src,box,key+(index*cols+i),x+i*dx+3,y+3,dx-6,dy-6)
  }
}

for(const name of ['portraits','heads','coats','arms','legs','elite']){
  if(!existsSync(join(dir,name+'.png')) && process.argv.includes('--partial'))continue
  const src=source(name)
  if(name==='portraits') for(let n=0;n<2;n++)row(src,3,2,n,'portrait',n*768,0,256,256)
  if(name==='heads') for(let n=0;n<3;n++)row(src,3,3,n,'head',n*510,256,170,168)
  if(name==='coats') for(let n=0;n<3;n++)row(src,3,3,n,'coat',n*510,424,170,240,{y:[0,414,821,src.h]})
  if(name==='arms') for(let n=0;n<2;n++)row(src,5,2,n,'arm',n*715,664,143,224,{y:[0,444,src.h]})
  if(name==='legs') {
    const grid={y:[0,504,962,src.h]}
    row(src,4,3,0,'leg',0,888,122,232,grid)
    row(src,4,3,1,'leg',488,888,122,232,grid)
    row(src,4,3,2,'leg',976,888,140,232,grid)
  }
  if(name==='elite'){
    const grid={y:[0,433,943,src.h]}
    row(src,4,3,0,'elite',0,1120,112,208,grid)
    row(src,4,3,1,'elite',448,1120,107,208,grid)
    row(src,4,3,2,'elite',876,1120,165,208,grid)
  }
  console.log(name,JSON.stringify(sources[name].frames))
}
mkdirSync(dirname(out),{recursive:true})
mkdirSync(out,{recursive:false})
execFileSync('ffmpeg',['-v','error','-f','rawvideo','-s',W+'x'+H,'-pixel_format','rgba','-i','pipe:0','-frames:v','1','-compression_level','9',join(out,'cast.png')],{...config,input:rgba})
writeFileSync(join(out,'cast.json'),JSON.stringify(slots,null,1)+'\n')
writeFileSync(join(out,'master.json'),JSON.stringify({format:'skeletal attachment atlas',source:'YiQi',anchor:'midfoot',facing:'right',finish:'HD',sampling:'premultiplied area',size:[W,H],sources,atlas:sha(readFileSync(join(out,'cast.png')))},null,2)+'\n')
console.log(Object.keys(slots).length,'attachments, fully packed')
