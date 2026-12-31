-- Tài khoản đăng ký bằng số điện thoại và mật khẩu. Tài khoản Google thì ba cột này là NULL.
-- email của tài khoản loại này lưu nhãn "số …678" (ba số cuối), để nhật ký và lịch sử không lộ cả số.
-- password_hash là SHA-256 của khoá mà máy người dùng gửi lên, xem public/js/lib/phone.js.
ALTER TABLE users ADD COLUMN phone TEXT;
ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN password_at INTEGER;
CREATE UNIQUE INDEX users_phone ON users (phone);
