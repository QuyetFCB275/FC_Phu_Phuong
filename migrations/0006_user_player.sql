-- Tài khoản này là cầu thủ nào. Mỗi cầu thủ chỉ gắn với một tài khoản.
ALTER TABLE users ADD COLUMN player_id TEXT REFERENCES players(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX users_player ON users(player_id);
