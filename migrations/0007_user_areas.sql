-- Những việc một thành viên được giao phụ trách, dạng mảng JSON, ví dụ '["fund"]'. Xem src/lib/areas.js.
ALTER TABLE users ADD COLUMN areas TEXT NOT NULL DEFAULT '[]';
