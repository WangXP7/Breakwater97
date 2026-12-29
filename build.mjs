import {readFileSync, writeFileSync,existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const require=createRequire(import.meta.url)
const esbuild=require(process.env.ESBUILD_LIB || 'esbuild')
const js=esbuild.buildSync({entryPoints:['src/main.js'],bundle:true,minify:true,legalComments:'none',target:'es2020',write:false}).outputFiles[0].text
const css=readFileSync('src/style.css','utf8')
let html=readFileSync('src/game.html','utf8').replace('<!-- CSS -->',()=>'<style>'+css+'</style>').replace('<!-- JS -->',()=>'<script>'+js+'</script>')
const data={}
for(const k of ['cover','dock','market','roof','logo']) data[k]='data:image/png;base64,'+readFileSync('assets/'+k+'.png').toString('base64')
html=html.replace('/* ART */',()=> 'window.art='+JSON.stringify(data)+';')
if(existsSync('assets/rush.mp3'))html=html.replaceAll('./assets/rush.mp3','data:audio/mpeg;base64,'+readFileSync('assets/rush.mp3').toString('base64'))
writeFileSync('index.html',html)
console.log('Built index.html', Math.round(html.length/1024)+' KiB')
