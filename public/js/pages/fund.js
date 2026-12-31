import { api } from '../lib/api.js';
import { dateField, field, moneyField, option } from '../lib/fields.js';
import { day, digits, sum, vnd } from '../lib/format.js';
import { $, h } from '../lib/html.js';
import { can, data, label, reload } from '../lib/store.js';

const openDues = new Set(); // đợt thu đang mở, để vẽ lại không bị đóng

function fundView() {
  const canEdit = can('fund.edit');
  const amountOf = new Map(data.dues.map((d) => [d.id, d.amount]));
  const owed = (paid) => sum(data.duePlayers.filter((x) => x.paid === paid), (x) => amountOf.get(x.due_id));
  const other = (kind) => sum(data.transactions.filter((t) => t.kind === kind), (t) => t.amount);
  const income = owed(1) + other('in');
  const balance = income - other('out');
  const debts = data.players.map((p) => {
    const unpaid = data.duePlayers.filter((x) => x.player_id === p.id && !x.paid);
    return { p, count: unpaid.length, total: sum(unpaid, (x) => amountOf.get(x.due_id)) };
  }).filter((d) => d.count).sort((a, b) => b.total - a.total);
  // Khách, người vào bằng mật khẩu và người chưa gắn với cầu thủ thì data.me rỗng.
  const myId = data.me.length > 0 && data.user.player_id;
  const mine = data.duePlayers.filter((x) => x.player_id === myId && !x.paid).map((x) => data.dues.find((d) => d.id === x.due_id));
  return h`${myId && h`<section><h2>Phần của bạn</h2><div class="card rows debts">
    ${mine.length
      ? h`<div><b>Bạn còn nợ</b><b class="lose">${vnd(sum(mine, (d) => d.amount))}</b></div>${mine.map((d) => h`<div><span>${d.title} <span class="muted">${day(d.date)}</span></span><span>${vnd(d.amount)}</span></div>`)}`
      : h`<div><span>Bạn đã đóng đủ các đợt thu.</span></div>`}</div></section>`}
    <section><h2>Quỹ đội</h2>
    <div class="card figures">
      <div><span class="num ${balance < 0 && 'lose'}">${vnd(balance)}</span>Còn trong quỹ</div>
      <div><span class="num">${vnd(income)}</span>Đã thu</div>
      <div><span class="num">${vnd(other('out'))}</span>Đã chi</div>
      <div><span class="num">${vnd(owed(0))}</span>Chưa đóng</div>
    </div></section>
    ${debts.length > 0 && h`<section><h2>Ai chưa đóng</h2><div class="card rows debts">
      ${debts.map((d) => h`<div><span>${d.p.name} <span class="muted">${d.count} đợt</span></span><b>${vnd(d.total)}</b></div>`)}</div></section>`}
    <section>
      <div class="head"><h2>Đợt thu</h2>${canEdit && data.players.some((p) => p.active) && h`<button class="primary" data-act="edit" data-form="due">Tạo đợt thu</button>`}</div>
      ${data.dues.length
        ? h`<div class="card rows">${data.dues.map((d) => {
          const members = data.duePlayers.filter((x) => x.due_id === d.id);
          return h`<details class="due" data-due="${d.id}" ${openDues.has(d.id) ? 'open' : ''}>
            <summary><h3>${d.title}</h3><span>${members.filter((x) => x.paid).length}/${members.length} đã đóng</span></summary>
            <div class="body"><p class="muted">${day(d.date)}, mỗi người ${vnd(d.amount)}.${canEdit && ' Chạm tên để đánh dấu đã đóng.'}</p>
              <div class="chips">${data.players.filter((p) => members.some((x) => x.player_id === p.id)).map((p) => {
                const paid = members.find((x) => x.player_id === p.id).paid;
                return h`<button class="chip ${paid ? 'paid' : ''}" data-act="pay" data-due="${d.id}" data-id="${p.id}" data-paid="${paid}" ${canEdit ? '' : 'disabled'}>${paid ? '✓ ' : ''}${p.name}</button>`;
              })}</div>
              ${canEdit && h`<div><button data-act="edit" data-form="due" data-id="${d.id}">Sửa đợt thu</button></div>`}</div>
          </details>`;
        })}</div>`
        : h`<p class="card empty">Chưa có đợt thu nào.</p>`}
    </section>
    <section>
      <div class="head"><h2>Chi và thu khác</h2>${canEdit && h`<button class="primary" data-act="edit" data-form="transaction">Ghi khoản chi/thu</button>`}</div>
      ${data.transactions.length
        ? h`<div class="card scroll"><table>
          <tr><th class="r">STT</th><th>Ngày</th><th>Nội dung</th><th class="r">Số tiền</th>${canEdit && h`<th></th>`}</tr>
          ${data.transactions.map((t, i) => h`<tr><td class="r">${i + 1}</td><td>${day(t.date)}</td><td>${t.description}</td>
            <td class="r ${t.kind === 'in' ? 'win' : 'lose'}">${t.kind === 'in' ? '+' : '−'}${vnd(t.amount)}</td>
            ${canEdit && h`<td class="r"><button class="link" data-act="edit" data-form="transaction" data-id="${t.id}">Sửa</button></td>`}</tr>`)}
        </table></div>`
        : h`<p class="card empty">Chưa ghi khoản nào.</p>`}
    </section>`;
}

$('#view').addEventListener('toggle', (e) => {
  if (e.target.open) openDues.add(e.target.dataset.due);
  else openDues.delete(e.target.dataset.due);
}, true);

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
        return h`${field('Tên đợt thu', 'title', d?.title, h`required maxlength="100" placeholder="Quỹ tháng 1"`)}
          <div class="two">${dateField(d?.date)}${moneyField(d?.amount)}</div>
          <fieldset><legend>Người phải đóng</legend>${players.map((p) => {
            const member = members.find((x) => x.player_id === p.id);
            return h`<label class="check"><input type="checkbox" name="member" value="${p.id}" ${!d || member ? 'checked' : ''} ${member?.paid ? 'disabled' : ''}>${label(p)}${member?.paid ? ' (đã đóng)' : ''}</label>`;
          })}</fieldset>`;
      },
      read: (f) => ({ title: f.title.value, date: f.date.value, amount: digits(f.amount.value), player_ids: [...f.querySelectorAll('[name=member]:checked')].map((i) => i.value) }),
    },
    transaction: {
      module: 'fund', path: 'transactions', noun: 'khoản này', find: (id) => data.transactions.find((t) => t.id === id),
      body: (t) => h`<label>Loại<select name="kind">${option('out', 'Chi', t?.kind)}${option('in', 'Thu khác (tài trợ, thưởng…)', t?.kind)}</select></label>
        ${field('Nội dung', 'description', t?.description, h`required maxlength="200" placeholder="Tiền sân"`)}
        <div class="two">${dateField(t?.date)}${moneyField(t?.amount)}</div>`,
      read: (f) => ({ kind: f.kind.value, description: f.description.value, date: f.date.value, amount: digits(f.amount.value) }),
    },
  },
  actions: {
    pay: async (el) => {
      el.disabled = true;
      await api('PUT', `dues/${el.dataset.due}/players/${el.dataset.id}`, { paid: el.dataset.paid === '0' });
      await reload();
    },
  },
};
