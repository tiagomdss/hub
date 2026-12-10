export function notificationText(value:string,limit=160){
  const text=value.replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()
  return text.length>limit?text.slice(0,limit-1).trimEnd()+'…':text
}
export function mailNotification(messages:{sender:string;subject:string;snippet:string}[]){
  const first=messages[0]
  if(!first)return {title:'Hub NTL',body:'Você recebeu novas mensagens.'}
  return {title:'Correio · '+(notificationText(first.sender,70)||'Nova mensagem'),body:[notificationText(first.subject,100)||'Sem assunto',notificationText(first.snippet),messages.length>1?`Mais ${messages.length-1} mensagem(ns).`:''].filter(Boolean).join('\n')}
}
