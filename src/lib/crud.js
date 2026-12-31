import { record } from './history.js';
import { HttpError } from './http.js';
import { text } from './validate.js';

// Tạo sẵn hai route cho một bảng: PUT <name>/:id (thêm hoặc sửa) và DELETE <name>/:id.
// save(db, id, body, ctx) trả về các câu lệnh, được chạy chung trong một transaction.
// module quyết định quyền: PUT cần <module>.edit, DELETE cần <module>.delete.
// PUT kèm ?edit nghĩa là đang sửa mục có sẵn: mục đã bị người khác xoá thì báo lỗi thay vì tạo lại.
// what và snapshot dùng để ghi lịch sử thay đổi, xem record().
// conflict là câu báo khi không xoá được vì còn dữ liệu khác tham chiếu tới.
export function crud(name, { module, save, conflict, what, snapshot }) {
  return [
    ['PUT', `${name}/:id`, `${module}.edit`, async (ctx) => {
      const id = text(ctx.params.id, 'id', 36);
      if (new URL(ctx.request.url).searchParams.has('edit') && !(await ctx.db.prepare(`SELECT 1 FROM ${name} WHERE id = ?`).bind(id).first())) {
        throw new HttpError(404, 'Mục này vừa bị người khác xoá. Tải lại trang để xem bản mới.');
      }
      await ctx.db.batch(record(ctx, { what, id, snapshot }, save(ctx.db, id, await ctx.json(), ctx)));
    }],
    ['DELETE', `${name}/:id`, `${module}.delete`, async (ctx) => {
      const { id } = ctx.params;
      const remove = ctx.db.prepare(`DELETE FROM ${name} WHERE id = ?`).bind(id);
      await ctx.db.batch(record(ctx, { what, id, snapshot }, [remove])).catch((e) => {
        throw conflict && /FOREIGN KEY/.test(e.message) ? new HttpError(409, conflict) : e;
      });
    }],
  ];
}
