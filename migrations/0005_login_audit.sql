-- Nhật ký đăng nhập. Chép sẵn tên và email để vẫn đọc được sau khi xoá tài khoản.
CREATE TABLE logins (
  at INTEGER NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('google', 'password')),
  ok INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  ip TEXT NOT NULL,
  user_agent TEXT NOT NULL
);

ALTER TABLE users ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0;
