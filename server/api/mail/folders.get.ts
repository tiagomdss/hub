import { soap, session } from '../../utils/carbonio'
import { folders } from '../../utils/mail-model'
export default defineEventHandler(async event => {
  const user = session(event)
  const response = await soap(event, 'GetFolderRequest', { folder: { l: '1' } }, user.token)
  return folders(response).map(folder=>{
    const records=[...user.writes.values()].filter(record=>record.state==='done'&&record.result?.id===folder.id)
    const last=records.at(-1)?.result
    return {...folder,...(folder.ancestors.includes('3')&&last?.action==='trash'&&last.originalParent?{originalParent:last.originalParent}:{})}
  })
})
