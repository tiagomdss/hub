import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=(path:string)=>readFileSync(new URL('../'+path,import.meta.url),'utf8')

test('notebook retains independently collapsible folders at both supported widths',()=>{
  const app=read('app/app.vue'),css=read('app/assets/mail-modern.css')
  const notebook=css.split('@media(min-width:761px) and (max-width:1360px){')[1]?.split('@media(min-width:761px) and (max-width:1000px){')[0]
  assert.ok(notebook,'Three panes for common notebooks')
  assert.match(notebook,/grid-template-columns:var\(--hub-folders\) clamp\(230px,26%,315px\) minmax\(0,1fr\)/)
  assert.match(notebook,/notebook-folders-collapsed:not\(\.mail-dragging\)>\.folders\{display:none/)
  assert.match(notebook,/message-quick-actions\{position:static/)
  assert.match(notebook,/\.notebook-row-action\{display:block/)
  assert.match(read('app/components/MailRowActions.vue'),/UDropdownMenu :items="notebookActions"/)
  assert.match(notebook,/mail\.mail-dragging\{--hub-folders:190px/)
  assert.match(css,/\.mail\.reading:not\(\.mail-windowed\)>\.messages\{display:none/)
  assert.match(app,/const compactMail=useMediaQuery\('\(max-width: 760px\)'\)/)
  assert.match(app,/notebook-folders-show/)
  assert.match(app,/notebook-folders-hide/)
  assert.match(app,/'mail-windowed':mailPreferences.windowedMail/)
})
