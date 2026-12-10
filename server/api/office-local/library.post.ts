import {createError} from 'h3'
import {officeLocalUser} from '../../utils/office-local'
import {localLibrary,localLibraryBody,localLibraryError} from '../../utils/office-local-request'
export default defineEventHandler(async event=>{
  const user=officeLocalUser(event),body=await localLibraryBody(event)
  if(typeof body.id!=='string')throw createError({statusCode:400,statusMessage:'Identificador inválido.'})
  try{return await localLibrary.action(body.id,user.email,body)}catch(error){localLibraryError(error)}
})
