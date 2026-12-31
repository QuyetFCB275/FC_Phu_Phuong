CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  number INTEGER,
  position TEXT NOT NULL CHECK (position IN ('GK', 'DF', 'MF', 'FW')),
  phone TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1
);

-- Toạ độ trên sân theo phần trăm, gốc ở góc trên bên trái.
CREATE TABLE lineup (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  x REAL NOT NULL,
  y REAL NOT NULL
);

CREATE TABLE matches (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  opponent TEXT NOT NULL,
  goals_for INTEGER NOT NULL,
  goals_against INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

-- Có dòng ở đây nghĩa là cầu thủ có ra sân trận đó.
CREATE TABLE match_stats (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id),
  goals INTEGER NOT NULL DEFAULT 0,
  assists INTEGER NOT NULL DEFAULT 0,
  yellow INTEGER NOT NULL DEFAULT 0,
  red INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, player_id)
);

-- Đợt thu quỹ: mỗi người trong due_players phải đóng dues.amount.
CREATE TABLE dues (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL
);

CREATE TABLE due_players (
  due_id TEXT NOT NULL REFERENCES dues(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id),
  paid INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (due_id, player_id)
);

-- Khoản chi và khoản thu khác (tài trợ, thưởng...).
CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('in', 'out')),
  amount INTEGER NOT NULL,
  description TEXT NOT NULL
);
