import { now } from './crypto.js';

const KEEP_SECONDS = 365 * 24 * 3600;

// Bọc các câu lệnh ghi để lưu kèm lịch sử. Phải chạy cả mảng trả về trong một db.batch():
// ghi hỏng thì lịch sử cũng không lưu. Câu lệnh đầu tiên của statements nằm ở vị trí 1.
// - what: loại mục, viết thường, ví dụ 'đợt thu'.
// - snapshot: câu SELECT json_object(...) chụp lại mục có id là ?1. Khoá là nhãn hiện cho người dùng,
//   khoá đầu tiên là tên của mục.
export function record({ db, user }, { what, id, snapshot }, statements) {
  const changeId = crypto.randomUUID();
  return [
    db.prepare(`INSERT INTO changes (id, at, who, email, what, item_id, before) VALUES (?2, ?3, ?4, ?5, ?6, ?1, (${snapshot}))`)
      .bind(id, changeId, now(), user.name, user.email, what),
    ...statements,
    db.prepare(`UPDATE changes SET after = (${snapshot}) WHERE id = ?2`).bind(id, changeId),
    db.prepare('DELETE FROM changes WHERE (id = ? AND before IS after) OR at <= ?').bind(changeId, now() - KEEP_SECONDS),
  ];
}

// Danh sách tên dạng mảng JSON, dùng trong snapshot. query phải trả về cột name.
export const nameList = (query) => `json((SELECT json_group_array(name) FROM (${query} ORDER BY name)))`;
