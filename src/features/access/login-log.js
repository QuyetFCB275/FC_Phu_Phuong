// Nhật ký đăng nhập. Việc ghi được gọi từ sign-in.js.
import { now } from '../../lib/crypto.js';
import { clientIp } from '../../lib/http.js';

const AUDIT_SECONDS = 90 * 24 * 3600;

// Các câu lệnh ghi một dòng nhật ký và dọn những dòng quá 90 ngày.
export function auditLogin(request, env, { method, ok, name = '', email = '' }) {
  return [
    env.DB.prepare('INSERT INTO logins (at, method, ok, name, email, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(now(), method, ok ? 1 : 0, name, email, clientIp(request), (request.headers.get('User-Agent') ?? '').slice(0, 300)),
    env.DB.prepare('DELETE FROM logins WHERE at <= ?').bind(now() - AUDIT_SECONDS),
  ];
}

export default {
  read: ({ db, can }) => ({
    logins: can('logins.view') && db.prepare('SELECT * FROM logins ORDER BY at DESC, rowid DESC LIMIT 200'),
  }),
  routes: [],
};
