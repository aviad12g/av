import {q,qa,icon,logo,escapeHTML as esc,download} from './lib/ui.js'
import {sample,clean,draft,approved,mergeStep,splitStep,moveCut,webvtt,time} from './lib/lesson.js'
import {inspectFile,release,motionOf} from './lib/footage.js'
import {translate} from './lib/iris.js'
import {player} from './player.js'
import {paperSVG} from './lib/fold.js'
import {exportHTML} from './export.js'
import {rehearsalData} from './lib/rehearsal.js'
const root=q('#app')
let lesson=sample(),dispose=()=>{},clips=[],history=[],selection=0,dirty=false
const warn=(e)=>e?.name==='AbortError'?'Canceled.':e?.message||String(e)
function watch(i=0){
  dispose()
  dispose=player(root,lesson,{initial:i,edit:studio,create:newLesson,practice:dirty?null:()=>rehearse(true)})
}
async function rehearse(preview=false){
  const controller=new AbortController(), items=[]
  const dlg=modal('practice','Try both tracks',`
    <p>This rehearsal pairs text cards with paper folds. It uses handmade timings in place of a signed video and an IRIS 5 response. Your files stay untouched. No key or upload needed.</p>
    <p role="status" id="scan">Loading two practice clips…</p>
    <div class="endrow"><button class="outline" id="cancelPractice">Cancel</button></div>`,()=>controller.abort())
  const signal=controller.signal, status=t=>{q('#scan',dlg).textContent=t}
  q('#cancelPractice',dlg).onclick=()=>{controller.abort();dlg.close()}
  try {
    for(const name of ['cards.mp4','folds.mp4']){
      const src=typeof practiceFiles==='undefined'?'assets/'+name:'data:video/mp4;base64,'+practiceFiles[name]
      const res=await fetch(src,{signal,credentials:'omit'})
      if(!res.ok)throw Error('Practice clip unavailable. Reload or choose New lesson.')
      const file=new File([await res.blob()],name,{type:'video/mp4'})
      items.push(await inspectFile(file,signal))
    }
    const [a,b]=items
    const motion=await motionOf(b.el,signal,p=>status('Finding pauses on this device · '+p+'%'))
    signal.throwIfAborted()
    const steps=draft(rehearsalData(),a.duration,b.duration,motion)
    dispose()
    clips.forEach(release);clips=items
    lesson={kind:'practice',title:'Fold a paper jet',provider:'Text rehearsal · Handmade timings',
      signer:a.url,demo:b.url,motion:!!motion.length,steps,
      notice:'These practice clips use text cards and handmade timings. No ASL or model output.'}
    history=[];dirty=false;dlg.close();if(preview===true)watch(0);else studio(0)
  }catch(e){
    items.forEach(release)
    if(!signal.aborted)status(warn(e))
  }
}
function modal(id,title,body,closeFn=()=>{}){
  const el=document.createElement('dialog')
  el.id=id; el.setAttribute('aria-labelledby','dialogTitle')
  el.innerHTML=`<div class="modalhead"><h2 id="dialogTitle">${esc(title)}</h2><button aria-label="Close" type="button" class="plain close">${icon('close')}</button></div>${body}`
  document.body.append(el);q('.close',el).onclick=()=>el.close()
  el.onclose=()=>{el.remove();closeFn()};el.showModal();return el
}
function newLesson(){
  let controller
  const dialog=modal('maker','Make a signed lesson',`
  <p>Pair a continuous ASL explanation with a video of the actions in the same order. Both will play muted.</p>
  <form id="makeform">
    <label>Lesson title<input name="title" required maxlength="90" placeholder="For example, Mend a torn sleeve"></label>
    <div class="duo">
    <label class="upload">${icon('sign',24)}Signing video<input name="signer" type="file" accept="video/mp4,video/webm,video/quicktime" required></label>
    <label class="upload">${icon('film',24)}Action video<input name="demo" type="file" accept="video/mp4,video/webm,video/quicktime" required></label></div>
    <small>MP4, MOV or WebM. Up to six minutes and 45 MB each. The action video always stays here.</small>
    <label>Get your step captions<select name="mode"><option value="iris">Translate ASL with Sign-Speak IRIS 5</option><option value="json">Use a completed IRIS 5 JSON response</option><option value="manual">Mark the cuts myself, fully offline</option></select></label>
    <div id="live" class="formarea">
      <label>Publishable key<input name="key" type="password" spellcheck="false" autocomplete="off" placeholder="s8k_pk_…"></label>
      <small>Use a quota-limited publishable key from <a href="https://client.sign-speak.com/portal/keys" target="_blank" rel="noopener noreferrer">Sign-Speak</a>. Never use a secret key. Your key goes directly to Sign-Speak and is cleared when translation starts.</small>
      <label class="consent"><input type="checkbox" name="consent"><span>I have permission from everyone in the signing clip to send it and the lesson title to Sign-Speak for translation. I understand this uses API credit and that Sign-Speak may use uploads to improve its models.</span></label>
      <details><summary>How your clips are handled</summary><p>TurnCue keeps your clips in this tab. After processing we request deletion of the temporary input file from Sign-Speak. Their backups can persist up to 14 days. Job records may remain. Review the <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a> before sharing personal material. Interrupting the upload or closing the tab can prevent cleanup.</p></details>
    </div>
    <div id="saved" class="formarea" hidden><label>Completed translation JSON<input name="result" type="file" accept=".json,application/json"></label>
    <small>Use the completed Sign-Speak response for this exact signing clip. Files stay on this device.</small></div>
    <div id="local" class="formarea" hidden><label>Number of steps<input type="number" name="count" min="1" max="18" value="3"></label><small>Start with even timing, then review each cut yourself. No API request is made.</small></div>
    <label class="consent"><input name="motion" type="checkbox" checked><span>Look for pauses in the action video on this device to suggest cuts.</span></label>
    ${dirty?'<div class="warning">Starting replaces your current edits. Export them first if you want to keep them.</div>':''}
    <p class="msg" role="status"></p>
    <div class="endrow"><button type="button" id="abort" class="outline">Cancel</button><button class="action" type="submit" id="make">Translate &amp; review</button></div>
  </form>`,()=>controller?.abort())
  const f=q('form',dialog), e=f.elements
  const msg=q('.msg',dialog)
  const status=t=>{msg.textContent=t}
  function mode(){
    for(const [val,id] of [['iris','live'],['json','saved'],['manual','local']]){
      const el=q('#'+id,dialog);el.hidden=e.mode.value!==val
      for(const input of qa('input',el)) {input.disabled=el.hidden;input.required=!el.hidden}
    }
    q('#make').textContent=e.mode.value==='iris'?'Translate & review':'Create draft'
  }
  e.mode.onchange=mode;mode()
  const stop=()=>{if(controller){controller.abort();status('Stopping…')}else dialog.close()}
  q('#abort').onclick=stop;q('.close',dialog).onclick=stop
  dialog.oncancel=ev=>{ev.preventDefault();stop()}
  f.onsubmit=async ev=>{
    ev.preventDefault()
    if(controller)return
    const title=clean(e.title.value)
    if(!title){status('Enter a title.');return}
    controller=new AbortController()
    const signal=controller.signal
    const type=e.mode.value, temp=[]
    const inputs=qa('input,select,button[type=submit]',f)
    for(const x of inputs)x.disabled=true
    let notice=''
    msg.classList.remove('bad')
    try{
      status('Reading clips locally…')
      const a=await inspectFile(e.signer.files[0],signal);temp.push(a)
      const b=await inspectFile(e.demo.files[0],signal);temp.push(b)
      let job
      if(type==='json'){
        if(e.result.files[0].size>2000000)throw Error('Choose a JSON response under 2 MB.')
        try{job=JSON.parse(await e.result.files[0].text())}catch{throw Error('This file is not a JSON response.')}
      } else if(type==='manual'){
        const count=+e.count.value
        if(count*.5>Math.min(a.duration,b.duration))throw Error('Choose fewer steps for these clips.')
        job={status:'completed',segments:Array.from({length:count},(_,i)=>({start:i*a.duration/count,end:(i+1)*a.duration/count,text:'Step '+(i+1)+'.'}))}
      } else{
        const key=e.key.value.trim()
        e.key.value=''
        job=await translate({file:a.file,key,consent:e.consent.checked,hint:title,signal,notify:status,
          cleanup:ok=>{notice=ok?'Temporary signing upload deleted.':'Check the Sign-Speak portal. We could not confirm upload deletion.'}})
      }
      signal.throwIfAborted()
      let motion=[]
      if(e.motion.checked){
        try{motion=await motionOf(b.el,signal,p=>status('Finding pauses on device · '+p+'%'))}
        catch{signal.throwIfAborted();notice+=' Using timing alone because the motion scan was unavailable.'}
      }
      // A blank recognition must never become an invented instruction.
      const steps=draft(job,a.duration,b.duration,motion)
      if(type==='manual')steps.forEach((s,i)=>{s.label='Step '+(i+1);s.text=''})
      dispose()
      clips.forEach(release)
      clips=temp
      lesson={title,kind:type,motion:!!motion.length,signer:a.url,demo:b.url,steps,notice,
          provider:type==='manual'?'Manually timed':type==='json'?'Imported captions':'IRIS 5 draft'}
      history=[];dirty=true;controller=null
      dialog.close();studio(0)
    }catch(error){
      msg.classList.add('bad');status(warn(error)+' '+notice);temp.forEach(release)
      for(const x of inputs)x.disabled=false
      controller=null;mode()
    }
  }
}
function remember(){
  history.push(structuredClone(lesson.steps))
  if(history.length>50)history.shift()
  dirty=true
  q('#rehearse')?.remove()
}
function previewLane(vid,start,end,btn){
  let id=0
  const reset=()=>{cancelAnimationFrame(id);vid.pause();btn.innerHTML=icon('play',16)+'Play cut'}
  vid.currentTime=start
  vid.onended=reset
  vid.onerror=()=>{btn.textContent='Playback unavailable';btn.disabled=true}
  btn.onclick=async()=>{
    if(!vid.paused){reset();return}
    for(const other of qa('.lane video',root))if(other!==vid)other.pause()
    vid.currentTime=start
    try{await vid.play()}catch{btn.textContent='Try replay';return}
    btn.innerHTML=icon('pause',16)+'Pause'
    const tick=()=>{
      if(vid.paused||vid.currentTime>=end){reset();return}
      id=requestAnimationFrame(tick)
    };tick()
  }
  return reset
}
function studio(i=0){
  dispose()
  selection=Math.min(lesson.steps.length-1,Math.max(0,i))
  const sampleMode=lesson.kind==='sample', steps=lesson.steps, n=steps.length, s=steps[selection]
  const count=()=>steps.filter(x=>x.reviewed&&clean(x.label)&&clean(x.text)).length
  const lane=(isSign)=>{
    const name=isSign?(lesson.kind==='practice'?'Text card':'Signing'):'Action', t=isSign?s.a:s.c, to=isSign?s.b:s.d
    return `<div class="lane"><div class="row"><strong>${name}</strong><span>${t.toFixed(2)} – ${to.toFixed(2)} s</span></div>
     <video muted playsinline preload="auto" aria-label="${name} preview"></video>
     <div class="row"><button class="outline playcut">${icon('play',16)}Play cut</button>${selection+1<n?`<label>End (s) <input type="number" step="any" class="endtime" aria-label="${name} end in seconds" value="${to}"></label>`:'<small>Last cut</small>'}</div></div>`
  }
  root.innerHTML=`<header class="top"><div class="wrap nav">${logo}<nav class="navswitch" aria-label="Workspaces">
    <button id="watch">${icon('lesson',18)}Lesson</button><button aria-current="page">${icon('studio',18)}Studio</button>
    </nav><div class="right"><button class="action" id="new">${icon('plus',18)}New lesson</button></div></div></header>
   <main class="wrap page edit"><div class="heading"><div><div class="eyebrow">Lesson studio</div><h1>Review your steps</h1></div>
   <div class="right"><button id="save" class="action">${icon('export')}Export lesson</button></div></div>
   <div class="columns">
    <aside class="panel"><label>Lesson title<input id="title" maxlength="90" value="${esc(lesson.title)}"></label>
    <div class="row progress"><strong id="reviewed"></strong> <button class="plain" aria-label="Undo step edit" title="Undo step edit" id="undo" ${history.length?'':'disabled'}>${icon('undo',18)}</button></div>
    <div class="cutlist">${steps.map((x,j)=>`<button class="cut" data-i="${j}" ${j===selection?'aria-current="step"':''}><span>${j+1}</span>
      <span>${esc(x.label||'Untitled')}</span><span class="check"></span></button>`).join('')}</div>
      <p class="source">${sampleMode?'This sample uses diagrams and text. Choose New lesson to add your own signing and action videos.':esc(lesson.provider)+' · '+(lesson.motion?'Local motion scan':'Timing only')+'. Check every suggested cut against the video.'}</p>
      ${sampleMode&&!dirty?'<button class="outline try" id="rehearse">Try both tracks</button>':''}
    </aside>
    <section class="panel">
    <div class="row tools"><h2>Step ${selection+1} of ${n}</h2><div class="right">
      ${sampleMode?'':`<button class="outline" id="split">${icon('split',17)}Split</button><button class="outline" id="merge" ${selection+1===n?'disabled':''}>${icon('merge',17)}Merge next</button>`}
      <button id="preview" class="outline">${icon('play',16)}Preview</button>
    </div></div>
    ${sampleMode?`<div class="mini">${paperSVG(selection,1)}</div>`:`<div class="duo">${lane(true)}${lane(false)}</div>
      <p class="hint">Adjusting an end time also moves the next step’s start. Check the neighboring step again.</p>`}
    <label>Step title<input id="label" maxlength="90" value="${esc(s.label)}"></label>
    <label>Instruction<textarea id="words" rows="3" placeholder="Write or correct this instruction.">${esc(s.text)}</textarea></label>
    <div class="row tools end"><div class="status" id="state" role="status"></div><button id="approve" class="action">${icon('done')}${selection+1<n?'Confirm & continue':'Confirm step'}</button></div>
    ${lesson.notice?'<p class="hint">'+esc(lesson.notice)+'</p>':''}
    <p class="hint">This draft lives in this tab. Export before closing or refreshing.</p></section>
   </div></main>`
  const bind=(name,fn)=>{const x=q('#'+name);if(x)x.onclick=fn}
  function update(){
    q('#reviewed').textContent=count()+' / '+n+' reviewed'
    q('#state').textContent=s.reviewed?'Reviewed':'Needs review'
    q('#undo').disabled=!history.length
    qa('.cut').forEach((el,j)=>{q('.check',el).innerHTML=steps[j].reviewed?icon('done',18):''})
    q('.cut[aria-current] span:nth-child(2)').textContent=s.label||'Untitled'
  }
  update()
  const resets=[]
  if(!sampleMode)qa('.lane').forEach((el,j)=>{
    const vid=q('video',el)
    vid.src=j?lesson.demo:lesson.signer
    resets.push(previewLane(vid,j?s.c:s.a,j?s.d:s.b,q('.playcut',el)))
    const input=q('.endtime',el)
    if(input)input.onchange=()=>{
       if(Number(input.value)===(j?s.d:s.b))return
       try{moveCut(structuredClone(steps),selection,j?'demo':'sign',Number(input.value))
         remember();moveCut(steps,selection,j?'demo':'sign',Number(input.value));studio(selection)}
       catch(e){q('#state').textContent=e.message;input.value=j?s.d:s.b}
    }
  })
  dispose=()=>{resets.forEach(f=>f());dispose=()=>{}}
  qa('.cut').forEach((el,j)=>el.onclick=()=>studio(j))
  const current=q('.cut[aria-current]'), list=q('.cutlist')
  if(list.scrollHeight>list.clientHeight)list.scrollTop=current.offsetTop-list.offsetTop-60
  q('#title').oninput=e=>{lesson.title=e.target.value;dirty=true;q('#rehearse')?.remove()}
  for(const [sel,key] of [['#label','label'],['#words','text']]){
    const input=q(sel)
    let recorded=false
    input.onblur=()=>recorded=false
    input.oninput=()=>{if(!recorded){remember();recorded=true}s[key]=input.value;s.reviewed=false;update()}
  }
  const action=fn=>{try{fn()}catch(e){q('#state').textContent=e.message}}
  bind('approve',()=>action(()=>{
    if(!clean(s.text)||!clean(s.label))throw Error('Fill in the title and instruction first.')
    if(!s.reviewed){remember();s.reviewed=true}
    if(selection<n-1)studio(selection+1)
    else {update();q('#state').textContent=approved(lesson)?'All steps ready for export':'Review the remaining steps.'}
  }))
  bind('preview',()=>watch(selection));bind('watch',()=>watch(selection))
  bind('rehearse',rehearse)
  bind('new',newLesson)
  bind('undo',()=>{if(history.length){lesson.steps=history.pop();studio(selection)}})
  bind('split',()=>action(()=>{splitStep(structuredClone(steps),selection);remember();splitStep(steps,selection);studio(selection)}))
  bind('merge',()=>action(()=>{remember();mergeStep(steps,selection);studio(selection)}))
  bind('save',()=>{
    if(!approved(lesson)){
      if(!clean(lesson.title)){q('#title').focus();q('#state').textContent='Name your lesson before exporting.';return}
      const missing=steps.findIndex(x=>!x.reviewed||!clean(x.text)||!clean(x.label))
      studio(missing);q('#state').textContent='Confirm each instruction and cut before export.';return
    }
    exportDialog()
  })
}
function exportDialog(){
  const has=!!lesson.signer
  const dlg=modal('export','Export your lesson',`<p>${has?'The offline player embeds both original videos, including audio tracks, and all reviewed instructions. Share only with permission.':'The standalone player includes the paper folds and all reviewed instructions.'}</p>
    <div class="formarea">
    ${has?'<label class="consent"><input type="checkbox" id="release"><span>I have permission to include the two original clips in this file.</span></label>':''}
    <button class="action" id="toHTML">${icon('export')}Save offline player</button>
    <button class="outline" id="toVTT">${icon('caption')}Save ${has&&lesson.kind!=='practice'?'signing':'sample'} captions (.vtt)</button>
    <small>${has?'Captions follow the instruction video’s original timeline.':'Sample captions follow the five folds.'} API keys and job identifiers are excluded.</small><p class="msg" role="status"></p></div>`)
  const filename=lesson.title.toLowerCase().replace(/[^a-z0-9_-]+/g,'-').slice(0,70)||'lesson'
  const status=t=>q('.msg',dlg).textContent=t
  q('#toVTT',dlg).onclick=()=>{download(new Blob([webvtt(lesson)],{type:'text/vtt;charset=utf-8'}),filename+'.vtt');status('Caption file prepared.')}
  q('#toHTML',dlg).onclick=async e=>{
    if(has&&!q('#release',dlg).checked){status('Confirm permission to share both clips.');return}
    const b=e.currentTarget;b.disabled=true
    status('Preparing a standalone lesson…')
    try{
      const blob=await exportHTML(lesson,clips)
      download(blob,filename+'.html');dirty=false
      status('Offline player prepared. Open the HTML file in a browser to watch.')
    }catch(e){status(warn(e))}
    finally{b.disabled=false}
  }
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
watch()

