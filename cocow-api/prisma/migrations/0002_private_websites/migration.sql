ALTER TABLE websites ADD COLUMN owner_id VARCHAR(255),
  ALTER COLUMN category_id DROP NOT NULL,
  ADD CONSTRAINT website_scope CHECK ((owner_id IS NULL) <> (category_id IS NULL));
CREATE INDEX websites_owner_id_idx ON websites(owner_id);
ALTER TABLE local_users ADD COLUMN websites_initialized BOOLEAN NOT NULL DEFAULT false;
UPDATE local_users u SET websites_initialized = true
WHERE EXISTS (SELECT 1 FROM user_websites w WHERE w.user_id = u.sub);
