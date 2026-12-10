import {session} from '../../utils/carbonio'
import {senderLists} from '../../utils/mail-senders'

export default defineEventHandler(event => senderLists(event, session(event).token))
