// Vai trò và quyền của từng vai trò. Danh sách quyền nằm ở public/js/lib/permissions.js.
import { GUEST_PERMISSIONS, PERMISSIONS, withView } from '../../../public/js/lib/permissions.js';
import { permissionsOf, requireAll } from '../../lib/grants.js';
import { record } from '../../lib/history.js';
import { HttpError } from '../../lib/http.js';
import { list, text } from '../../lib/validate.js';

const ROLE = {
  what: 'vai trò',
  snapshot: "SELECT json_object('Tên vai trò', name, 'Quyền', json(permissions)) FROM roles WHERE id = ?1",
};
const BUILT_IN = ['admin', 'guest', 'member'];
// So tên không phân biệt hoa thường. SQLite không đổi được chữ có dấu nên phải so ở đây.
const sameName = (a, b) => a.normalize().toLowerCase() === b.normalize().toLowerCase();

async function saveRole(ctx) {
  const { db, request, params, json } = ctx;
  const id = text(params.id, 'id', 36);
  if (id === 'admin') throw new HttpError(400, 'Vai trò Quản lý luôn có mọi quyền nên không sửa được.');
  const body = await json();
  const name = text(body.name, 'tên vai trò', 40);
  if (list(body.permissions, 'Danh sách quyền').some((p) => !PERMISSIONS.includes(p))) {
    throw new HttpError(400, 'Có quyền không tồn tại. Tải lại trang rồi thử lại.');
  }
  const permissions = withView(body.permissions);

  const { results: roles } = await db.prepare('SELECT * FROM roles').all();
  const old = roles.find((r) => r.id === id);
  if (!old && new URL(request.url).searchParams.has('edit')) {
    throw new HttpError(404, 'Vai trò này vừa bị người khác xoá. Tải lại trang để xem bản mới.');
  }
  if (id === 'guest') {
    if (name !== old.name) throw new HttpError(400, `Không đổi được tên vai trò ${old.name}.`);
    if (permissions.some((p) => !GUEST_PERMISSIONS.includes(p))) {
      throw new HttpError(400, 'Vai trò Khách áp dụng cho mọi người mở web, nên chỉ được cấp quyền xem cầu thủ, đội hình, kết quả, thống kê, quỹ và alumni.');
    }
  }
  requireAll(ctx, [...permissions, ...(old ? permissionsOf(old) : [])]);
  if (roles.some((r) => r.id !== id && sameName(r.name, name))) throw new HttpError(409, 'Đã có vai trò tên này, hãy chọn tên khác.');

  const save = db.prepare(`INSERT INTO roles (id, name, permissions) VALUES (?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, permissions = excluded.permissions`).bind(id, name, JSON.stringify(permissions));
  await db.batch(record(ctx, { ...ROLE, id }, [save]));
}

async function deleteRole(ctx) {
  const { db, params: { id } } = ctx;
  if (BUILT_IN.includes(id)) throw new HttpError(400, 'Không xoá được vai trò có sẵn Quản lý, Khách và Thành viên.');
  const role = await db.prepare('SELECT * FROM roles WHERE id = ?').bind(id).first();
  if (!role) return;
  requireAll(ctx, permissionsOf(role));
  await db.batch(record(ctx, { ...ROLE, id }, [db.prepare('DELETE FROM roles WHERE id = ?').bind(id)])).catch((e) => {
    throw /FOREIGN KEY/.test(e.message) ? new HttpError(409, 'Vai trò này đang được gán. Hãy gỡ khỏi mọi người trước rồi mới xoá.') : e;
  });
}

export default {
  read: ({ db, can }) => ({
    roles: (can('roles.view') || can('members.view')) && db.prepare('SELECT * FROM roles ORDER BY rowid'),
  }),
  routes: [
    ['PUT', 'roles/:id', 'roles.edit', saveRole],
    ['DELETE', 'roles/:id', 'roles.delete', deleteRole],
  ],
};
