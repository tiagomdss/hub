<script setup lang="ts">
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { Node } from '@tiptap/core'
import { MailSpan, MailStyles, MailStyledText, MailStyledBlock } from '../utils/mail-editor-formatting'
import Image from '@tiptap/extension-image'
import {TableKit} from '@tiptap/extension-table'
import {publicImageUrl} from '~~/shared/mail-image-url'
const props=defineProps<{initialText:string;initialHtml?:string;quote:string;disabled:boolean;allowLocalImages?:boolean}>()
const emit=defineEmits<{change:[value:{text:string;html:string} ];edited:[]}>()
const editor=shallowRef<Editor>(),linkOpen=ref(false),linkUrl=ref(''),linkError=ref('')
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const paragraphs=(s:string)=>s.split('\n').map(line=>`<p>${esc(line)||'<br>'}</p>`).join('')
const Signature=Node.create({name:'mailSignature',group:'block',content:'block*',parseHTML:()=>[{tag:'div[data-ntl-signature]'}],renderHTML:()=>['div',{'data-ntl-signature':'','class':'editor-signature'},0]})
const MailImage=Image.extend({
  addAttributes(){
    return {...this.parent?.(),originalSource:{default:null,parseHTML:element=>element.getAttribute('data-ntl-source'),renderHTML:attributes=>attributes.originalSource?{'data-ntl-source':attributes.originalSource}:{}}}
  },
}).configure({inline:true,allowBase64:true})
const imageOpen=ref(false),imageUrl=ref(''),imageError=ref(''),imageFile=ref<{inputRef?:HTMLInputElement}|null>(null)
function insertImageUrl(){if(props.disabled)return;imageError.value='';const url=publicImageUrl(imageUrl.value);if(!url){imageError.value='Use uma URL HTTPS pública para a imagem.';return}editor.value?.chain().focus().setImage({src:url}).run();imageOpen.value=false}
function insertImageFile(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>1000000){imageError.value='Use PNG, JPEG, WebP ou GIF de até 1 MB.';return}const reader=new FileReader();reader.onload=()=>{editor.value?.chain().focus().setImage({src:String(reader.result),alt:file.name}).run();imageOpen.value=false};reader.readAsDataURL(file);(event.target as HTMLInputElement).value=''}
function publish(){if(editor.value){const document=new DOMParser().parseFromString(editor.value.getHTML(),'text/html');document.querySelectorAll('img[data-ntl-source]').forEach(image=>{image.setAttribute('src',image.getAttribute('data-ntl-source')||'');image.removeAttribute('data-ntl-source')});emit('change',{text:editor.value.getText({blockSeparator:'\n'}),html:document.body.innerHTML})}}
onMounted(()=>{
  const body=props.quote&&props.initialText.endsWith(props.quote)?props.initialText.slice(0,-props.quote.length):props.initialText
  editor.value=new Editor({
    extensions:[StarterKit.configure({link:{openOnClick:false,autolink:false,protocols:['http','https','mailto','tel']},heading:{levels:[1,2,3]}}),Signature,MailImage,TableKit,MailStyles,MailSpan,MailStyledText,MailStyledBlock],
    content:props.initialHtml?`${props.initialHtml}<div data-ntl-signature></div>`:`${paragraphs(body)}<div data-ntl-signature></div>${props.quote?`<blockquote>${paragraphs(props.quote)}</blockquote>`:''}`,
    editable:!props.disabled,editorProps:{attributes:{role:'textbox','aria-label':'Texto formatado da mensagem','aria-multiline':'true',spellcheck:'true'}},
    onUpdate:()=>{publish();emit('edited')},
    onTransaction:()=>{triggerRef(editor)},
  });publish()
})
watch(()=>props.disabled,value=>editor.value?.setEditable(!value))
onBeforeUnmount(()=>editor.value?.destroy())
function applySignature(previous:string,next:string,html?:string){
  const instance=editor.value;if(!instance)return false
  let position=-1,size=0,current=''
  instance.state.doc.descendants((node,pos)=>{if(node.type.name==='mailSignature'){position=pos;size=node.nodeSize;current=node.textContent;return false}})
  if(position<0)return false
  if(previous&&current.replace(/\s/g,'')!==('-- '+previous).replace(/\s/g,''))return false
  instance.chain().insertContentAt({from:position,to:position+size},`<div data-ntl-signature>${html?paragraphs('-- ')+html:next?paragraphs('-- \n'+next):''}</div>`).run();publish();return true
}
function applyLink(){
  const value=linkUrl.value.trim();linkError.value=''
  if(!/^(https?:\/\/|mailto:)/i.test(value)){linkError.value='Use um endereco https://, http:// ou mailto:.';return}
  editor.value?.chain().focus().extendMarkRange('link').setLink({href:value}).run();linkOpen.value=false
}
function insertTemplate(text:string){if(props.disabled)return false;return editor.value?.chain().focus().insertContentAt(0,paragraphs(text)+'<p></p>').run()||false}
defineExpose({applySignature,insertTemplate})
</script>
<template>
  <div class="rich-editor flex min-h-[150px] flex-1 flex-col overflow-hidden"><div v-if="editor" class="rich-toolbar flex shrink-0 flex-wrap items-center gap-1 border-b border-(--line) py-[9px] [&_button]:min-h-11! [&_button]:min-w-11! [&_button]:rounded-md! [&_button]:border-0! [&_button]:bg-transparent! [&_button]:px-2! [&_button]:py-1.5! [&_button]:text-xs! [&_button[aria-pressed=true]]:bg-(--soft)! [&_button[aria-pressed=true]]:text-(--blue)! [&>span]:mx-[5px] [&>span]:h-[17px] [&>span]:w-px [&>span]:bg-(--line)" role="toolbar" aria-label="Formatacao da mensagem"><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-pressed="editor.isActive('bold')" @click="editor.chain().focus().toggleBold().run()" aria-label="Negrito"><b>B</b></UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-pressed="editor.isActive('italic')" @click="editor.chain().focus().toggleItalic().run()" aria-label="Italico"><i>I</i></UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-pressed="editor.isActive('underline')" @click="editor.chain().focus().toggleUnderline().run()" aria-label="Sublinhado"><u>U</u></UButton><span></span><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-pressed="editor.isActive('bulletList')" @click="editor.chain().focus().toggleBulletList().run()">Lista</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-pressed="editor.isActive('orderedList')" @click="editor.chain().focus().toggleOrderedList().run()">1. Lista</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-expanded="linkOpen" @click="linkOpen=!linkOpen;linkUrl=editor.getAttributes('link').href||''">Link</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" @click="editor.chain().focus().unsetLink().run()" aria-label="Remover link">Sem link</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" :aria-expanded="imageOpen" @click="imageOpen=!imageOpen">Imagem</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" @click="editor.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()">Tabela</UButton><template v-if="editor.isActive('table')"><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" @click="editor.chain().focus().addRowAfter().run()">+ Linha</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" @click="editor.chain().focus().addColumnAfter().run()">+ Coluna</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled" @click="editor.chain().focus().deleteTable().run()">Remover tabela</UButton></template><span></span><UButton color="neutral" variant="ghost" type="button" :disabled="disabled||!editor.can().undo()" @click="editor.chain().focus().undo().run()" aria-label="Desfazer">↶</UButton><UButton color="neutral" variant="ghost" type="button" :disabled="disabled||!editor.can().redo()" @click="editor.chain().focus().redo().run()" aria-label="Refazer">↷</UButton></div><div v-if="linkOpen" class="rich-link flex flex-wrap gap-2 bg-(--bg) p-2.5 [&>div]:min-w-[120px] [&>div]:flex-1 [&_input]:min-h-11! [&_input]:w-full [&_input]:text-base! sm:[&_input]:text-sm! [&_button]:min-h-11 [&_button]:text-xs [&_p]:m-0 [&_p]:w-full [&_p]:text-xs [&_p]:text-error"><UInput v-model="linkUrl" type="url" aria-label="Endereco do link" placeholder="https://" @keydown.enter.prevent="applyLink" /><UButton color="neutral" variant="ghost" type="button" @click="applyLink">Aplicar link</UButton><p v-if="linkError" role="alert">{{linkError}}</p></div><div v-if="imageOpen" class="rich-link flex flex-wrap gap-2 bg-(--bg) p-2.5 [&>div]:min-w-[120px] [&>div]:flex-1 [&_input]:min-h-11! [&_input]:w-full [&_input]:text-base! sm:[&_input]:text-sm! [&_button]:min-h-11 [&_button]:text-xs [&_p]:m-0 [&_p]:w-full [&_p]:text-xs [&_p]:text-error"><UInput v-model="imageUrl" type="url" aria-label="URL da imagem" placeholder="https://..." @keydown.enter.prevent="insertImageUrl" /><UButton color="neutral" variant="ghost" type="button" @click="insertImageUrl">Inserir URL</UButton><UButton color="neutral" variant="ghost" v-if="allowLocalImages!==false" type="button" @click="imageFile?.inputRef?.click()">Do computador</UButton><UInput ref="imageFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden @change="insertImageFile" /><p v-if="imageError" role="alert">{{imageError}}</p><small>Imagens locais só são enviadas ao salvar ou enviar a mensagem. Máximo de 5 imagens / 2 MB no total.</small></div><EditorContent :editor="editor" class="rich-content min-h-20 flex-1 overflow-auto py-[13px]" /><small class="rich-hint pt-1 pb-2 text-[9px] text-(--muted)">Formatacao HTML · Ctrl+B negrito · Ctrl+I italico</small></div>
</template>
