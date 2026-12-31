// Lịch sử thay đổi. Việc ghi nằm ở record() trong src/lib/history.js.
// Người không được xem số điện thoại thì chỉ nhận phone_changed (có đổi số hay không), không nhận số.
const PHONE = `'$."Điện thoại"'`;
const NO_PHONE = `id, at, who, email, what, item_id, json_remove(before, ${PHONE}) AS before, json_remove(after, ${PHONE}) AS after,
  before ->> ${PHONE} <> after ->> ${PHONE} AS phone_changed`;

export default {
  read: ({ db, can }) => ({
    changes: can('history.view') && db.prepare(`SELECT ${can('players.phone') ? '*' : NO_PHONE} FROM changes ORDER BY at DESC, rowid DESC LIMIT 200`),
  }),
  routes: [],
};
