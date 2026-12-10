export const editableFolder=(id:string)=>/^\d{1,12}$/.test(id)&&Number(id)>=256

export function validateFolderOperation(body:any){

  if(!body||body.confirmed!==true||!['create','rename','trash','restore','delete'].includes(body.action))throw new Error('Acao de pasta invalida')

  if(['create','rename'].includes(body.action)&&(typeof body.name!=='string'||!body.name.trim()||body.name.trim().length>100||/[\x00-\x1f\x7f/\\:"]/.test(body.name)||['.','..'].includes(body.name.trim())))throw new Error('Use um nome de 1 a 100 caracteres, sem barras, dois-pontos ou aspas')

  if(typeof body.requestId!=='string'||!/^[a-f\d-]{36}$/i.test(body.requestId))throw new Error('Identificador invalido')

  const id=body.action==='create'?body.parent:body.id

  if(typeof id!=='string'||!(editableFolder(id)||(body.action==='create'&&['1','2'].includes(id))))throw new Error('Pasta protegida ou destino invalido')

  if(body.action==='rename'&&(typeof body.previousName!=='string'||body.previousName.length>128))throw new Error('Nome anterior invalido')

  if(body.action==='restore'&&(typeof body.parent!=='string'||!(editableFolder(body.parent)||['1','2'].includes(body.parent))))throw new Error('Destino de restauracao invalido')
  return {parent:body.action==='restore'?body.parent as string:undefined,action:body.action as 'create'|'rename'|'trash'|'restore'|'delete',id,name:typeof body.name==='string'?body.name.trim():'',previousName:body.previousName as string|undefined,requestId:body.requestId as string}

}

