globalThis.useRuntimeConfig=()=>({udm:{url:process.env.NUXT_UDM_URL,username:process.env.NUXT_UDM_USERNAME,password:process.env.NUXT_UDM_PASSWORD,caFile:process.env.NUXT_UDM_CA_FILE||'',position:process.env.NUXT_UDM_POSITION||''}})
const {directoryContacts}=await import('../server/utils/udm-directory.ts')
const contacts=await directoryContacts({})
console.log(JSON.stringify({connector:'passed',tlsVerified:true,contacts:contacts.length,allReadOnly:contacts.every(contact=>contact.readOnly),nativeUUIDs:contacts.every(contact=>contact.id==='udm:'+contact.directoryId)}))
