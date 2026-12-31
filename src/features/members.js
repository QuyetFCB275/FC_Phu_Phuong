// Tài khoản Google của thành viên và quyền của họ.
import { AREAS } from '../lib/areas.js';
import { now } from '../lib/crypto.js';
import { nameList, record } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { list, text } from '../lib/validate.js';
import { PLAYER_SNAPSHOT } from './players.js';

const ROLES = ['pending', 'member', 'admin'];
const ACCOUNT = {
  what: 'tài khoản',
  snapshot: `SELECT json_object('Tài khoản', email,
    'Quyền', CASE role WHEN 'admin' THEN 'Quản lý' WHEN 'member' THEN 'Thành viên' ELSE 'Chờ duyệt' END,
    'Cầu thủ', (SELECT p.name FROM players p WHERE p.id = player_id),
    'Phụ trách', ${nameList("SELECT CASE value WHEN 'fund' THEN 'Quỹ' WHEN 'team' THEN 'Trận đấu và đội hình' ELSE 'Ảnh' END AS name FROM json_each(areas)")})
    FROM users WHERE id = ?1`,
};

// Ghi tối đa 5 phút một lần để đỡ tốn lượt ghi. Người vào bằng mật khẩu chung không có id.
export async function touchLastSeen(db, user) {
  if (!user?.id) return;
  await db.prepare('UPDATE users SET last_seen = ?1 WHERE id = ?2 AND last_seen <= ?1 - 300').bind(now(), user.id).run();
}

async function saveUser(ctx) {
  const { db, params, json } = ctx;
  const { role, player_id: playerId, areas = [] } = await json();
  if (!ROLES.includes(role)) throw new HttpError(400, 'Quyền không hợp lệ');
  if (list(areas, 'Việc phụ trách').some((a) => !AREAS.includes(a))) throw new HttpError(400, 'Việc phụ trách không hợp lệ');
  // Chỉ thành viên mới cần giao việc: quản lý làm được mọi việc, người chờ duyệt thì không được làm gì.
  const duties = JSON.stringify(role === 'member' ? AREAS.filter((a) => areas.includes(a)) : []);
  const player = playerId ? text(playerId, 'cầu thủ', 36) : null;
  const update = db.prepare('UPDATE users SET role = ?, player_id = ?, areas = ? WHERE id = ?').bind(role, player, duties, params.id);
  const results = await db.batch(record(ctx, { ...ACCOUNT, id: params.id }, [update])).catch((e) => {
    throw /UNIQUE/.test(e.message) ? new HttpError(409, 'Cầu thủ này đã gắn với tài khoản khác') : e;
  });
  if (!results[1].meta.changes) throw new HttpError(404, 'Không tìm thấy tài khoản này');
}

async function deleteUser(ctx) {
  const { db, params: { id } } = ctx;
  await db.batch(record(ctx, { ...ACCOUNT, id }, [db.prepare('DELETE FROM users WHERE id = ?').bind(id)]));
}

// Người đã gắn với cầu thủ tự sửa số điện thoại của mình.
async function saveMyPhone(ctx) {
  const { db, user, json } = ctx;
  const phone = text((await json()).phone, 'số điện thoại', 20, false);
  if (!user.player_id) throw new HttpError(400, 'Tài khoản của bạn chưa gắn với cầu thủ nào, hãy nhờ quản lý gắn giúp');
  const update = db.prepare('UPDATE players SET phone = ? WHERE id = ?').bind(phone, user.player_id);
  await db.batch(record(ctx, { what: 'cầu thủ', id: user.player_id, snapshot: PLAYER_SNAPSHOT }, [update]));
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
