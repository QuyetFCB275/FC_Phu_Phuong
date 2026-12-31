// Tab User đội bóng: ai trong đội đã có tài khoản web, và hộp thoại đưa user hệ thống vào đội.
import { api } from '../../lib/api.js';
import { dialog, openDialog } from '../../lib/dialog.js';
import { field, option } from '../../lib/fields.js';
import { $, h } from '../../lib/html.js';
import { can, canGrant, data, label, playerOf } from '../../lib/store.js';
import { avatar, POSITIONS, readBasics } from '../../profile.js';
import { canEdit, contactOf } from './members.js';

const NEW = 'new';
const accountOf = (playerId) => data.users.find((u) => u.player_id === playerId);
const freePlayers = () => data.players.filter((p) => !accountOf(p.id));
// Người đang chờ duyệt được gán luôn vai trò Thành viên, nên phải trao được vai trò đó.
export const canJoin = (u) => !u.player_id && canEdit(u)
  && (u.roles.length > 0 || canGrant(data.roles.find((r) => r.id === 'member')))
  && (can('players.edit') || freePlayers().length > 0);

function teamView() {
  const joined = data.players.filter((p) => accountOf(p.id)).length;
  const canAdd = data.users.some(canJoin);
  return h`<section>
    <div class="head"><p class="muted">${data.players.length} người, ${joined} người đã có tài khoản web.</p>
      <div class="actions">${can('players.edit') && h`<button data-act="edit" data-form="player">Thêm thủ công</button>`}${canAdd && h`<button class="primary" data-act="add-to-team">Thêm từ user hệ thống</button>`}</div></div>
    <p class="muted">Ai chưa từng đăng nhập thì thêm thủ công, khi họ có tài khoản thì gắn sau. Chỉ người đã gắn tài khoản mới tự sửa được hồ sơ của mình.</p>
    ${data.players.length
      ? h`<div class="card rows">${data.players.map((p) => {
        const account = accountOf(p.id);
        return h`<div class="user"><div class="person">${avatar(p)}<div><h3>${label(p)}${!p.active && ' (đã nghỉ)'}</h3>
            <p class="muted">${account ? contactOf(account) : 'Chưa có tài khoản web'}</p></div></div>
          <div class="actions">${!account && canAdd && h`<button data-act="add-to-team" data-player="${p.id}">Gắn tài khoản</button>`}${can('players.edit') && h`<button data-act="edit" data-form="player" data-id="${p.id}">Sửa</button>`}</div></div>`;
      })}</div>`
      : h`<p class="card empty">Đội chưa có ai.</p>`}
  </section>`;
}

// Chỉ hiện ô nhập người mới khi chọn "Người mới". Tắt fieldset để ô Tên bị ẩn không chặn việc gửi.
function syncJoinForm(form) {
  const isNew = form.player_id.value === NEW;
  const fields = $('fieldset', form);
  fields.hidden = fields.disabled = !isNew;
}
dialog.addEventListener('change', (e) => {
  const { form, name } = e.target;
  if (!form || !$('[data-join]', form)) return;
  if (name === 'user_id') form.elements.name.value = data.users.find((u) => u.id === e.target.value).name;
  syncJoinForm(form);
});

function addToTeam({ id, player }) {
  const users = data.users.filter((u) => (id ? u.id === id : canJoin(u)));
  const players = freePlayers();
  const chosen = player ?? (players.length ? '' : NEW);
  openDialog('Thêm vào đội bóng', h`<label>User hệ thống<select name="user_id" data-join>${users.map((u) => option(u.id, `${u.name} (${contactOf(u)})`, id))}</select></label>
    <label>Trong đội bóng là<select name="player_id" required>
      ${option('', 'Chọn người trong đội', chosen)}${can('players.edit') && option(NEW, 'Người mới, chưa có trong danh sách', chosen)}${players.map((p) => option(p.id, label(p), chosen))}</select></label>
    <p class="muted">Tên đã có trong danh sách thì chọn tên đó, để không bị trùng.</p>
    <fieldset class="stack">${field('Tên', 'name', users[0].name, h`required maxlength="60"`)}
      <div class="two">${field('Số áo', 'number', '', h`type="number" min="0" max="99"`)}
        <label>Vị trí<select name="position">${Object.entries(POSITIONS).map(([k, v]) => option(k, v, ''))}</select></label></div></fieldset>
    <p class="muted">Người đang chờ duyệt sẽ được duyệt luôn với vai trò Thành viên.</p>`, 'Thêm vào đội',
  (f) => api('PUT', `users/${f.user_id.value}/player`, f.player_id.value === NEW ? { player: readBasics(f) } : { player_id: f.player_id.value }));
  syncJoinForm($('form', dialog));
}

export default {
  hash: '#user-doi-bong',
  section: 'Quản lý truy cập',
  title: 'User đội bóng',
  needs: ['members.view'],
  about: 'danh sách user đội bóng',
  view: teamView,
  actions: { 'add-to-team': (el) => addToTeam(el.dataset) },
};
