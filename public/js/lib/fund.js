// Tính quỹ theo tháng và theo bộ lọc. Không đụng tới giao diện để test được bằng node.
// Tháng là chuỗi 'YYYY-MM', lấy từ ngày của đợt thu hoặc khoản chi/thu; '' là mọi tháng.
import { sum } from './format.js';

export const monthOf = (item) => item.date.slice(0, 7);
export const monthName = (month) => `tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;

// Đủ 12 tháng trong năm của tháng current, thêm tháng ngoài năm đó nếu có phát sinh. Xếp từ cũ đến mới.
export const monthsOf = ({ dues, transactions }, current) => {
  const year = Array.from({ length: 12 }, (_, i) => `${current.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`);
  return [...new Set([...year, ...[...dues, ...transactions].map(monthOf)])].sort();
};

// Đã thu và đã chi chỉ tính trong tháng; còn lại thì cộng dồn từ đầu đến hết tháng đó.
export function summary({ dues, duePlayers, transactions }, month = '') {
  const dueOf = new Map(dues.map((d) => [d.id, d]));
  const entries = [...duePlayers.filter((x) => x.paid).map((x) => ({ date: dueOf.get(x.due_id).date, amount: x.paid_amount, kind: 'in' })), ...transactions];
  const total = (kind, keep) => sum(entries.filter((e) => e.kind === kind && (!month || keep(monthOf(e)))), (e) => e.amount);
  const inMonth = (m) => m === month;
  const untilMonth = (m) => m <= month;
  return { income: total('in', inMonth), spent: total('out', inMonth), balance: total('in', untilMonth) - total('out', untilMonth) };
}

// Các khoản phải đóng khớp bộ lọc, kèm đợt thu. player là id cầu thủ, paid là '1', '0' hoặc '' (tất cả).
export function filterPayments({ dues, duePlayers }, { month = '', player = '', paid = '' }) {
  const dueOf = new Map(dues.map((d) => [d.id, d]));
  return duePlayers.map((x) => ({ ...x, due: dueOf.get(x.due_id) }))
    .filter((x) => (!month || monthOf(x.due) === month) && (!player || x.player_id === player) && (!paid || String(x.paid) === paid));
}

// Mỗi người còn nợ bao nhiêu trong các khoản này, nợ nhiều đứng đầu.
export function debtsOf(players, payments) {
  return players.map((p) => {
    const unpaid = payments.filter((x) => x.player_id === p.id && !x.paid);
    return { p, count: unpaid.length, total: sum(unpaid, (x) => x.due.amount) };
  }).filter((d) => d.count).sort((a, b) => b.total - a.total);
}

// Danh sách để thu tiền của một đợt: mọi người đang đá, thêm người đã nghỉ nhưng có trong đợt.
// amount là số tiền đã đóng. paid: 1 đã đóng, 0 chưa đóng, null là không nằm trong đợt. Chưa có đợt nào (due rỗng) thì ai cũng là chưa đóng.
export function rosterOf({ players, duePlayers }, due, { player = '', paid = '' } = {}) {
  const entryOf = new Map(duePlayers.filter((x) => x.due_id === due?.id).map((x) => [x.player_id, x]));
  return players.filter((p) => p.active || entryOf.has(p.id))
    .map((p) => ({ p, paid: entryOf.get(p.id)?.paid ?? (due ? null : 0), amount: entryOf.get(p.id)?.paid_amount ?? 0 }))
    .filter((x) => (!player || x.p.id === player) && (!paid || String(x.paid) === paid));
}
