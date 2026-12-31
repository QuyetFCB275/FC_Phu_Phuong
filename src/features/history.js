// Lịch sử thay đổi. Việc ghi nằm ở record() trong src/lib/history.js.
export default {
  read: ({ db, admin }) => ({
    changes: admin && db.prepare('SELECT * FROM changes ORDER BY at DESC, rowid DESC LIMIT 200'),
  }),
  routes: [],
};
