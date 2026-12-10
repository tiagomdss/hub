import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {createChatRealtime,ChatBudget} from '../server/utils/realtime-core.ts'
test('bounded budgets expire without trusting client identity',()=>{
  const budget=new ChatBudget()
  assert.equal(budget.accept('a',2,100,0),true);assert.equal(budget.accept('a',2,100,1),true);assert.equal(budget.accept('a',2,100,2),false);assert.equal(budget.accept('a',2,100,101),true)
})
test('real sockets enforce origin/authentication, directed delivery, payload bounds and revocation',{timeout:10000},async()=>{
  let active=true
  const origin='http://127.0.0.1:8772',hub=await createChatRealtime({port:0,origin,authorize:async req=>{
    if(!['test-a','test-b'].includes(req.headers.cookie||''))throw new Error('Denied')
    return {id:req.headers.cookie!,valid:()=>active}
  }})
  const clients:WebSocket[]=[]
  async function client(cookie='test-a'){
    const ws=new WebSocket(`ws://127.0.0.1:${hub.port}/chat`,{origin,headers:{Cookie:cookie}});clients.push(ws)
    const ready=once(ws,'message');await once(ws,'open');assert.equal(JSON.parse(String((await ready)[0])).type,'ready');return ws
  }
  async function rejected(badOrigin:string,cookie?:string){return await new Promise<number>((resolve,reject)=>{
    let settled=false
    const ws=new WebSocket(`ws://127.0.0.1:${hub.port}/chat`,{origin:badOrigin,headers:cookie?{Cookie:cookie}:{}})
    ws.on('unexpected-response',(_req,response)=>{settled=true;response.resume();resolve(response.statusCode!);ws.terminate()});ws.on('error',error=>{if(!settled)reject(error)});ws.on('open',()=>{ws.terminate();reject(new Error('Unexpected upgrade'))})
  })}
  try{
    assert.equal(await rejected('https://evil.example','test-a'),403)
    assert.equal(await rejected(origin),401)
    const a=await client(),b=await client('test-b'),otherMessages:string[]=[]
    b.on('message',data=>otherMessages.push(String(data)))
    const next=once(a,'message');hub.publish(['test-a'],{type:'changed',room:'12345678-1234-1234-abcd-123456789abc'})
    assert.deepEqual(JSON.parse(String((await next)[0])),{type:'changed',room:'12345678-1234-1234-abcd-123456789abc'})
    const pong=once(b,'message');b.send('{"type":"ping"}');assert.equal(JSON.parse(String((await pong)[0])).type,'pong')
    assert.ok(otherMessages.every(message=>JSON.parse(message).type==='pong'))
    const denied=once(a,'close');a.send('{"type":"subscribe","room":"someone-else"}');assert.equal((await denied)[0],1008)
    const oversized=await client(),tooBig=once(oversized,'close');oversized.send('x'.repeat(129));assert.equal((await tooBig)[0],1009)
    await client('test-b');await client('test-b');assert.equal(await rejected(origin,'test-b'),429)
    const closed=once(b,'close');active=false;hub.revalidate();assert.equal((await closed)[0],4001)
  }finally{for(const ws of clients)ws.terminate();await hub.close()}
})
test('non-local origins require HTTPS and connection authorization is periodically renewed',{timeout:5000},async()=>{
  await assert.rejects(()=>createChatRealtime({port:0,origin:'http://example.org',authorize:async()=>({id:'test',valid:()=>true})}))
  const origin='http://127.0.0.1:8772',hub=await createChatRealtime({port:0,origin,lifetimeMs:1,heartbeatMs:20,authorize:async()=>({id:'test',valid:()=>true})})
  const ws=new WebSocket(`ws://127.0.0.1:${hub.port}/chat`,{origin})
  try{assert.equal((await once(ws,'close'))[0],4000)}finally{ws.terminate();await hub.close()}
})
