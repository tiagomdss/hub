CREATE TABLE IF NOT EXISTS hub_chat_reads (
  room_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  last_read_at TIMESTAMP(3) NOT NULL,
  last_read_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (room_id,user_id),
  FOREIGN KEY (room_id,user_id) REFERENCES hub_chat_members(room_id,user_id)
);
INSERT IGNORE INTO hub_schema_migrations (version) VALUES (3);
