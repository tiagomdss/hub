type DragMessage = {id:string;conversationId?:string}
type ConversationPage = {messages:{id:string}[];more:boolean}

// Resolve conversations to message IDs only in the source folder, never across the mailbox.
export async function mailDragIds(message:DragMessage,folder:string,read:(id:string,folder:string)=>Promise<ConversationPage>):Promise<string[]>{
  if(!message.conversationId)return [message.id]
  const page=await read(message.conversationId,folder)
  if(page.more||page.messages.length>30)throw new Error('Esta conversa tem mais de 30 mensagens nesta pasta. Abra a conversa e mova as mensagens individualmente.')
  const ids=[...new Set(page.messages.map(item=>item.id))]
  if(!ids.length||ids.some(id=>!/^\d{1,12}$/.test(id)))throw new Error('Não foi possível identificar as mensagens. Atualize a pasta antes de tentar novamente.')
  return ids
}
