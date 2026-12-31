-- Cho phép position = '' (chưa rõ vị trí). SQLite không sửa được CHECK nên phải tạo lại bảng.
-- DROP TABLE players xoá dây chuyền bảng lineup, nên cất cả hai bảng rồi chép lại.
PRAGMA defer_foreign_keys = ON;

CREATE TABLE players_backup AS SELECT * FROM players;
CREATE TABLE lineup_backup AS SELECT * FROM lineup;
DROP TABLE players;

CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  number INTEGER,
  position TEXT NOT NULL CHECK (position IN ('', 'GK', 'DF', 'MF', 'FW')),
  phone TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1
);

INSERT INTO players SELECT id, name, number, position, phone, active FROM players_backup;
INSERT INTO lineup SELECT player_id, x, y FROM lineup_backup;
DROP TABLE players_backup;
DROP TABLE lineup_backup;
