import {setHeader} from 'h3'
import {downloadStorage} from '../../utils/files-storage'
export default defineEventHandler(async event=>{
  const file=await downloadStorage(event)
  setHeader(event,'Content-Type','application/octet-stream')
  setHeader(event,'Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16)))
  setHeader(event,'Content-Length',file.bytes.length)
  setHeader(event,'Content-Security-Policy',"default-src 'none'; sandbox")
  return file.bytes
})
