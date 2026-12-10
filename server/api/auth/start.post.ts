import {checkOrigin} from '../../utils/carbonio'
import {startSso} from '../../utils/sso'
export default defineEventHandler(async event=>{
  checkOrigin(event)
  try{return {url:await startSso(event)}}catch(error:any){
    if([403,404].includes(error?.statusCode))throw error
    throw createError({statusCode:503,statusMessage:'Entrada corporativa indisponivel. Tente novamente ou use sua senha do correio.'})
  }
})
