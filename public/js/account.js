// Nút tài khoản ở đầu trang: đăng nhập, đăng ký, đổi mật khẩu, đăng xuất.
import { api } from './lib/api.js';
import { dialog, openDialog, toast } from './lib/dialog.js';
import { field } from './lib/fields.js';
import { h, render } from './lib/html.js';
import { normalizePhone, passwordKey } from './lib/phone.js';
import { data, label, playerOf, reload } from './lib/store.js';

// Thay cho nội dung trang khi người xem chưa đủ quyền. about là tên phần đó, ví dụ 'quỹ đội'.
export function lockedView(about) {
  if (!data.user) return h`<section class="card empty"><p>Bạn cần đăng nhập để xem ${about}.</p><button class="primary" data-act="auth">Đăng nhập</button></section>`;
  return h`<p class="card empty">${data.user.roles.length
    ? `Vai trò của bạn chưa được xem ${about}. Hãy nhờ quản lý cấp quyền.`
    : `Tài khoản của bạn đang chờ quản lý duyệt. Được duyệt rồi bạn mới có thể xem ${about}.`}</p>`;
}

const GOOGLE_LOGO = h`<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

const phoneField = () => field('Số điện thoại', 'phone', '', h`type="tel" autocomplete="username" maxlength="20" required`);
// Hai ô đặt mật khẩu mới, dùng chung cho đăng ký, đổi và đặt lại mật khẩu.
export const newPasswordFields = () => h`${field('Mật khẩu mới (ít nhất 8 ký tự)', 'new_password', '', h`type="password" autocomplete="new-password" minlength="8" maxlength="100" required`)}
  ${field('Nhập lại mật khẩu mới', 'repeat', '', h`type="password" autocomplete="new-password" required`)}`;
export function newKey(f, phone) {
  // Server chỉ nhận mã băm nên không biết mật khẩu dài bao nhiêu, phải kiểm tra ở đây.
  if (f.new_password.value.length < 8) throw new Error('Mật khẩu phải có ít nhất 8 ký tự.');
  if (f.new_password.value !== f.repeat.value) throw new Error('Hai lần nhập mật khẩu chưa giống nhau.');
  return passwordKey(phone, f.new_password.value);
}
function readPhone(f) {
  const phone = normalizePhone(f.phone.value);
  if (!phone) throw new Error('Số điện thoại phải là số di động Việt Nam gồm 10 chữ số.');
  return phone;
}

export default {
  actions: {
    auth: () => {
      if (!data.user) {
        openDialog('Đăng nhập', h`${data.googleLogin && h`<a class="google" href="/api/auth/google">${GOOGLE_LOGO}Đăng nhập bằng Google</a>
            <p class="muted">Lần đầu vào bằng Google sẽ tự có tài khoản, sau đó chờ quản lý duyệt.</p><hr>`}
          ${phoneField()}${field('Mật khẩu', 'password', '', h`type="password" autocomplete="current-password" required`)}
          <p class="muted">Quên mật khẩu thì nhờ quản lý đội đặt lại.</p>
          <div class="links"><button type="button" class="link" data-act="register">Đăng ký bằng số điện thoại</button><button type="button" class="link" data-act="manager-login">Dùng mật khẩu quản lý</button></div>`, 'Đăng nhập',
        async (f) => {
          const phone = readPhone(f);
          await api('POST', 'login/phone', { phone, key: await passwordKey(phone, f.password.value) });
        });
        return;
      }
      const player = playerOf(data.user.player_id);
      dialog.innerHTML = render(h`<form method="dialog"><h2>${data.user.name}</h2>
        <p class="muted">${data.user.email || 'Đang dùng mật khẩu quản lý'}</p>
        <p>Vai trò: ${data.user.roles.map((r) => r.name).join(', ') || 'đang chờ duyệt'}</p>
        ${data.me.length > 0 && h`${player && h`<p>Bạn là cầu thủ <b>${label(player)}</b>.</p>`}<div class="actions"><button type="button" data-act="my-profile">Sửa hồ sơ của tôi</button></div>`}
        ${data.user.phone && data.user.roles.length > 0 && h`<div class="actions"><button type="button" data-act="change-password">Đổi mật khẩu</button></div>`}
        <div class="actions"><button type="button" class="danger-text" data-act="logout">Đăng xuất</button><button>Đóng</button></div></form>`);
      dialog.showModal();
    },
    register: () => {
      dialog.close();
      openDialog('Đăng ký', h`${field('Họ tên', 'name', '', h`autocomplete="name" maxlength="60" required`)}${phoneField()}${newPasswordFields()}
        <p class="muted">Dùng tên thật để quản lý nhận ra và duyệt cho bạn. Số điện thoại chỉ quản lý thấy.</p>`, 'Đăng ký',
      async (f) => {
        const phone = readPhone(f);
        await api('POST', 'register', { name: f.elements.name.value, phone, key: await newKey(f, phone) });
        toast('Đã đăng ký. Hãy nhắn quản lý duyệt cho bạn.');
      });
    },
    'manager-login': () => {
      dialog.close();
      openDialog('Vào bằng mật khẩu quản lý', field('Mật khẩu quản lý', 'password', '', h`type="password" autocomplete="current-password" required`), 'Đăng nhập',
        (f) => api('POST', 'login', { password: f.password.value }));
    },
    'change-password': () => {
      dialog.close();
      openDialog('Đổi mật khẩu', h`${field('Mật khẩu hiện tại', 'password', '', h`type="password" autocomplete="current-password" required`)}${newPasswordFields()}
        <p class="muted">Các máy khác đang đăng nhập tài khoản này sẽ bị đăng xuất.</p>`, 'Đổi mật khẩu',
      async (f) => {
        const { phone } = data.user;
        const key = await newKey(f, phone);
        await api('PUT', 'me/password', { old_key: await passwordKey(phone, f.password.value), key });
        toast('Đã đổi mật khẩu');
      });
    },
    logout: async () => {
      await api('POST', 'logout', {});
      dialog.close();
      await reload();
    },
  },
};
