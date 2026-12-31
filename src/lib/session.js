import { hashToken, now, verify } from './crypto.js';
import { readCookie } from './http.js';

export const SESSION_SECONDS = 30 * 24 * 3600;

// Cookie "session" có hai dạng:
// - "<hạn dùng>.<chữ ký HMAC>": vào bằng mật khẩu quản lý, khoá ký là ADMIN_PASSWORD.
//   Đổi mật khẩu thì mọi phiên kiểu này hết hiệu lực.
// - 64 ký tự hex ngẫu nhiên: vào bằng Google, tra trong bảng sessions.
// Trả về người đang đăng nhập, hoặc null nếu là khách.
export async function currentUser(request, env) {
  const session = readCookie(request, 'session');
  const signed = session.match(/^(\d+)\.([0-9a-f]{64})$/);
  if (signed) {
    const valid = env.ADMIN_PASSWORD && Number(signed[1]) > now() && (await verify(env.ADMIN_PASSWORD, signed[1], signed[2]));
    return valid ? { name: 'Quản lý', email: '', role: 'admin', areas: [] } : null;
  }
  if (!/^[0-9a-f]{64}$/.test(session)) return null;
  const user = await env.DB.prepare(
    'SELECT u.id, u.name, u.email, u.role, u.player_id, u.areas FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?',
  ).bind(await hashToken(session), now()).first();
  return user && { ...user, areas: JSON.parse(user.areas) };
}
