import { PERMISSIONS } from '../../public/js/lib/permissions.js';
import { hashToken, now, randomToken, verify } from './crypto.js';
import { permissionsOf } from './grants.js';
import { readCookie } from './http.js';

export const SESSION_SECONDS = 30 * 24 * 3600;

// Mở phiên cho một tài khoản: chạy statements trong db.batch() rồi gửi token trong cookie "session".
export async function newSession(db, userId) {
  const token = randomToken();
  return {
    token,
    statements: [
      db.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now()),
      db.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)').bind(await hashToken(token), userId, now() + SESSION_SECONDS),
    ],
  };
}

// Cookie "session" có hai dạng:
// - "<hạn dùng>.<chữ ký HMAC>": vào bằng mật khẩu quản lý, khoá ký là ADMIN_PASSWORD.
//   Đổi mật khẩu thì mọi phiên kiểu này hết hiệu lực.
// - 64 ký tự hex ngẫu nhiên: vào bằng Google hoặc số điện thoại, tra trong bảng sessions.
// Trả về { user, permissions }. user là null nếu là khách.
// Quyền là tổng quyền của vai trò Khách và mọi vai trò được gán.
export async function identify(request, env) {
  const session = readCookie(request, 'session');
  const signed = session.match(/^(\d+)\.([0-9a-f]{64})$/);
  if (signed && env.ADMIN_PASSWORD && Number(signed[1]) > now() && (await verify(env.ADMIN_PASSWORD, signed[1], signed[2]))) {
    return { user: { name: 'Quản lý', email: '', phone: null, player_id: null, roles: [{ id: 'admin', name: 'Quản lý' }] }, permissions: PERMISSIONS };
  }
  const user = /^[0-9a-f]{64}$/.test(session) ? await env.DB.prepare(
    'SELECT u.id, u.name, u.email, u.phone, u.player_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?',
  ).bind(await hashToken(session), now()).first() : null;
  const { results } = await env.DB.prepare(
    "SELECT * FROM roles WHERE id = 'guest' OR id IN (SELECT role_id FROM user_roles WHERE user_id = ?) ORDER BY rowid",
  ).bind(user?.id ?? '').all();
  const granted = new Set(results.flatMap(permissionsOf));
  const roles = results.filter((r) => r.id !== 'guest').map(({ id, name }) => ({ id, name }));
  return {
    user: user && { ...user, roles },
    permissions: PERMISSIONS.filter((p) => granted.has(p)),
  };
}
