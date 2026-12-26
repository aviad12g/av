import test from 'node:test'
import assert from 'node:assert/strict'
import {afterClip} from '../app/lib/lesson.js'

test('an explanation can wait for a learner even during continuous playback',()=>{
  for(const last of [false,true])for(const rest of [false,true]){
    assert.equal(afterClip('sign',true,rest,last),'hold')
    assert.equal(afterClip('sign',false,rest,last),'action')
  }
})
test('pausing after an action is independent of waiting before it',()=>{
  for(const hold of [false,true]){
    assert.equal(afterClip('demo',hold,true,false),'pause')
    assert.equal(afterClip('demo',hold,true,true),'pause')
    assert.equal(afterClip('demo',hold,false,false),'next')
    assert.equal(afterClip('demo',hold,false,true),'finish')
  }
})
