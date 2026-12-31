import { adminOnly, ROLES } from '../account.js';
import { option } from '../lib/fields.js';
import { when } from '../lib/format.js';
import { h } from '../lib/html.js';
import { data, label, playerOf } from '../lib/store.js';

function usersView() {
  if (!data.admin) return adminOnly;
  return h`<section><h2>Thành viên</h2>
    <p class="muted">Người chờ duyệt chưa xem được quỹ và ảnh. Chỉ duyệt người bạn nhận ra email.</p>
    ${data.users.length
      ? h`<div class="card rows">${data.users.map((u) => h`<div class="user">
          <div><h3>${u.name}</h3><p class="muted">${u.email}</p>
            <p class="muted">${ROLES[u.role]}${u.player_id && `, là cầu thủ ${label(playerOf(u.player_id))}`}</p><p class="muted">Vào lần cuối: ${when(u.last_seen)}</p></div>
          <div class="actions"><button class="${u.role === 'pending' && 'primary'}" data-act="edit" data-form="user" data-id="${u.id}">${u.role === 'pending' ? 'Duyệt' : 'Sửa'}</button></div></div>`)}</div>`
      : h`<p class="card empty">Chưa có ai đăng nhập bằng Google.</p>`}
  </section>`;
}

const userForm = {
  path: 'users', noun: 'tài khoản', find: (id) => data.users.find((u) => u.id === id),
  body: (u) => {
    const taken = new Set(data.users.filter((x) => x.id !== u.id).map((x) => x.player_id));
    return h`<p class="muted">${u.name}, ${u.email}</p>
      <label>Quyền<select name="role" data-was="${u.role}">${Object.entries(ROLES).map(([k, v]) => option(k, v, u.role === 'pending' ? 'member' : u.role))}</select></label>
      <label>Là cầu thủ<select name="player_id">${option('', 'Không gắn với cầu thủ nào', u.player_id ?? '')}${data.players.filter((p) => !taken.has(p.id)).map((p) => option(p.id, label(p), u.player_id))}</select></label>`;
  },
  read: (f) => {
    if (f.role.value === 'admin' && f.role.dataset.was !== 'admin' && !confirm('Cho người này làm quản lý? Họ sẽ sửa, xoá được mọi dữ liệu và cấp quyền cho người khác.')) throw new Error('Chưa lưu.');
    return { role: f.role.value, player_id: f.player_id.value || null };
  },
  deleteNote: (id) => ` ${userForm.find(id).email}`,
};

export default {
  hash: '#thanh-vien',
  view: usersView,
  forms: { user: userForm },
};
