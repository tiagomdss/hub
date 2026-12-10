import {createError} from 'h3'
import {boundedFilesBody} from '../../utils/files-mutations'
import {fileRelativePath,officeFile} from '../../../shared/files'
import {openSmbOffice} from '../../utils/files-office-smb'
export default defineEventHandler(async event=>{
  let path:string
  try{const body=JSON.parse((await boundedFilesBody(event,4096)).toString());path=fileRelativePath(body.path);if(!officeFile(path))throw Error()}catch(error:any){if(error.statusCode)throw error;throw createError({statusCode:400,statusMessage:'Escolha um DOCX, XLSX ou PPTX.'})}
  try{return await openSmbOffice(event,path)}catch(error:any){if(error.statusCode)throw error;throw createError({statusCode:503,statusMessage:'Não foi possível abrir o documento do SMB. Nenhum arquivo foi alterado.'})}
})
