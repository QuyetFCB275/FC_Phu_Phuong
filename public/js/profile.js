// Hồ sơ cầu thủ: ảnh đại diện, mô tả và biểu mẫu tự sửa hồ sơ của mình.
import { api } from './lib/api.js';
import { dialog, openDialog, toast } from './lib/dialog.js';
import { field, option } from './lib/fields.js';
import { $, h, render } from './lib/html.js';
import { squareAvatar } from './lib/images.js';
import { data, label, playerOf } from './lib/store.js';

export const POSITIONS = { '': 'Chưa rõ', GK: 'Thủ môn', DF: 'Hậu vệ', MF: 'Tiền vệ', FW: 'Tiền đạo' };

export const isMe = (id) => data.me.length > 0 && data.user.player_id === id;

// Chưa có ảnh thì hiện chữ cái đầu của tên gọi, ví dụ "Nguyễn Văn Nam" là N.
export const avatar = (p, size = '') => h`<span class="avatar ${size}">${p?.avatar
  ? h`<img src="/api/players/${p.id}/avatar/${p.avatar}" alt="" loading="lazy">`
  : (p?.name.trim().split(/\s+/).at(-1)[0] ?? '?').toUpperCase()}</span>`;

// Các ô chung cho biểu mẫu của quản lý và biểu mẫu tự sửa.
export const profileFields = (p) => h`<div class="pick-avatar">${avatar(p, 'big')}
    <div class="actions"><button type="button" data-act="pick-avatar">Chọn ảnh</button>
      <button type="button" class="danger-text" data-act="remove-avatar" ${p?.avatar ? '' : 'hidden'}>Bỏ ảnh</button></div>
    <input type="file" name="avatar" accept="image/*" hidden></div>
  ${field('Tên', 'name', p?.name, h`required maxlength="60"`)}
  <div class="two">${field('Số áo', 'number', p?.number, h`type="number" min="0" max="99"`)}
    <label>Vị trí<select name="position">${Object.entries(POSITIONS).map(([k, v]) => option(k, v, p?.position))}</select></label></div>`;
export const bioField = (p) => h`<label>Mô tả<textarea name="bio" rows="4" maxlength="500" placeholder="Biệt danh, chân thuận, sở trường…">${p?.bio}</textarea></label>`;
export const readBasics = (f) => ({ name: f.elements.name.value, number: f.number.value === '' ? null : Number(f.number.value), position: f.position.value });

// Ảnh vừa chọn đã thu nhỏ; null là bỏ ảnh, undefined là không đổi.
const picked = new WeakMap();
export async function saveAvatar(id, form) {
  const blob = picked.get(form);
  if (blob === undefined) return;
  if (blob === null) return void await api('DELETE', `players/${id}/avatar`);
  const body = new FormData();
  body.set('avatar', blob);
  await api('PUT', `players/${id}/avatar`, body);
}
function preview(form, blob) {
  picked.set(form, blob);
  const p = { name: form.elements.name.value || '?' };
  $('.avatar', form).outerHTML = render(avatar(p, 'big'));
  if (blob) {
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    img.onload = () => URL.revokeObjectURL(img.src);
    img.alt = '';
    $('.avatar', form).replaceChildren(img);
  }
  $('[data-act=remove-avatar]', form).hidden = !blob;
}
dialog.addEventListener('change', async (e) => {
  if (e.target.name !== 'avatar' || !e.target.files.length) return;
  const { form, files } = e.target;
  // Ảnh lớn mất một lúc để thu nhỏ, chưa xong mà bấm Lưu thì ảnh sẽ không được gửi.
  const submit = $('.primary', form);
  submit.disabled = true;
  await squareAvatar(files[0]).then((blob) => preview(form, blob)).catch((error) => toast(error.message));
  submit.disabled = false;
  e.target.value = '';
});

export default {
  'pick-avatar': (el) => el.closest('form').elements.avatar.click(),
  'remove-avatar': (el) => preview(el.closest('form'), null),
  'view-player': (el) => {
    const p = playerOf(el.dataset.id);
    dialog.innerHTML = render(h`<form method="dialog"><div class="profile">${avatar(p, 'huge')}
        <h2>${label(p)}</h2><p class="muted">${POSITIONS[p.position]}${!p.active && ', đã nghỉ'}</p></div>
      ${p.bio ? h`<p class="bio">${p.bio}</p>` : h`<p class="muted">Chưa có mô tả.</p>`}
      <div class="actions">${isMe(p.id) && h`<button type="button" class="primary" data-act="my-profile">Sửa hồ sơ của tôi</button>`}<button>Đóng</button></div></form>`);
    dialog.showModal();
  },
  'my-profile': () => {
    dialog.close();
    const id = data.user.player_id;
    const me = { ...playerOf(id), ...data.me[0] };
    openDialog('Hồ sơ của tôi', h`${profileFields(me)}
      ${field('Số điện thoại', 'phone', me.phone, h`type="tel" maxlength="20"`)}${bioField(me)}
      <p class="muted">Ai xem được danh sách này cũng thấy tên, ảnh và mô tả. Số điện thoại chỉ bạn và người được phép mới thấy.</p>`, 'Lưu',
    async (f) => {
      await api('PUT', 'me', { ...readBasics(f), phone: f.phone.value, bio: f.bio.value });
      await saveAvatar(id, f);
    });
  },
};
