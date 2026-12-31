// Tài khoản Google của thành viên và quyền của họ.
import { AREAS } from '../lib/areas.js';
import { now } from '../lib/crypto.js';
import { HttpError } from '../lib/http.js';
import { list, text } from '../lib/validate.js';

const ROLES = ['pending', 'member', 'admin'];

// Ghi tối đa 5 phút một lần để đỡ tốn lượt ghi. Người vào bằng mật khẩu chung không có id.
export async function touchLastSeen(db, user) {
  if (!user?.id) return;
  await db.prepare('UPDATE users SET last_seen = ?1 WHERE id = ?2 AND last_seen <= ?1 - 300').bind(now(), user.id).run();
}

async function saveUser({ db, params, json }) {
  const { role, player_id: playerId, areas = [] } = await json();
  if (!ROLES.includes(role)) throw new HttpError(400, 'Quyền không hợp lệ');
  if (list(areas, 'Việc phụ trách').some((a) => !AREAS.includes(a))) throw new HttpError(400, 'Việc phụ trách không hợp lệ');
  // Chỉ thành viên mới cần giao việc: quản lý làm được mọi việc, người chờ duyệt thì không được làm gì.
  const duties = JSON.stringify(role === 'member' ? AREAS.filter((a) => areas.includes(a)) : []);
  const player = playerId ? text(playerId, 'cầu thủ', 36) : null;
  const { meta } = await db.prepare('UPDATE users SET role = ?, player_id = ?, areas = ? WHERE id = ?').bind(role, player, duties, params.id).run().catch((e) => {
    throw /UNIQUE/.test(e.message) ? new HttpError(409, 'Cầu thủ này đã gắn với tài khoản khác') : e;
  });
  if (!meta.changes) throw new HttpError(404, 'Không tìm thấy tài khoản này');
}

async function deleteUser({ db, params }) {
  await db.prepare('DELETE FROM users WHERE id = ?').bind(params.id).run();
}

// Người đã gắn với cầu thủ tự sửa số điện thoại của mình.
async function saveMyPhone({ db, user, json }) {
  const phone = text((await json()).phone, 'số điện thoại', 20, false);
  if (!user.player_id) throw new HttpError(400, 'Tài khoản của bạn chưa gắn với cầu thủ nào, hãy nhờ quản lý gắn giúp');
  await db.prepare('UPDATE players SET phone = ? WHERE id = ?').bind(phone, user.player_id).run();
}

export default {
  read: ({ db, user, admin, member }) => ({
    // Thông tin riêng của người đang xem: một dòng, hoặc rỗng nếu chưa gắn với cầu thủ.
    me: member && Boolean(user.player_id) && db.prepare('SELECT phone FROM players WHERE id = ?').bind(user.player_id),
    users: admin && db.prepare("SELECT * FROM users ORDER BY role = 'pending' DESC, name"),
  }),
  routes: [
    ['PUT', 'users/:id', 'admin', saveUser],
    ['DELETE', 'users/:id', 'admin', deleteUser],
    ['PUT', 'me/phone', 'member', saveMyPhone],
  ],
};
