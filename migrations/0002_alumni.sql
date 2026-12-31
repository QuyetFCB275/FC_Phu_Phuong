-- Mỗi sự kiện là một album. File ảnh nằm trong KV (PHOTOS) với khoá "<id>/full" và "<id>/thumb".
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

-- Không CASCADE: phải xoá ảnh trước, để không sót file trong KV.
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id)
);
