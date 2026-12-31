import { dialog } from '../../lib/dialog.js';
import { field } from '../../lib/fields.js';
import { h } from '../../lib/html.js';
import { GUEST_PERMISSIONS, MODULES } from '../../lib/permissions.js';
import { can, canGrant, data } from '../../lib/store.js';

const GROUPS = [...new Set(MODULES.map((m) => m.group))];
const findRole = (id) => data.roles.find((r) => r.id === id);

function summary(role, module) {
  if (role.id === 'admin') return 'Mọi quyền';
  const names = Object.entries(module.actions).filter(([action]) => role.permissions.includes(`${module.id}.${action}`)).map(([, name]) => name);
  const text = names.join(', ').toLowerCase();
  return text ? text[0].toUpperCase() + text.slice(1) : '–';
}

function holders(role) {
  if (role.id === 'guest') return 'Tự áp dụng cho mọi người mở web';
  const count = can('members.view') && `${data.users.filter((u) => u.roles.includes(role.id)).length} người đang có vai trò này`;
  return [role.id === 'admin' && 'Mọi quyền', count].filter(Boolean).join(', ');
}

function rolesView() {
  return h`<section>
    <div class="head"><p class="muted">Mỗi người có thể có nhiều vai trò, quyền của các vai trò được cộng dồn.</p>
      ${can('roles.edit') && h`<button class="primary" data-act="edit" data-form="role">Thêm vai trò</button>`}</div>
    <div class="card rows">${data.roles.map((r) => h`<div class="user">
      <div><h3>${r.name}</h3><p class="muted">${holders(r)}</p></div>
      ${r.id !== 'admin' && can('roles.edit') && canGrant(r) && h`<button class="link" data-act="edit" data-form="role" data-id="${r.id}">Sửa</button>`}</div>`)}</div>
  </section>
  <section><h2>Quyền của từng vai trò</h2>
    <div class="card scroll"><table class="matrix">
      <tr><th class="r">STT</th><th>Module</th>${data.roles.map((r) => h`<th>${r.name}</th>`)}</tr>
      ${GROUPS.map((group) => h`<tr><th class="group" colspan="${data.roles.length + 2}">${group}</th></tr>
        ${MODULES.map((m, i) => m.group === group && h`<tr><td class="r">${i + 1}</td><td class="nowrap">${m.name}</td>${data.roles.map((r) => h`<td>${summary(r, m)}</td>`)}</tr>`)}`)}
    </table></div>
  </section>`;
}

const roleForm = {
  path: 'roles', module: 'roles', noun: 'vai trò', find: findRole, keep: ['guest', 'member'],
  body: (role) => {
    const guest = role?.id === 'guest';
    // Vai trò Khách chỉ hiện những quyền được phép cấp cho người lạ.
    const modules = MODULES.map((m) => ({
      ...m,
      choices: Object.entries(m.actions).map(([action, name]) => ({ id: `${m.id}.${action}`, name })).filter((c) => !guest || GUEST_PERMISSIONS.includes(c.id)),
    })).filter((m) => m.choices.length);
    const locked = modules.some((m) => m.choices.some((c) => !can(c.id)));
    return h`${field('Tên vai trò', 'name', role?.name, h`required maxlength="40" ${guest ? 'readonly' : ''}`)}
      ${guest && h`<p class="muted">Ai mở web cũng có quyền này, kể cả người chưa đăng nhập.</p>`}
      ${locked && h`<p class="muted">Ô bị mờ là quyền bạn không có, nên bạn không đổi được.</p>`}
      ${GROUPS.filter((group) => modules.some((m) => m.group === group)).map((group) => h`<fieldset><legend>${group}</legend>
        ${modules.filter((m) => m.group === group).map((m) => h`<div class="perms" role="group" aria-label="${m.name}"><span class="muted">${m.name}</span>
          ${m.choices.map((c) => h`<label class="check"><input type="checkbox" name="permission" value="${c.id}" ${role?.permissions.includes(c.id) ? 'checked' : ''} ${can(c.id) ? '' : 'disabled'}>${c.name}</label>`)}</div>`)}
      </fieldset>`)}`;
  },
  read: (f) => ({ name: f.name.value, permissions: [...f.querySelectorAll('[name=permission]:checked')].map((i) => i.value) }),
  deleteNote: (id) => ` ${findRole(id).name}`,
};

// Theo đúng withView(): chọn việc bất kỳ thì tự chọn "Xem", chọn "Xoá" thì tự chọn "Sửa", và bỏ thì ngược lại.
dialog.addEventListener('input', (e) => {
  const row = e.target.closest('.perms');
  if (!row) return;
  const [view, ...others] = row.querySelectorAll('[name=permission]');
  const [edit, remove] = ['edit', 'delete'].map((action) => others.find((i) => i.value.endsWith(`.${action}`)));
  if (e.target === view && !view.checked) others.forEach((i) => { i.checked = false; });
  if (e.target === edit && !edit.checked && remove) remove.checked = false;
  if (remove?.checked) edit.checked = true;
  if (others.some((i) => i.checked)) view.checked = true;
});

export default {
  hash: '#phan-quyen',
  section: 'Quản lý truy cập',
  title: 'Phân quyền',
  needs: ['roles.view'],
  about: 'phần phân quyền',
  view: rolesView,
  forms: { role: roleForm },
};
