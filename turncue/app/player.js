import {time,limit,afterClip} from './lib/lesson.js'
import {paperSVG,sky} from './lib/fold.js'
import {q,qa,icon,logo,escapeHTML as esc} from './lib/ui.js'

export function player(root,lesson,{initial=0,edit,create,practice,standalone=false}={}){
  const hasSign=Boolean(lesson.signer), sample=lesson.kind==='sample'
  const rehearsal=lesson.kind==='practice'
  const steps=lesson.steps, n=steps.length
  let poster=sample&&initial===0
  const firstPhase=hasSign?'sign':'demo'
  let index=initial, phase=firstPhase, playing=false, progress=0, done=false, speed=1
  let frame, last=0, token=0, drawAt=-1, active=null, srcStart=0, srcEnd=0
  const ctl=(id,title,svg,cls='plain')=>`<button class="${cls}" id="${id}" aria-label="${title}" title="${title}">${icon(svg)}</button>`
  root.innerHTML=`<header class="top"><div class="wrap nav">${logo}
  ${!standalone?`<nav class="navswitch" aria-label="Workspaces"><button aria-current="page">${icon('lesson',18)}Lesson</button><button id="studio">${icon('studio',18)}Studio</button></nav>`:'<span class="offline">Offline lesson</span>'}
  <div class="right">${!standalone?`<button id="new" class="action">${icon('plus',19)}New lesson</button>`:''}
  ${ctl('help','Help and keyboard shortcuts','help')}</div></div></header>
  <main class="wrap page">
   <div class="heading"><div><div class="eyebrow">${sample?'Origami workshop':rehearsal?'Text rehearsal':hasSign?'Signed lesson':'Workshop'}</div>
    <h1>${esc(lesson.title)}</h1></div>
    <div class="meta">${icon('clock',16)} <span>${time(steps.at(-1).b+steps.at(-1).d)}</span><i></i><span>${n} ${n===1?'step':'steps'}</span>${sample?'<i></i><span>Text &amp; motion sample</span>':''}</div></div>
   ${sample&&practice?`<div class="intro">
    <div><strong>Watch one thing at a time.</strong><p>Try a card followed by a fold. In a signed lesson, the teacher’s ASL takes the card’s place.</p></div>
    <button id="practiceLink" class="outline">${icon('play',17)}Try both tracks</button></div>`:''}
   <div class="deck">
   <article class="focus" aria-label="Lesson player">
    <div class="theater">
     <div class="screen">
      ${sample?sky()+'<div id="fold"></div>':'<video id="demo" muted playsinline preload="auto" aria-label="Demonstration"></video>'}
      ${hasSign?'<video id="sign" muted playsinline preload="auto" aria-label="'+(rehearsal?'Text rehearsal':'Signing')+'"></video>':''}
      <div class="tag" id="tag"></div>
      <div class="badge" id="badge"></div>
      <button aria-label="Play clip" class="overlay" id="overlay" tabindex="-1"></button>
      <div class="finished" hidden><span>${icon('done')}Lesson complete</span><button id="again" class="bright">${icon('start')}Start over</button></div>
      <div id="stageError" role="alert" hidden></div>
     </div>
     <div class="controls">
       ${ctl('toggle','Play','play','round')+ctl('replay','Replay current clip','start')}
       <span id="now" class="time"></span>
       <input type="range" id="scrub" min="0" max="1000" value="0" step="1" aria-label="Seek within clip">
       <span id="end" class="time"></span>
       <button id="rate" class="rate" title="Change playback speed" aria-label="Playback speed, 1 times">1×</button>
       ${ctl('expand','Full screen','screen')}
     </div>
    </div>
    <div class="caption"><div class="caption-body" aria-live="polite" aria-atomic="true">
     <span id="stepCount"></span><h2 id="name"></h2><p id="cue"></p>
    </div>
    <div class="actions">${ctl('prev','Previous step','prev','outline')}
     <button id="forward" class="action"></button></div></div>
    <p class="handoff" role="status" hidden id="handoff"></p>
    <div class="phasebar" ${hasSign?'':'hidden'}><button id="seesign">${icon('sign',18)} ${rehearsal?'Read card':'Watch ASL'}</button><button id="seedemo">${icon('lesson',18)} Watch action</button></div>
   </article>
   <aside class="steps" aria-label="Lesson steps">
    <div class="listhead"><h2>Steps</h2><span id="position"></span></div>
    <div class="steplist">${steps.map((s,i)=>`<button data-step="${i}" class="step">
     <span class="tile">${sample?paperSVG(i,1,true):icon('sign',22)}</span>
     <span class="sdesc"><span class="slabel">${esc(s.label)}</span><span class="duration">${time(Math.ceil(s.b-s.a+s.d-s.c))}</span></span>
     <span class="number">${i+1}</span></button>`).join('')}</div>
    <div class="prefs">
      ${hasSign?`<label class="switch"><input role="switch" type="checkbox" id="ready" aria-describedby="readyHelp"><span>Wait before action</span><i></i></label>
      <p id="readyHelp">Choose when the demonstration begins.</p>`:''}
      <label class="switch"><input role="switch" type="checkbox" id="wait" checked><span>Pause after each step</span><i></i></label>
      <p>Take as long as you need to try it.</p>
    </div>
   </aside></div>
   <footer><span>${icon('keyboard',19)}<kbd>Space</kbd> Play or pause <kbd>R</kbd> Replay <kbd>←</kbd><kbd>→</kbd> Steps</span>
    ${'<span>'+(standalone?'Plays on your device':rehearsal?'Text cards · Handmade timing':'One visual focus at a time')+'</span>'}</footer>
  </main>`
  const $=s=>q(s,root)
  function takeDownPoster(){
    if(!poster)return
    poster=false
    $('.screen').classList.remove('poster')
    $('#overlay').innerHTML=''
    $('#tag').innerHTML=icon('lesson',18)+'Demonstration'
    $('#badge').hidden=false
    paint(true)
  }
  if(hasSign)$('#sign').src=lesson.signer
  if(!sample)$('#demo').src=lesson.demo
  const videoEls=qa('video',root)
  const duration=()=>srcEnd-srcStart
  const on=(id,f)=>{if($('#'+id))$('#'+id).onclick=f}
  function failure(e){
    stop()
    $('#stageError').hidden=false
    $('#stageError').textContent='Video unavailable. Try a supported MP4 or WebM in this browser.'
  }
  videoEls.forEach(v=>{v.onerror=failure;v.onended=()=>{if(v===active&&playing)finish()}})
  function paint(force=false){
    if(sample&&(force||Math.abs(progress-drawAt)>.003)){
      $('#fold').innerHTML=paperSVG(index,progress)
      drawAt=progress
    }
    const pos=progress*duration()
    $('#scrub').value=Math.round(progress*1000)
    $('#scrub').style.setProperty('--played',progress*100+'%')
    $('#scrub').setAttribute('aria-valuetext',time(pos)+' of '+time(Math.ceil(duration())))
    $('#now').textContent=time(pos)
    $('#end').textContent=time(Math.ceil(duration()))
  }
  function setButton(){
    const title=playing?'Pause':progress>=.999?'Replay clip':'Play'
    $('#toggle').innerHTML=icon(playing?'pause':progress>=.999?'start':'play',18)
    $('#toggle').setAttribute('aria-label',title)
    $('#toggle').title=title
    $('#overlay').setAttribute('aria-label',title.endsWith('clip')?title:title+' clip')
    $('.screen').classList.toggle('is-playing',playing)
  }
  function stop(){
    token++
    playing=false
    cancelAnimationFrame(frame)
    for(const v of videoEls)v.pause()
    setButton()
  }
  function jump(k,lane,autoplay=false){
    if(duration())takeDownPoster()
    stop()
    $('#handoff').hidden=true
    phase=lane;index=limit(k,0,n-1);done=false;progress=0;drawAt=-1
    $('.finished').hidden=true
    $('#stageError').hidden=true
    const s=steps[index]
    const signing=phase==='sign'
    srcStart=signing?s.a:s.c;srcEnd=signing?s.b:s.d
    active=sample?null:$('#'+phase)
    videoEls.forEach(v=>{v.hidden=v!==active})
    if(active) {active.currentTime=srcStart;active.playbackRate=speed}
    $('#tag').innerHTML=icon(signing?'sign':'lesson',18)+(signing?(rehearsal?'Card':'ASL'):'Demonstration')
    $('#badge').textContent=(index+1)+' / '+n
    $('#stepCount').textContent='Step '+(index+1)+' of '+n
    $('#name').textContent=s.label
    $('#cue').textContent=s.text
    $('#prev').disabled=index===0
    $('#forward').textContent=signing?'Show action':index===n-1?'Finish lesson':'Next step'
    $('#seesign').setAttribute('aria-pressed',String(signing))
    $('#seedemo').setAttribute('aria-pressed',String(!signing))
    $('#position').textContent=(index+1)+' of '+n
    qa('.step',root).forEach((b,i)=>{
      if(i===index)b.setAttribute('aria-current','step')
      else b.removeAttribute('aria-current')
      q('.number',b).innerHTML=i<index?icon('done',15):String(i+1)
    })
    const list=$('.steplist'),current=$('[aria-current=step]')
    if(list.scrollHeight>list.clientHeight){
      const y=current.offsetTop-list.offsetTop
      if(y<list.scrollTop||y+current.clientHeight>list.scrollTop+list.clientHeight)list.scrollTop=y-12
    }
    setButton();paint(true)
    if(autoplay)play()
  }
  function endLesson(){
    stop();done=true
    $('.finished').hidden=false
    $('#forward').textContent='Start over'
    $('#again').focus({preventScroll:true})
  }
  function finish(){
    if(!playing)return
    stop();progress=1;paint(true);setButton()
    const target=afterClip(phase,$('#ready')?.checked,$('#wait').checked,index===n-1)
    // A frame callback can land just inside the following step. Hold a
    // frame from the current clip while the learner looks away.
    if(active&&(target==='hold'||target==='pause')){
      active.currentTime=Math.max(srcStart,srcEnd-Math.min(.06,duration()/2))
    }
    if(target==='hold'){
      $('#handoff').textContent='Ready to watch? Choose Show action or press A.'
      $('#handoff').hidden=false
    }else if(target==='action')jump(index,'demo',true)
    else if(target==='next')jump(index+1,firstPhase,true)
    else if(target==='finish')endLesson()
  }
  function tick(t){
    if(!playing)return
    const dt=Math.max(0,Math.min(.25,(t-last)/1000));last=t
    progress=limit(active?(active.currentTime-srcStart)/duration():progress+dt*speed/duration(),0,1)
    if(progress>=.9999)return finish()
    paint()
    frame=requestAnimationFrame(tick)
  }
  async function play(){
    $('#handoff').hidden=true
    takeDownPoster()
    if(done)return jump(0,firstPhase,true)
    if(progress>=.999){progress=0;if(active)active.currentTime=srcStart}
    const id=++token
    playing=true;setButton()
    if(active){
      try{await active.play()}catch(e){if(id===token)failure(e);return}
      if(id!==token)return
    }
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
  const toggle=()=>playing?stop():play()
  const replay=()=>jump(index,phase,true)
  const prev=()=>jump(Math.max(index-1,0),firstPhase,true)
  function advance(){
    if(done)return jump(0,firstPhase,false)
    if(phase==='sign')return jump(index,'demo',true)
    if(index===n-1)return endLesson()
    jump(index+1,firstPhase,true)
  }
  on('toggle',toggle);on('overlay',toggle);on('replay',replay);on('forward',advance);on('prev',prev)
  if(hasSign)$('#ready').onchange=()=>{
    if(!$('#ready').checked&&!$('#handoff').hidden)jump(index,'demo',true)
  }
  on('again',()=>jump(0,firstPhase,true))
  on('seesign',()=>jump(index,'sign',true))
  on('seedemo',()=>jump(index,'demo',true))
  on('rate',()=>{
    speed=({1:.75,'0.75':.5,'0.5':1.25,'1.25':1.5,'1.5':1})[speed]||1
    $('#rate').textContent=speed+'×'
    $('#rate').setAttribute('aria-label','Playback speed, '+speed+' times')
    if(active)active.playbackRate=speed
  })
  on('expand',async()=>{
    const theater=$('.focus')
    if(document.fullscreenElement){await document.exitFullscreen();return}
    try{await theater.requestFullscreen()}catch{
      theater.classList.toggle('maximized')
    }
  })
  $('#scrub').oninput=e=>{
    $('#handoff').hidden=true;takeDownPoster();stop();done=false;$('.finished').hidden=true
    progress=+e.target.value/1000
    if(active)active.currentTime=srcStart+progress*duration()
    paint(true);setButton()
  }
  qa('.step',root).forEach((b,i)=>b.onclick=()=>jump(i,firstPhase,false))
  on('studio',()=>{stop();edit(index)})
  on('practiceLink',()=>{stop();practice()})
  on('new',()=>{stop();create()})
  on('help',()=>{stop();showHelp(standalone)})
  function key(e){
    if(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||document.querySelector('dialog[open]'))return
    if(e.target.matches('input,textarea,select,[contenteditable]'))return
    if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggle()}
    if(e.key.toLowerCase()==='r')replay()
    if(hasSign&&!e.repeat&&e.key.toLowerCase()==='a')jump(index,'demo',true)
    if(hasSign&&!e.repeat&&e.key.toLowerCase()==='s')jump(index,'sign',true)
    if(e.key==='ArrowRight')jump(Math.min(index+1,n-1),firstPhase,false)
    if(e.key==='ArrowLeft')jump(Math.max(index-1,0),firstPhase,false)
    if(e.key==='Escape')$('.focus').classList.remove('maximized')
  }
  const hide=()=>{if(document.hidden)stop()}
  document.addEventListener('keydown',key)
  document.addEventListener('visibilitychange',hide)
  jump(initial,firstPhase)
  if(poster) {
    $('.screen').classList.add('poster')
    $('#tag').innerHTML=icon('lesson',18)+'Finished model'
    $('#badge').hidden=true
    $('#fold').innerHTML=paperSVG(4,1)
    $('#overlay').innerHTML='<span>'+icon('play',16)+'Start folding</span>'
  }
  return ()=>{stop();document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',hide);videoEls.forEach(v=>{v.onerror=null;v.removeAttribute('src');v.load()})}
}
function showHelp(offline){
  const dialog=document.createElement('dialog')
  dialog.setAttribute('aria-labelledby','helpname')
  dialog.innerHTML=`<div class="modalhead"><h2 id="helpname">Watching a lesson</h2><button aria-label="Close" class="plain">${icon('close')}</button></div>
    <p>Press play to start. A signed lesson shows the signer first, then the action. You can replay either clip. Both videos play muted so every instruction works visually.</p>
    <p>Pause after each step gives you time to follow along. In a two-track lesson, turn on Wait before action to hold the last frame of the explanation until you choose Show action. Press <kbd>S</kbd> for the explanation or <kbd>A</kbd> for the action.</p>
    <p><kbd>Space</kbd> Play or pause on the page. <kbd>R</kbd> Replay. <kbd>←</kbd> <kbd>→</kbd> Change steps. <kbd>Esc</kbd> Exit full screen.</p>
    ${offline?'<p>This lesson is a local file. It makes no network requests.</p>':'<h3>Making a lesson</h3><p>Choose New lesson to pair your ASL explanation with a separate demonstration. Studio lets you review the wording and adjust timings before sharing. The paper jet is a text and motion example without a signing track.</p><p>Keep this tab open while editing. Refreshing clears your work.</p>'}`
  document.body.append(dialog);q('button',dialog).onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove();dialog.showModal()
}

