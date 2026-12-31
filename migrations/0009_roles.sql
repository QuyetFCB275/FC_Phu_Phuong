-- Mỗi tài khoản có một hoặc nhiều vai trò, mỗi vai trò có nhiều quyền (JSON mảng, xem public/js/lib/permissions.js).
-- Vai trò 'guest' áp dụng cho mọi người mở web. Vai trò 'admin' luôn có mọi quyền nên không cần liệt kê.
-- Tài khoản chưa có vai trò nào là đang chờ duyệt.
CREATE TABLE roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  permissions TEXT NOT NULL
);
INSERT INTO roles (id, name, permissions) VALUES
  ('guest', 'Khách', '["players.view","lineup.view","matches.view","stats.view"]'),
  ('member', 'Thành viên', '["players.view","lineup.view","matches.view","stats.view","fund.view","alumni.view"]'),
  ('treasurer', 'Thủ quỹ', '["fund.view","fund.edit","fund.delete"]'),
  ('captain', 'Đội trưởng', '["lineup.view","lineup.edit","matches.view","matches.edit","matches.delete"]'),
  ('photographer', 'Phụ trách ảnh', '["alumni.view","alumni.edit","alumni.delete"]'),
  ('admin', 'Quản lý', '[]');

CREATE TABLE user_roles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES roles(id),
  PRIMARY KEY (user_id, role_id)
);
INSERT INTO user_roles SELECT id, role FROM users WHERE role IN ('member', 'admin');
INSERT INTO user_roles
  SELECT u.id, CASE a.value WHEN 'fund' THEN 'treasurer' WHEN 'team' THEN 'captain' ELSE 'photographer' END
  FROM users u, json_each(u.areas) a WHERE u.role = 'member';

ALTER TABLE users DROP COLUMN areas;
ALTER TABLE users DROP COLUMN role;
