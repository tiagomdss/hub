type Options={title?:string;confirmLabel?:string;cancelLabel?:string}
export default defineNuxtPlugin(()=>{
  const pending=shallowRef<{description:string;title:string;confirmLabel:string;cancelLabel:string}|null>(null)
  let resolve:((value:boolean)=>void)|undefined,owner:symbol|undefined
  function answer(value:boolean){const complete=resolve;resolve=undefined;owner=undefined;pending.value=null;complete?.(value)}
  function confirm(description:string,source:symbol,options:Options={}){
    if(pending.value||import.meta.server)return Promise.resolve(false)
    owner=source
    pending.value={description,title:options.title||'Confirmar ação',confirmLabel:options.confirmLabel||'Confirmar',cancelLabel:options.cancelLabel||'Voltar'}
    return new Promise<boolean>(done=>{resolve=done})
  }
  return {provide:{hubDialog:{pending,answer,confirm,cancel:(source:symbol)=>{if(owner===source)answer(false)}}}}
})
