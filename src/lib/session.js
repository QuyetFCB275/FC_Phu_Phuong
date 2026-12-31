import { PERMISSIONS } from '../../public/js/lib/permissions.js';
import { hashToken, now, verify } from './crypto.js';
import { permissionsOf } from './grants.js';
import { readCookie } from './http.js';

export const SESSION_SECONDS = 30 * 24 * 3600;

// Cookie "session" có hai dạng:
// - "<hạn dùng>.<chữ ký HMAC>": vào bằng mật khẩu quản lý, khoá ký là ADMIN_PASSWORD.
//   Đổi mật khẩu thì mọi phiên kiểu này hết hiệu lực.
// - 64 ký tự hex ngẫu nhiên: vào bằng Google, tra trong bảng sessions.
// Trả về { user, permissions }. user là null nếu là khách.
// Quyền là tổng quyền của vai trò Khách và mọi vai trò được gán.
export async function identify(request, env) {
  const session = readCookie(request, 'session');
  const signed = session.match(/^(\d+)\.([0-9a-f]{64})$/);
  if (signed && env.ADMIN_PASSWORD && Number(signed[1]) > now() && (await verify(env.ADMIN_PASSWORD, signed[1], signed[2]))) {
    return { user: { name: 'Quản lý', email: '', player_id: null, roles: [{ id: 'admin', name: 'Quản lý' }] }, permissions: PERMISSIONS };
  }
  const user = /^[0-9a-f]{64}$/.test(session) ? await env.DB.prepare(
    'SELECT u.id, u.name, u.email, u.player_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?',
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
