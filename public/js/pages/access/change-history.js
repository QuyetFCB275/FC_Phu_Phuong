import { groupChanges } from '../../lib/changes.js';
import { when } from '../../lib/format.js';
import { h } from '../../lib/html.js';
import { data } from '../../lib/store.js';

function historyView() {
  return h`<section>
    <p class="muted">200 lần lưu gần nhất, giữ trong một năm. Sửa cùng một mục nhiều lần trong 10 phút thì gộp thành một dòng.</p>
    ${data.changes.length
      ? h`<div class="card scroll"><table>
        <tr><th class="r">STT</th><th>Thời gian</th><th>Ai</th><th>Việc</th><th>Chi tiết</th></tr>
        ${groupChanges(data.changes).map((c, i) => h`<tr><td class="r">${i + 1}</td><td class="nowrap">${when(c.at)}</td>
          <td>${c.email ? h`${c.who}<br><span class="muted">${c.email}</span>` : 'Mật khẩu quản lý'}</td>
          <td>${c.action} ${c.what}${c.title && h`<br><b>${c.title}</b>`}</td>
          <td>${c.lines.map((line) => h`<div>${line}</div>`)}</td></tr>`)}
      </table></div>`
      : h`<p class="card empty">Chưa có thay đổi nào.</p>`}
  </section>`;
}

export default {
  hash: '#lich-su',
  section: 'Quản lý truy cập',
  title: 'Lịch sử thay đổi',
  needs: ['history.view'],
  about: 'lịch sử thay đổi',
  view: historyView,
};
