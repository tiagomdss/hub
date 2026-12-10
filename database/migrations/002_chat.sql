CREATE TABLE IF NOT EXISTS hub_chat_rooms (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  kind ENUM('direct','group') NOT NULL,
  title VARCHAR(100) NOT NULL,
  owner_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  direct_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS hub_chat_members (
  room_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  display_name VARCHAR(300) NOT NULL,
  PRIMARY KEY (room_id,user_id),
  INDEX chat_user_rooms (user_id,room_id),
  FOREIGN KEY (room_id) REFERENCES hub_chat_rooms(id)
);
CREATE TABLE IF NOT EXISTS hub_chat_messages (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  room_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  sender_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX chat_history (room_id,created_at,id),
  FOREIGN KEY (room_id,sender_id) REFERENCES hub_chat_members(room_id,user_id)
);
INSERT IGNORE INTO hub_schema_migrations (version) VALUES (2);
