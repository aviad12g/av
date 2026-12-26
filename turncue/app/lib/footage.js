export function eventOnce(el,name,signal,timeout=8500){
  return new Promise((resolve,reject)=>{
    signal?.throwIfAborted()
    const done=()=>{clearTimeout(clock);el.removeEventListener(name,ok);el.removeEventListener('error',error);signal?.removeEventListener('abort',abort)}
    const ok=()=>{done();resolve()}
    const error=()=>{done();reject(Error('The browser could not read this video. Try an H.264 MP4 or WebM.'))}
    const abort=()=>{done();reject(signal.reason)}
    const clock=setTimeout(error,timeout)
    el.addEventListener(name,ok,{once:true})
    el.addEventListener('error',error,{once:true})
    signal?.addEventListener('abort',abort,{once:true})
  })
}
export async function inspectFile(file,signal){
  if(!file||!/^video\/(mp4|webm|quicktime)$/.test(file.type)||!file.size||file.size>45*1024**2)
    throw Error('Each video must be a playable MP4, MOV or WebM up to 45 MB.')
  const url=URL.createObjectURL(file)
  const el=document.createElement('video')
  el.playsInline=true;el.muted=true;el.preload='auto'
  try{
    el.src=url
    await eventOnce(el,'loadeddata',signal)
    if(!Number.isFinite(el.duration)||el.duration<.5||el.duration>360)
      throw Error('Use a clip with a duration between half a second and six minutes.')
    return {url,file,el,duration:el.duration}
  }catch(e){URL.revokeObjectURL(url);throw e}
}
export async function motionOf(el,signal,progress) {
  // Locally sample only the demonstration. No biometric model or network call.
  const canvas=document.createElement('canvas')
  canvas.width=40; canvas.height=24
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx) return []
  const count=Math.min(420,Math.max(48,Math.ceil(el.duration*4)))
  const values=[]
  let last
  for(let i=0;i<count;i++){
    signal.throwIfAborted()
    const t=i/count*el.duration
    if(Math.abs(t-el.currentTime)>.001){
      el.currentTime=t
      await eventOnce(el,'seeked',signal,5000)
    }
    ctx.drawImage(el,0,0,40,24)
    const data=ctx.getImageData(0,0,40,24).data
    let diff=0
    if(last)for(let p=0;p<data.length;p+=4) {
      const d=Math.abs(data[p]-last[p])+Math.abs(data[p+1]-last[p+1])+Math.abs(data[p+2]-last[p+2])
      diff+=Math.min(d,140)
    }
    values.push(diff/(40*24))
    last=data
    if(i%5===0)progress(Math.round(100*i/count))
  }
  return values
}
export function release(clip){
  if(!clip)return
  clip.el.pause()
  clip.el.removeAttribute('src')
  clip.el.load()
  URL.revokeObjectURL(clip.url)
}
export function dataURL(f) {
  return new Promise((ok,no)=>{
    const r=new FileReader()
    r.onload=()=>ok(r.result)
    r.onerror=()=>no(Error('Could not read the clip for export.'))
    r.readAsDataURL(f)
  })
}

