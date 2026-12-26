// Rebuild the two original, silent practice clips, with no downloaded frames.
import { Resvg } from '@resvg/resvg-js'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { paperSVG,sky } from '../app/lib/fold.js'
import { cards,cardSeconds,actionSeconds } from '../app/lib/rehearsal.js'
const fps=24, W=800, H=460
function card(i,p){
 const [a,b]=cards[i]
 return `<rect width="800" height="460" fill="#143347"/>
 <circle cx="765" cy="360" r="162" fill="none" stroke="#2f4e5e" stroke-width="1.5"/>
 <circle cx="765" cy="360" r="115" fill="none" stroke="#2f4e5e" stroke-width="1.5"/>
 <circle cx="765" cy="360" r="70" fill="none" stroke="#2f4e5e" stroke-width="1.5"/>
 <path d="M78 132 h32" stroke="#72efca" stroke-width="4" stroke-linecap="round"/>
 <g font-family="DejaVu Sans" font-weight="bold">
  <text x="126" y="138" font-size="17" letter-spacing="3" fill="#87f8d8">TEXT REHEARSAL   /   0${i+1}</text>
  <text x="76" y="216" font-size="48" fill="#fff">${a}</text>
  <text x="76" y="278" font-size="48" fill="#b5fbe8">${b}</text>
 </g>
 <rect x="78" y="338" width="265" height="5" rx="2.5" fill="#426173"/>
 <rect x="78" y="338" width="${265*p}" height="5" rx="2.5" fill="#86f1d4"/>`
}
function frame(i,p,draw){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 800 460">${draw?sky()+paperSVG(i,p):card(i,p)}</svg>`
 return new Resvg(svg,{font:{loadSystemFonts:!draw}}).render().pixels
}
async function render(draw){
  const seconds=draw?actionSeconds:cardSeconds
  const out=draw?'app/assets/folds.mp4':'app/assets/cards.mp4'
  const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-framerate',String(fps),'-i','-','-an','-c:v','libx264','-threads','3','-preset','fast','-crf','17','-g','24','-pix_fmt','yuv420p','-movflags','+faststart',out],{stdio:['pipe','ignore','inherit']})
  const close=once(ff,'close')
  for(let i=0;i<cards.length;i++){
    for(let j=0;j<fps*seconds;j++) {
      const pixels=frame(i,j/(fps*seconds-1),draw)
      if(!ff.stdin.write(pixels))await once(ff.stdin,'drain')
    }
  }
  ff.stdin.end()
  if((await close)[0])throw Error('ffmpeg failed')
  console.log(out)
}
await render(true)
await render(false)
