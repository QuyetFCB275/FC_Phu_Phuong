// Tài khoản Google của thành viên và quyền của họ.
import { now } from '../lib/crypto.js';
import { HttpError } from '../lib/http.js';

const ROLES = ['pending', 'member', 'admin'];

// Ghi tối đa 5 phút một lần để đỡ tốn lượt ghi. Người vào bằng mật khẩu chung không có id.
export async function touchLastSeen(db, user) {
  if (!user?.id) return;
  await db.prepare('UPDATE users SET last_seen = ?1 WHERE id = ?2 AND last_seen <= ?1 - 300').bind(now(), user.id).run();
}

async function setRole({ db, params, json }) {
  const { role } = await json();
  if (!ROLES.includes(role)) throw new HttpError(400, 'Quyền không hợp lệ');
  const { meta } = await db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, params.id).run();
  if (!meta.changes) throw new HttpError(404, 'Không tìm thấy tài khoản này');
}

async function deleteUser({ db, params }) {
  await db.prepare('DELETE FROM users WHERE id = ?').bind(params.id).run();
}

export default {
  read: ({ db, admin }) => ({
    users: admin && db.prepare("SELECT * FROM users ORDER BY role = 'pending' DESC, name"),
  }),
  routes: [
    ['PUT', 'users/:id', 'admin', setRole],
    ['DELETE', 'users/:id', 'admin', deleteUser],
  ],
};
