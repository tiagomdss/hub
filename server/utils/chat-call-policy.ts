import {chatUuid} from '../../shared/chat.ts'
export function chatCallGrant(room:unknown){
  if(!chatUuid(room))throw new Error('Invalid conversation')
  return {roomJoin:true,room:'hub-chat-'+room.toLowerCase(),canPublish:true,canSubscribe:true,canPublishData:false,canUpdateOwnMetadata:false,roomAdmin:false,roomCreate:false,roomList:false,roomRecord:false}
}
export function checkedMediaUrl(value:string){
  const url=new URL(value)
  if(url.username||url.password||url.search||url.hash||url.pathname!=='/')throw new Error('Invalid media URL')
  const loopback=['127.0.0.1','localhost','[::1]'].includes(url.hostname)
  if(url.protocol!=='wss:'&&!(loopback&&url.protocol==='ws:'))throw new Error('Secure media URL required')
  return url.href.replace(/\/$/,'')
}
