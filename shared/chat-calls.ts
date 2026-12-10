export type ChatCallNotice={id:string;room:string;title:string;caller:string;name:string;video:boolean;expires:number;status:'ringing'|'active';outgoing:boolean;accepted:boolean}
export type ChatCallHistory={id:string;room:string;title:string;kind:'direct'|'group';avatarId?:string;video:boolean|number;outgoing:boolean|number;started:string;accepted:string|null;ended:string|null;reason:string|null;response:string;ringUntil:string;expires:string;ongoing:boolean}
export function callHistoryStatus(call:ChatCallHistory,now=Date.now()){
  if(call.response==='declined'||call.reason==='declined')return {label:'Recusada',missed:!call.outgoing}
  if(call.accepted){if(call.ended)return {label:'Encerrada',missed:false};if(call.response==='left')return {label:'Participação encerrada',missed:false};return {label:call.ongoing?'Aceita':'Interrompida',missed:false}}
  if(call.reason==='cancelled')return {label:'Cancelada',missed:false}
  if(new Date(call.ringUntil).getTime()<=now)return {label:call.outgoing?'Não atendida':'Perdida',missed:!call.outgoing}
  return {label:call.ongoing?'Chamando…':'Interrompida',missed:false}
}
