import {officeLocalUser} from '../../utils/office-local'
import {localLibrary} from '../../utils/office-local-request'
export default defineEventHandler(async event=>{const user=officeLocalUser(event);return (await localLibrary.list(user.email)).documents.filter(doc=>!doc.deletedAt)})
