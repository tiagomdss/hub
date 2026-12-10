import {officeLocalBridge,officeLocalUser} from '../../utils/office-local'
import {localLibrary} from '../../utils/office-local-request'
export default defineEventHandler(async event=>{const user=officeLocalUser(event),status=await officeLocalBridge(event,'status') as {engines:Record<string,boolean>};return {engines:{collabora:status.engines.collabora},documents:(await localLibrary.list(user.email)).documents.filter(doc=>!doc.deletedAt)}})
