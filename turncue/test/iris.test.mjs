import test from 'node:test'
import assert from 'node:assert/strict'
import {translate,validKey} from '../app/lib/iris.js'
const key='s8k_pk_'+'synthetic_test_value'
const args={key,file:new File(['fixture'],'name_not_sent.mp4',{type:'video/mp4'}),consent:true,delay:async()=>{}}
const file={id:'file_a',status:'ready'}
const job={id:'slrtx_17',status:'queued'}
const done={...job,status:'completed',text:'Use the blue paper.',segments:[{start:0,end:1,text:'Use the blue paper.'}],confidence:.77}
function sequence(steps){
 const calls=[]
 const transport=async(url,options)=>{
   calls.push({url,...options})
   const item=steps.shift()
   if(item instanceof Error)throw item
   if(item instanceof Response)return item
   return Response.json(item)
 }
 return {calls,transport}
}
test('no transfer before consent or with a server key',async()=>{
 const {calls,transport}=sequence([])
 assert.equal(validKey('s8k_sk_a'),false)
 for(const param of [{consent:false},{key:'s8k_sk_unsafe'},{file:null},{file:new File([],'empty.mp4',{type:'video/mp4'})}]){
   await assert.rejects(translate({...args,transport,...param}))
 }
 assert.equal(calls.length,0)
})
test('ordered multipart upload, verified file, timed IRIS results, removal of temporary upload',async()=>{
 const {calls,transport}=sequence([{...file,status:'processing'},file,job,{...job,status:'in_progress'},done,{}])
 let cleanup
 const actual=await translate({...args,transport,cleanup:ok=>cleanup=ok,hint:'A jet'})
 assert.equal(cleanup,true)
 assert.deepEqual(calls.map(c=>c.method+' '+c.url.split('/v1/')[1]),['POST files','GET files/file_a','POST sign/translations','GET sign/translations/slrtx_17','GET sign/translations/slrtx_17','DELETE files/file_a'])
 assert.equal(calls.every(c=>c.url.startsWith('https://api.sign-speak.com/v1/')&&c.headers.Authorization==='Bearer '+key),true)
 assert.deepEqual(Array.from(calls[0].body.keys()),['purpose','file'])
 assert.equal(calls[0].body.get('file').name,'signing.mp4')
 assert.equal(calls[0].body.get('purpose'),'input')
 assert.deepEqual(JSON.parse(calls[2].body),{model:'iris.5.glance',input:{file_id:'file_a'},response_format:'json',hint:'A jet'})
 assert.deepEqual(actual.segments,done.segments)
 assert.equal(actual.id,undefined)
})
test('retries keep one translation idempotency key',async()=>{
 const {calls,transport}=sequence([file,new Error(),new Response('',{status:503}),done,{}])
 const result=await translate({...args,transport})
 assert.equal(result.status,'completed')
 const keys=calls.slice(1,4).map(x=>x.headers['Idempotency-Key'])
 assert.ok(keys[0]);assert.equal(new Set(keys).size,1)
})
test('a rejection, failed translation and broken poll all attempt file cleanup',async()=>{
 for(const reply of [[{...file,status:'rejected'}],[file,{...job,status:'failed'}],[file,job,new Response('',{status:404}),{}]]){
   const {calls,transport}=sequence([...reply,{}])
   await assert.rejects(translate({...args,transport}))
   assert.equal(calls.at(-1).method,'DELETE')
 }
})
test('abort cancels outstanding provider job before cleanup',async()=>{
 const controller=new AbortController()
 const {calls,transport}=sequence([file,job,{},{}])
 await assert.rejects(translate({...args,transport,signal:controller.signal,delay:async()=>controller.abort()}),/stopped/)
 assert.ok(calls[2].url.endsWith('/slrtx_17/cancel'))
 assert.equal(calls[3].method,'DELETE')
})
test('does not trust a provider path or disclose its raw error',async()=>{
 const a=sequence([{id:'file_../../other',status:'ready'}])
 await assert.rejects(translate({...args,...a}),/identifier/);assert.equal(a.calls.length,1)
 const b=sequence([new Response('redacted debug',{status:401})])
 await assert.rejects(translate({...args,...b}),e=>!e.message.includes('redacted')&&e.message.includes('key'))
})
test('failed cleanup is visible but preserves completed work',async()=>{
 const {transport}=sequence([file,done,new Response('',{status:503})])
 let ok;const v=await translate({...args,transport,cleanup:o=>ok=o})
 assert.equal(ok,false);assert.equal(v.text,done.text)
})

