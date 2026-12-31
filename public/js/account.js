// Nút tài khoản ở đầu trang: đăng nhập, đăng xuất, lối vào các trang của quản lý.
import { api } from './lib/api.js';
import { dialog, openDialog } from './lib/dialog.js';
import { field } from './lib/fields.js';
import { h, render } from './lib/html.js';
import { data, label, playerOf, reload } from './lib/store.js';

export const ROLES = { pending: 'Chờ duyệt', member: 'Thành viên', admin: 'Quản lý' };

// Thay cho nội dung trang khi người xem chưa đủ quyền.
export const lockedView = (what) => h`<section class="card empty"><p>${data.user ? `Tài khoản của bạn đang chờ quản lý duyệt. Được duyệt rồi bạn sẽ xem được ${what}.` : `Chỉ thành viên của đội xem được ${what}.`}</p>
  ${!data.user && h`<button class="primary" data-act="auth">Đăng nhập</button>`}</section>`;
export const adminOnly = h`<p class="card empty">Chỉ quản lý xem được trang này.</p>`;

const GOOGLE_LOGO = h`<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

export default {
  actions: {
    auth: () => {
      if (!data.user) {
        openDialog('Đăng nhập', h`${data.googleLogin && h`<a class="google" href="/api/auth/google">${GOOGLE_LOGO}Đăng nhập bằng Google</a>
            <p class="muted">Lần đầu đăng nhập sẽ tự tạo tài khoản, sau đó chờ quản lý duyệt.</p><hr>`}
          ${field('Mật khẩu quản lý', 'password', '', h`type="password" autocomplete="current-password" required`)}`, 'Vào bằng mật khẩu',
        (f) => api('POST', 'login', { password: f.password.value }));
        return;
      }
      dialog.innerHTML = render(h`<form method="dialog"><h2>${data.user.name}</h2>
        <p class="muted">${data.user.email ? `${data.user.email}, ${ROLES[data.user.role].toLowerCase()}` : 'Đang dùng mật khẩu quản lý'}</p>
        ${data.me.length > 0 && h`<p>Bạn là cầu thủ <b>${label(playerOf(data.user.player_id))}</b>.</p><div class="actions"><button type="button" data-act="my-phone">Sửa số điện thoại của tôi</button></div>`}
        ${data.admin && h`<div class="actions"><button type="button" data-act="go" data-hash="#thanh-vien">Thành viên${data.users.some((u) => u.role === 'pending') && ` (${data.users.filter((u) => u.role === 'pending').length} chờ duyệt)`}</button><button type="button" data-act="go" data-hash="#nhat-ky">Nhật ký đăng nhập</button><button type="button" data-act="go" data-hash="#lich-su">Lịch sử thay đổi</button></div>`}
        <div class="actions"><button type="button" class="danger-text" data-act="logout">Đăng xuất</button><button>Đóng</button></div></form>`);
      dialog.showModal();
    },
    'my-phone': () => {
      dialog.close();
      openDialog('Số điện thoại của tôi', h`${field('Số điện thoại', 'phone', data.me[0].phone, h`type="tel" maxlength="20"`)}<p class="muted">Chỉ bạn và quản lý xem được.</p>`, 'Lưu',
        (f) => api('PUT', 'me/phone', { phone: f.phone.value }));
    },
    logout: async () => {
      await api('POST', 'logout', {});
      dialog.close();
      await reload();
    },
    go: (el) => { dialog.close(); location.hash = el.dataset.hash; },
  },
};
