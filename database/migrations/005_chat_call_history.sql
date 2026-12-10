CREATE TABLE IF NOT EXISTS hub_chat_calls (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 room_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 caller_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 caller_name VARCHAR(160) NOT NULL,
 title VARCHAR(160) NOT NULL,
 video BOOLEAN NOT NULL,
 started_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 accepted_at TIMESTAMP(3) NULL,
 ended_at TIMESTAMP(3) NULL,
 ring_until TIMESTAMP(3) NOT NULL,
 expires_at TIMESTAMP(3) NOT NULL,
 end_reason VARCHAR(24) NULL,
 FOREIGN KEY (room_id) REFERENCES hub_chat_rooms(id)
);
CREATE TABLE IF NOT EXISTS hub_chat_call_participants (
 call_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 display_name VARCHAR(160) NOT NULL,
 response VARCHAR(16) NOT NULL DEFAULT 'invited',
 responded_at TIMESTAMP(3) NULL,
 PRIMARY KEY(call_id,user_id),
 INDEX(user_id,call_id),
 FOREIGN KEY (call_id) REFERENCES hub_chat_calls(id)
);
INSERT IGNORE INTO hub_schema_migrations(version) VALUES(5);
