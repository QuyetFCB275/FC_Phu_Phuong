// Phần dùng chung của tài khoản đăng ký bằng số điện thoại.
import { normalizePhone } from '../../public/js/lib/phone.js';
import { hashToken, now } from './crypto.js';
import { record } from './history.js';
import { HttpError } from './http.js';

export function readPhoneNumber(value) {
  const phone = normalizePhone(value);
  if (!phone) throw new HttpError(400, 'Số điện thoại phải là số di động Việt Nam gồm 10 chữ số');
  return phone;
}

// key đã được băm chậm trên máy người dùng nên băm thêm một lần là đủ. Độ dài mật khẩu chỉ kiểm tra được ở giao diện.
export async function readPasswordHash(key) {
  if (typeof key !== 'string' || !/^[0-9a-f]{64}$/.test(key)) throw new HttpError(400, 'Mật khẩu gửi lên không hợp lệ. Tải lại trang rồi thử lại.');
  return hashToken(key);
}

export const phoneLabel = (phone) => `số …${phone.slice(-3)}`;

// Tên của tài khoản trong lịch sử thay đổi.
export const ACCOUNT_NAME = "CASE WHEN phone IS NULL THEN email ELSE name || ', ' || email END";

// Đổi mật khẩu và đăng xuất mọi phiên của người đó, trừ phiên có mã băm keepSession. Lịch sử chỉ ghi thời điểm đổi.
export const changePassword = (ctx, id, hash, keepSession = '') => ctx.db.batch(record(ctx, {
  what: 'mật khẩu', id,
  snapshot: `SELECT json_object('Tài khoản', ${ACCOUNT_NAME},
    'Mật khẩu', 'đặt lúc ' || strftime('%H:%M:%S %d/%m/%Y', password_at, 'unixepoch', '+7 hours')) FROM users WHERE id = ?1`,
}, [
  ctx.db.prepare('UPDATE users SET password_hash = ?, password_at = ? WHERE id = ?').bind(hash, now(), id),
  ctx.db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').bind(id, keepSession),
]));
