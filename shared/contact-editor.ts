import {isCorporateContact} from './contact-policy.ts'
export type ContactFields={name:string;email:string;phone:string;company:string}
export function contactIsReadOnly(contact:({email:string;readOnly?:boolean})|null|undefined,group?:'email'|'id'){
  return !!contact&&(group==='id'||!!contact.readOnly||isCorporateContact(contact.email))
}
export function contactEditorDirty(original:ContactFields|null,current:ContactFields,editing:boolean,readOnly:boolean){
  if(!editing||readOnly)return false
  return (['name','email','phone','company'] as const).some(key=>current[key]!==(original?.[key]||''))
}
