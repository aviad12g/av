import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sample,alignCuts,segmentsOf,draft,approved,webvtt,moveCut,mergeStep,splitStep,safeJSON,stamp} from '../app/lib/lesson.js'
import {sheet,paperSVG} from '../app/lib/fold.js'
const res={status:'completed',segments:[{start:.3,end:2.1,text:'Fold in half.'},{start:3,end:4.2,text:'Now open it.'},{start:4.5,end:7.2,text:'Flatten.'}]}
test('retains signing pauses and exact endpoints including pre-roll',()=>{
 const s=draft(res,8,9,[])
 assert.deepEqual(s.map(s=>s.a),[0,2.55,4.35])
 assert.equal(s.at(-1).b,8); assert.equal(s.at(-1).d,9)
 assert.ok(!approved({title:'Test',steps:s}))
})
test('unreviewed steps block captions and edits invalidate their neighbors',()=>{
 const s=draft(res,8,9,[]);const l={steps:s,title:'A',signer:true}
 s.forEach(x=>x.reviewed=true);assert.ok(approved(l))
 moveCut(s,0,'sign',2.7);assert.deepEqual(s.map(x=>x.reviewed),[false,false,true])
 assert.equal(s[1].a,2.7);assert.equal(s[0].b,2.7)
 assert.throws(()=>webvtt(l))
 assert.throws(()=>moveCut(s,1,'sign',2))
 assert.throws(()=>moveCut(s,0,'demo',NaN))
 assert.throws(()=>moveCut(s,0,'demo',50))
})
test('split and merge are lossless on times and text',()=>{
 const s=draft(res,8,9,[]);const orig=structuredClone(s);splitStep(s,1)
 assert.equal(s.length,4);mergeStep(s,1);assert.deepEqual(s,orig)
})
test('caption grouping is bounded, monotone, and keeps every word',()=>{
 const segments=Array.from({length:36},(_,i)=>({start:i,end:i+.6,text:i+'.'}))
 const steps=segmentsOf({status:'completed',segments},36)
 assert.equal(steps.length,18)
 assert.equal(steps.map(x=>x.text).join(' '),segments.map(x=>x.text).join(' '))
})
test('catches invalid caption data instead of forging a match',()=>{
 for(const obj of [null,{status:'queued'},{status:'completed',text:''},{...res,segments:[...res.segments,{start:7,end:120,text:'Too long.'}]},{...res,segments:[{start:3,end:2,text:'Bad.'}]},{...res,segments:res.segments.toReversed()}]){
  assert.throws(()=>segmentsOf(obj,8))
 }
 assert.deepEqual(segmentsOf({status:'completed',text:'Just text'},2),[{start:0,end:2,text:'Just text'}])
})
test('local minimum catches a pause just after the predicted midpoint',()=>{
 const m=Array(100).fill(1);m.fill(0,52,55)
 assert.deepEqual(alignCuts([.5],10,m),[0,5.3,10])
 assert.deepEqual(alignCuts([.5],10),[0,5,10])
 assert.throws(()=>alignCuts([.6,.5],10));assert.throws(()=>alignCuts([.1,.3],.5))
})
test('full partition properties across varied sequence lengths and motion patterns',()=>{
 for(let j=1;j<=18;j++)for(let v=0;v<22;v++){
   const d=j*.51+v*3, r=Array.from({length:j-1},(_,i)=>Math.pow((i+1)/j,1.5))
   const m=Array.from({length:160},(_,i)=>Math.pow(Math.cos(i*v),2))
   const a=alignCuts(r,d,m)
   assert.equal(a.length,j+1);assert.equal(a[0],0);assert.equal(a.at(-1),Math.round(d*1000)/1000)
   a.slice(1).forEach((x,i)=>assert.ok(x-a[i]>.1))
 }
})
test('VTT escapes markup, handles hour rollover and emits only reviewed cues',()=>{
 const l=sample()
 l.steps[0].text='<b>Look</b> & --> "try"'
 const v=webvtt(l)
 assert.match(v,/WEBVTT\n\n1\n00:00:00.000 --> 00:00:06.000\n&lt;b&gt;Look/)
 assert.equal(stamp(3599.9998),'01:00:00.000')
 assert.equal(stamp(2.08),'00:00:02.080')
 assert.ok(!webvtt(l).includes(' --> "try"'))
})
test('lesson JSON does not close script tags',()=>{
 const data={title:'</script><b>&\u2028',text:'a & b'}
 assert.doesNotMatch(safeJSON(data),/[<>&]/)
 assert.deepEqual(JSON.parse(safeJSON(data)),data)
})
test('folds conserve sheet area in 3D at every frame',()=>{
 const areaOfFace=({pts})=>{
   let area=0
   for(let k=2;k<pts.length;k++){
     const a=pts[k-1].map((x,i)=>x-pts[0][i]),b=pts[k].map((x,i)=>x-pts[0][i])
     area+=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])/2
   }
   return area
 }
 for(let i=0;i<5;i++)for(let n=0;n<=50;n++){
   const area=sheet(i,n/50).reduce((a,f)=>a+areaOfFace(f),0)
   assert.ok(Math.abs(area-40000*Math.SQRT2)<.1,'Sheet area: '+area)
   assert.doesNotMatch(paperSVG(i,n/50),/NaN|undefined|Infinity/)
 }
})

