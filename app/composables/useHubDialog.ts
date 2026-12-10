export function useHubDialog(){
  const dialog=useNuxtApp().$hubDialog,owner=Symbol('dialog-owner')
  onBeforeUnmount(()=>dialog.cancel(owner))
  return {confirm:(description:string,options?:{title?:string;confirmLabel?:string;cancelLabel?:string})=>dialog.confirm(description,owner,options),active:computed(()=>!!dialog.pending.value)}
}
