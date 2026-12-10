import {openPst,type IPSTFile,type IPSTFolder,type IPSTMessage} from '@hiraokahypertools/pst-extractor'
import {validatePst,pstDownloadName} from '../../shared/pst-local.ts'

let archive:IPSTFile|undefined
const folders=new Map<number,IPSTFolder>()
let current:{folder:number;index:number;message:IPSTMessage}|undefined
function getFolder(id:number){const folder=folders.get(id);if(!folder)throw new Error('Pasta indisponivel. Abra o PST novamente.');return folder}
function row(message:IPSTMessage,index:number){return {index,subject:message.subject||'(Sem assunto)',from:message.senderName||message.senderEmailAddress,to:message.displayTo,date:(message.messageDeliveryTime||message.clientSubmitTime)?.toISOString()||''}}
export async function execute(type:string,data:any){
  if(type==='open'){
    const file=data.file as File
    validatePst(file.name,new Uint8Array(await file.slice(0,4).arrayBuffer()))
    archive=await openPst({async readFile(buffer,offset,length,position){
      if(!Number.isSafeInteger(position)||position<0||length<0||length>64*1024*1024)throw new Error('Bloco PST invalido ou excessivamente grande.')
      const bytes=new Uint8Array(await file.slice(position,position+length).arrayBuffer())
      new Uint8Array(buffer).set(bytes,offset)
      return bytes.length
    },async close(){}},{ansiEncoding:'windows-1252'})
    let root:IPSTFolder
    try{root=await archive.getTopOfOutlookDataFile()}catch{root=await archive.getRootFolder()}
    folders.set(root.primaryNodeId,root)
    return {id:root.primaryNodeId,name:root.displayName||file.name,count:root.contentCount}
  }
  const folder=getFolder(data.folder)
  if(type==='list'){
    current=undefined
    const children=await folder.getSubFolders()
    for(const child of children)folders.set(child.primaryNodeId,child)
    const total=await folder.getEmailCount(),offset=Math.max(0,Number(data.offset)||0)
    const rows=[]
    for(let index=offset;index<Math.min(offset+40,total);index++)rows.push(row(await folder.getEmail(index),index))
    return {folders:children.map(child=>({id:child.primaryNodeId,name:child.displayName,count:child.contentCount})),rows,total}
  }
  if(!current||current.folder!==data.folder||current.index!==data.index)current={folder:data.folder,index:data.index,message:await folder.getEmail(data.index)}
  const message=current.message
  if(type==='message'){
    const count=await message.getNumberOfAttachments(),attachments=[]
    if(count>1000)throw new Error('Esta mensagem tem anexos demais para visualizacao segura.')
    for(let index=0;index<count;index++){
      const attachment=await message.getAttachment(index)
      attachments.push({index,name:pstDownloadName(attachment.longFilename||attachment.filename||attachment.displayName),size:attachment.filesize,downloadable:attachment.attachMethod===1&&attachment.filesize<=25*1024*1024})
    }
    return {...row(message,data.index),body:message.body,html:message.bodyHTML,cc:message.displayCC,attachments}
  }
  if(type==='attachment'){
    const attachment=await message.getAttachment(data.attachment)
    if(attachment.attachMethod!==1||attachment.filesize>25*1024*1024)throw new Error('Anexo incorporado ou maior que 25 MB nao disponivel nesta versao.')
    const bytes=attachment.fileData
    if(!bytes||bytes.byteLength>25*1024*1024)throw new Error('Anexo indisponivel ou maior que 25 MB.')
    return {bytes,name:pstDownloadName(attachment.longFilename||attachment.filename)}
  }
  throw new Error('Operacao desconhecida.')
}
// The parser holds cursors internally: never run two requests concurrently.
let queue=Promise.resolve()
self.onmessage=({data:request})=>{queue=queue.then(async()=>{
  try{self.postMessage({id:request.id,result:await execute(request.type,request.data)})}
  catch{self.postMessage({id:request.id,error:'Nao foi possivel ler este item. O PST pode estar danificado, protegido ou em um formato nao suportado.'})}
})}
