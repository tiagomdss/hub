import {moduleForApi} from '../../shared/hub-modules'
import {requireHubModule} from '../utils/hub-modules'
export default defineEventHandler(event=>{
  const module=moduleForApi(getRequestURL(event).pathname)
  if(module)requireHubModule(event,module)
})
