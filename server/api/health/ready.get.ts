import {createError} from 'h3'
import {hubDatabase} from '../../utils/hub-database'

export default defineEventHandler(async event => {
  try {
    await hubDatabase(event).query({sql:'SELECT 1',timeout:3000})
    return {ok:true}
  } catch {
    throw createError({statusCode:503,statusMessage:'Servico indisponivel'})
  }
})
