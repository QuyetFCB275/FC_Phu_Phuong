// Tài khoản bằng số điện thoại. Server cũng dùng normalizePhone nên file này không được đụng tới giao diện.

// Đưa về dạng 0912345678; trả về '' nếu không phải số di động Việt Nam.
export function normalizePhone(value) {
  const phone = String(value ?? '').replace(/[\s.()-]/g, '').replace(/^(\+?84)(?=\d{9}$)/, '0');
  return /^0[35789]\d{8}$/.test(phone) ? phone : '';
}

// Khoá gửi lên server thay cho mật khẩu. Băm chậm ngay trên máy người dùng, vì gói miễn phí của Cloudflare
// không đủ thời gian xử lý để server tự băm. Đổi công thức này thì mọi mật khẩu đã đặt đều hỏng.
export async function passwordKey(phone, password) {
  const bytes = (s) => new TextEncoder().encode(s);
  const secret = await crypto.subtle.importKey('raw', bytes(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(`fc-phu-phuong:${phone}`), iterations: 600_000 }, secret, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
