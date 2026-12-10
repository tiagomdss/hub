import {list} from './mail-model.ts'
export function mailInviteReference(message:any){
  const invite=list<any>(message?.inv)[0],comp=list<any>(invite?.comp)[0]
  if(!invite||!comp)return null
  const method=String(comp.method||invite.method||'REQUEST').toUpperCase()
  const id=String(comp.calItemId||invite.calItemId||comp.apptId||invite.apptId||'')
  const uid=String(comp.uid||invite.uid||'')
  if(method!=='REQUEST'||!/^\d+$/.test(id)||!uid||comp.status==='CANC')return null
  return {id,uid}
}
