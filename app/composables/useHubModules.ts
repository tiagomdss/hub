import {readHubModules} from '~~/shared/hub-modules'
export function useHubModules(){return readHubModules(useRuntimeConfig().public.modules)}
