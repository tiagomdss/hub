import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { availableHubApps } from '../shared/hub-apps.ts'
import { readHubModules } from '../shared/hub-modules.ts'

test('launcher opens the active app tile, responds to keyboard and restores focus without hidden modules', async () => {
  const {JSDOM}=await import('jsdom')
  const dom=new JSDOM('<main id="app"></main><button id="outside">Outro</button>',{url:'http://localhost/'})
  const w=dom.window
  const globals=['window','document','Element','HTMLElement','SVGElement','Node'] as const
  const original=globals.map(key=>Object.getOwnPropertyDescriptor(globalThis,key))
  globals.forEach(key=>Object.defineProperty(globalThis,key,{configurable:true,value:key==='window'?w:w[key]}))
  try{
    const vue=await import('vue'), {parse}=await import('vue/compiler-sfc'), {compile}=await import('@vue/compiler-dom')
    const {descriptor}=parse(readFileSync(new URL('../app/components/HubAppLauncher.vue',import.meta.url),'utf8'))
    const script=stripTypeScriptTypes(descriptor.scriptSetup!.content), events:string[]=[]
    const apps=availableHubApps(readHubModules(undefined))
    const externalApps=[
      {id:'study',label:'Estudo',description:'',url:'https://study.example/',mode:'embed',icon:'book'},
      {id:'docs',label:'Documentos',description:'',url:'https://docs.example/',mode:'new-tab',icon:'globe'}
    ]
    const props={apps,current:'mail',externalApps}
    const app=vue.createApp({
      setup(){
        const ctx={...vue,document:w.document,Node:w.Node,defineProps:()=>props,defineEmits:()=> (_:string,id:string)=>events.push(id)}
        return runInNewContext(script+'\n;({apps:props.apps,externalApps:props.externalApps,current:props.current,tileClass,iconPaths,selectExternal,opened,root,trigger,id,openPanel,closePanel,select,navigate,handleBlur})',ctx)
      },
      render:new Function('Vue',compile(descriptor.template!.content,{mode:'function',prefixIdentifiers:true}).code)(vue),
    })
    app.mount(w.document.querySelector('#app')!)
    try{
      const trigger=w.document.querySelector('button[aria-controls]') as HTMLButtonElement
      const panel=w.document.getElementById(trigger.getAttribute('aria-controls')!)!
      const key=(element:Element,k:string)=>element.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}))
      const active=()=>w.document.activeElement?.getAttribute('data-hub-app')
      assert.equal(trigger.getAttribute('aria-expanded'),'false')
      assert.equal(panel.style.display,'none')
      trigger.click();await new Promise<void>(done=>setImmediate(done))
      assert.equal(active(),'mail')
      assert.deepEqual(Array.from(panel.querySelectorAll('[data-hub-app]')).map(el=>el.textContent?.trim()),['Correio','Calendário','Contatos','Estudo','Documentos ↗Abre em nova aba'])
      key(w.document.activeElement!,'ArrowRight');assert.equal(active(),'calendar')
      key(w.document.activeElement!,'Escape');await vue.nextTick();assert.equal(w.document.activeElement,trigger)
      trigger.click();await new Promise<void>(done=>setImmediate(done))
      ;(panel.querySelector('[data-hub-app="calendar"]') as HTMLButtonElement).click();await vue.nextTick()
      assert.deepEqual(events,['calendar']);assert.equal(panel.style.display,'none')
      trigger.click();await new Promise<void>(done=>setImmediate(done))
      const docs=panel.querySelector('[data-hub-app="app/docs"]') as HTMLAnchorElement
      assert.equal(docs.href,'https://docs.example/')
      assert.equal(docs.target,'_blank')
      assert.equal(docs.rel,'noopener noreferrer')
      assert.equal(docs.getAttribute('referrerpolicy'),'no-referrer')
      key(w.document.activeElement!,'End');assert.equal(active(),'app/docs')
      key(w.document.activeElement!,'ArrowLeft');assert.equal(active(),'app/study')
      assert.equal(w.document.activeElement?.getAttribute('href'),null)
      ;(w.document.activeElement as HTMLButtonElement).click();await vue.nextTick()
      assert.deepEqual(events,['calendar','study']);assert.equal(w.document.activeElement,trigger)
      trigger.click();await new Promise<void>(done=>setImmediate(done))
      w.document.querySelector('#outside')!.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));await vue.nextTick()
      assert.equal(trigger.getAttribute('aria-expanded'),'false')
    }finally{app.unmount()}
  }finally{
    dom.window.close()
    globals.forEach((key,index)=>{const prev=original[index];if(prev)Object.defineProperty(globalThis,key,prev);else Reflect.deleteProperty(globalThis,key)})
  }
})
