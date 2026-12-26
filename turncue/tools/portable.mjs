// Run after the normal build. Package a complete studio, including the two
// original practice clips. No server or dependency download required at launch.
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const read=path=>readFile('dist/'+path,'utf8')
const inline=async path=>(await readFile('dist/assets/'+path)).toString('base64')
let css=(await read('main.css'))+'\n'+await read('studio.css')
for (const name of ['manrope','space-grotesk']){
  css=css.replace('assets/'+name+'.woff2','data:font/woff2;base64,'+await inline(name+'.woff2'))
}
let js=await read('app.js')
const assets={}
for (const name of ['cards.mp4','folds.mp4'])assets[name]=await inline(name)
js='const practiceFiles='+JSON.stringify(assets)+';\n'+js
js=js.replace(/<\/script/gi,'<\\/script')
const hash=createHash('sha256').update(js).digest('base64')
const html=(await read('index.html'))
 .replace("script-src 'self'","script-src 'sha256-"+hash+"'")
 .replace("font-src 'self'","font-src data:")
 .replace("connect-src 'self'","connect-src data:")
 .replace('href="assets/mark.svg"','href="data:image/svg+xml;base64,'+await inline('mark.svg')+'"')
 .replace(/<link rel="stylesheet"[^>]*>/g,'')
 .replace('<script defer src="app.js"></script>',()=>'<style>'+css+'</style>')
 .replace('</body>',()=>'<script>'+js+'</script></body>')
await writeFile('dist/TurnCue.html',html)
