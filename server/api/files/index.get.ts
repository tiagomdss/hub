import {listStorage} from '../../utils/files-storage'
import {fileRole} from '../../utils/files-permissions'
import {filesTestShare} from '../../../shared/files'
export default defineEventHandler(async event=>{const data=await listStorage(event),access=await fileRole(event,data.path);return {...data,share:'arquivos',readOnly:!access.write,access:{read:access.read,write:access.write,manage:access.manage}}})
