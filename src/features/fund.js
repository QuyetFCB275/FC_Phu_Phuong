// Quỹ: đợt thu (dues), ai đã đóng (due_players), khoản chi và thu khác (transactions).
import { crud } from '../lib/crud.js';
import { nameList, record } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { date, list, money, text } from '../lib/validate.js';

const duePlayers = (filter) =>
  nameList(`SELECT p.name FROM due_players d JOIN players p ON p.id = d.player_id WHERE d.due_id = ?1 ${filter}`);
const DUE = {
  what: 'đợt thu',
  snapshot: `SELECT json_object('Đợt thu', title, 'Ngày', date, 'Số tiền mỗi người', amount,
    'Phải đóng', ${duePlayers('')}, 'Đã đóng', ${duePlayers('AND d.paid = 1')}) FROM dues WHERE id = ?1`,
};
const TRANSACTION = {
  what: 'khoản chi/thu',
  snapshot: `SELECT json_object('Nội dung', description, 'Loại', CASE kind WHEN 'in' THEN 'Thu khác' ELSE 'Chi' END,
    'Ngày', date, 'Số tiền', amount) FROM transactions WHERE id = ?1`,
};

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

async function setPaid(ctx) {
  const { db, params } = ctx;
  const { paid } = await ctx.json();
  // Người chưa có trong đợt mà đã đóng thì thêm vào đợt. Bỏ đánh dấu thì không thêm, để không ai tự dưng bị ghi nợ.
  const update = db.prepare(
    `INSERT INTO due_players (due_id, player_id, paid) SELECT d.id, p.id, ?3 FROM dues d, players p
     WHERE d.id = ?1 AND p.id = ?2
       AND (?3 = 1 OR EXISTS (SELECT 1 FROM due_players WHERE due_id = ?1 AND player_id = ?2))
     ON CONFLICT (due_id, player_id) DO UPDATE SET paid = ?3`,
  ).bind(params.id, params.playerId, paid ? 1 : 0);
  const results = await db.batch(record(ctx, { ...DUE, id: params.id }, [update]));
  if (!results[1].meta.changes) throw new HttpError(404, 'Không tìm thấy khoản đóng này');
}

export default {
  read: ({ db, can }) => ({
    dues: can('fund.view') && db.prepare('SELECT * FROM dues ORDER BY date DESC, rowid DESC'),
    duePlayers: can('fund.view') && db.prepare('SELECT * FROM due_players'),
    transactions: can('fund.view') && db.prepare('SELECT * FROM transactions ORDER BY date DESC, rowid DESC'),
  }),
  routes: [
    ...crud('dues', { module: 'fund', save: saveDue, ...DUE }),
    ...crud('transactions', { module: 'fund', save: saveTransaction, ...TRANSACTION }),
    ['PUT', 'dues/:id/players/:playerId', 'fund.edit', setPaid],
  ],
};
