export function validateMailAction(body:any) {
  if(!body||body.confirmed!==true)throw new Error('Confirme a operacao')
  if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>30||body.ids.some((id:unknown)=>typeof id!=='string'||!/^\d{1,12}$/.test(id)))throw new Error('Selecione de 1 a 30 mensagens validas')
  const operations:Record<string,string>={read:'read',unread:'!read',flag:'flag',unflag:'!flag',move:'move',trash:'move',spam:'spam',notSpam:'!spam'}
  if(typeof body.action!=='string'||!Object.hasOwn(operations,body.action))throw new Error('Acao nao permitida')
  if(typeof body.requestId!=='string'||!/^[a-f\d-]{36}$/i.test(body.requestId))throw new Error('Identificador invalido')
  const destination=body.action==='trash'?'3':body.action==='notSpam'?'2':body.action==='move'?body.folder:undefined
  if(destination!==undefined&&(typeof destination!=='string'||!/^\d{1,12}$/.test(destination)||['1','14'].includes(destination)))throw new Error('Pasta invalida')
  if(body.action==='move'&&!destination)throw new Error('Escolha a pasta de destino')
  return {ids:[...new Set<string>(body.ids)],action:body.action as string,requestId:body.requestId as string,operation:operations[body.action]!,destination}
}
