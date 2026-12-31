import { api } from '../lib/api.js';
import { dialog, openDialog } from '../lib/dialog.js';
import { dateField, field, moneyField, option } from '../lib/fields.js';
import { day, digits, sum, today, vnd } from '../lib/format.js';
import { debtsOf, filterPayments, monthName, monthOf, monthsOf, rosterOf, summary } from '../lib/fund.js';
import { $, h } from '../lib/html.js';
import { can, data, label, playerOf, show } from '../lib/store.js';

const FIRST_MONTH = '2027-01'; // đội bắt đầu quản lý quỹ theo tháng từ đây
const thisMonth = () => today().slice(0, 7);
const defaultMonth = () => (thisMonth() > FIRST_MONTH ? thisMonth() : FIRST_MONTH);
// Bộ lọc đang chọn, giữ nguyên khi chuyển trang. month: '' là mọi tháng; paid: '1' đã đóng, '0' chưa đóng, '' tất cả.
const filter = { month: defaultMonth(), player: '', paid: '' };
const STATUSES = [['', 'Tất cả'], ['1', 'Đã đóng'], ['0', 'Chưa đóng']];

// Ba bộ lọc nằm chung một hàng.
function filterBar() {
  const months = monthsOf(data, defaultMonth()).map((m) => [m, `${Number(m.slice(5))}/${m.slice(0, 4)}`]);
  const select = (key, title, options) => h`<label>${title}<select data-filter="${key}">${options.map(([value, text]) => option(value, text, filter[key]))}</select></label>`;
  return h`<div class="filters">
    ${select('month', 'Tháng', [['', 'Mọi tháng'], ...months])}
    ${select('player', 'Thành viên', [['', 'Mọi người'], ...data.players.map((p) => [p.id, label(p)])])}
    ${select('paid', 'Tình trạng', STATUSES)}</div>`;
}

// Mỗi người một nút: chạm để ghi số tiền họ đã đóng. due rỗng là tháng chưa có đợt thu.
function roster(rows, due, canEdit) {
  const status = ({ paid, amount }) => (paid ? `✓ Đã đóng ${vnd(amount)}` : paid === 0 ? 'Chưa đóng' : 'Ngoài đợt thu');
  return h`<div class="roster">${rows.map((x) => h`<button class="${x.paid ? 'paid' : 'unpaid'}" data-act="pay" data-due="${due?.id}" data-id="${x.p.id}" ${canEdit ? '' : 'disabled'}><span>${label(x.p)}</span><span>${status(x)}</span></button>`)}</div>`;
}

function editPayment(playerId, dueId) {
  const { month } = filter;
  const due = data.dues.find((d) => d.id === dueId);
  const { p, paid, amount } = rosterOf(data, due, { player: playerId })[0];
  // Gợi ý sẵn mức phải đóng. Tháng chưa có đợt thì lấy mức của đợt gần nhất trước đó, giống server.
  const level = (due ?? data.dues.find((d) => monthOf(d) < month))?.amount;
  const value = paid ? amount : level;
  openDialog(label(p), h`<p class="muted">${due ? `${due.title}, mỗi người ${vnd(due.amount)}.` : `Lưu xong, web tạo đợt "Quỹ ${monthName(month)}", ${level ? `mỗi người ${vnd(level)}` : 'mức mỗi người bằng số tiền này'}. Sửa lại được sau.`}</p>
    ${field('Số tiền đã đóng (đ)', 'amount', value ? value.toLocaleString('vi-VN') : '', h`inputmode="numeric" data-money`)}
    <p class="muted">Lớn hơn 0 là đã đóng. Để trống hoặc 0 là chưa đóng.</p>`, 'Lưu',
  async (f) => {
    const paidAmount = digits(f.amount.value);
    if (!paidAmount && !paid) return; // vẫn là chưa đóng
    await api('PUT', `${due ? `dues/${due.id}` : `fund/${month}`}/players/${p.id}`, { amount: paidAmount });
  });
  $('[name=amount]', dialog).select();
}

const openDues = new Set(); // đợt thu đang mở khi xem mọi tháng, để vẽ lại không bị đóng
function dueCard(due, rows, canEdit) {
  const all = data.duePlayers.filter((x) => x.due_id === due.id);
  const paid = all.filter((x) => x.paid).length;
  return h`<details class="due" data-due="${due.id}" ${filter.month || filter.player || openDues.has(due.id) ? 'open' : ''}>
    <summary><h3>${due.title}</h3><span>${paid}/${all.length} đã đóng</span></summary>
    <div class="head"><p class="muted">${day(due.date)}, mỗi người ${vnd(due.amount)}. ${paid < all.length && `Còn thiếu ${vnd((all.length - paid) * due.amount)}.`}</p>
      ${canEdit && h`<button data-act="edit" data-form="due" data-id="${due.id}">Sửa</button>`}</div>
    ${roster(rows, due, canEdit)}</details>`;
}
$('#view').addEventListener('toggle', (e) => {
  if (!e.target.dataset.due || filter.month || filter.player) return;
  if (e.target.open) openDues.add(e.target.dataset.due);
  else openDues.delete(e.target.dataset.due);
}, true);

function fundView() {
  const canEdit = can('fund.edit');
  // Người hoặc tháng đang lọc có thể vừa bị xoá.
  if (!playerOf(filter.player)) filter.player = '';
  if (filter.month && !monthsOf(data, defaultMonth()).includes(filter.month)) filter.month = defaultMonth();
  const { month, player, paid } = filter;
  const total = summary(data, month);
  const inScope = filterPayments(data, { month, player });
  const monthDues = data.dues.filter((d) => !month || monthOf(d) === month);
  const cards = monthDues.map((due) => ({ due, rows: rosterOf(data, due, filter) })).filter((c) => c.rows.length);
  const waiting = month && !monthDues.length ? rosterOf(data, null, filter) : [];
  const debts = debtsOf(data.players, inScope);
  const amount = (isPaid) => vnd(sum(inScope.filter((x) => x.paid === isPaid), (x) => (isPaid ? x.paid_amount : x.due.amount)));
  const transactions = data.transactions.filter((t) => !month || monthOf(t) === month);
  const when = month ? ` ${monthName(month)}` : '';
  // Khách, người vào bằng mật khẩu và người chưa gắn với cầu thủ thì data.me rỗng.
  const myId = data.me.length > 0 && data.user.player_id;
  const mine = myId ? filterPayments(data, { player: myId, paid: '0' }).map((x) => x.due) : [];
  return h`${myId && h`<section><h2>Phần của bạn</h2><div class="card rows debts">
    ${mine.length
      ? h`<div><b>Bạn còn nợ</b><b class="lose">${vnd(sum(mine, (d) => d.amount))}</b></div>${mine.map((d) => h`<div><span>${d.title} <span class="muted">${day(d.date)}</span></span><span>${vnd(d.amount)}</span></div>`)}`
      : h`<div><span>Bạn đã đóng đủ các đợt thu.</span></div>`}</div></section>`}
    <section><h2>Quỹ đội${when}</h2>
    ${filterBar()}
    <div class="card scroll figures totals">
      <div><span class="num">${vnd(total.income)}</span>Đã thu</div>
      <div><span class="num">${vnd(total.spent)}</span>Đã chi</div>
      <div><span class="num ${total.balance < 0 && 'lose'}">${vnd(total.balance)}</span>Còn lại</div>
    </div>${month && h`<p class="muted">Còn lại gồm cả tiền dư các tháng trước.</p>`}</section>
    <section>
      <div class="head"><h2>Đóng quỹ${when}</h2>${canEdit && data.players.some((p) => p.active) && h`<button class="primary" data-act="edit" data-form="due">Tạo đợt thu</button>`}</div>
      ${player && inScope.length > 0 && h`<p><b>${playerOf(player).name}</b>: đã đóng ${amount(1)}, còn nợ ${amount(0)}.</p>`}
      ${!monthDues.length && h`<p class="muted">Chưa có đợt thu nào${month && ` trong ${monthName(month)}`}.${month && canEdit && ' Chạm vào một người để ghi số tiền họ đã đóng.'}</p>`}
      ${cards.length > 0 && canEdit && h`<p class="muted">Tên mờ là chưa đóng. Chạm vào một người để ghi số tiền họ đã đóng.</p>`}
      ${cards.length > 0 && h`<div class="card rows">${cards.map((c) => dueCard(c.due, c.rows, canEdit))}</div>`}
      ${waiting.length > 0 && h`<div class="card due">${roster(waiting, null, canEdit)}</div>`}
      ${(month || monthDues.length > 0) && !cards.length && !waiting.length && h`<p class="card empty">Không có ai khớp bộ lọc.</p>`}
    </section>
    ${!month && !player && paid !== '1' && debts.length > 0 && h`<section><div class="head"><h2>Ai chưa đóng</h2><span class="muted">Tổng ${amount(0)}</span></div><div class="card rows debts">
      ${debts.map((d) => h`<div><span>${d.p.name} <span class="muted">${d.count} đợt</span></span><b>${vnd(d.total)}</b></div>`)}</div></section>`}
    <section>
      <div class="head"><h2>Chi và thu khác${when}</h2>${canEdit && h`<button class="primary" data-act="edit" data-form="transaction">Ghi khoản chi/thu</button>`}</div>
      ${transactions.length
        ? h`<div class="card scroll"><table>
          <tr><th class="r">STT</th><th>Ngày</th><th>Nội dung</th><th class="r">Số tiền</th>${canEdit && h`<th></th>`}</tr>
          ${transactions.map((t, i) => h`<tr><td class="r">${i + 1}</td><td>${day(t.date)}</td><td>${t.description}</td>
            <td class="r ${t.kind === 'in' ? 'win' : 'lose'}">${t.kind === 'in' ? '+' : '−'}${vnd(t.amount)}</td>
            ${canEdit && h`<td class="r"><button class="link" data-act="edit" data-form="transaction" data-id="${t.id}">Sửa</button></td>`}</tr>`)}
        </table></div>`
        : h`<p class="card empty">Chưa ghi khoản nào${month && ` trong ${monthName(month)}`}.</p>`}
    </section>`;
}

$('#view').addEventListener('change', (e) => {
  const key = e.target.dataset.filter;
  if (!key) return;
  filter[key] = e.target.value;
  show();
  $(`[data-filter=${key}]`).focus();
});

// Đang xem tháng khác thì mục mới mặc định vào ngày 1 của tháng đó.
const newDate = () => (filter.month && filter.month !== thisMonth() ? `${filter.month}-01` : today());
// Lưu vào tháng khác thì chuyển sang tháng đó để thấy mục vừa lưu.
const followMonth = (id, f) => { if (filter.month) filter.month = f.date.value.slice(0, 7); };

export default {
  hash: '#quy',
  needs: ['fund.view'],
  about: 'quỹ đội',
  view: fundView,
  forms: {
    due: {
      module: 'fund', path: 'dues', noun: 'đợt thu', find: (id) => data.dues.find((d) => d.id === id),
      body: (d) => {
        const members = data.duePlayers.filter((x) => x.due_id === d?.id);
        const players = data.players.filter((p) => p.active || members.some((x) => x.player_id === p.id));
        const month = newDate().slice(0, 7);
        // Tháng chưa có đợt nào thì điền sẵn tên.
        const title = d?.title ?? (data.dues.some((x) => monthOf(x) === month) ? '' : `Quỹ ${monthName(month)}`);
        return h`${field('Tên đợt thu', 'title', title, h`required maxlength="100" placeholder="Quỹ tháng 1"`)}
          <div class="two">${dateField(d?.date ?? newDate())}${moneyField(d?.amount)}</div>
          <fieldset><legend>Người phải đóng</legend>${players.map((p) => {
            const member = members.find((x) => x.player_id === p.id);
            return h`<label class="check"><input type="checkbox" name="member" value="${p.id}" ${!d || member ? 'checked' : ''} ${member?.paid ? 'disabled' : ''}>${label(p)}${member?.paid ? ' (đã đóng)' : ''}</label>`;
          })}</fieldset>`;
      },
      read: (f) => ({ title: f.title.value, date: f.date.value, amount: digits(f.amount.value), player_ids: [...f.querySelectorAll('[name=member]:checked')].map((i) => i.value) }),
      saved: followMonth,
    },
    transaction: {
      module: 'fund', path: 'transactions', noun: 'khoản này', find: (id) => data.transactions.find((t) => t.id === id),
      body: (t) => h`<label>Loại<select name="kind">${option('out', 'Chi', t?.kind)}${option('in', 'Thu khác (tài trợ, thưởng…)', t?.kind)}</select></label>
        ${field('Nội dung', 'description', t?.description, h`required maxlength="200" placeholder="Tiền sân"`)}
        <div class="two">${dateField(t?.date ?? newDate())}${moneyField(t?.amount)}</div>`,
      read: (f) => ({ kind: f.kind.value, description: f.description.value, date: f.date.value, amount: digits(f.amount.value) }),
      saved: followMonth,
    },
  },
  actions: {
    pay: (el) => editPayment(el.dataset.id, el.dataset.due),
  },
};
