import {mkdir,readFile,writeFile,chmod} from 'node:fs/promises'
import {resolve} from 'node:path'
import {randomBytes} from 'node:crypto'
const root=resolve('.data/office-local')
await mkdir(resolve(root,'documents'),{recursive:true})
await mkdir(resolve(root,'catalog'),{recursive:true})
const path=resolve(root,'compose.env')
try{let value=await readFile(path,'utf8');if(!/^BRIDGE_API_KEY=/m.test(value)){value+='BRIDGE_API_KEY='+randomBytes(48).toString('hex')+'\n';await writeFile(path,value,{mode:0o600})}console.log('Configuração local existente preservada.')}
catch(error){if(error.code!=='ENOENT')throw error;await writeFile(path,'ONLYOFFICE_JWT_SECRET='+randomBytes(48).toString('hex')+'\nBRIDGE_API_KEY='+randomBytes(48).toString('hex')+'\n',{flag:'wx',mode:0o600});await chmod(path,0o600);console.log('Segredo local criado sem exibir seu valor.')}
console.log('Projeto: beta-office-local. Portas usadas: somente 127.0.0.1:8781 e 8782. Nenhum serviço remoto é utilizado.')
