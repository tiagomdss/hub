import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import vm from 'node:vm'
// Execute the component's actual open/reconcile handlers with a synthetic mailbox.
const app=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
const block=(start:string,end:string)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)))
const handlers=stripTypeScriptTypes(block('async function messageOpened(', 'function failure(')+'\n'+block('async function openConversationMessage(', 'async function allowImages('))
const ref=(value:any)=>({value})
function setup(unread:boolean){
 const requests:string[]=[]
 const item={id:'7',unread}
 const ctx:any={messageSequence:0,loadSequence:1,readRefreshSequence:0,messages:ref([item]),conversationMessages:ref([]),selected:ref(null),folders:ref([]),connected:ref(true),email:ref('qa@example.test'),mailPreferences:ref({remoteImages:false}),error:ref(''),textMode:ref(false),pageReady:ref(true),more:ref(false),failure:assert.fail}
 ctx.$fetch=async(path:string)=>{requests.push(path);return path.endsWith('/folders')?[{id:'2',unread:0}]:{id:'7',unread:false}}
 ctx.fetchMessagePage=async()=>{requests.push('/api/mail/messages');return {messages:[{id:'7',unread:false}],more:false}}
 vm.runInNewContext(handlers,ctx)
 return {ctx,item,requests}
}
test('reopening read mail makes one body request, no listing or counter requests',async()=>{
 const {ctx,item,requests}=setup(false)
 await ctx.openConversationMessage(item)
 assert.equal(ctx.selected.value.id,'7')
 assert.deepEqual(requests,['/api/mail/open'])
})
test('unread mail reconciles authoritative lists and folder counters; reopening does not re-fetch them',async()=>{
 const {ctx,item,requests}=setup(true)
 await ctx.openConversationMessage(item)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(ctx.messages.value[0].unread,false)
 assert.equal(ctx.folders.value[0].unread,0)
 assert.deepEqual(requests,['/api/mail/open','/api/mail/messages','/api/mail/folders'])
 await ctx.openConversationMessage(ctx.messages.value[0])
 assert.equal(requests.length,4)
})
test('conversation member read events use their own state, not whole-conversation unread',async()=>{
 const {ctx,requests}=setup(false)
 ctx.conversationMessages.value=[{id:'8',unread:false},{id:'9',unread:true}]
 await ctx.messageOpened('8')
 assert.deepEqual(requests,[])
 await ctx.messageOpened('9')
 assert.equal(ctx.conversationMessages.value[1].unread,false)
 assert.deepEqual(requests,['/api/mail/messages','/api/mail/folders'])
})
test('an old folder refresh cannot replace the active folder page',async()=>{
 const {ctx}=setup(true)
 let finish!:(result:any)=>void
 ctx.fetchMessagePage=()=>new Promise(resolve=>{finish=resolve})
 const task=ctx.messageOpened('7',true)
 ctx.loadSequence++
 ctx.messages.value=[{id:'42',unread:true}]
 finish({messages:[{id:'7',unread:false}],more:false})
 await task
 assert.equal(ctx.messages.value[0].id,'42')
 assert.deepEqual(ctx.folders.value,[])
})
