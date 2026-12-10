import {smbOfficeWorkspace} from '../utils/files-office-smb'
import {hubModules} from '../utils/hub-modules'
export default defineNitroPlugin(app=>{
  if(!hubModules().files)return
  const timer=setInterval(()=>{void smbOfficeWorkspace.process().catch(()=>{/* Failed requests remain queued for retry. */})},500)
  timer.unref()
  app.hooks.hook('close',()=>clearInterval(timer))
})
