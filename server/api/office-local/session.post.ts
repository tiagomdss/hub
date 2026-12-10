import {createError} from 'h3'
import {officeLocalUser,officeLocalBridge} from '../../utils/office-local'
import {localOfficeDocument} from '../../../shared/office-local'
import {localLibrary,localLibraryBody,localLibraryError} from '../../utils/office-local-request'
export default defineEventHandler(async event=>{
  const user=officeLocalUser(event),body=await localLibraryBody(event)
  if(body.engine!=='collabora'||!localOfficeDocument(body.document))throw createError({statusCode:400,statusMessage:'Este espaço usa somente Collabora. Escolha um documento local.'})
  try{const document=await localLibrary.opened(body.document as string,user.email);return await officeLocalBridge(event,'session',{engine:'collabora',document:body.document as string,title:document.name,user:user.email})}catch(error){localLibraryError(error)}
})
