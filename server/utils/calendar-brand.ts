import type {H3Event} from 'h3'
import {uploadFiles} from './mail-upload'
import {calendarBrandAssets} from './calendar-brand-assets'
export async function calendarBrandParts(event:H3Event,token:string){
  const parts:Record<string,unknown>[]=[]
  for(const asset of calendarBrandAssets){
    const aid=await uploadFiles(event,[{name:asset.name,data:Buffer.from(asset.base64,'base64')}],token)
    parts.push({ct:'image/png',ci:asset.cid,attach:{aid}})
  }
  return parts
}
