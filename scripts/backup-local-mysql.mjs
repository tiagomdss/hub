import {mkdir,stat} from 'node:fs/promises'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
const root=join(process.env.LOCALAPPDATA,'HubNTL','mysql'),backups=join(root,'backups')
await mkdir(backups,{recursive:true})
const file=join(backups,'hub_ntl-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sql')
const exe=join(process.env.ProgramFiles,'MySQL','MySQL Server 8.4','bin','mysqldump.exe')
const result=spawnSync(exe,[`--defaults-extra-file=${join(root,'root.cnf')}`,'--single-transaction','--no-tablespaces','--set-gtid-purged=OFF','--databases','hub_ntl',`--result-file=${file}`],{windowsHide:true,encoding:'utf8'})
if(result.status!==0)throw new Error('Backup não confirmado. Verifique o MySQL local; não use um arquivo incompleto.')
if((await stat(file)).size===0)throw new Error('Backup vazio')
console.log('Backup criado na pasta privada HubNTL/mysql/backups. Conteúdo e credenciais não exibidos.')
