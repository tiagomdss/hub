import {getQuery,createError} from 'h3'
import {officeLocalUser} from '../../utils/office-local'
import {localLibrary,localLibraryError} from '../../utils/office-local-request'
export default defineEventHandler(async event=>{
  const user=officeLocalUser(event),{id}=getQuery(event)
  if(id!==undefined&&typeof id!=='string')throw createError({statusCode:400,statusMessage:'Identificador inválido.'})
  try{return id?await localLibrary.details(id,user.email):await localLibrary.list(user.email)}catch(error){localLibraryError(error)}
})
