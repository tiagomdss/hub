import {RoomServiceClient,AccessToken,TokenVerifier} from 'livekit-server-sdk'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const url=process.env.NUXT_LIVEKIT_URL,key=process.env.NUXT_LIVEKIT_API_KEY,secret=process.env.NUXT_LIVEKIT_API_SECRET
if(url!=='ws://127.0.0.1:7880'||!key||secret?.length<32)throw new Error('Private local media config required')
const service=new RoomServiceClient('http://127.0.0.1:7880',key,secret),name='hub-synthetic-'+randomUUID()
try{
  const room=await service.createRoom({name,maxParticipants:2,emptyTimeout:20})
  assert.equal(room.name,name)
  const token=new AccessToken(key,secret,{identity:randomUUID(),ttl:90});token.addGrant({roomJoin:true,room:name,canPublish:true,canSubscribe:true,canPublishData:false,roomAdmin:false})
  const verified=await new TokenVerifier(key,secret).verify(await token.toJwt())
  assert.equal(verified.video.room,name)
  assert.equal((await service.listParticipants(name)).length,0)
  console.log('PASS: authenticated local media API, synthetic room creation, short-lived scoped token, empty participant list. No microphone/camera/screen accessed.')
}finally{await service.deleteRoom(name).catch(()=>{})}
