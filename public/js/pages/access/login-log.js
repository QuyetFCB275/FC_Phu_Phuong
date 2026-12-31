import { when } from '../../lib/format.js';
import { h } from '../../lib/html.js';
import { data } from '../../lib/store.js';

function device(ua) {
  const find = (pairs) => pairs.find(([, pattern]) => pattern.test(ua))?.[0];
  const os = find([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Mac OS/], ['Linux', /Linux/]]);
  const browser = find([['Zalo', /Zalo/i], ['Facebook', /FBAN|FBAV/], ['Cốc Cốc', /coc_coc/i], ['Edge', /Edg/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]);
  return [browser, os].filter(Boolean).join(', ') || 'Không rõ';
}

function loginsView() {
  return h`<section>
    <p class="muted">200 lần gần nhất, giữ trong 90 ngày. Khách xem web mà không đăng nhập thì không có ở đây.</p>
    ${data.logins.length
      ? h`<div class="card scroll"><table>
        <tr><th class="r">STT</th><th>Thời gian</th><th>Ai</th><th>Kết quả</th><th>Thiết bị</th><th>Địa chỉ IP</th></tr>
        ${data.logins.map((l, i) => h`<tr><td class="r">${i + 1}</td><td class="nowrap">${when(l.at)}</td>
          <td>${l.method === 'google' ? h`${l.name}<br><span class="muted">${l.email}</span>` : 'Mật khẩu quản lý'}</td>
          <td class="nowrap ${l.ok ? 'win' : 'lose'}">${l.ok ? 'Thành công' : 'Sai mật khẩu'}</td>
          <td class="nowrap" title="${l.user_agent}">${device(l.user_agent)}</td><td class="nowrap">${l.ip}</td></tr>`)}
      </table></div>`
      : h`<p class="card empty">Chưa có lần đăng nhập nào.</p>`}
  </section>`;
}

export default {
  hash: '#nhat-ky',
  section: 'Quản lý truy cập',
  title: 'Nhật ký đăng nhập',
  needs: ['logins.view'],
  about: 'nhật ký đăng nhập',
  view: loginsView,
};
