import {AccessToken,RoomServiceClient} from 'livekit-server-sdk'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
process.env.NODE_ENV='production'
process.env.RUST_LOG='error'
const {Room,RoomEvent,AudioSource,AudioFrame,AudioStream,LocalAudioTrack,VideoSource,VideoFrame,VideoStream,LocalVideoTrack,VideoBufferType,TrackPublishOptions,TrackSource,TrackKind,dispose}=await import('@livekit/rtc-node')
const url=process.env.NUXT_LIVEKIT_URL,key=process.env.NUXT_LIVEKIT_API_KEY,secret=process.env.NUXT_LIVEKIT_API_SECRET
if(url!=='ws://127.0.0.1:7880'||!key||secret?.length<32)throw new Error('Private local media config required')
const service=new RoomServiceClient('http://127.0.0.1:7880',key,secret),name='hub-media-synthetic-'+randomUUID()
const sender=new Room(),receiver=new Room(),readers=[],tracks=[],sources=[]
const received={audio:0,camera:0,screen:0},tasks=[]
let phase='connect',timer
async function token(){const at=new AccessToken(key,secret,{identity:randomUUID(),ttl:90});at.addGrant({roomJoin:true,room:name,canPublish:true,canSubscribe:true,canPublishData:false});return at.toJwt()}
receiver.on(RoomEvent.TrackSubscribed,(track,pub)=>{
  const audio=track.kind===TrackKind.KIND_AUDIO,stream=audio?new AudioStream(track):new VideoStream(track),reader=stream.getReader();readers.push(reader)
  tasks.push((async()=>{while(true){const {value,done}=await reader.read();if(done)break;if(audio){if(value.data.length)received.audio++}else if(value.frame.width===320&&value.frame.height===180){if(pub.source===TrackSource.SOURCE_SCREENSHARE)received.screen++;else received.camera++}}})().catch(()=>{}))
})
try{
  timer=setTimeout(()=>{console.error('FAIL: synthetic media test exceeded deadline at '+phase);process.exit(1)},45000)
  await receiver.connect(url,await token(),{autoSubscribe:true});await sender.connect(url,await token(),{autoSubscribe:true})
  phase='publish'
  const audio=new AudioSource(48000,1),camera=new VideoSource(320,180),screen=new VideoSource(320,180)
  sources.push(audio,camera,screen)
  for(const [track,source] of [[LocalAudioTrack.createAudioTrack('synthetic-tone',audio),TrackSource.SOURCE_MICROPHONE],[LocalVideoTrack.createVideoTrack('synthetic-camera',camera),TrackSource.SOURCE_CAMERA],[LocalVideoTrack.createVideoTrack('synthetic-screen',screen),TrackSource.SOURCE_SCREENSHARE]]){
    tracks.push(track);const options=new TrackPublishOptions();options.source=source;await sender.localParticipant.publishTrack(track,options)
  }
  phase='frames'
  const pixels=new Uint8Array(320*180*4);for(let i=0;i<pixels.length;i+=4){pixels[i]=32;pixels[i+1]=100;pixels[i+2]=180;pixels[i+3]=255}
  for(let frame=0;frame<180;frame++){
    const samples=new Int16Array(960);for(let i=0;i<samples.length;i++)samples[i]=Math.round(1000*Math.sin(2*Math.PI*440*(frame*960+i)/48000))
    await audio.captureFrame(new AudioFrame(samples,48000,1,960))
    camera.captureFrame(new VideoFrame(pixels,320,180,VideoBufferType.RGBA));screen.captureFrame(new VideoFrame(pixels,320,180,VideoBufferType.RGBA))
    await new Promise(resolve=>setTimeout(resolve,20))
    if(received.audio>=10&&received.camera>=5&&received.screen>=5)break
  }
  assert.ok(received.audio>=10,'Audio not received');assert.ok(received.camera>=5,'Video not received');assert.ok(received.screen>=5,'Screen-source video not received')
  console.log('PASS: two synthetic WebRTC participants; received audio, camera-source video and screen-source video frames through local SFU. No physical devices or real screen accessed. '+JSON.stringify(received))
}catch(error){const safe=String(error?.message||'Unknown media error').replaceAll(secret,'[redacted]').replaceAll(key,'[redacted]').replace(/eyJ[A-Za-z0-9._-]+/g,'[token]').replace(/\?[^\s]+/g,'?[redacted]').slice(0,300);console.error('FAIL: synthetic media validation at phase '+phase+' ('+safe+')');process.exitCode=1}
finally{
  clearTimeout(timer)
  for(const reader of readers)await reader.cancel().catch(()=>{})
  for(const track of tracks)await track.close().catch(()=>{})
  for(const source of sources)await source.close().catch(()=>{})
  await sender.disconnect();await receiver.disconnect();await service.deleteRoom(name).catch(()=>{});await dispose()
}
