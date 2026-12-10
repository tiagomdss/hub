import {sendRedirect} from 'h3'
import {finishSso} from '../../utils/sso'
export default defineEventHandler(async event=>sendRedirect(event,await finishSso(event),303))
