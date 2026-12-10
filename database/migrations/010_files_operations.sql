ALTER TABLE hub_file_audit MODIFY COLUMN action VARCHAR(32) NOT NULL;
CREATE TABLE IF NOT EXISTS hub_file_operations (
  id CHAR(36) NOT NULL,
  actor VARCHAR(254) NOT NULL,
  intent CHAR(64) NOT NULL,
  state ENUM('pending','done','uncertain') NOT NULL,
  result JSON NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
