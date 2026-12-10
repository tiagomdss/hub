export const CHAT_UNREAD_SQL=`SELECT r.id,r.kind,CASE WHEN r.kind='direct' THEN (SELECT display_name FROM hub_chat_members WHERE room_id=r.id AND user_id<>? LIMIT 1) ELSE r.title END AS title,r.updated_at AS updated,COUNT(m.id) AS unread
FROM hub_chat_members p JOIN hub_chat_rooms r ON r.id=p.room_id LEFT JOIN hub_chat_reads rd ON rd.room_id=p.room_id AND rd.user_id=p.user_id
JOIN hub_chat_messages m ON m.room_id=p.room_id AND m.sender_id<>p.user_id AND (rd.last_read_id IS NULL OR (m.created_at,m.id)>(rd.last_read_at,rd.last_read_id))
WHERE p.user_id=? GROUP BY r.id,r.kind,r.title,r.updated_at ORDER BY r.updated_at DESC,r.id`
export const CHAT_READ_ADVANCES_SQL=`SELECT m.id,(rd.last_read_id IS NULL OR (m.created_at,m.id)>(rd.last_read_at,rd.last_read_id)) AS advances
FROM hub_chat_messages m LEFT JOIN hub_chat_reads rd ON rd.room_id=m.room_id AND rd.user_id=? WHERE m.room_id=? AND m.id=?`
export const CHAT_MARK_READ_SQL=`INSERT INTO hub_chat_reads (room_id,user_id,last_read_at,last_read_id)
SELECT room_id,?,created_at,id FROM hub_chat_messages WHERE room_id=? AND id=?
ON DUPLICATE KEY UPDATE last_read_id=IF((last_read_at,last_read_id)<(VALUES(last_read_at),VALUES(last_read_id)),VALUES(last_read_id),last_read_id),last_read_at=GREATEST(last_read_at,VALUES(last_read_at))`
