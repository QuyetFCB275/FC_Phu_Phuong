import account from './account.js';
import { api } from './lib/api.js';
import { dialog, openDialog, toast } from './lib/dialog.js';
import { $, h, render } from './lib/html.js';
import { data, onDraw, reload, show } from './lib/store.js';
import alumni from './pages/alumni.js';
import audit from './pages/audit.js';
import fund from './pages/fund.js';
import changeHistory from './pages/history.js';
import matches from './pages/matches.js';
import members from './pages/members.js';
import squad from './pages/squad.js';
import stats from './pages/stats.js';

// Mỗi trang gồm:
// - hash, view(id): địa chỉ và hàm trả về HTML.
// - forms: biểu mẫu mở bằng nút data-act="edit" data-form="<tên>" (thêm data-id để sửa).
// - actions: hàm chạy khi bấm nút có data-act="<tên>".
const PAGES = [squad, matches, stats, fund, alumni, members, audit, changeHistory]; // trang đầu là trang mặc định
const FORMS = Object.assign({}, ...PAGES.map((p) => p.forms));
const ACTIONS = Object.assign({
  close: () => dialog.close(),
  edit: (el) => editItem(el.dataset.form, el.dataset.id),
}, account.actions, ...PAGES.map((p) => p.actions));

onDraw(() => {
  const [hash, id] = location.hash.split('/');
  const page = PAGES.find((p) => p.hash === hash) ?? PAGES[0];
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === page.hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  $('#auth').hidden = false;
  const waiting = data.users.filter((u) => u.role === 'pending').length;
  $('#auth').textContent = data.user ? `Tài khoản${waiting ? ` (${waiting})` : ''}` : 'Đăng nhập';
  $('#view').innerHTML = render(page.view(id));
});

function editItem(name, id) {
  const form = FORMS[name];
  const item = id && form.find(id);
  const path = `${form.path}/${id ?? crypto.randomUUID()}`;
  openDialog(`${item ? 'Sửa' : 'Thêm'} ${form.noun}`, form.body(item), 'Lưu',
    (f) => api('PUT', path, form.read(f)),
    item && (async () => {
      if (!confirm(`Xoá ${form.noun}${form.deleteNote?.(id) ?? ''}? Không khôi phục lại được.`)) throw new Error('Chưa xoá.');
      await form.removeFirst?.(id);
      await api('DELETE', path);
    }));
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  try {
    await ACTIONS[el.dataset.act](el);
  } catch (error) {
    el.disabled = false;
    toast(error.message);
  }
});
window.addEventListener('hashchange', () => { if (data) show(); });

if (new URLSearchParams(location.search).get('login') === 'failed') {
  toast('Đăng nhập Google không thành công, hãy thử lại');
  history.replaceState(null, '', '/');
}
reload().catch((e) => { $('#view').innerHTML = render(h`<p class="card empty">${e.message}. Tải lại trang để thử lại.</p>`); });
