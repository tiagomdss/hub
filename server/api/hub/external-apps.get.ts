import { createError, getQuery, setHeader } from 'h3'
import { session } from '../../utils/carbonio'
import { resolveExternalAppsRequest } from '../../utils/hub-external-apps'

export default defineEventHandler(event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'Vary', 'Cookie')
  const { email } = session(event)
  const config = useRuntimeConfig(event)
  const result = resolveExternalAppsRequest(email, config.hubExternalApps, config.pilot.publicOrigin, getQuery(event))
  if (!result) throw createError({ statusCode:404, statusMessage:'Aplicativo indisponivel' })
  return result
})
