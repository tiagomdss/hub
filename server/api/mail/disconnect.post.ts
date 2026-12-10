import { checkOrigin, disconnect } from '../../utils/carbonio'
export default defineEventHandler(event => { checkOrigin(event); disconnect(event); return { disconnected: true } })
