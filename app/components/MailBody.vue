<script setup lang="ts">
import {mailResponsiveCss} from '~/utils/mail-responsive'
import {readingSections} from '~~/shared/mail-reading'
import {hasMailLayout} from '~~/shared/mail-layout'
import {improveMailContrast} from '~/utils/mail-contrast'
import {centerMailLayout} from '~/utils/mail-alignment'
const props=defineProps<{html?:string;text?:string;plain?:boolean;remoteAllowed?:boolean}>()
const {preferences}=useMailPreferences()
const height=ref(200)
const frameRef=ref<HTMLIFrameElement|null>(null)
let readyPoll:ReturnType<typeof setInterval>|undefined
let observedDocument:Document|undefined
const preserveLayout=computed(()=>hasMailLayout(props.html||''))
const organizePlainHtml=computed(()=>preferences.value.organizedReading&&!!props.text?.trim()&&/<pre[\s>]/i.test(props.html||'')&&!/<(?:img|table)\b/i.test(props.html||''))
let observer:ResizeObserver|undefined
let frameElement:HTMLIFrameElement|undefined,themeObserver:MutationObserver|undefined
function syncTheme(){
  const root=frameElement?.contentDocument?.documentElement
  if(!root)return
  const styles=getComputedStyle(document.documentElement)
  for(const [target,source] of [['--reading-paper','--surface'],['--reading-ink','--ink'],['--reading-muted','--muted'],['--reading-line','--line'],['--reading-link','--blue'],['--reading-soft','--bg']])root.style.setProperty(target!,styles.getPropertyValue(source!).trim())
}
onMounted(()=>{themeObserver=new MutationObserver(syncTheme);themeObserver.observe(document.documentElement,{attributes:true});window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',syncTheme)})
const paragraphs=computed(()=>readingSections(props.text||''))
const documentHtml=computed(()=>{
  const organized=preferences.value.organizedReading&&!preserveLayout.value?`body *{font-family:Arial,Helvetica,sans-serif!important;font-size:14px!important;line-height:1.65!important;color:var(--reading-ink,#243449)!important;background-color:transparent!important}body{background:var(--reading-paper,#fff)!important;max-width:900px;margin:0 auto;padding:28px 32px;box-sizing:border-box}h1,h2,h3{font-weight:700!important;font-size:20px!important;color:var(--reading-ink,#183954)!important}a,a *{color:var(--reading-link,#1556cf)!important;text-decoration:underline!important}pre,code{font-family:Arial,Helvetica,sans-serif!important;white-space:pre-wrap!important}blockquote{border-left:2px solid var(--reading-line,#dce5ef);padding-left:16px;margin-left:0}p{margin:0 0 18px}table{border-collapse:collapse}td,th{overflow-wrap:anywhere}img{border-radius:6px}`:''
  return `<!doctype html><html><head><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'${props.remoteAllowed?' https:':''}; style-src 'unsafe-inline'; script-src 'none'; connect-src 'none'; font-src 'none'; form-action 'none'; base-uri 'none'"><style>html{overflow-x:auto}body{font:14px/1.65 Arial,Helvetica,sans-serif;color:#243449;background:#fff;margin:20px;overflow-wrap:anywhere}img{max-width:100%;height:auto;max-height:640px;object-fit:contain}table{max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#1556cf}${organized}${preferences.value.visualReading&&preferences.value.organizedReading&&!preserveLayout.value?`body{border:0;border-radius:0;background:var(--reading-paper,#fff)!important}h1,h2,h3{letter-spacing:-.35px}blockquote{padding:16px;border-radius:8px;background:var(--reading-soft,#edf3fa)!important}` :''}${mailResponsiveCss}</style></head><body>${props.html||''}</body></html>`
})
function prepareFrame(){
  const frame=frameRef.value,doc=frame?.contentDocument,body=doc?.body
  if(!frame||!doc||!body||doc===observedDocument||doc.readyState==='loading'||doc.URL==='about:blank')return
  // DOM readiness does not wait for slow remote images like iframe load does.
  observer?.disconnect();observedDocument=doc;frameElement=frame;syncTheme()
  if(preserveLayout.value){centerMailLayout(doc);improveMailContrast(doc)}
  const resize=()=>{if(frameRef.value?.contentDocument===doc)height.value=Math.min(2400,Math.max(100,body.scrollHeight+44))}
  resize();observer=new ResizeObserver(resize);observer.observe(body)
  clearInterval(readyPoll);readyPoll=undefined
}
watch([frameRef,documentHtml],()=>{
  clearInterval(readyPoll);observer?.disconnect();observedDocument=undefined
  if(!frameRef.value)return
  readyPoll=setInterval(prepareFrame,100)
},{flush:'post'})
function loaded(){prepareFrame()}
onBeforeUnmount(()=>{clearInterval(readyPoll);observer?.disconnect();themeObserver?.disconnect();window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change',syncTheme)})
</script>
<template>
  <iframe ref="frameRef" v-if="html&&!plain&&!organizePlainHtml&&(!preferences.plainReading||!text?.trim())" class="message-document block min-h-[100px] w-full shrink-0 rounded-[10px] border border-[var(--line)] bg-[var(--surface)]" title="Conteúdo da mensagem" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" :srcdoc="documentHtml" :style="{height:height+'px'}" @load="loaded"/>
  <section v-else-if="text?.trim()" class="plain-message min-w-0 shrink-0 rounded-[10px] border border-[var(--line)] [font-family:Arial,Helvetica,sans-serif] text-[14px] [overflow-wrap:anywhere]" :class="[
    {organized:preferences.organizedReading&&!preferences.plainReading,visual:preferences.visualReading&&!preferences.plainReading},
    preferences.visualReading&&!preferences.plainReading
      ? 'relative bg-[var(--surface)] px-8 py-7 leading-[1.8] shadow-none'
      : 'px-6 py-[22px] leading-[1.7]',
    'max-[600px]:p-4'
  ]">
    <template v-if="preferences.organizedReading&&!preferences.plainReading">
      <MailReadingText :visual="preferences.visualReading" class="plain-content max-w-[900px] whitespace-pre-wrap [overflow-wrap:anywhere]" :text="paragraphs.body"/>
      <section v-if="paragraphs.signature" class="reading-signature mt-[26px] max-w-[76ch] border-t border-[var(--line)] pt-[18px] text-[12px] text-[var(--muted)]" aria-label="Assinatura">
        <MailReadingText :text="paragraphs.signature"/>
      </section>
      <details v-if="paragraphs.quote" class="mt-5 border-t border-[var(--line)] pt-[14px]">
        <summary class="cursor-pointer text-[12px] text-[var(--muted)]">Mostrar histórico citado</summary>
        <blockquote class="mx-0 mt-4 mb-0 border-l-[3px] border-[var(--line)] pl-[15px] text-[13px] whitespace-pre-wrap text-[var(--muted)] [overflow-wrap:anywhere]">
          <MailReadingText :text="paragraphs.quote.replace(/^\s*> ?/gm,'')"/>
        </blockquote>
      </details>
    </template>
    <div v-else class="plain-content max-w-[900px] whitespace-pre-wrap [overflow-wrap:anywhere]">{{text}}</div>
  </section>
</template>
