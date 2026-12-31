-- id là mã tài khoản Google (sub), không đổi kể cả khi người dùng đổi email.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'pending' CHECK (role IN ('pending', 'member', 'admin'))
);

-- Chỉ lưu mã băm của token, để lộ database cũng không dùng lại được phiên đăng nhập.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
