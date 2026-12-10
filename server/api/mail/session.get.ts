import { session } from '../../utils/carbonio'
export default defineEventHandler(event => ({ email: session(event).email, readOnly: false, manualSend: true }))
