// Tính quỹ theo tháng và theo bộ lọc. Không đụng tới giao diện để test được bằng node.
// Tháng là chuỗi 'YYYY-MM', lấy từ ngày của đợt thu hoặc khoản chi/thu; '' là mọi tháng.
import { sum } from './format.js';

export const monthOf = (item) => item.date.slice(0, 7);
export const monthName = (month) => `tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;

// Các tháng có phát sinh và tháng hiện tại, mới nhất đứng đầu.
export const monthsOf = ({ dues, transactions }, current) =>
  [...new Set([current, ...[...dues, ...transactions].map(monthOf)])].sort().reverse();

// Đã thu và đã chi chỉ tính trong tháng; còn lại thì cộng dồn từ đầu đến hết tháng đó.
export function summary({ dues, duePlayers, transactions }, month = '') {
  const dueOf = new Map(dues.map((d) => [d.id, d]));
  const entries = [...duePlayers.filter((x) => x.paid).map((x) => ({ ...dueOf.get(x.due_id), kind: 'in' })), ...transactions];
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
