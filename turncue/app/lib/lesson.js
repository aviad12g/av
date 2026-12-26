// All times in seconds. Steps partition each source once, without overlapping windows.
export const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export const ms = v => Math.round(v * 1000) / 1000
export const clean = v => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim()
export const time = v => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2,'0')
export const stamp = t => {
  const n = Math.round(1000 * t)
  return [Math.floor(n/3600000), Math.floor(n/60000)%60, Math.floor(n/1000)%60]
   .map(v=>String(v).padStart(2,'0')).join(':') + '.' + String(n%1000).padStart(3,'0')
}
export const sample = () => ({
  title: 'Fold a paper jet', kind:'sample', motion: false, signer: null, demo: null,
  steps:[
    ['Make a center crease','Fold the paper in half lengthwise. Press along the middle, then open it back up.'],
    ['Meet in the middle','Bring both top corners to the center crease. Keep the point sharp.'],
    ['Narrow the nose','Fold both sloping edges in again so they touch the center line.'],
    ['Close the spine','Fold the whole plane in half along your first crease. Keep the folded edges outside.'],
    ['Spread the wings','Fold each wing back, leaving a slim spine to hold. Open the wings until they are level.']
  ].map(([label,text],i)=>({label,text,reviewed:true,a:0,b:0,c:i*6,d:i*6+6}))
})

// Turn many short machine caption spans into editable steps. Never silently drop a bad
// timestamp or pretend the request-wide confidence is a per-step correctness score.
export function segmentsOf(job, duration, maxSteps=18) {
  if (!Number.isFinite(duration) || duration < .25) throw Error('Choose a longer signing clip.')
  if (job?.status !== 'completed') throw Error('Choose a completed Sign-Speak translation.')
  const raw=job.segments
  if(!Array.isArray(raw)||!raw.length) {
    if (!clean(job.text)) throw Error('No signing detected. Try another clip or make steps by hand.')
    return [{start:0,end:duration,text:clean(job.text)}]
  }
  if (raw.length>2000) throw Error('This clip has too many captions. Try a shorter section.')
  const parts=[]
  for(const item of raw){
    if(!Number.isFinite(item?.start)||!Number.isFinite(item?.end)||item.start<0||
        item.start>=item.end||item.start>=duration||item.end>duration+.25||
        typeof item.text!=='string'||!clean(item.text)) throw Error('The captions do not match this clip. Check the file and timings.')
    const cur={start:item.start,end:Math.min(item.end,duration),text:clean(item.text)}
    const prev=parts.at(-1)
    if(prev&&cur.start<prev.start) throw Error('Caption times are out of order.')
    if(prev&&(cur.start<prev.end || (cur.start-prev.end<.22 && prev.text.length<42 && !/[.!?]$/.test(prev.text)))){
      prev.end=Math.max(prev.end,cur.end)
      prev.text+=' '+cur.text
    }else parts.push(cur)
  }
  while(parts.length>1){
    let idx=-1, cost=Infinity
    for(let i=0;i<parts.length-1;i++){
      const x=parts[i], y=parts[i+1]
      if (parts.length<=maxSteps && Math.min(x.end-x.start,y.end-y.start)>=.35) continue
      const b=y.start-x.end+(y.end-x.start)*.14
      if(b<cost){cost=b;idx=i}
    }
    if(idx<0)break
    const x=parts[idx],y=parts[idx+1]
    parts.splice(idx,2,{start:x.start,end:y.end,text:x.text+' '+y.text})
  }
  return parts
}

// Partition a second, *local* clip. Timing is a prior, not a semantic match.
// We minimize a global cost over cut positions with a minimum gap. Prefix minima
// make this O(steps * candidate frames), even on a slow phone.
export function alignCuts(ratios, duration, motion=[]) {
  const n=ratios.length+1
  if(!Number.isFinite(duration)||duration<n*.25||n>40) throw Error('The action video is too short for this many steps. Merge steps or use a longer clip.')
  if(ratios.some((r,i)=>!Number.isFinite(r)||r<=0||r>=1||(i>0&&r<=ratios[i-1]))) throw Error('Check the order of the steps.')
  if(!ratios.length) return [0,ms(duration)]
  if(!Array.isArray(motion)||motion.some(v=>!Number.isFinite(v)||v<0))throw Error('Invalid motion data.')
  const frames=motion.length>=4*n ? motion.length : Math.max(n*20,Math.ceil(duration*10))
  const gap=Math.max(1,Math.floor(frames*Math.min(1.0/duration,.52/n)))
  const maxMotion=Math.max(.0001,...motion)
  const energy=(i)=>motion.length===frames ? ((motion[i-1]||0)+2*(motion[i]||0)+(motion[i+1]||0))/(4*maxMotion) : 0
  let prev=Array(frames+1).fill(Infinity);prev[0]=0
  const parents=[]
  for(let step=0;step<ratios.length;step++){
    const next=Array(frames+1).fill(Infinity), parent=new Int32Array(frames+1)
    let best=Infinity, ix=-1
    for(let i=gap;i<=frames-gap*(n-step-1);i++){
      if(prev[i-gap]<best){best=prev[i-gap];ix=i-gap}
      // A displacement of a quarter of a typical step costs 1.
      next[i]=best+((i/frames-ratios[step])*n*4)**2+energy(i)*1.65
      parent[i]=ix
    }
    parents.push(parent)
    prev=next
  }
  let p=prev.indexOf(Math.min(...prev))
  const end=[ms(duration)]
  for(let k=parents.length-1;k>=0;k--){
    end.unshift(ms(duration*p/frames));p=parents[k][p]
  }
  return [0,...end]
}

export function draft(job, signDuration, demoDuration, motion) {
  const parts=segmentsOf(job,signDuration,Math.min(18,Math.max(1,Math.floor(demoDuration/.5))))
  const anchors=parts.slice(1).map((seg,i)=>ms((seg.start+parts[i].end)/2))
  const signCuts=[0,...anchors,ms(signDuration)]
  const ratios=anchors.map((q,i)=>.65*q/signDuration+.35*(i+1)/parts.length)
  const cuts=alignCuts(ratios,demoDuration,motion)
  return parts.map(({text},i)=>({
    a:signCuts[i], b:signCuts[i+1], c:cuts[i], d:cuts[i+1],
    label:text.split(/\s+/).slice(0,6).join(' ').replace(/[.!?,;]+$/,'').slice(0,58)||'Step '+(i+1),
    text,reviewed:false
  }))
}

export function moveCut(steps,i,lane,value){
  if(!['sign','demo'].includes(lane)||!steps[i+1]) throw Error('No adjustable cut here.')
  const [start,end]=lane==='sign'?['a','b']:['c','d']
  const t=ms(value)
  if(!Number.isFinite(value)||t<steps[i][start]+.10-1e-6||t>steps[i+1][end]-.10+1e-6)throw Error('Leave at least 0.10s on each side of a cut.')
  steps[i][end]=steps[i+1][start]=t
  steps[i].reviewed=steps[i+1].reviewed=false
}
export function splitStep(steps,i){
  const s=steps[i]
  if(steps.length>=40||Math.min(s.b-s.a,s.d-s.c)<.4) throw Error('Use a longer step to split it.')
  const w=s.text.split(/\s+/), j=Math.ceil(w.length/2)
  const m=ms((s.a+s.b)/2), n=ms((s.c+s.d)/2)
  steps.splice(i,1,{...s,b:m,d:n,text:w.slice(0,j).join(' '),reviewed:false},
    {...s,a:m,c:n,label:'Next action',text:w.slice(j).join(' '),reviewed:false})
}
export function mergeStep(steps,i) {
  const left=steps[i],right=steps[i+1]
  if(!right) throw Error('Select a step before the last one.')
  steps.splice(i,2,{...left,b:right.b,d:right.d,text:clean(left.text+' '+right.text),reviewed:false})
}
export function approved(lesson){
  return !!clean(lesson.title)&&lesson.steps.length>0&&lesson.steps.every(s=>s.reviewed&&clean(s.text)&&clean(s.label))
}
export function webvtt(lesson) {
  if(!approved(lesson)) throw Error('Review every step before exporting.')
  return 'WEBVTT\n\n'+lesson.steps.map((s,i)=>{
    const [start,end]=lesson.signer?[s.a,s.b]:[s.c,s.d]
    const text=clean(s.text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return (i+1)+'\n'+stamp(start)+' --> '+stamp(end)+'\n'+text+'\n'
  }).join('\n')
}
export function safeJSON(obj) {
  return JSON.stringify(obj).replace(/[<>&\u2028\u2029]/g,m=>'\\u'+m.charCodeAt(0).toString(16).padStart(4,'0'))
}


// The two pauses are independent, even on the final step.
export function afterClip(phase, waitBeforeAction, waitAfterStep, last) {
  if (phase === 'sign') return waitBeforeAction ? 'hold' : 'action'
  if (waitAfterStep) return 'pause'
  return last ? 'finish' : 'next'
}
