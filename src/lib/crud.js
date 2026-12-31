import { HttpError } from './http.js';
import { text } from './validate.js';

// Tạo sẵn hai route cho một bảng: PUT <name>/:id (thêm hoặc sửa) và DELETE <name>/:id.
// save(db, id, body) trả về các câu lệnh, được chạy chung trong một transaction.
// access là quyền được ghi: 'admin' hoặc tên một việc phụ trách trong areas.js.
// conflict là câu báo khi không xoá được vì còn dữ liệu khác tham chiếu tới.
export function crud(name, { save, conflict, access = 'admin' }) {
  return [
    ['PUT', `${name}/:id`, access, async ({ db, params, json }) => {
      await db.batch(save(db, text(params.id, 'id', 36), await json()));
    }],
    ['DELETE', `${name}/:id`, access, async ({ db, params }) => {
      await db.prepare(`DELETE FROM ${name} WHERE id = ?`).bind(params.id).run().catch((e) => {
        throw conflict && /FOREIGN KEY/.test(e.message) ? new HttpError(409, conflict) : e;
      });
    }],
  ];
}
