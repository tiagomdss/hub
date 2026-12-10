<script setup lang="ts">
import {Room,RoomEvent,Track,VideoPresets,type Participant} from 'livekit-client'
const props=defineProps<{callId:string;conversation:string;title:string;video:boolean;outgoing?:boolean;waiting?:boolean}>()
const emit=defineEmits<{close:[]}>()
const {confirm}=useHubDialog()
type Person={identity:string;name:string;local:boolean;mic:boolean;camera?:Track;screen?:Track;audio:Track[];speaking:boolean;quality:string}
const state=ref<'preview'|'connecting'|'connected'|'reconnecting'|'ended'>('preview'),people=shallowRef<Person[]>([])
const microphone=ref(false),camera=ref(props.video),minimized=ref(false),working=ref(false),playbackBlocked=ref(false),failure=ref(''),duration=ref(0)
const devices=ref<MediaDeviceInfo[]>([]),micId=ref(''),cameraId=ref(''),speakerId=ref('')
const micOptions=computed(()=>devices.value.filter(d=>d.kind==='audioinput')),cameraOptions=computed(()=>devices.value.filter(d=>d.kind==='videoinput')),speakerOptions=computed(()=>devices.value.filter(d=>d.kind==='audiooutput'))
const canChooseOutput=ref(false),connected=computed(()=>state.value==='connected'||state.value==='reconnecting')
const elapsed=computed(()=>`${Math.floor(duration.value/60).toString().padStart(2,'0')}:${(duration.value%60).toString().padStart(2,'0')}`)
const sharing=computed(()=>people.value.find(p=>p.local)?.screen!==undefined)
const screenShares=computed(()=>people.value.filter(p=>p.screen))
let room:Room|undefined,disposed=false,leaving=false,started=0,tick:ReturnType<typeof setInterval>|undefined
const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()
function snapshot(){
  if(!room||disposed)return
  const participants:Participant[]=[room.localParticipant,...room.remoteParticipants.values()]
  people.value=participants.map(p=>{
    const local=p===room!.localParticipant,camera=p.getTrackPublication(Track.Source.Camera),screen=p.getTrackPublication(Track.Source.ScreenShare)
    return {identity:p.identity,name:p.name||'Participante',local,mic:p.isMicrophoneEnabled,camera:camera?.isMuted?undefined:camera?.track,screen:screen?.isMuted?undefined:screen?.track,audio:local?[]:p.getTrackPublications().filter(pub=>pub.kind===Track.Kind.Audio&&!pub.isMuted&&pub.track).map(pub=>pub.track!),speaking:p.isSpeaking,quality:p.connectionQuality}
  })
  playbackBlocked.value=!room.canPlaybackAudio
}
async function listDevices(){try{devices.value=await Room.getLocalDevices(undefined,false)}catch{/* Device names are optional; never acquire a stream just to enumerate them. */}}
function describe(error:unknown){
  const name=(error as any)?.name
  if(/setConfiguration|unsupported way/i.test(String((error as any)?.message||'')))return 'Este navegador não conseguiu configurar a chamada. Tente abrir o Beta no Microsoft Edge para usar áudio e vídeo.'
  if(name==='NotAllowedError'||name==='PermissionDeniedError')return 'O navegador não autorizou o dispositivo. Confira as permissões de microfone ou câmera e tente novamente.'
  if(name==='NotFoundError')return 'Não encontramos o dispositivo selecionado. Conecte um microfone ou câmera, ou entre com os dispositivos desligados.'
  return (error as any)?.data?.statusMessage||'Não foi possível conectar à chamada. Verifique se o servidor de mídia local está iniciado.'
}
async function report(error:unknown){failure.value=describe(error);await confirm(failure.value,{title:'Não foi possível concluir a chamada',confirmLabel:'Entendi'})}
async function join(){
  if(disposed||state.value==='connecting'||connected.value)return
  const previous=room;room=undefined;previous?.removeAllListeners();await previous?.disconnect(true);clearInterval(tick);duration.value=0
  state.value='connecting';failure.value=''
  const current=new Room({adaptiveStream:true,dynacast:true,audioCaptureDefaults:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},videoCaptureDefaults:{resolution:VideoPresets.h720.resolution},publishDefaults:{simulcast:true,stopMicTrackOnMute:true}})
  room=current
  for(const event of [RoomEvent.ParticipantConnected,RoomEvent.ParticipantDisconnected,RoomEvent.TrackSubscribed,RoomEvent.TrackUnsubscribed,RoomEvent.TrackMuted,RoomEvent.TrackUnmuted,RoomEvent.LocalTrackPublished,RoomEvent.LocalTrackUnpublished,RoomEvent.ActiveSpeakersChanged,RoomEvent.ConnectionQualityChanged,RoomEvent.AudioPlaybackStatusChanged])current.on(event as any,snapshot)
  current.on(RoomEvent.Reconnecting,()=>{if(!disposed)state.value='reconnecting'})
  current.on(RoomEvent.Reconnected,()=>{if(!disposed){state.value='connected';snapshot()}})
  current.on(RoomEvent.Disconnected,()=>{clearInterval(tick);people.value=[];if(!disposed&&!leaving){state.value='ended';failure.value='A conexão com a chamada foi encerrada. Você pode entrar novamente.'}})
  try{
    const data=await $fetch<{url:string;token:string}>('/api/chat/call',{method:'POST',retry:0,timeout:20000,body:{room:props.conversation,call:props.callId}})
    if(disposed||room!==current){await current.disconnect(true);return}
    await current.connect(data.url,data.token,{websocketTimeout:10000,peerConnectionTimeout:15000})
    if(disposed||room!==current){await current.disconnect(true);return}
    state.value='connected';started=Date.now();tick=setInterval(()=>{duration.value=Math.floor((Date.now()-started)/1000)},1000)
    snapshot()
    // No microphone, camera or screen is acquired until the user explicitly joins with it enabled.
    try{
      if(microphone.value)await current.localParticipant.setMicrophoneEnabled(true)
      if(!disposed&&props.video&&camera.value)await current.localParticipant.setCameraEnabled(true)
    }catch(error){if(!disposed)await report(error)}
    if(disposed||room!==current){await current.disconnect(true);return}
    snapshot();await listDevices()
  }catch(error){await current.disconnect(true);if(!disposed){state.value='preview';await report(error)}}
}
async function toggle(kind:'microphone'|'camera'|'screen'){
  if(!props.video&&kind!=='microphone')return
  const current=room;if(!current||working.value||state.value!=='connected')return
  working.value=true
  try{
    if(kind==='microphone')await current.localParticipant.setMicrophoneEnabled(!current.localParticipant.isMicrophoneEnabled)
    if(kind==='camera')await current.localParticipant.setCameraEnabled(!current.localParticipant.isCameraEnabled)
    if(kind==='screen')await current.localParticipant.setScreenShareEnabled(!current.localParticipant.isScreenShareEnabled,{audio:true})
    if(disposed)await current.disconnect(true);else{snapshot();await listDevices()}
  }catch(error){if(!disposed)await report(error)}finally{working.value=false}
}
async function changeDevice(kind:MediaDeviceKind,event:Event){const id=(event.target as HTMLSelectElement).value;if(!id||!room||working.value)return;working.value=true;try{await room.switchActiveDevice(kind,id);if(kind==='audioinput')micId.value=id;if(kind==='videoinput')cameraId.value=id;if(kind==='audiooutput')speakerId.value=id}catch(error){await report(error)}finally{working.value=false}}
async function enableAudio(){try{await room?.startAudio();snapshot()}catch(error){await report(error)}}
function cleanup(){disposed=true;clearInterval(tick);const current=room;room=undefined;current?.removeAllListeners();void current?.disconnect(true);people.value=[]}
function leave(){leaving=true;cleanup();emit('close')}
onMounted(()=>{canChooseOutput.value='setSinkId' in HTMLMediaElement.prototype})
onBeforeUnmount(cleanup)
</script>

<template>
  <Teleport to="body">
    <section class="hub-call" :class="{minimized}" role="region" aria-label="Chamada do Chat Hub">
      <div class="call-top"><div><span class="call-eyebrow">HUB NTL · {{video?'VÍDEO E ÁUDIO':'SOMENTE ÁUDIO'}}</span><h2>{{title}}</h2></div><span class="call-state" role="status">{{state==='connecting'?'Conectando…':state==='reconnecting'?'Reconectando…':connected?elapsed:state==='ended'?'Encerrada':'Antes de entrar'}}</span><button :aria-label="minimized?'Expandir chamada':'Minimizar chamada'" @click="minimized=!minimized">{{minimized?'Expandir':'Minimizar'}}</button><button :aria-label="connected?'Sair da chamada':'Fechar chamada'" @click="leave">×</button></div>
      <div v-show="!minimized" class="call-body">
        <div v-if="!connected" class="call-preview"><div class="call-preview-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><template v-if="video"><rect x="3" y="5" width="12" height="14" rx="3"/><path d="m15 10 6-4v12l-6-4"/></template><path v-else d="M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 2-2 3-4 2C9 19 5 15 3 7c-1-2 0-4 2-4Z"/></svg></div><h3>{{video?'Chamada de vídeo e áudio':'Chamada de áudio'}}</h3><p>Entre com os dispositivos desligados ou escolha o que deseja compartilhar. As chamadas não são gravadas.</p><div class="call-preferences"><label><input v-model="microphone" type="checkbox" :disabled="state==='connecting'">Ativar microfone ao entrar</label><label v-if="video"><input v-model="camera" type="checkbox" :disabled="state==='connecting'">Ativar câmera ao entrar</label></div><button class="call-join" :disabled="state==='connecting'" @click="join">{{state==='connecting'?'Conectando…':'Entrar na chamada'}}</button><small>{{outgoing&&waiting?'Chamando… aguardando resposta.':'Prepare seus dispositivos e entre quando estiver pronto.'}}</small></div>
        <template v-else>
          <p v-if="state==='reconnecting'" class="call-notice" role="status">Tentando restabelecer a conexão. Seus controles voltarão quando a chamada reconectar.</p>
          <button v-if="playbackBlocked" class="call-audio-unlock" @click="enableAudio">Clique para ouvir o áudio da chamada</button>
          <div class="call-screens"><article v-for="person in screenShares" :key="person.identity" class="call-screen"><ChatMediaTrack :track="person.screen!" :local="person.local" screen /><span>{{person.name}} · Tela compartilhada</span></article></div>
          <div class="call-grid"><article v-for="person in people" :key="person.identity" class="call-person" :class="{speaking:person.speaking}"><ChatMediaTrack v-if="person.camera" :track="person.camera" :local="person.local"/><span v-else class="call-person-avatar">{{initials(person.name)}}</span><div class="call-person-caption"><span>{{person.name}}{{person.local?' · Você':''}}</span><small>{{person.mic?'Microfone ligado':'Microfone desligado'}} · {{person.quality==='poor'?'Conexão instável':person.quality==='lost'?'Sem conexão':person.quality==='unknown'?'Conectando':'Conectado'}}</small></div><ChatMediaTrack v-for="track in person.audio" :key="track.sid" :track="track" /></article></div>
          <p v-if="people.length===1" class="call-waiting">{{outgoing&&waiting?'Chamando… aguardando a outra pessoa aceitar.':'Aguardando os outros participantes entrarem.'}}</p>
          <details class="call-devices"><summary>{{video?'Dispositivos de áudio e vídeo':'Dispositivos de áudio'}}</summary><div><label>Microfone<select :value="micId" :disabled="working" @change="changeDevice('audioinput',$event)"><option value="">Padrão do sistema</option><option v-for="(device,i) in micOptions" :key="device.deviceId" :value="device.deviceId">{{device.label||'Microfone '+(i+1)}}</option></select></label><label v-if="video">Câmera<select :value="cameraId" :disabled="working" @change="changeDevice('videoinput',$event)"><option value="">Padrão do sistema</option><option v-for="(device,i) in cameraOptions" :key="device.deviceId" :value="device.deviceId">{{device.label||'Câmera '+(i+1)}}</option></select></label><label v-if="canChooseOutput">Saída de áudio<select :value="speakerId" :disabled="working" @change="changeDevice('audiooutput',$event)"><option value="">Padrão do sistema</option><option v-for="(device,i) in speakerOptions" :key="device.deviceId" :value="device.deviceId">{{device.label||'Saída '+(i+1)}}</option></select></label></div></details>
        </template>
        <p v-if="failure" class="call-notice" role="status">{{failure}}</p>
      </div>
      <div v-if="connected" class="call-controls"><button :disabled="working||state!=='connected'" :aria-pressed="!!people.find(p=>p.local)?.mic" @click="toggle('microphone')">{{people.find(p=>p.local)?.mic?'Desligar microfone':'Ligar microfone'}}</button><button v-if="video" :disabled="working||state!=='connected'" :aria-pressed="!!people.find(p=>p.local)?.camera" @click="toggle('camera')">{{people.find(p=>p.local)?.camera?'Desligar câmera':'Ligar câmera'}}</button><button v-if="video" :disabled="working||state!=='connected'" :aria-pressed="sharing" @click="toggle('screen')">{{sharing?'Parar compartilhamento':'Compartilhar tela'}}</button><button class="call-leave" @click="leave">Sair da chamada</button></div>
    </section>
  </Teleport>
</template>

<style scoped>
.hub-call{position:fixed;z-index:180;inset:8vh max(24px,calc((100vw - 1100px)/2));display:flex;flex-direction:column;max-height:84dvh;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:23px;box-shadow:0 25px 100px #0006;overflow:hidden;font-family:'DM Sans',sans-serif}.call-top{display:flex;align-items:center;gap:12px;padding:20px 25px;border-bottom:1px solid var(--line);background:linear-gradient(115deg,var(--soft),var(--surface))}.call-top>div{min-width:0;flex:1}.call-eyebrow{font-size:9px;letter-spacing:1.8px;color:var(--blue);font-weight:700}.call-top h2{font:700 19px Manrope,sans-serif;margin:8px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.call-top button{border:1px solid var(--line);background:var(--surface);border-radius:11px;min-height:44px;padding:10px 15px;font-size:12px}.call-state{font-size:12px;color:var(--muted);white-space:nowrap}.call-body{overflow:auto;min-height:0;flex:1;padding:25px;background:radial-gradient(ellipse at top right,var(--soft),transparent 70%),var(--bg)}.call-preview{max-width:490px;margin:15px auto;text-align:center}.call-preview-icon{display:grid;place-items:center;width:74px;height:74px;background:var(--soft);border:1px solid var(--line);border-radius:24px;color:var(--blue);margin:auto}.call-preview-icon svg{width:33px;fill:none;stroke:currentColor;stroke-width:1.5}.call-preview h3{font:700 26px Manrope,sans-serif;letter-spacing:-.8px}.call-preview p{font-size:14px;color:var(--muted);line-height:1.8}.call-preferences{display:grid;gap:14px;padding:22px;border:1px solid var(--line);border-radius:15px;background:var(--surface);margin:25px 0;text-align:left}.call-preferences label{display:flex;align-items:center;gap:12px;font-size:13px}.call-preferences input{width:18px;height:18px;margin:0;accent-color:var(--blue);flex:0 0 18px}.call-join{min-height:46px;padding:14px 25px;border:0;background:var(--blue);color:#fff;border-radius:12px}.call-preview>small{display:block;font-size:11px;color:var(--muted);margin:22px 0}.call-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:15px}.call-person{position:relative;display:grid;place-items:center;min-height:220px;aspect-ratio:16/10;border:2px solid var(--line);border-radius:17px;background:var(--surface);overflow:hidden}.call-person.speaking{border-color:var(--blue)}.call-person :deep(video){position:absolute;inset:0}.call-person-avatar{display:grid;place-items:center;width:80px;height:80px;border-radius:50%;background:var(--soft);font:700 23px Manrope,sans-serif;color:var(--blue)}.call-person-caption{position:absolute;bottom:0;left:0;right:0;padding:12px 15px;display:grid;gap:5px;background:var(--surface);border-top:1px solid var(--line)}.call-person-caption>span{font-size:12px;font-weight:700}.call-person-caption small{font-size:10px;color:var(--muted)}.call-screens{display:grid;gap:15px}.call-screen{position:relative;aspect-ratio:16/9;border-radius:15px;border:1px solid var(--line);overflow:hidden;margin-bottom:20px;background:#10151e}.call-screen>span{position:absolute;bottom:10px;left:10px;padding:8px 12px;background:#10151ee6;color:#fff;border-radius:8px;font-size:11px}.call-waiting{text-align:center;font-size:12px;color:var(--muted);margin:20px;line-height:1.8}.call-controls{display:flex;justify-content:center;flex-wrap:wrap;gap:10px;border-top:1px solid var(--line);padding:18px}.call-controls button{min-height:44px;border:1px solid var(--line);border-radius:12px;background:var(--bg);padding:12px 16px;font-size:12px}.call-controls button[aria-pressed=true]{background:var(--soft);border-color:var(--blue);color:var(--blue)}.call-controls .call-leave{background:#b52d40;border-color:#b52d40;color:white}.hub-call button:disabled{opacity:.5;cursor:not-allowed}.hub-call button:focus-visible,.hub-call select:focus-visible{outline:2px solid var(--blue);outline-offset:3px}.call-devices{padding:16px;border:1px solid var(--line);border-radius:12px;margin-top:20px;background:var(--surface);font-size:12px}.call-devices summary{cursor:pointer}.call-devices>div{display:flex;flex-wrap:wrap;gap:15px;margin-top:18px}.call-devices label{display:grid;gap:8px;flex:1;min-width:180px}.call-devices select{max-width:100%;width:100%;background:var(--bg);color:var(--ink);border:1px solid var(--line);padding:12px;border-radius:8px}.call-notice{font-size:13px;line-height:1.8;padding:15px;border:1px solid var(--line);border-radius:12px;background:var(--soft)}.call-audio-unlock{padding:14px;margin-bottom:20px;border:1px solid var(--blue);border-radius:10px;background:var(--soft);color:var(--blue)}.hub-call.minimized{inset:auto 22px 22px auto;width:min(540px,calc(100vw - 30px));border-radius:17px}.minimized .call-top{padding:13px}.minimized .call-top h2{font-size:14px}.minimized .call-controls{padding:10px;gap:6px}.minimized .call-controls button{font-size:10px;padding:9px}.minimized .call-eyebrow{font-size:8px}@media(max-width:650px){.hub-call{inset:12px;max-height:calc(100dvh - 24px);border-radius:17px}.call-top{padding:14px;gap:8px}.call-top h2{font-size:15px}.call-top button{font-size:10px;padding:9px}.call-state{font-size:10px}.call-body{padding:17px}.call-preview h3{font-size:24px}.call-grid{grid-template-columns:1fr}.call-controls{padding:12px;gap:8px}.call-controls button{flex:1;font-size:11px}.hub-call.minimized{inset:auto 10px 10px;width:calc(100vw - 20px)}}
</style>
