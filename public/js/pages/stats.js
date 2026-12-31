import { sum } from '../lib/format.js';
import { h } from '../lib/html.js';
import { data, show } from '../lib/store.js';
import { resultOf } from './matches.js';

let sortBy = 'goals';
const STAT_COLUMNS = { played: 'Trận', goals: 'Bàn', assists: 'Kiến tạo', yellow: 'Thẻ vàng', red: 'Thẻ đỏ' };
function statsView() {
  const count = (r) => data.matches.filter((m) => resultOf(m) === r).length;
  const rows = data.players.map((p) => {
    const mine = data.stats.filter((s) => s.player_id === p.id);
    const row = { p, played: mine.length };
    for (const f of ['goals', 'assists', 'yellow', 'red']) row[f] = sum(mine, (s) => s[f]);
    return row;
  }).filter((r) => r.played).sort((a, b) => b[sortBy] - a[sortBy] || b.goals - a.goals || b.assists - a.assists || a.played - b.played);
  return h`<section><h2>Thành tích đội</h2>
    <div class="card figures">
      <div><span class="num">${data.matches.length}</span>Trận</div>
      <div><span class="num win">${count(1)}</span>Thắng</div>
      <div><span class="num">${count(0)}</span>Hoà</div>
      <div><span class="num lose">${count(-1)}</span>Thua</div>
      <div><span class="num">${sum(data.matches, (m) => m.goals_for)}–${sum(data.matches, (m) => m.goals_against)}</span>Bàn thắng–thua</div>
    </div></section>
    <section><h2>Bảng xếp hạng cầu thủ</h2>
    ${rows.length
      ? h`<div class="card scroll"><table>
        <tr><th class="r">STT</th><th>Tên</th>${Object.entries(STAT_COLUMNS).map(([key, title]) => h`<th class="r" ${key === sortBy ? h`aria-sort="descending"` : ''}><button data-act="sort" data-key="${key}">${title}${key === sortBy && ' ↓'}</button></th>`)}</tr>
        ${rows.map((r, i) => h`<tr><td class="r">${i + 1}</td><td>${r.p.name}</td>${Object.keys(STAT_COLUMNS).map((key) => h`<td class="r">${key === sortBy ? h`<span class="num">${r[key]}</span>` : r[key]}</td>`)}</tr>`)}
      </table></div>`
      : h`<p class="card empty">Chưa có số liệu. Thống kê tự tính từ các trận đã nhập.</p>`}
  </section>`;
}

export default {
  hash: '#thong-ke',
  view: statsView,
  actions: {
    sort: (el) => { sortBy = el.dataset.key; show(); },
  },
};
