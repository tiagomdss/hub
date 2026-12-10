import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,rm,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {privateArchive,replacePreservingSecurity} from '../server/utils/windows-file-security.ts'
test('Windows replacement preserves the old bytes and refuses a stale version',{skip:process.platform!=='win32'},async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-acl-')),target=join(root,'original.txt'),archive=join(root,'private'),stage=join(archive,'replacement'),backup=join(archive,'backup')
  try{
    await mkdir(archive);await privateArchive(root,archive);await writeFile(target,'original');await writeFile(stage,'new')
    const acl=async()=>(await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command',"$env:PSModulePath=Join-Path $PSHOME 'Modules'; (Get-Acl -LiteralPath $env:BETA_ACL_TEST).GetSecurityDescriptorSddlForm([System.Security.AccessControl.AccessControlSections]::Access)"],{windowsHide:true,env:{...process.env,BETA_ACL_TEST:target}})).stdout.trim()
    const before=await acl()
    const hash=createHash('sha256').update('original').digest('hex')
    await replacePreservingSecurity(root,stage,target,backup,hash)
    assert.equal(await readFile(target,'utf8'),'new');assert.equal(await readFile(backup,'utf8'),'original')
    assert.equal(await acl(),before)
    await writeFile(stage,'stale');await assert.rejects(replacePreservingSecurity(root,stage,target,join(archive,'other'),hash),{code:'ESTALE'})
    assert.equal(await readFile(target,'utf8'),'new')
  }finally{await rm(root,{recursive:true,force:true})}
})
