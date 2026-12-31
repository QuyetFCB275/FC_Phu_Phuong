import { record } from './history.js';
import { HttpError } from './http.js';
import { text } from './validate.js';

// Tạo sẵn hai route cho một bảng: PUT <name>/:id (thêm hoặc sửa) và DELETE <name>/:id.
// save(db, id, body) trả về các câu lệnh, được chạy chung trong một transaction.
// access là quyền được ghi: 'admin' hoặc tên một việc phụ trách trong areas.js.
// what và snapshot dùng để ghi lịch sử thay đổi, xem record().
// conflict là câu báo khi không xoá được vì còn dữ liệu khác tham chiếu tới.
export function crud(name, { save, conflict, what, snapshot, access = 'admin' }) {
  return [
    ['PUT', `${name}/:id`, access, async (ctx) => {
      const id = text(ctx.params.id, 'id', 36);
      await ctx.db.batch(record(ctx, { what, id, snapshot }, save(ctx.db, id, await ctx.json())));
    }],
    ['DELETE', `${name}/:id`, access, async (ctx) => {
      const { id } = ctx.params;
      const remove = ctx.db.prepare(`DELETE FROM ${name} WHERE id = ?`).bind(id);
      await ctx.db.batch(record(ctx, { what, id, snapshot }, [remove])).catch((e) => {
        throw conflict && /FOREIGN KEY/.test(e.message) ? new HttpError(409, conflict) : e;
      });
    }],
  ];
}
