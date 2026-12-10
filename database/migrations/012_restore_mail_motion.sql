-- One-time restoration requested for the mail UI; hub accessibility settings are untouched.
CREATE TABLE IF NOT EXISTS hub_mail_motion_backup_012 LIKE hub_user_preferences;
START TRANSACTION;
INSERT IGNORE INTO hub_mail_motion_backup_012
SELECT * FROM hub_user_preferences
WHERE namespace='mail' AND JSON_EXTRACT(payload,'$.animations')=JSON_EXTRACT('false','$')
AND NOT EXISTS (SELECT 1 FROM hub_schema_migrations WHERE version=12);
UPDATE hub_user_preferences AS p
JOIN hub_mail_motion_backup_012 AS b ON b.user_key=p.user_key AND b.namespace=p.namespace AND b.version=p.version
SET p.payload=JSON_SET(p.payload,'$.animations',JSON_EXTRACT('true','$')),p.version=p.version+1
WHERE p.namespace='mail' AND NOT EXISTS (SELECT 1 FROM hub_schema_migrations WHERE version=12);
INSERT IGNORE INTO hub_schema_migrations (version) VALUES (12);
COMMIT;
