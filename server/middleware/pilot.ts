import {createError,getHeader,setHeader} from 'h3'

export default defineEventHandler(event => {
  if(event.method==='GET'&&['/api/health/live','/api/health/ready'].includes(event.path))return
  const pilot = useRuntimeConfig(event).pilot
  if (!pilot?.requireDirectoryMembership && !pilot?.publicOrigin) return
  let origin: URL
  try { origin = new URL(pilot.publicOrigin) } catch {
    throw createError({statusCode:503,statusMessage:'Acesso externo indisponivel'})
  }
  if (!pilot.requireDirectoryMembership || origin.protocol !== 'https:' || origin.origin !== pilot.publicOrigin || getHeader(event,'host') !== origin.host) {
    throw createError({statusCode:403,statusMessage:'Acesso externo nao permitido'})
  }
  setHeader(event,'X-Content-Type-Options','nosniff')
  setHeader(event,'Referrer-Policy','no-referrer')
  setHeader(event,'X-Frame-Options','DENY')
})
