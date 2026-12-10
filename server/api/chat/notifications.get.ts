import {chatIdentity} from '../../utils/chat-store'
import {chatNotifications} from '../../utils/chat-notifications'
import {chatCallSignals} from '../../utils/chat-call-signals'
import {hubModules} from '../../utils/hub-modules'
export default defineEventHandler(async event=>{const {actor}=await chatIdentity(event);return {...await chatNotifications(event,actor.directoryId),calls:hubModules(event).calls?chatCallSignals.list(actor.directoryId):[]}})
