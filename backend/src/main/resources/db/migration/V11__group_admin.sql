ALTER TABLE chat_groups ADD COLUMN admin_id BIGINT REFERENCES users(id);
UPDATE chat_groups g SET admin_id = (SELECT min(user_id) FROM group_members m WHERE m.group_id = g.id);