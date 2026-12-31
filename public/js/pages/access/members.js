import { newKey, newPasswordFields } from '../../account.js';
import { api } from '../../lib/api.js';
import { dialog, openDialog, toast } from '../../lib/dialog.js';
import { option } from '../../lib/fields.js';
import { when } from '../../lib/format.js';
import { $, h } from '../../lib/html.js';
import { can, canGrant, data, label, playerOf } from '../../lib/store.js';
import { canJoin } from './team-members.js';

// Tài khoản đăng ký bằng số điện thoại thì email chỉ là nhãn ba số cuối, nên hiện số đầy đủ.
export const contactOf = (u) => u.phone ?? u.email;
const roleNames = (u) => data.roles.filter((r) => u.roles.includes(r.id)).map((r) => r.name).join(', ');
// Tài khoản có vai trò cao hơn mình thì không sửa được.
export const canEdit = (u) => can('members.edit') && data.roles.filter((r) => u.roles.includes(r.id)).every(canGrant);

function usersView() {
  return h`<section>
    <p class="muted">Mọi người từng đăng nhập vào web. Người chờ duyệt chỉ xem được như khách. Chỉ duyệt người bạn nhận ra.</p>
    ${data.users.length
      ? h`<div class="card rows">${data.users.map((u) => h`<div class="user">
          <div><h3>${u.name}</h3><p class="muted">${contactOf(u)}${u.phone && ' (số chưa xác minh)'}</p>
            <p class="muted">${roleNames(u) || 'Chờ duyệt'}</p>
            <p class="muted">${u.player_id ? `Trong đội bóng: ${label(playerOf(u.player_id))}` : 'Chưa thuộc đội bóng'}</p>
            <p class="muted">Vào lần cuối: ${when(u.last_seen)}</p></div>
          ${canEdit(u) && h`<div class="actions">${canJoin(u) && h`<button data-act="add-to-team" data-id="${u.id}">Thêm vào đội bóng</button>`}<button class="${!u.roles.length && 'primary'}" data-act="edit" data-form="user" data-id="${u.id}">${u.roles.length ? 'Sửa' : 'Duyệt'}</button></div>`}</div>`)}</div>`
      : h`<p class="card empty">Chưa có ai đăng nhập.</p>`}
  </section>`;
}

const userForm = {
  module: 'members', path: 'users', noun: 'tài khoản', find: (id) => data.users.find((u) => u.id === id),
  body: (u) => {
    const taken = new Set(data.users.filter((x) => x.id !== u.id).map((x) => x.player_id));
    const roles = data.roles.filter((r) => r.id !== 'guest');
    // Người đang chờ duyệt được chọn sẵn vai trò Thành viên.
    const checked = (r) => (u.roles.length ? u.roles.includes(r.id) : r.id === 'member' && canGrant(r));
    return h`<p class="muted">${u.name}, ${contactOf(u)}</p>
      <fieldset><legend>Vai trò</legend>${roles.map((r) => h`<label class="check"><input type="checkbox" name="role" value="${r.id}" ${checked(r) ? 'checked' : ''} ${canGrant(r) ? '' : 'disabled'}>${r.name}</label>`)}</fieldset>
      <p class="muted">Chọn nhiều vai trò thì có quyền của tất cả. Bỏ hết thì tài khoản về chờ duyệt.${!roles.every(canGrant) && ' Vai trò bị mờ có quyền mà bạn không có, nên bạn không đổi được.'}</p>
      <label>Trong đội bóng là<select name="player_id">${option('', 'Không thuộc đội bóng', u.player_id ?? '')}${data.players.filter((p) => !taken.has(p.id)).map((p) => option(p.id, label(p), u.player_id))}</select></label>
      ${u.phone && h`<div><button type="button" data-act="reset-password" data-id="${u.id}">Đặt lại mật khẩu</button></div>`}`;
  },
  read: (f) => {
    const admin = $('[name=role][value=admin]', f);
    if (admin.checked && !admin.defaultChecked && !confirm('Cho người này làm quản lý? Họ sẽ sửa, xoá được mọi dữ liệu và cấp quyền cho người khác.')) throw new Error('Chưa lưu.');
    // Ô bị mờ mà đang chọn vẫn được gửi, để không vô tình bỏ vai trò đó.
    return { roles: [...f.querySelectorAll('[name=role]:checked')].map((i) => i.value), player_id: f.player_id.value || null };
  },
  deleteNote: (id) => ` ${contactOf(userForm.find(id))}`,
};

function resetPassword(u) {
  dialog.close();
  openDialog('Đặt lại mật khẩu', h`<p class="muted">${u.name}, ${contactOf(u)}</p>${newPasswordFields()}
    <p class="muted">Người này sẽ bị đăng xuất khỏi mọi máy. Hãy gửi riêng mật khẩu mới cho họ và nhắc họ tự đổi lại.</p>`, 'Đặt lại',
  async (f) => {
    await api('PUT', `users/${u.id}/password`, { key: await newKey(f, u.phone) });
    toast('Đã đặt lại mật khẩu');
  });
}

export default {
  hash: '#thanh-vien',
  section: 'Quản lý truy cập',
  title: 'User hệ thống',
  needs: ['members.view'],
  about: 'danh sách user hệ thống',
  view: usersView,
  forms: { user: userForm },
  actions: { 'reset-password': (el) => resetPassword(userForm.find(el.dataset.id)) },
};
