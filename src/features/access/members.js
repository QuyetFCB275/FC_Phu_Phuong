// Tài khoản của người dùng web và vai trò của họ.
import { now } from '../../lib/crypto.js';
import { permissionsOf, requireAll } from '../../lib/grants.js';
import { nameList, record } from '../../lib/history.js';
import { HttpError } from '../../lib/http.js';
import { ACCOUNT_NAME, changePassword, readPasswordHash } from '../../lib/phone-accounts.js';
import { list, text } from '../../lib/validate.js';

export const PLAYER_TAKEN = 'Cầu thủ này đã gắn với tài khoản khác';
export const ACCOUNT = {
  what: 'tài khoản',
  snapshot: `SELECT json_object('Tài khoản', ${ACCOUNT_NAME},
    'Vai trò', ${nameList('SELECT r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?1')},
    'Cầu thủ', (SELECT p.name FROM players p WHERE p.id = player_id))
    FROM users WHERE id = ?1`,
};

// Ghi tối đa 5 phút một lần để đỡ tốn lượt ghi. Người vào bằng mật khẩu chung không có id.
export async function touchLastSeen(db, user) {
  if (!user?.id) return;
  await db.prepare('UPDATE users SET last_seen = ?1 WHERE id = ?2 AND last_seen <= ?1 - 300').bind(now(), user.id).run();
}

export const rolesOf = async (db, userId) => (await db.prepare(
  'SELECT r.* FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ?',
).bind(userId).all()).results;

async function saveUser(ctx) {
  const { db, params: { id }, json } = ctx;
  const { roles, player_id: playerId } = await json();
  const ids = [...new Set(list(roles, 'Vai trò'))];
  const { results: known } = await db.prepare("SELECT * FROM roles WHERE id <> 'guest'").all();
  const chosen = known.filter((r) => ids.includes(r.id));
  if (chosen.length !== ids.length) throw new HttpError(400, 'Có vai trò không hợp lệ. Tải lại trang rồi chọn lại.');
  const player = playerId ? text(playerId, 'cầu thủ', 36) : null;
  if (!(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first())) throw new HttpError(404, 'Không tìm thấy tài khoản này');
  // Gồm cả vai trò đang có, để người không đủ quyền không sửa được tài khoản của quản lý.
  requireAll(ctx, [...await rolesOf(db, id), ...chosen].flatMap(permissionsOf));
  await db.batch(record(ctx, { ...ACCOUNT, id }, [
    db.prepare('UPDATE users SET player_id = ? WHERE id = ?').bind(player, id),
    db.prepare('DELETE FROM user_roles WHERE user_id = ?').bind(id),
    ...chosen.map((r) => db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').bind(id, r.id)),
  ])).catch((e) => {
    throw /UNIQUE/.test(e.message) ? new HttpError(409, PLAYER_TAKEN) : e;
  });
}

async function deleteUser(ctx) {
  const { db, params: { id } } = ctx;
  requireAll(ctx, (await rolesOf(db, id)).flatMap(permissionsOf));
  await db.batch(record(ctx, { ...ACCOUNT, id }, [db.prepare('DELETE FROM users WHERE id = ?').bind(id)]));
}

// Đặt được mật khẩu là vào được tài khoản đó, nên phải có đủ mọi quyền của nó.
async function resetPassword(ctx) {
  const { db, params: { id }, json } = ctx;
  const hash = await readPasswordHash((await json()).key);
  const account = await db.prepare('SELECT phone FROM users WHERE id = ?').bind(id).first();
  if (!account) throw new HttpError(404, 'Không tìm thấy tài khoản này');
  if (!account.phone) throw new HttpError(400, 'Tài khoản này đăng nhập bằng Google nên không có mật khẩu để đặt lại');
  requireAll(ctx, (await rolesOf(db, id)).flatMap(permissionsOf));
  await changePassword(ctx, id, hash);
}

export default {
  read: ({ db, can }) => ({
    // roles là JSON mảng id vai trò; rỗng nghĩa là đang chờ duyệt. Không dùng u.* vì bảng có password_hash.
    users: can('members.view') && db.prepare(`SELECT u.id, u.email, u.name, u.last_seen, u.player_id, u.phone, (SELECT json_group_array(role_id) FROM user_roles WHERE user_id = u.id) AS roles
      FROM users u ORDER BY roles = '[]' DESC, u.name`),
  }),
  routes: [
    ['PUT', 'users/:id', 'members.edit', saveUser],
    ['DELETE', 'users/:id', 'members.delete', deleteUser],
    ['PUT', 'users/:id/password', 'members.edit', resetPassword],
  ],
};
