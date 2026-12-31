// Quỹ: đợt thu (dues), ai đã đóng (due_players), khoản chi và thu khác (transactions).
import { crud } from '../lib/crud.js';
import { HttpError } from '../lib/http.js';
import { date, list, money, text } from '../lib/validate.js';

function saveDue(db, id, b) {
  const ids = list(b.player_ids, 'Danh sách người đóng').map((p) => text(p, 'cầu thủ', 36));
  if (!ids.length) throw new HttpError(400, 'Chọn ít nhất một người đóng');
  return [
    db.prepare(
      `INSERT INTO dues (id, date, title, amount) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (id) DO UPDATE SET date = ?2, title = ?3, amount = ?4`,
    ).bind(id, date(b.date), text(b.title, 'tên đợt thu', 100), money(b.amount)),
    // Người đã đóng thì giữ lại, để sửa đợt thu không làm mất tiền đã ghi nhận.
    db.prepare(
      `DELETE FROM due_players
       WHERE due_id = ?1 AND paid = 0 AND player_id NOT IN (SELECT value FROM json_each(?2))`,
    ).bind(id, JSON.stringify(ids)),
    db.prepare('INSERT OR IGNORE INTO due_players (due_id, player_id) SELECT ?1, value FROM json_each(?2)')
      .bind(id, JSON.stringify(ids)),
  ];
}

function saveTransaction(db, id, b) {
  if (b.kind !== 'in' && b.kind !== 'out') throw new HttpError(400, 'Loại giao dịch không hợp lệ');
  return [
    db.prepare(
      `INSERT INTO transactions (id, date, kind, amount, description) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (id) DO UPDATE SET date = ?2, kind = ?3, amount = ?4, description = ?5`,
    ).bind(id, date(b.date), b.kind, money(b.amount), text(b.description, 'nội dung', 200)),
  ];
}

async function setPaid({ db, params, json }) {
  const { paid } = await json();
  const { meta } = await db.prepare('UPDATE due_players SET paid = ? WHERE due_id = ? AND player_id = ?')
    .bind(paid ? 1 : 0, params.id, params.playerId).run();
  if (!meta.changes) throw new HttpError(404, 'Không tìm thấy khoản đóng này');
}

export default {
  read: ({ db, member }) => ({
    dues: member && db.prepare('SELECT * FROM dues ORDER BY date DESC, rowid DESC'),
    duePlayers: member && db.prepare('SELECT * FROM due_players'),
    transactions: member && db.prepare('SELECT * FROM transactions ORDER BY date DESC, rowid DESC'),
  }),
  routes: [
    ...crud('dues', { access: 'fund', save: saveDue }),
    ...crud('transactions', { access: 'fund', save: saveTransaction }),
    ['PUT', 'dues/:id/players/:playerId', 'fund', setPaid],
  ],
};
