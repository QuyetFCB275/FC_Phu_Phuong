// Đưa tài khoản đã đăng nhập web vào đội bóng: gắn với cầu thủ có sẵn hoặc tạo cầu thủ mới.
import { permissionsOf, requireAll } from '../../lib/grants.js';
import { record } from '../../lib/history.js';
import { HttpError } from '../../lib/http.js';
import { text } from '../../lib/validate.js';
import { PLAYER, savePlayer } from '../players.js';
import { ACCOUNT, PLAYER_TAKEN, rolesOf } from './members.js';

async function addToTeam(ctx) {
  const { db, can, params: { id }, json } = ctx;
  const { player, player_id: existingId } = await json();
  if (player && !can('players.edit')) throw new HttpError(401, 'Bạn chưa có quyền thêm cầu thủ mới. Hãy chọn một người đã có trong danh sách.');
  const playerId = player ? crypto.randomUUID() : text(existingId, 'cầu thủ', 36);

  const account = await db.prepare('SELECT player_id FROM users WHERE id = ?').bind(id).first();
  if (!account) throw new HttpError(404, 'Không tìm thấy tài khoản này');
  if (account.player_id) throw new HttpError(409, 'Người này đã ở trong đội bóng. Tải lại trang để xem bản mới.');
  // Người đang chờ duyệt thì được duyệt luôn.
  const roles = await rolesOf(db, id);
  const added = roles.length ? [] : (await db.prepare("SELECT * FROM roles WHERE id = 'member'").all()).results;
  requireAll(ctx, [...roles, ...added].flatMap(permissionsOf));

  const create = player
    ? record(ctx, { ...PLAYER, id: playerId }, savePlayer(db, playerId, { name: player.name, number: player.number, position: player.position, active: true }, ctx))
    : [];
  await db.batch([...create, ...record(ctx, { ...ACCOUNT, id }, [
    db.prepare('UPDATE users SET player_id = ? WHERE id = ?').bind(playerId, id),
    ...added.map((r) => db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').bind(id, r.id)),
  ])]).catch((e) => {
    throw /UNIQUE/.test(e.message) ? new HttpError(409, PLAYER_TAKEN) : e;
  });
}

export default {
  read: () => ({}),
  routes: [['PUT', 'users/:id/player', 'members.edit', addToTeam]],
};
