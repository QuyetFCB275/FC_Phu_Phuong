import { h } from '../lib/html.js';
import { ranking, teamRecord } from '../lib/stats.js';
import { data, show } from '../lib/store.js';

let sortBy = 'goals';
const STAT_COLUMNS = { played: 'Trận', goals: 'Bàn', assists: 'Kiến tạo', yellow: 'Thẻ vàng', red: 'Thẻ đỏ' };
function statsView() {
  const team = teamRecord(data.matches);
  const rows = ranking(data.players, data.stats, sortBy);
  return h`<section><h2>Thành tích đội</h2>
    <div class="card figures">
      <div><span class="num">${team.played}</span>Trận</div>
      <div><span class="num win">${team.won}</span>Thắng</div>
      <div><span class="num">${team.drawn}</span>Hoà</div>
      <div><span class="num lose">${team.lost}</span>Thua</div>
      <div><span class="num">${team.scored}–${team.conceded}</span>Bàn thắng–thua</div>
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
  needs: ['stats.view'],
  about: 'thống kê',
  view: statsView,
  actions: {
    sort: (el) => { sortBy = el.dataset.key; show(); },
  },
};
