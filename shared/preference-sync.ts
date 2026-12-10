export type PreferenceState<T>={value:T;account:string;version:number|null;ready:boolean;saving:boolean;notice:string}
type Options<T>={state:PreferenceState<T>;defaults:()=>T;validate:(value:unknown)=>T;read:(owner:string)=>Promise<{value:T;version:number}>;write:(owner:string,value:T,version:number)=>Promise<{version:number}>;cached:(owner:string)=>T|null;cache:(owner:string,value:T)=>void;backup:(owner:string,value:T)=>void;clearBackup:(owner:string)=>void}

// Serialize requests; old responses must not replace a newer edit or account.
export function createPreferenceSync<T>(options:Options<T>){
  const state=options.state
  let epoch=0,revision=0,queue:Promise<unknown>=Promise.resolve(),refreshing:Promise<void>|null=null
  const current=(generation:number,owner:string)=>epoch===generation&&state.account===owner
  function enqueue<R>(task:()=>Promise<R>):Promise<R>{const result=queue.then(task,task);queue=result.catch(()=>{});return result}
  function reset(){++epoch;++revision;queue=Promise.resolve();refreshing=null;Object.assign(state,{value:options.defaults(),account:'',version:null,ready:false,saving:false,notice:'Conecte sua conta para sincronizar as configurações.'})}
  function refresh(initial=false):Promise<void>{
    if(!state.account)return Promise.resolve()
    if(refreshing)return refreshing
    const generation=epoch,owner=state.account,startedRevision=revision
    const result=enqueue(async()=>{
      if(!current(generation,owner))return
      try{
        const data=await options.read(owner),value=options.validate(data.value)
        if(!Number.isSafeInteger(data.version)||data.version<0)throw new Error('Versão inválida')
        if(!current(generation,owner))return
        state.version=data.version
        if(revision!==startedRevision)return
        state.value=value;options.cache(owner,value)
        state.notice='Preferências atualizadas do servidor.'
      }catch{
        if(!current(generation,owner))return
        state.version=null
        if(initial&&revision===startedRevision){try{state.value=options.cached(owner)||options.defaults()}catch{state.value=options.defaults()}}
        state.notice='Servidor indisponível. Cópia local mantida; a sincronização será tentada novamente ao voltar à aba.'
      }finally{if(current(generation,owner))state.ready=true}
    })
    refreshing=result
    void result.finally(()=>{if(refreshing===result)refreshing=null})
    return result
  }
  async function restore(email:string){reset();state.account=email.trim().toLowerCase();await refresh(true)}
  function update(input:T):Promise<boolean>{
    const snapshot=options.validate(input),owner=state.account,generation=epoch,edit=++revision
    state.value=snapshot
    if(!owner)return Promise.resolve(false)
    options.cache(owner,snapshot);options.backup(owner,snapshot)
    state.notice='Salvando preferências…'
    return enqueue(async()=>{
      if(!current(generation,owner))return false
      if(state.version===null){state.notice='Alteração não sincronizada. Cópia local preservada; aguarde a consulta ao servidor antes de tentar novamente.';return false}
      state.saving=true
      try{
        const result=await options.write(owner,snapshot,state.version)
        if(!current(generation,owner))return false
        state.version=result.version
        if(revision===edit){options.clearBackup(owner);state.notice='Preferências salvas no servidor.'}
        return true
      }catch(error:any){
        if(current(generation,owner)){state.version=null;state.notice=(error?.statusCode===409?'Preferências alteradas em outra janela.':'Salvamento não confirmado.')+' Cópia local preservada; volte à aba para consultar o servidor.'}
        return false
      }finally{if(current(generation,owner))state.saving=false}
    })
  }
  return {restore,refresh,update,reset}
}
