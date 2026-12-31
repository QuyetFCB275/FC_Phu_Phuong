import { api } from '../lib/api.js';
import { dateField, field, moneyField, option } from '../lib/fields.js';
import { day, digits, sum, today, vnd } from '../lib/format.js';
import { debtsOf, filterPayments, monthName, monthOf, monthsOf, summary } from '../lib/fund.js';
import { $, h } from '../lib/html.js';
import { can, data, label, playerOf, reload, show } from '../lib/store.js';

const thisMonth = () => today().slice(0, 7);
// Bộ lọc đang chọn, giữ nguyên khi chuyển trang. month: '' là mọi tháng; paid: '1' đã đóng, '0' chưa đóng, '' tất cả.
const filter = { month: thisMonth(), player: '', paid: '' };
const STATUSES = [['', 'Tất cả'], ['1', 'Đã đóng'], ['0', 'Chưa đóng']];

function monthTabs() {
  const tab = (value, title) => h`<button data-act="fund-filter" data-key="month" data-value="${value}" aria-pressed="${filter.month === value}">${title}</button>`;
  return h`<div class="months" role="group" aria-label="Chọn tháng">${tab('', 'Mọi tháng')}${monthsOf(data, thisMonth()).map((m) => tab(m, m === thisMonth() ? 'Tháng này' : `T${Number(m.slice(5))}/${m.slice(0, 4)}`))}</div>`;
}

function dueCard(due, payments, canEdit) {
  const all = data.duePlayers.filter((x) => x.due_id === due.id);
  const shown = data.players.flatMap((p) => payments.filter((x) => x.due_id === due.id && x.player_id === p.id).map((x) => ({ p, paid: x.paid })));
  return h`<div class="due"><div class="head"><div><h3>${due.title}</h3>
      <p class="muted">${day(due.date)}, mỗi người ${vnd(due.amount)}. ${all.filter((x) => x.paid).length}/${all.length} đã đóng.</p></div>
      ${canEdit && h`<button data-act="edit" data-form="due" data-id="${due.id}">Sửa</button>`}</div>
    <div class="chips">${shown.map(({ p, paid }) => h`<button class="chip ${paid ? 'paid' : 'unpaid'}" data-act="pay" data-due="${due.id}" data-id="${p.id}" data-paid="${paid}" ${canEdit ? '' : 'disabled'}>${paid ? '✓ ' : ''}${p.name}</button>`)}</div></div>`;
}

function fundView() {
  const canEdit = can('fund.edit');
  // Người hoặc tháng đang lọc có thể vừa bị xoá.
  if (!playerOf(filter.player)) filter.player = '';
  if (filter.month && !monthsOf(data, thisMonth()).includes(filter.month)) filter.month = thisMonth();
  const { month, player, paid } = filter;
  const total = summary(data, month);
  const inScope = filterPayments(data, { month, player });
  const payments = filterPayments(data, filter);
  const dues = data.dues.filter((d) => payments.some((x) => x.due_id === d.id));
  const debts = debtsOf(data.players, inScope);
  const amount = (isPaid) => vnd(sum(inScope.filter((x) => x.paid === isPaid), (x) => x.due.amount));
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
    ${monthTabs()}
    <div class="card figures totals">
      <div><span class="num">${vnd(total.income)}</span>Đã thu${month && ' trong tháng'}</div>
      <div><span class="num">${vnd(total.spent)}</span>Đã chi${month && ' trong tháng'}</div>
      <div><span class="num ${total.balance < 0 && 'lose'}">${vnd(total.balance)}</span>Còn lại${month && ', gồm cả các tháng trước'}</div>
    </div></section>
    <section>
      <div class="head"><h2>Đóng quỹ${when}</h2>${canEdit && data.players.some((p) => p.active) && h`<button class="primary" data-act="edit" data-form="due">Tạo đợt thu</button>`}</div>
      <div class="filters"><div class="chips" role="group" aria-label="Lọc theo tình trạng">${STATUSES.map(([value, title]) => h`<button class="chip" data-act="fund-filter" data-key="paid" data-value="${value}" aria-pressed="${paid === value}">${title} (${inScope.filter((x) => !value || String(x.paid) === value).length})</button>`)}</div>
        <select name="fund-player" aria-label="Lọc theo người">${option('', 'Mọi người', player)}${data.players.map((p) => option(p.id, label(p), player))}</select></div>
      ${player && inScope.length > 0 && h`<p><b>${playerOf(player).name}</b>: đã đóng ${amount(1)}, còn nợ ${amount(0)}.</p>`}
      ${dues.length
        ? h`${canEdit && h`<p class="muted">Tên mờ là chưa đóng. Chạm tên để đánh dấu đã đóng, chạm lần nữa để bỏ.</p>`}<div class="card rows">${dues.map((d) => dueCard(d, payments, canEdit))}</div>`
        : h`<p class="card empty">${inScope.length ? 'Không có ai khớp bộ lọc.' : `Chưa có đợt thu nào${month && ` trong ${monthName(month)}`}.`}</p>`}
    </section>
    ${!player && paid !== '1' && debts.length > 0 && h`<section><div class="head"><h2>Ai chưa đóng${when}</h2><span class="muted">Tổng ${amount(0)}</span></div><div class="card rows debts">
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

// Vẽ lại làm hàng tháng cuộn về đầu, nên kéo tháng đang chọn vào tầm nhìn.
function showMonth() {
  const row = $('.months');
  if (!row) return; // đã chuyển sang trang khác trong lúc chờ lưu
  const current = $('[aria-pressed=true]', row);
  row.scrollLeft = current.offsetLeft - (row.clientWidth - current.clientWidth) / 2;
}
$('#view').addEventListener('change', (e) => {
  if (e.target.name !== 'fund-player') return;
  filter.player = e.target.value;
  show();
  showMonth();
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
    'fund-filter': (el) => {
      filter[el.dataset.key] = el.dataset.value;
      show();
      showMonth();
    },
    pay: async (el) => {
      el.disabled = true;
      await api('PUT', `dues/${el.dataset.due}/players/${el.dataset.id}`, { paid: el.dataset.paid === '0' });
      await reload();
      showMonth();
    },
  },
};
