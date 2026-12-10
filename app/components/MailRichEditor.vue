<script setup lang="ts">
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { Node } from '@tiptap/core'
import {createSignatureWriter} from '../utils/mail-signature-writer'
import { MailSpan, MailStyles, MailStyledText, MailStyledBlock } from '../utils/mail-editor-formatting'
import Image from '@tiptap/extension-image'
import {TableKit} from '@tiptap/extension-table'
import { MailTable, MailTableCell, MailTableHeader } from '../utils/mail-layout-table'
import { mailEditorOutput } from '../utils/mail-editor-output'
import { signatureInputHtml } from '../utils/mail-signature-input'
import {publicImageUrl} from '~~/shared/mail-image-url'
const props=defineProps<{initialText:string;initialHtml?:string;quote:string;disabled:boolean;signatureMode?:boolean;allowLocalImages?:boolean}>()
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
function publish(){if(editor.value)emit('change',{text:editor.value.getText({blockSeparator:'\n'}),html:mailEditorOutput(editor.value.getHTML())})}
onMounted(()=>{
  const body=props.quote&&props.initialText.endsWith(props.quote)?props.initialText.slice(0,-props.quote.length):props.initialText
  editor.value=new Editor({
    extensions:[StarterKit.configure({link:{openOnClick:false,autolink:false,protocols:['http','https','mailto','tel']},heading:{levels:[1,2,3]}}),Signature,MailImage,TableKit.configure({table:false,tableCell:false,tableHeader:false}),MailTable,MailTableCell,MailTableHeader,MailStyles,MailSpan,MailStyledText,MailStyledBlock],
    content:props.signatureMode ? props.initialHtml || paragraphs(body) : props.initialHtml?`${props.initialHtml}<div data-ntl-signature></div>`:`${paragraphs(body)}<div data-ntl-signature></div>${props.quote?`<blockquote>${paragraphs(props.quote)}</blockquote>`:''}`,
    editable:!props.disabled,editorProps:{transformPastedHTML:html=>props.signatureMode?signatureInputHtml(html):html,attributes:{role:'textbox','aria-label':'Texto formatado da mensagem','aria-multiline':'true',spellcheck:'true'}},
    onUpdate:()=>{publish();emit('edited')},
    onTransaction:()=>{triggerRef(editor)},
  });publish()
})
watch(()=>props.disabled,value=>editor.value?.setEditable(!value))
onBeforeUnmount(()=>editor.value?.destroy())
const writeSignature=createSignatureWriter()
function applySignature(next:string,html?:string){
  const instance=editor.value
  if(!instance)return false
  const content=html?paragraphs('-- ')+html:next?paragraphs('-- \n'+next):''
  return writeSignature(instance,content)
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
  <div class="rich-editor @container flex min-h-56 min-w-0 flex-1 flex-col overflow-auto">
    <div v-if="editor" class="rich-toolbar flex shrink-0 flex-wrap items-center gap-0 @min-[300px]:gap-1 border-b border-(--line) py-1 [&_button]:min-h-11! [&_button]:min-w-11! [&_button]:justify-center [&_button]:rounded-md! [&_button]:px-2! [&_button]:text-xs! [&_button[aria-pressed=true]]:bg-(--soft)! [&_button[aria-pressed=true]]:text-(--blue)!" role="toolbar" aria-label="Formatação da mensagem">
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-bold" aria-label="Negrito" aria-keyshortcuts="Control+B Meta+B" title="Negrito (Ctrl/Cmd+B)" :disabled="disabled" :aria-pressed="editor.isActive('bold')" @click="editor.chain().focus().toggleBold().run()" />
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-italic" aria-label="Itálico" aria-keyshortcuts="Control+I Meta+I" title="Itálico (Ctrl/Cmd+I)" :disabled="disabled" :aria-pressed="editor.isActive('italic')" @click="editor.chain().focus().toggleItalic().run()" />
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-underline" aria-label="Sublinhado" title="Sublinhado" :disabled="disabled" :aria-pressed="editor.isActive('underline')" @click="editor.chain().focus().toggleUnderline().run()" />
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-list" aria-label="Lista com marcadores" title="Lista com marcadores" :disabled="disabled" :aria-pressed="editor.isActive('bulletList')" @click="editor.chain().focus().toggleBulletList().run()" />
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-link" aria-label="Inserir link" title="Inserir link" :disabled="disabled" :aria-expanded="linkOpen" @click="linkOpen=!linkOpen;imageOpen=false;linkUrl=editor.getAttributes('link').href||''" />
      <UDropdownMenu :disabled="disabled" :content="{ align:'end' }" :ui="{ content:'z-[200] w-52', item:'min-h-11' }" :items="[
        [
          {label:'Lista numerada',icon:'i-lucide-list-ordered',onSelect:()=>editor?.chain().focus().toggleOrderedList().run()},
          {label:'Remover link',icon:'i-lucide-unlink',disabled:!editor.isActive('link'),onSelect:()=>editor?.chain().focus().extendMarkRange('link').unsetLink().run()},
          {label:'Inserir imagem',icon:'i-lucide-image',onSelect:()=>{imageOpen=true;linkOpen=false}},
          {label:'Inserir tabela',icon:'i-lucide-table',onSelect:()=>editor?.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()},
          ...(editor.isActive('table') ? [
            {label:'Adicionar linha',icon:'i-lucide-rows-3',onSelect:()=>editor?.chain().focus().addRowAfter().run()},
            {label:'Adicionar coluna',icon:'i-lucide-columns-3',onSelect:()=>editor?.chain().focus().addColumnAfter().run()},
            {label:'Remover tabela',icon:'i-lucide-table-2',onSelect:()=>editor?.chain().focus().deleteTable().run()},
          ] : []),
        ],[
          {label:'Desfazer',icon:'i-lucide-undo-2',disabled:!editor.can().undo(),onSelect:()=>editor?.chain().focus().undo().run()},
          {label:'Refazer',icon:'i-lucide-redo-2',disabled:!editor.can().redo(),onSelect:()=>editor?.chain().focus().redo().run()},
        ],
      ]">
        <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-ellipsis" :disabled="disabled" aria-label="Mais" title="Mais opções de formatação"><span class="hidden @min-[320px]:inline">Mais</span></UButton>
      </UDropdownMenu>
    </div>
    <div v-if="linkOpen" class="rich-link flex flex-wrap gap-2 bg-(--bg) p-2.5 [&>div]:min-w-[120px] [&>div]:flex-1 [&_input]:min-h-11! [&_input]:w-full [&_input]:text-base! sm:[&_input]:text-sm! [&_button]:min-h-11 [&_button]:text-xs [&_p]:m-0 [&_p]:w-full [&_p]:text-xs [&_p]:text-error"><UInput v-model="linkUrl" type="url" aria-label="Endereco do link" placeholder="https://" @keydown.enter.prevent="applyLink" /><UButton color="neutral" variant="ghost" type="button" @click="applyLink">Aplicar link</UButton><p v-if="linkError" role="alert">{{linkError}}</p></div><div v-if="imageOpen" class="rich-link flex flex-wrap gap-2 bg-(--bg) p-2.5 [&>div]:min-w-[120px] [&>div]:flex-1 [&_input]:min-h-11! [&_input]:w-full [&_input]:text-base! sm:[&_input]:text-sm! [&_button]:min-h-11 [&_button]:text-xs [&_p]:m-0 [&_p]:w-full [&_p]:text-xs [&_p]:text-error"><UInput v-model="imageUrl" type="url" aria-label="URL da imagem" placeholder="https://..." @keydown.enter.prevent="insertImageUrl" /><UButton color="neutral" variant="ghost" type="button" @click="insertImageUrl">Inserir URL</UButton><UButton color="neutral" variant="ghost" v-if="allowLocalImages!==false" type="button" @click="imageFile?.inputRef?.click()">Do computador</UButton><UInput ref="imageFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden @change="insertImageFile" /><UButton type="button" color="neutral" variant="ghost" aria-label="Fechar inserção de imagem" icon="i-lucide-x" @click="imageOpen=false" /><p v-if="imageError" role="alert">{{imageError}}</p><small>Imagens locais só são enviadas ao salvar ou enviar a mensagem. Máximo de 5 imagens / 2 MB no total.</small></div><EditorContent :editor="editor" class="rich-content min-h-20 flex-1 overflow-auto py-[13px]" /></div>
</template>
