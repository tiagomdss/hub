import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playCallChime} from '../shared/call-ringtone.ts'
test('ringtone creates a bounded two-pulse chime and can stop every tone',()=>{
  const nodes:any[]=[],envelopes:number[]=[]
  const context={currentTime:10,destination:{},createOscillator(){const node={type:'',frequency:{value:0},connect(){},disconnect(){},start(at:number){this.at=at},stop(at?:number){this.until=at;this.stopped=true},at:0,until:0 as number|undefined,stopped:false};nodes.push(node);return node},createGain(){return {gain:{setValueAtTime(value:number){envelopes.push(value)},linearRampToValueAtTime(value:number){envelopes.push(value)}},connect(){},disconnect(){}}}}
  const stop=playCallChime(context as unknown as AudioContext)
  assert.equal(nodes.length,4)
  assert.deepEqual(nodes.map(n=>n.frequency.value),[520,660,520,660])
  assert.ok(nodes.every(n=>n.until-n.at<.25))
  assert.ok(envelopes.every(value=>value<=.025))
  stop();assert.ok(nodes.every(n=>n.stopped))
})
