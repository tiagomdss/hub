export const chatUuid = (value: unknown): value is string => typeof value === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)
export function chatText(value: unknown, max = 8000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)) throw new Error('Texto invalido')
  return value.trim()
}
export type ChatRoom = { id: string; kind: 'direct'|'group'; title: string; preview: string; updated: string; avatarId?:string }
export type ChatMessage = { id: string; sender: string; name: string; body: string; created: string; recipientCount?:number; readCount?:number; deliveredCount?:number; pending?:'sending'|'uncertain' }
export function chatReceipt(message:Pick<ChatMessage,'pending'|'recipientCount'|'readCount'|'deliveredCount'>){
  if(message.pending)return {state:message.pending,label:message.pending==='sending'?'Enviando':'Envio não confirmado',read:0,total:0}
  const total=Math.max(0,Number(message.recipientCount)||0),read=Math.min(total,Math.max(0,Number(message.readCount)||0))
  if(total>0&&read===total)return {state:'read',label:total===1?'Lida':`Lida por todos (${total})`,read,total}
  return {state:'delivered',label:read?`Disponível no servidor · ${read} de ${total} leram`:'Salva no servidor e disponível para o destinatário',read,total}
}
export function canMarkChatRead(state:{active:boolean;visible:boolean;focused:boolean;atBottom:boolean}){return state.active&&state.visible&&state.focused&&state.atBottom}
