import account, { lockedView } from './account.js';
import { api } from './lib/api.js';
import { dialog, openDialog, toast } from './lib/dialog.js';
import { $, h, render } from './lib/html.js';
import { can, data, onDraw, reload, show } from './lib/store.js';
import changeHistory from './pages/access/change-history.js';
import loginLog from './pages/access/login-log.js';
import members from './pages/access/members.js';
import permissions from './pages/access/permissions.js';
import teamMembers from './pages/access/team-members.js';
import alumni from './pages/alumni.js';
import fund from './pages/fund.js';
import matches from './pages/matches.js';
import squad from './pages/squad.js';
import stats from './pages/stats.js';
import profile from './profile.js';

// Mỗi trang gồm:
// - hash, view(id): địa chỉ và hàm trả về HTML.
// - needs: có một trong các quyền này mới xem được trang; about: tên phần đó trong câu báo khi bị khoá.
// - section, title: các trang cùng section hiện chung một hàng tab con, title là tên tab.
// - forms: mỗi biểu mẫu khai báo module để biết ai được xoá; keep: các id không cho xoá; saved chạy sau khi lưu xong; mở bằng nút data-act="edit" data-form="<tên>" (thêm data-id để sửa).
// - actions: hàm chạy khi bấm nút có data-act="<tên>".
// Trang đầu là trang mặc định.
const PAGES = [squad, matches, stats, fund, alumni, members, teamMembers, permissions, loginLog, changeHistory];
const FORMS = Object.assign({}, ...PAGES.map((p) => p.forms));
const ACTIONS = Object.assign({
  close: () => dialog.close(),
  edit: (el) => editItem(el.dataset.form, el.dataset.id),
}, account.actions, profile, ...PAGES.map((p) => p.actions));

onDraw(() => {
  const [hash, id] = location.hash.split('/');
  const page = PAGES.find((p) => p.hash === hash) ?? PAGES[0];
  for (const a of document.querySelectorAll('header nav a')) {
    if (a.id === 'access' ? page.section : a.hash === page.hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  $('#auth').hidden = false;
  $('#auth').textContent = data.user ? 'Tài khoản' : 'Đăng nhập';
  // Tab Quản lý truy cập mở tab con đầu tiên mà người xem có quyền, kèm số người chờ duyệt. Không có quyền nào thì ẩn.
  const access = PAGES.find((p) => p.section && p.needs.some(can));
  const waiting = data.users.filter((u) => !u.roles.length).length;
  $('#access').hidden = !access;
  $('#access').href = access?.hash ?? '';
  $('#access').textContent = `Quản lý truy cập${waiting ? ` (${waiting})` : ''}`;
  const tabs = PAGES.filter((p) => page.section && p.section === page.section && p.needs.some(can));
  $('#view').innerHTML = render(page.needs.some(can)
    ? h`${tabs.length > 0 && h`<div><h2>${page.section}</h2><nav class="subnav" aria-label="${page.section}">${tabs.map((p) => h`<a href="${p.hash}" ${p === page ? h`aria-current="page"` : ''}>${p.title}</a>`)}</nav></div>`}${page.view(id)}`
    : lockedView(page.about));
});

function editItem(name, id) {
  const form = FORMS[name];
  const item = id && form.find(id);
  const itemId = id ?? crypto.randomUUID();
  const path = `${form.path}/${itemId}`;
  // ?edit để server báo lỗi nếu mục vừa bị người khác xoá, thay vì tạo lại.
  openDialog(`${item ? 'Sửa' : 'Thêm'} ${form.noun}`, form.body(item), 'Lưu',
    async (f) => {
      await api('PUT', item ? `${path}?edit` : path, form.read(f));
      await form.saved?.(itemId, f);
    },
    item && can(`${form.module}.delete`) && !form.keep?.includes(id) && (async () => {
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
