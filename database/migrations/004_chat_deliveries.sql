CREATE TABLE IF NOT EXISTS hub_chat_deliveries (
  room_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  last_delivered_at TIMESTAMP(3) NOT NULL,
  last_delivered_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (room_id,user_id),
  FOREIGN KEY (room_id,user_id) REFERENCES hub_chat_members(room_id,user_id)
);
INSERT IGNORE INTO hub_schema_migrations (version) VALUES (4);
