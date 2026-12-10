import {ssoAvailable} from '../../utils/sso'
export default defineEventHandler(event=>({keycloak:ssoAvailable(event)}))
