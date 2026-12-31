import { adminOnly, ROLES } from '../account.js';
import { api } from '../lib/api.js';
import { toast } from '../lib/dialog.js';
import { option } from '../lib/fields.js';
import { when } from '../lib/format.js';
import { $, h } from '../lib/html.js';
import { data, reload } from '../lib/store.js';

function usersView() {
  if (!data.admin) return adminOnly;
  return h`<section><h2>Thành viên</h2>
    <p class="muted">Người chờ duyệt chưa xem được quỹ và ảnh. Chỉ duyệt người bạn nhận ra email.</p>
    ${data.users.length
      ? h`<div class="card rows">${data.users.map((u) => h`<div class="user">
          <div><h3>${u.name}</h3><p class="muted">${u.email}</p><p class="muted">Vào lần cuối: ${when(u.last_seen)}</p></div>
          <div class="actions">${u.role === 'pending' && h`<button class="primary" data-act="approve" data-id="${u.id}">Duyệt</button>`}
            <select data-role-of="${u.id}" aria-label="Quyền của ${u.name}">${Object.entries(ROLES).map(([k, v]) => option(k, v, u.role))}</select>
            <button class="danger" data-act="delete-user" data-id="${u.id}">Xoá</button></div></div>`)}</div>`
      : h`<p class="card empty">Chưa có ai đăng nhập bằng Google.</p>`}
  </section>`;
}

$('#view').addEventListener('change', async (e) => {
  const { roleOf } = e.target.dataset;
  if (!roleOf) return;
  const user = data.users.find((u) => u.id === roleOf);
  if (e.target.value !== 'admin' || confirm(`Cho ${user.email} làm quản lý? Người này sẽ sửa, xoá được mọi dữ liệu và cấp quyền cho người khác.`)) {
    await api('PUT', `users/${roleOf}`, { role: e.target.value }).catch((error) => toast(error.message));
  }
  await reload();
});

export default {
  hash: '#thanh-vien',
  view: usersView,
  actions: {
    approve: async (el) => {
      el.disabled = true;
      await api('PUT', `users/${el.dataset.id}`, { role: 'member' });
      await reload();
    },
    'delete-user': async (el) => {
      const user = data.users.find((u) => u.id === el.dataset.id);
      if (!confirm(`Xoá tài khoản ${user.email}? Người này vẫn có thể đăng nhập lại và chờ duyệt.`)) return;
      await api('DELETE', `users/${user.id}`);
      await reload();
    },
  },
};
