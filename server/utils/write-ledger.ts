export type WriteRecord = {state:'pending'|'done'|'unknown';result?:{id:string;action:string;originalParent?:string}}

// Keep every request ID for the complete one-hour session: never evict a send
// merely to make room for autosaves. Bound memory without the pilot's 100-write cap.
export const SESSION_WRITE_LIMIT = 10_000
export class WriteLedger extends Map<string,WriteRecord> {
  override set(key:string,value:WriteRecord):this {
    if(value.state==='pending'&&this.has(key)){
      throw Object.assign(new Error('Operacao ja iniciada. Confira o resultado antes de repetir.'),{statusCode:409})
    }
    if(!this.has(key)&&this.size>=SESSION_WRITE_LIMIT){
      throw Object.assign(new Error('Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'),{statusCode:429})
    }
    return super.set(key,value)
  }
}
