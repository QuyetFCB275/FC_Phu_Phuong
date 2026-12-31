// Quỹ: đợt thu (dues), ai đã đóng bao nhiêu (due_players), khoản chi và thu khác (transactions).
import { crud } from '../lib/crud.js';
import { nameList, record } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { date, int, list, money, text } from '../lib/validate.js';

const duePlayers = (filter, name = 'p.name') =>
  nameList(`SELECT ${name} AS name FROM due_players d JOIN players p ON p.id = d.player_id WHERE d.due_id = ?1 ${filter}`);
// Kèm số tiền, ví dụ 'An (50.000 đ)', để đổi số tiền cũng hiện trong lịch sử.
const PAID_NAME = "p.name || ' (' || replace(printf('%,d', d.paid_amount), ',', '.') || ' đ)'";
const DUE = {
  what: 'đợt thu',
  snapshot: `SELECT json_object('Đợt thu', title, 'Ngày', date, 'Số tiền mỗi người', amount,
    'Phải đóng', ${duePlayers('')}, 'Đã đóng', ${duePlayers('AND d.paid = 1', PAID_NAME)}) FROM dues WHERE id = ?1`,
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

// Người chưa có trong đợt mà đã đóng thì thêm vào đợt. Số tiền 0 thì không thêm, để không ai tự dưng bị ghi nợ.
const savePayment = (db, dueId, playerId, amount) => db.prepare(
  `INSERT INTO due_players (due_id, player_id, paid, paid_amount) SELECT d.id, p.id, ?3 > 0, ?3 FROM dues d, players p
   WHERE d.id = ?1 AND p.id = ?2
     AND (?3 > 0 OR EXISTS (SELECT 1 FROM due_players WHERE due_id = ?1 AND player_id = ?2))
   ON CONFLICT (due_id, player_id) DO UPDATE SET paid = excluded.paid, paid_amount = excluded.paid_amount`,
).bind(dueId, playerId, amount);
const readAmount = async (ctx) => int((await ctx.json()).amount, 'Số tiền', 0, 1_000_000_000);

async function pay(ctx, dueId, amount) {
  const results = await ctx.db.batch(record(ctx, { ...DUE, id: dueId }, [savePayment(ctx.db, dueId, ctx.params.playerId, amount)]));
  if (!results[1].meta.changes) throw new HttpError(404, 'Không tìm thấy khoản đóng này');
}

// Ghi tiền theo tháng: tháng chưa có đợt thu thì tạo đợt cho cả đội rồi ghi luôn.
async function payMonth(ctx) {
  const { db, params: { month, playerId } } = ctx;
  const firstDay = date(`${month}-01`);
  const amount = await readAmount(ctx);
  const due = await db.prepare('SELECT id FROM dues WHERE substr(date, 1, 7) = ? ORDER BY date DESC, rowid DESC').bind(month).first();
  if (due) return pay(ctx, due.id, amount);

  money(amount);
  const { results } = await db.prepare('SELECT id FROM players WHERE active = 1 OR id = ?').bind(playerId).all();
  const ids = results.map((p) => p.id);
  if (!ids.includes(playerId)) throw new HttpError(404, 'Không tìm thấy cầu thủ này');
  const last = await db.prepare('SELECT amount FROM dues WHERE date < ? ORDER BY date DESC, rowid DESC').bind(firstDay).first();
  const id = crypto.randomUUID();
  const title = `Quỹ tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
  await db.batch(record(ctx, { ...DUE, id }, [
    ...saveDue(db, id, { date: firstDay, title, amount: last?.amount ?? amount, player_ids: ids }),
    savePayment(db, id, playerId, amount),
  ]));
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
    ['PUT', 'dues/:id/players/:playerId', 'fund.edit', async (ctx) => pay(ctx, ctx.params.id, await readAmount(ctx))],
    ['PUT', 'fund/:month/players/:playerId', 'fund.edit', payMonth],
  ],
};
