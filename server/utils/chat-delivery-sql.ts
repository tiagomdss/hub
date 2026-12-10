import {CHAT_READ_ADVANCES_SQL,CHAT_MARK_READ_SQL} from './chat-unread-sql.ts'
export const deliverySql=(sql:string)=>sql.replaceAll('hub_chat_reads','hub_chat_deliveries').replaceAll('last_read_','last_delivered_')
export const CHAT_DELIVERY_ADVANCES_SQL=deliverySql(CHAT_READ_ADVANCES_SQL)
export const CHAT_MARK_DELIVERED_SQL=deliverySql(CHAT_MARK_READ_SQL)
export const CHAT_PENDING_DELIVERIES_SQL=`SELECT m.room_id AS room,m.id,m.sender_id AS sender,m.body,m.created_at AS created
FROM hub_chat_members p JOIN hub_chat_messages m ON m.room_id=p.room_id
LEFT JOIN hub_chat_deliveries d ON d.room_id=p.room_id AND d.user_id=p.user_id
WHERE p.user_id=? AND m.sender_id<>p.user_id AND (d.last_delivered_id IS NULL OR (m.created_at,m.id)>(d.last_delivered_at,d.last_delivered_id))
ORDER BY m.created_at,m.id LIMIT 200`
