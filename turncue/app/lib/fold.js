// A sheet is a stack of convex faces. Clip in material space at each crease,
// then rotate the moving side about that crease. No pre-rendered frames.
const H=200*Math.SQRT2, pi=Math.PI
const ramp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=ramp(x);return x*x*(3-2*x)}
const dot=(p,n)=>p[0]*n[0]+p[1]*n[1]
const lerp=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x))
const point=p=>p.slice(0,2).map(v=>v.toFixed(2)).join(',')
function clip(pts,n,sign){
  const out=[]
  let p=pts.at(-1),dp=dot(p,n)*sign
  for (const q of pts) {
    const dq=dot(q,n)*sign
    if((dp<0)!==(dq<0))out.push(lerp(p,q,dp/(dp-dq)))
    if(dq>=0)out.push(q)
    p=q;dp=dq
  }
  const area=out.reduce((sum,a,i)=>{const b=out[(i+1)%out.length];return sum+a[0]*b[1]-a[1]*b[0]},0)
  return Math.abs(area)>.005?out:[]
}
function normal(side,k){const m=Math.hypot(1,k);return [side/m,-k/m]}
function turn(p,n,t){
  const h=dot(p,n),delta=h*(Math.cos(t)-1)-p[2]*Math.sin(t)
  return [p[0]+n[0]*delta,p[1]+n[1]*delta,h*Math.sin(t)+p[2]*Math.cos(t)]
}
const hues=[['#ffc570','#ff9745'],['#ff9845','#ee5c2c'],['#fff1c5','#ffd184'],['#ffb150','#ff7131'],['#fb7343','#cd3f24'],['#ffe0a0','#ff9444']]
function fold(faces,side,k,t,shade){
  const n=normal(side,k)
  const fixed=[],moving=[]
  for(const f of faces){
    const a=clip(f.pts,n,-1),b=clip(f.pts,n,1)
    if(a.length)fixed.push({...f,pts:a})
    if(b.length)moving.push({pts:b.map(p=>turn(p,n,t*pi)),shade:t>.5?shade:f.shade})
  }
  return [...fixed,...moving.reverse()]
}
export function sheet(step,p) {
  let faces=[{pts:[[-100,0,0],[100,0,0],[100,H,0],[-100,H,0]],shade:0}]
  if(step===0) {
    const f=ease((p-.13)/.3)*(1-ease((p-.55)/.34))
    return fold(faces,-1,0,f,2)
  }
  for(let i=1;i<=Math.min(step,2);i++){
    const k=i===1?1:Math.SQRT2-1
    for(let side of [-1,1]){
      const t=i===step ? ease((p-(side<0?.1:.52))/.365) : 1
      faces=fold(faces,side,k,t, i===1?(side<0?1:3):(side<0?2:5))
    }
  }
  if(step<=2)return faces
  const result=[]
  const foldAngle=(step===3?ease((p-.1)/.73):1)*(pi/2-.058)
  const wings=step===4?ease((p-.09)/.55):0
  for(const side of [-1,1]){
    const spine=normal(side,0),hinge=normal(side,.075)
    for(const f of faces) {
      const half=clip(f.pts,spine,1)
      if(!half.length)continue
      for(const w of [-1,1]){
        const piece=clip(half,hinge,w)
        if(piece.length)result.push({
          shade:w<0?4:(side===1?3:0),
          pts:piece.map(x=>turn(w>0?turn(x,hinge,wings*pi/2):x,spine,-foldAngle))
        })
      }
    }
  }
  return result
}
export function paperSVG(step,p=0,small=false) {
  const t=step===3?ease((p-.08)/.70):step===4?1:0
  const fly=step===4?ease((p-.64)/.36):0
  const yaw=.67*t-.46*fly
  const angle=(small&&step<3?0:-.10)+t*.64+fly*.52
  const ca=Math.cos(angle),sa=Math.sin(angle)
  const s=(1.158+t*.046+fly*.13)
  function project([x,y,z]){
    y-=H/2
    const xx=Math.cos(yaw)*x-Math.sin(yaw)*z
    const zz=x*Math.sin(yaw)+z*Math.cos(yaw)
    const yy=y*.992+zz*.128
    return [400+s*(ca*xx-sa*yy)-t*30,229+s*(sa*xx+ca*yy)+t*8,zz*.992-y*.128]
  }
  const faces=sheet(step,p).map(f=>({...f,pts:f.pts.map(project)}))
  if(step>=3)faces.sort((a,b)=>a.pts.reduce((k,x)=>k+x[2],0)/a.pts.length-b.pts.reduce((k,x)=>k+x[2],0)/b.pts.length)
  const path=pts=>pts.map(point).join(' ')
  let body=''
  for(const f of faces){
    const poly=path(f.pts)
    body+=`<polygon points="${poly}" fill="url(#p${f.shade})" stroke="#bf5028" stroke-opacity=".35" stroke-width=".85" stroke-linejoin="round"/><polygon points="${poly}" fill="none" stroke="#fff5dc" stroke-opacity=".64" stroke-width="1" transform="translate(0 .75)"/>`
  }
  const line=(a,b,c='#91421e')=>`<polyline points="${path([a,b].map(project))}" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="6 5" opacity=".78"/>`
  let marks=''
  if(step<=2)marks+=line([0,0,0],[0,H,0])
  const k=step===1?1:Math.SQRT2-1
  if((step===1||step===2)&&!small)for(const dir of [-1,1]){
    if(p<(dir===-1?.20:.64))marks+=line([0,0,0],[100*dir,100/k,0])
  }
  if(step===4&&p<.15)for(const d of [-1,1])marks+=line([0,0,0],turn([d*H*.075,H,0],normal(d,0),-pi/2+.058))
  const defs=hues.map(([a,b],i)=>`<linearGradient id="p${i}" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')
  const shadow=faces.map(f=>`<polygon points="${path(f.pts.map(([x,y,z])=>[x+8+z*.055,y+16+z*.13]))}"/>`).join('')
  // Local ids matter when multiple thumbnails share a document.
  const id=small?'mini'+step:'stage'
  return (`<svg role="img" aria-label="Paper folding demonstration" viewBox="0 0 800 460" xmlns="http://www.w3.org/2000/svg">
    <defs>${defs}<filter id="shade" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${small?2:9}"/></filter></defs>
    <g fill="#1d4e65" opacity=".22" filter="url(#shade)">${shadow}</g><g>${body}${marks}</g>
  </svg>`).replaceAll('id="','id="'+id).replaceAll('url(#','url(#'+id)
}
export function sky(){
  return `<svg viewBox="0 0 800 460" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="sky">
   <defs>
    <linearGradient id="skypaint" x1=".2" y1="0" x2=".7" y2="1"><stop stop-color="#76c7ef"/><stop offset="1" stop-color="#c7e9f9"/></linearGradient>
    <linearGradient id="cl" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#f5ffff"/><stop offset="1" stop-color="#d1f1ff"/></linearGradient>
    <pattern id="dotgrid" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="#316980" opacity=".25"/></pattern>
   </defs>
   <rect width="800" height="460" fill="url(#skypaint)"/><rect width="800" height="460" fill="url(#dotgrid)"/>
   <g fill="url(#cl)">
     <path opacity=".57" d="M570 83q7-16 27-12c3-23 34-29 49-12 18-37 68-34 80 2q22-10 37 22Z"/>
     <path opacity=".42" d="M-35 116Q-6 38 55 89q23-5 37 12 31-4 40 15Z"/>
     <path opacity=".74" d="M550 371q8-26 42-27 14-54 64-37 4-26 39-26 23-62 105-39v129Z"/>
     <path opacity=".72" d="M-18 371q38-87 123-55 36-3 54 27 32-19 63 28Z"/>
     <path opacity=".97" d="M-38 444q4-127 108-103 60 5 78 63 58-14 98 20 51-28 91 26l33 39H-38Z"/>
     <path opacity=".94" d="M473 476q8-30 54-31 30-67 110-41 22-40 78-34 32-78 121-66l10 172Z"/>
   </g>
   <path d="M-20 281C104 268 197 144 132 160S155 339 262 281S546 170 621 214S763 164 812 109" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="8 10" stroke-linecap="round" opacity=".79"/>
   <path d="M645 135v20m-10-10h20M213 107v14m-7-7h14m355 179v16m-8-8h16M75 235v14m-7-7h14" stroke="#fff" stroke-width="2.25" stroke-linecap="round"/>
  </svg>`
}

