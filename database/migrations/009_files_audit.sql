CREATE TABLE IF NOT EXISTS hub_file_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor VARCHAR(254) NOT NULL,
  action ENUM('list','download_requested') NOT NULL,
  path VARCHAR(1024) NOT NULL,
  result ENUM('allowed','denied','failed') NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY idx_file_audit_actor (actor, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
