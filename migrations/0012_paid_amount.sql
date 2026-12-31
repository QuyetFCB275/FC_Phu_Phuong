-- Số tiền từng người thực đóng. Trước đây ai đã đóng cũng tính bằng mức của đợt thu.
-- paid luôn bằng 1 khi paid_amount lớn hơn 0.
ALTER TABLE due_players ADD COLUMN paid_amount INTEGER NOT NULL DEFAULT 0;
UPDATE due_players SET paid_amount = (SELECT amount FROM dues WHERE id = due_id) WHERE paid = 1;
