import {readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const require=createRequire(import.meta.url)
const esbuild=require(process.env.ESBUILD_LIB || 'esbuild')
const web=process.argv.includes('--web')
const js=esbuild.buildSync({
  entryPoints:['src/main.js'],bundle:true,minify:true,legalComments:'none',target:'es2020',write:false,
  define:{__WEB__:String(web)}
}).outputFiles[0].text
const css=readFileSync('src/style.css','utf8')
let html=readFileSync('src/game.html','utf8').replace('<!-- CSS -->',()=>'<style>'+css+'</style>').replace('<!-- JS -->',()=>'<script>'+js+'</script>')
const data={}
if(web) mkdirSync('dist/assets',{recursive:true})
for(const k of ['cover','logo','cast','dock','market','roof']) {
  const input='assets/'+k+'.png'
  if(!web){
    data[k]='data:image/png;base64,'+readFileSync(input).toString('base64')
    continue
  }
  data[k]='assets/'+k+'.webp'
  execFileSync('ffmpeg',['-v','error','-y','-i',input,'-c:v','libwebp','-quality',k==='cast'?'95':'87',
    '-compression_level','5','dist/'+data[k]],{windowsHide:true})
}
html=html.replace('/* ART */',()=> 'window.art='+JSON.stringify(data)+';')
if(web){
  copyFileSync('assets/rush.mp3','dist/assets/rush.mp3')
  const preload=['cover','logo'].map(k=>'<link rel="preload" as="image" fetchpriority="high" href="'+data[k]+'">')
  html=html.replace('</title>','</title>\n'+preload.join('\n'))
}else if(existsSync('assets/rush.mp3')){
  html=html.replaceAll('./assets/rush.mp3','data:audio/mpeg;base64,'+readFileSync('assets/rush.mp3').toString('base64'))
}
const output=web?'dist/index.html':'index.html'
writeFileSync(output,html)
console.log('Built '+output,Math.round(Buffer.byteLength(html)/1024)+' KiB')
