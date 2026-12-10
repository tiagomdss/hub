import {createError,type H3Event} from 'h3'
import {readHubModules} from '../../shared/hub-modules.ts'
export const hubModules=(event?:H3Event)=>readHubModules(useRuntimeConfig(event).public.modules)
export function requireHubModule(event:H3Event,module:'chat'|'calls'|'files'){
  if(!hubModules(event)[module])throw createError({statusCode:404,statusMessage:'Módulo não disponível nesta instalação'})
}
