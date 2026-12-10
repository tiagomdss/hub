import test from 'node:test'
import assert from 'node:assert/strict'
import {attachments,visibleAttachments} from '../server/utils/mail-model.ts'
test('reader hides embedded images but preserves explicit image attachments and calendars',()=>{
  const message={mp:[{ct:'image/png',part:'1',filename:'logo.png',cd:'inline'},{ct:'image/jpeg',part:'2',filename:'signature.jpg',ci:'sig@example'},{ct:'image/png',part:'3',filename:'photo.png',cd:'attachment'},{ct:'text/calendar',part:'4',filename:'meeting.ics',cd:'inline'},{ct:'application/pdf',part:'5',filename:'file.pdf',cd:'attachment'}]}
  assert.deepEqual(visibleAttachments(message).map(file=>file.part),['3','4','5'])
  assert.equal(attachments(message).length,5)
})
