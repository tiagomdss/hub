import type {Editor} from '@tiptap/core'
import type {Node as DocumentNode} from '@tiptap/pm/model'

/** Track only this editor's generated block, never quoted or user-edited content. */
export function createSignatureWriter(){
  let applied:DocumentNode|null=null
  return (editor:Editor, content:string):boolean=>{
    let position=-1
    editor.state.doc.forEach((node,pos)=>{if(position<0&&node.type.name==='mailSignature')position=pos})
    const current=position>=0?editor.state.doc.nodeAt(position):null
    if(!current||(applied?!current.eq(applied):current.content.size>0))return false
    const ok=editor.chain().insertContentAt({from:position,to:position+current.nodeSize},
      `<div data-ntl-signature>${content}</div>`,{updateSelection:false}).run()
    if(ok)applied=editor.state.doc.nodeAt(position)
    return ok
  }
}
