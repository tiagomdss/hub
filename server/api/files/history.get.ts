import {fileHistory} from '../../utils/files-storage'
export default defineEventHandler(async event=>({events:await fileHistory(event)}))
