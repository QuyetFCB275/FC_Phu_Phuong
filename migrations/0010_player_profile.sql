-- Hồ sơ cầu thủ: mô tả và ảnh đại diện. avatar là mã của file ảnh trong KV, NULL là chưa có ảnh.
ALTER TABLE players ADD COLUMN bio TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN avatar TEXT;
