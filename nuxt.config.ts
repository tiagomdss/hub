import { fileURLToPath } from 'node:url'
export default defineNuxtConfig({
  dir: { public: fileURLToPath(new URL('./public', import.meta.url)) },
  compatibilityDate: '2026-10-16',
  devtools: { enabled: false },
  modules: ['@nuxt/ui', '@vueuse/nuxt'],
  ui: { colorMode: false, fonts: false },
  icon: { clientBundle: { scan: true }, serverBundle: { collections: ['lucide'] } },
  runtimeConfig: {
    pilot:{publicOrigin:'',requireDirectoryMembership:false},
    // Private, opt-in catalogue. Never put accounts or external destinations in public config.
    hubExternalApps:{enabled:false,accounts:'',origins:'',embedOrigins:'',hubOrigin:'',catalog:''},
    sso:{enabled:false,issuer:'https://sso.ntl.com.br/realms/ucs',origin:'',clientId:'beta-mail',clientSecret:'',mailKeys:''},
    public:{modules:{chat:false,calls:false,files:false,pst:false}},
    carbonioUrl:'',carbonioAddress:'',avatarTemplate:'',
    realtime:{port:8773,origin:'http://127.0.0.1:8772',url:'ws://127.0.0.1:8773/chat'},
    livekit:{url:'',apiKey:'',apiSecret:''},
    mysql:{host:'',port:3307,database:'',user:'',password:'',caFile:''},
    udm:{url:'',username:'',password:'',caFile:'',position:'',allowedDomains:'ntl.com.br,neeo.com.br,ativaar.com.br'}
  },
  css: ['~/assets/ui.css', '~/assets/main.css', '~/assets/mail-refinements.css', '~/assets/mail-composer.css', '~/assets/mail-signatures.css', '~/assets/accessibility.css', '~/assets/mobile.css', '~/assets/mail-modern.css', '~/assets/ui-polish.css'],
  app: { head: { title: 'Correio | Beta', htmlAttrs: { lang: 'pt-BR' }, link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/ntl-hub-claro.svg?v=3', media: '(prefers-color-scheme: light)' },
    { rel: 'icon', type: 'image/svg+xml', href: '/ntl-hub-escuro.svg?v=3', media: '(prefers-color-scheme: dark)' },
  ] } },
  routeRules: { '/api/**': { headers: { 'Cache-Control': 'no-store' } } },
})
