import {test} from 'node:test'
import assert from 'node:assert/strict'
import {directoryPhotoData} from '../server/utils/udm-directory.ts'
const id='12345678-abcd-abcd-abcd-123456789abc'
const object={uuid:id,objectType:'users/user',properties:{mailPrimaryAddress:'person@ntl.com.br',jpegPhoto:Buffer.from([255,216,255,0,0,0,0,0,0,0,0,0]).toString('base64')}}
const page=(objects:any[])=>({_embedded:{'udm:object':objects}})
test('UDM photo requires a unique active UUID and raster content',()=>{
  assert.equal(directoryPhotoData(page([object]),id).type,'image/jpeg')
  for(const objects of [[],[object,object],[{...object,uuid:'00000000-abcd-abcd-abcd-123456789abc'}],[{...object,properties:{...object.properties,disabled:true}}],[{...object,properties:{...object.properties,jpegPhoto:Buffer.from('<svg/>').toString('base64')}}]])assert.throws(()=>directoryPhotoData(page(objects),id))
})
