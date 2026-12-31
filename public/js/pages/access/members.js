import { option } from '../../lib/fields.js';
import { when } from '../../lib/format.js';
import { $, h } from '../../lib/html.js';
import { can, canGrant, data, label, playerOf } from '../../lib/store.js';

const roleNames = (u) => data.roles.filter((r) => u.roles.includes(r.id)).map((r) => r.name).join(', ');
// Tài khoản có vai trò cao hơn mình thì không sửa được.
const canEdit = (u) => can('members.edit') && data.roles.filter((r) => u.roles.includes(r.id)).every(canGrant);

function usersView() {
  return h`<section>
    <p class="muted">Người chờ duyệt chỉ xem được như khách. Chỉ duyệt người bạn nhận ra email.</p>
    ${data.users.length
      ? h`<div class="card rows">${data.users.map((u) => h`<div class="user">
          <div><h3>${u.name}</h3><p class="muted">${u.email}</p>
            <p class="muted">${roleNames(u) || 'Chờ duyệt'}${u.player_id && `, là cầu thủ ${label(playerOf(u.player_id))}`}</p>
            <p class="muted">Vào lần cuối: ${when(u.last_seen)}</p></div>
          ${canEdit(u) && h`<div class="actions"><button class="${!u.roles.length && 'primary'}" data-act="edit" data-form="user" data-id="${u.id}">${u.roles.length ? 'Sửa' : 'Duyệt'}</button></div>`}</div>`)}</div>`
      : h`<p class="card empty">Chưa có ai đăng nhập bằng Google.</p>`}
  </section>`;
}

const userForm = {
  module: 'members', path: 'users', noun: 'tài khoản', find: (id) => data.users.find((u) => u.id === id),
  body: (u) => {
    const taken = new Set(data.users.filter((x) => x.id !== u.id).map((x) => x.player_id));
    const roles = data.roles.filter((r) => r.id !== 'guest');
    // Người đang chờ duyệt được chọn sẵn vai trò Thành viên.
    const checked = (r) => (u.roles.length ? u.roles.includes(r.id) : r.id === 'member' && canGrant(r));
    return h`<p class="muted">${u.name}, ${u.email}</p>
      <fieldset><legend>Vai trò</legend>${roles.map((r) => h`<label class="check"><input type="checkbox" name="role" value="${r.id}" ${checked(r) ? 'checked' : ''} ${canGrant(r) ? '' : 'disabled'}>${r.name}</label>`)}</fieldset>
      <p class="muted">Chọn nhiều vai trò thì có quyền của tất cả. Bỏ hết thì tài khoản về chờ duyệt.${!roles.every(canGrant) && ' Vai trò bị mờ có quyền mà bạn không có, nên bạn không đổi được.'}</p>
      <label>Là cầu thủ<select name="player_id">${option('', 'Không gắn với cầu thủ nào', u.player_id ?? '')}${data.players.filter((p) => !taken.has(p.id)).map((p) => option(p.id, label(p), u.player_id))}</select></label>`;
  },
  read: (f) => {
    const admin = $('[name=role][value=admin]', f);
    if (admin.checked && !admin.defaultChecked && !confirm('Cho người này làm quản lý? Họ sẽ sửa, xoá được mọi dữ liệu và cấp quyền cho người khác.')) throw new Error('Chưa lưu.');
    // Ô bị mờ mà đang chọn vẫn được gửi, để không vô tình bỏ vai trò đó.
    return { roles: [...f.querySelectorAll('[name=role]:checked')].map((i) => i.value), player_id: f.player_id.value || null };
  },
  deleteNote: (id) => ` ${userForm.find(id).email}`,
};

export default {
  hash: '#thanh-vien',
  section: 'Quản lý truy cập',
  title: 'Thành viên',
  needs: ['members.view'],
  about: 'danh sách thành viên',
  view: usersView,
  forms: { user: userForm },
};
