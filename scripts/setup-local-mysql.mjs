import {mkdir,readFile,writeFile,unlink,access} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import mysql from 'mysql2/promise'
const root=join(process.env.LOCALAPPDATA,'HubNTL','mysql'),project=resolve(import.meta.dirname,'..')
const base=join(process.env.ProgramFiles,'MySQL','MySQL Server 8.4'),server=join(base,'bin','mysqld.exe')
await access(server);await mkdir(root,{recursive:true})
const data=join(root,'data'),config=join(root,'my.ini'),marker=join(root,'credentials.json')
try{await access(marker);throw new Error('Instância já configurada; não reinicialize o diretório de dados.')}catch(e){if(e.code!=='ENOENT')throw e}
const rootPassword=randomBytes(32).toString('hex'),password=randomBytes(32).toString('hex')
await writeFile(marker,JSON.stringify({host:'127.0.0.1',port:3307,database:'hub_ntl',user:'hub_app',password,rootPassword},null,2),{flag:'wx'})
const path=value=>value.replaceAll('\\','/')
await writeFile(config,`[mysqld]\nbasedir="${path(base)}"\ndatadir="${path(data)}"\nport=3307\nbind-address=127.0.0.1\nmysqlx=0\nlocal-infile=0\nsecure-file-priv=NULL\ncharacter-set-server=utf8mb4\ncollation-server=utf8mb4_0900_ai_ci\nlog-error="${path(join(root,'mysql-error.log'))}"\n`)
const initialized=spawnSync(server,[`--defaults-file=${config}`,'--initialize-insecure'],{windowsHide:true,encoding:'utf8'})
if(initialized.status!==0)throw new Error('Falha ao inicializar MySQL; consulte o log local protegido.')
const init=join(root,'bootstrap.sql')
await writeFile(init,`ALTER USER 'root'@'localhost' IDENTIFIED BY '${rootPassword}';\nCREATE DATABASE IF NOT EXISTS hub_ntl CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;\nCREATE USER 'hub_app'@'127.0.0.1' IDENTIFIED BY '${password}';\nGRANT SELECT,INSERT,UPDATE,DELETE ON hub_ntl.* TO 'hub_app'@'127.0.0.1';\n`,{flag:'wx'})
const quote=value=>"'"+value.replaceAll("'","''")+"'"
const launch=spawnSync('powershell.exe',['-NoProfile','-Command',`Start-Process -FilePath ${quote(server)} -ArgumentList @(${quote('--defaults-file='+config)},${quote('--init-file='+init)}) -WindowStyle Hidden`],{windowsHide:true,encoding:'utf8'})
if(launch.status!==0)throw new Error('Não foi possível iniciar o servidor local')
let admin
for(let attempt=0;attempt<45;attempt++){try{admin=await mysql.createConnection({host:'127.0.0.1',port:3307,user:'root',password:rootPassword});break}catch{await new Promise(done=>setTimeout(done,1000))}}
if(!admin)throw new Error('MySQL não ficou disponível; preserve os arquivos e verifique o log.')
await unlink(init)
await admin.query('USE hub_ntl')
const migration=await readFile(join(project,'database','migrations','001_preferences.sql'),'utf8')
for(const sql of migration.split(';').map(value=>value.trim()).filter(Boolean))await admin.query(sql)
await admin.end()
const envPath=join(project,'.env'),env=await readFile(envPath,'utf8')
if(/^NUXT_MYSQL_/m.test(env))throw new Error('Configuração MySQL existente: mescle manualmente, sem sobrescrever.')
await writeFile(envPath,env+`\n# Local Hub MySQL; never expose to the browser.\nNUXT_MYSQL_HOST=127.0.0.1\nNUXT_MYSQL_PORT=3307\nNUXT_MYSQL_DATABASE=hub_ntl\nNUXT_MYSQL_USER=hub_app\nNUXT_MYSQL_PASSWORD=${password}\n`)
await writeFile(join(root,'root.cnf'),`[client]\nhost=127.0.0.1\nport=3307\nuser=root\npassword=${rootPassword}\n`)
await writeFile(join(root,'start.ps1'),`$ErrorActionPreference='Stop'\n$client=New-Object System.Net.Sockets.TcpClient\ntry{$client.Connect('127.0.0.1',3307);exit} catch{} finally{$client.Dispose()}\nStart-Process -FilePath ${quote(server)} -ArgumentList @(${quote('--defaults-file='+config)}) -WindowStyle Hidden\n`)
console.log('MySQL local configurado em 127.0.0.1:3307; banco hub_ntl; credenciais não exibidas.')
