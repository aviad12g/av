// Direct browser access uses only a publishable key. Secret keys belong in a
// trusted server/process. Do not log keys, request bodies, or provider responses.
const base='https://api.sign-speak.com/v1'
const errMsg={
  400:'Check the video format and upload options.',
  401:'The key was not accepted. Use a current Sign-Speak v1 publishable key.',
  402:'No credit left. You can still work locally with a saved translation.',
  403:'This key cannot translate this clip. Check its scope and quota.',
  404:'The upload or job is no longer available with this key.',
  409:'The file is still being checked. Please wait and try again.',
  413:'The signing video is too large. Trim it first.',
  429:'Sign-Speak is busy or the key has reached its limit. Try again later.'
}
const pause=(n,sig)=>new Promise((resolve,reject)=>{
  sig.throwIfAborted()
  const abort=()=>{clearTimeout(timer);reject(sig.reason)}
  const timer=setTimeout(()=>{sig.removeEventListener('abort',abort);resolve()},n)
  sig.addEventListener('abort',abort,{once:true})
})
function id(s,prefix) {
  if(typeof s!=='string'||!s.startsWith(prefix)||!/^[\w-]{4,160}$/.test(s)) throw Error('Unexpected identifier returned by Sign-Speak.')
  return s
}
export const validKey=value=>typeof value==='string'&&/^s8k_pk_[a-zA-Z0-9._-]{6,512}$/.test(value)
export async function translate({key,file,consent,hint='',signal,notify=()=>{},cleanup=()=>{},transport=fetch,delay=pause,local=false}) {
  if(!consent) throw Error('Confirm that everyone in the signing clip agrees to this use.')
  if(!validKey(key) && !(local && typeof window==='undefined' && /^s8k_sk_[\w.-]+$/.test(key))) throw Error('Use a publishable key beginning s8k_pk_. Never enter a secret or admin key.')
  if(!file||file.size<=0||file.size>45*1024*1024||!/^video\/(mp4|webm|quicktime)$/.test(file.type)) throw Error('Choose an MP4, WebM or MOV signing video up to 45 MB.')
  const deadline=AbortSignal.timeout(4*60*1000)
  const active=signal?AbortSignal.any([deadline,signal]):deadline
  async function call(path,{method='GET',payload,idem,jobSignal=active}={}){
    const json=payload && !(payload instanceof FormData)
    const headers={Authorization:'Bearer '+key,Accept:'application/json'}
    if(json) headers['Content-Type']='application/json'
    if(idem) headers['Idempotency-Key']=idem
    for(let i=0;i<3;i++){
      jobSignal.throwIfAborted()
      let res
      try{
        res=await transport(base+path,{method,headers,body:json?JSON.stringify(payload):payload,signal:jobSignal,
           credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'})
      } catch(e) {
        jobSignal.throwIfAborted()
        if(i<2 && (idem||method==='GET')) {await delay(700*(i+1),jobSignal);continue}
        throw Error('Could not reach Sign-Speak. Check your connection or use a saved translation.')
      }
      if(!res.ok){
        if(i<2 && [429,500,502,503,504].includes(res.status) && (method==='GET'||idem)){
          const after=Number(res.headers.get('Retry-After'))
          if(after<=15) {await delay(1000*(after||i+1),jobSignal); continue}
        }
        throw Error(errMsg[res.status]||'The Sign-Speak request failed ('+res.status+').')
      }
      if(res.status===204||method==='DELETE') return {}
      try { return await res.json() } catch { throw Error('Sign-Speak returned an unreadable result.') }
    }
  }
  let ownedFile,jobID,terminal=false
  try{
    const form=new FormData()
    form.append('purpose','input')
    form.append('file',file,'signing.'+({'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'})[file.type])
    notify('Uploading signing clip')
    let f=await call('/files',{method:'POST',payload:form})
    ownedFile=id(f.id,'file_')
    for(let n=0;f.status==='processing'&&n<60;n++){
      notify('Checking video')
      await delay(1100,active)
      f=await call('/files/'+ownedFile)
    }
    if(f.status!=='ready') throw Error(f.status==='rejected'?'The video format was rejected. Try an MP4 with H.264 video.':'The video took too long to process.')
    notify('Starting IRIS 5')
    const payload={model:'iris.5.glance',input:{file_id:ownedFile},response_format:'json'}
    if(hint.trim())payload.hint=hint.trim().slice(0,180)
    let job=await call('/sign/translations',{method:'POST',payload,idem:crypto.randomUUID()})
    jobID=id(job.id,'slrtx_')
    for(let i=0;i<100;i++){
      if(job.status==='completed'){
        terminal=true
        return {status:'completed',text:job.text,segments:job.segments,model:job.model,confidence:job.confidence,usage:job.usage}
      }
      if(['failed','canceled'].includes(job.status)){
        terminal=true
        throw Error(job.status==='canceled'?'Sign-Speak canceled this translation.':'Translation failed. Check that signing is clearly visible and try a shorter clip.')
      }
      if(!['queued','in_progress'].includes(job.status))throw Error('Unexpected translation status.')
      notify(job.status==='queued'?'In the IRIS 5 queue':'Translating ASL')
      await delay(Math.min(2500,1000+i*175),active)
      job=await call('/sign/translations/'+jobID)
    }
    throw Error('Translation timed out. Check your portal before restarting.')
  }catch(e){
    if(active.aborted)throw Error(deadline.aborted?'Translation timed out. Check the portal before retrying.':'Translation stopped.')
    throw e
  }finally{
    if(jobID&&!terminal){
      try{await call('/sign/translations/'+jobID+'/cancel',{method:'POST',jobSignal:AbortSignal.timeout(4500)})}catch{}
    }
    if(ownedFile){
      try{await call('/files/'+ownedFile,{method:'DELETE',jobSignal:AbortSignal.timeout(7500)});cleanup(true)}
      catch{cleanup(false)}
    }
  }
}

