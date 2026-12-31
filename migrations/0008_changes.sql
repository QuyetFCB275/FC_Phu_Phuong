-- Lịch sử thay đổi. before và after là JSON chụp lại mục trước và sau khi lưu, NULL nghĩa là không tồn tại.
-- Không dùng khoá ngoại và chép sẵn tên người làm, để vẫn đọc được sau khi xoá mục hoặc xoá tài khoản.
CREATE TABLE changes (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  who TEXT NOT NULL,
  email TEXT NOT NULL,
  what TEXT NOT NULL,
  item_id TEXT,
  before TEXT,
  after TEXT
);
