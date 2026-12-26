import {build} from 'esbuild'
import {cp,readFile,mkdir} from 'node:fs/promises'
import {readFileSync} from 'node:fs'
const dest='dist'
await mkdir(dest,{recursive:true})
for(const path of ['index.html','assets','main.css','studio.css'])await cp('app/'+path,dest+'/'+path,{recursive:true})
const opts={bundle:true,minify:true,platform:'browser',target:['es2022'],charset:'utf8'}
const player=await build({...opts,entryPoints:['app/offline.js'],write:false})
const sheet=(await readFile('app/main.css','utf8')).replace(/url\((assets\/[\w-]+\.woff2)\)/g,
  (_,file)=>'url(data:font/woff2;base64,'+readFileSync('app/'+file).toString('base64')+')')
const licenses=['manrope','space-grotesk'].map(f=>readFileSync('app/assets/'+f+'-LICENSE.txt','utf8')).join('\n')
await build({...opts,entryPoints:['app/studio.js'],outfile:dest+'/app.js',
 define:{OFFLINE_STYLE:JSON.stringify(sheet+'\n/*\n'+licenses+'\n*/'),OFFLINE_JS:JSON.stringify(player.outputFiles[0].text)}})
console.log('TurnCue browser app and self-contained player built.')
