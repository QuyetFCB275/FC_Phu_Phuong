# FC Phú Phương: hướng dẫn cho agent

> Created: 2026-12-31 14:37 · Updated: 2026-12-31 17:07

Web quản lý đội bóng phong trào. Người dùng là thành viên đội, đa số mở bằng điện thoại. Giao diện, câu báo lỗi và chú thích code đều viết bằng tiếng Việt.

- **Online:** https://fc-phu-phuong.fc-phu-phuong.workers.dev
- **Nền tảng:** Cloudflare Workers, D1 (SQLite), KV để lưu ảnh. Gói miễn phí.
- **Giao diện:** JavaScript thuần, ES modules, không có bước build.

## Quy tắc của chủ dự án

<!-- Chủ dự án bổ sung ở đây. Khi mâu thuẫn với phần dưới thì phần này được ưu tiên. -->

- README.md chỉ mô tả tính năng cho người dùng, không viết về code hay cách deploy.
- Sửa lỗi hoặc làm tính năng xong một module thì tự làm hết theo thứ tự sau, không cần hỏi: chạy toàn bộ test, deploy theo skill `/deploy`, kiểm tra bản online, rồi cuối cùng mới cập nhật tài liệu, commit và push. Trước khi push phải kiểm tra không có mật khẩu hay khoá bí mật. Ngoại lệ duy nhất: migration có xoá dữ liệu (`DROP`, `DELETE`, tạo lại bảng) thì nói rõ ảnh hưởng và chờ chủ dự án đồng ý. Chỉ sửa tài liệu hoặc test thì không cần deploy.
- Việc có từ hai phần tách được nhau (ví dụ server và giao diện) thì tự chia cho nhiều agent làm song song, không cần hỏi. Mỗi agent chỉ sửa file của phần mình; người điều phối ghép lại, chạy toàn bộ test, deploy, rồi mới giao phần tài liệu, commit và push.

## Lệnh

| STT | Lệnh | Việc |
|---|---|---|
| 1 | `npm run dev` | Chạy trên máy tại http://localhost:8787 |
| 2 | `npm test` | Chạy toàn bộ test, mất khoảng nửa phút |
| 3 | `node --test test/fund.test.js` | Chạy test của một tính năng |
| 4 | `npm run db:local` | Áp dụng migration mới vào database trên máy |

Đưa lên mạng: tự làm khi web có thay đổi và toàn bộ test đã qua, trước khi commit, theo skill `/deploy`.

## Code nằm ở đâu

| STT | Module | Tính năng | Server | Giao diện | Test |
|---|---|---|---|---|---|
| 1 | `players` | Cầu thủ, hồ sơ cá nhân, đội hình (tab Thành viên đội bóng) | `src/features/players.js` | `public/js/pages/squad.js`, `public/js/profile.js` | `test/players.test.js` |
| 2 | `matches` | Kết quả | `src/features/matches.js` | `public/js/pages/matches.js` | `test/matches.test.js` |
| 3 | `stats` | Thống kê | Không có, tính từ dữ liệu trận | `public/js/pages/stats.js`, `public/js/lib/stats.js` | `test/stats.test.js` |
| 4 | `fund` | Quỹ | `src/features/fund.js` | `public/js/pages/fund.js`, `public/js/lib/fund.js` | `test/fund.test.js` |
| 5 | `alumni` | Alumni | `src/features/alumni.js` | `public/js/pages/alumni.js` | `test/alumni.test.js` |
| 6 | `access-management` | Quản lý truy cập, gồm 6 tính năng con ở bảng dưới | `src/features/access/` | `public/js/pages/access/` | `test/access-*.test.js` |

Tính năng con của `access-management` có tên file giống nhau ở mọi nơi: `src/features/access/<tên>.js`, `public/js/pages/access/<tên>.js`, `test/access-<tên>.test.js`, `specs/access-management/<tên>/`.

| STT | Tên | Tính năng | Quyền | File khác cần biết |
|---|---|---|---|---|
| 1 | `sign-in` | Đăng ký bằng số điện thoại, đăng nhập, đăng xuất | Ai cũng dùng được | Giao diện ở `public/js/account.js`, phiên ở `src/lib/session.js`, số điện thoại và băm mật khẩu ở `public/js/lib/phone.js` |
| 2 | `members` | Tab User hệ thống: duyệt tài khoản, gán vai trò | `members.*` | |
| 3 | `team-members` | Tab User đội bóng: đưa tài khoản vào đội, thêm người chưa từng đăng nhập | `members.*`, tạo người mới cần thêm `players.edit` | Dùng chung bảng `players` với module `players` |
| 4 | `permissions` | Vai trò và quyền của từng vai trò | `roles.*` | `public/js/lib/permissions.js`, `src/lib/grants.js` |
| 5 | `login-log` | Nhật ký đăng nhập | `logins.view` | |
| 6 | `change-history` | Lịch sử thay đổi | `history.view` | `src/lib/history.js`, `public/js/lib/changes.js` |

Test phân quyền của cả web nằm ở `test/access-matrix.test.js`.

Quy tắc đang áp dụng của từng module nằm ở `specs/<module>/rules.md`, của tính năng con thì ở `specs/access-management/<tên>/rules.md`. Đọc file này trước khi sửa module, và cập nhật nó khi quy tắc thay đổi.

Phần dùng chung ở `src/lib/` và `public/js/lib/`. Xem trước khi viết hàm mới.

## Thêm một tính năng

1. **Database:** tạo file `migrations/000N_ten.sql` mới.
2. **Quyền:** thêm module và các việc của nó vào `MODULES` trong `public/js/lib/permissions.js`. Vai trò Quản lý tự có quyền mới. Vai trò khác muốn có sẵn thì cập nhật bảng `roles` trong migration, nhớ là đội có thể đã đổi quyền của vai trò trên web.
3. **Server:** tạo `src/features/ten.js` export `{ read, routes }`, rồi thêm vào `FEATURES` trong `src/worker.js`. Bảng thêm, sửa, xoá thông thường thì dùng `crud()` với `module`.
4. **Giao diện:** tạo `public/js/pages/ten.js` export `{ hash, needs, about, view, forms, actions }`, rồi thêm vào `PAGES` trong `public/js/app.js` và menu trong `public/index.html`.
5. **Test:** tạo `test/ten.test.js`, dùng hàm trong `test/helpers.js`. Bảng mới phải thêm vào danh sách dọn dữ liệu trong `beforeEach`. Route mới, quyền mới và dữ liệu đọc mới phải thêm vào các bảng trong `test/access-matrix.test.js`.
6. **Tài liệu:** tạo `specs/ten/rules.md`, thêm module vào bảng trên, cập nhật phần tính năng, bảng vai trò và dòng Updated trong README.

## Quy ước bắt buộc

- **Mô hình quyền:** mỗi tài khoản có 0 đến nhiều vai trò, mỗi vai trò có nhiều quyền dạng `<module>.<việc>`, ví dụ `fund.edit`. Quyền cộng dồn. Chưa có vai trò nào là đang chờ duyệt. Vai trò `guest` áp dụng cho mọi người, vai trò `admin` luôn có mọi quyền. Kiểm tra theo quyền, không kiểm tra theo tên vai trò.
- **Phân quyền ở server:** mỗi route khai báo `public`, `approved` (đã có vai trò) hoặc một quyền; thiếu quyền thì trả về 401. `crud()` nhận `module` và tự dùng `<module>.edit`, `<module>.delete`. Dữ liệu nhạy cảm phải bị chặn trong `read()` bằng `can('<quyền>')`, ẩn trên giao diện là chưa đủ.
- **Chặn leo quyền:** route nào trao, sửa hay thu hồi quyền phải gọi `requireAll()` trong `src/lib/grants.js`, để không ai trao được quyền mà mình không có.
- **Phân quyền ở giao diện:** hiện nút theo `can('<quyền>')` trong `public/js/lib/store.js`. Mỗi biểu mẫu khai báo `module` để nút Xoá tự ẩn khi thiếu quyền. Mỗi trang khai báo `needs` (có một trong các quyền này mới xem được) và `about` (tên phần đó trong câu báo khi bị khoá), nên `view` không tự kiểm tra quyền xem. Các trang cùng `section` hiện chung một hàng tab con, `title` là tên tab.
- **Chống chèn mã:** mọi HTML viết bằng template `h` trong `public/js/lib/html.js`. Không nối chuỗi vào `innerHTML`.
- **SQL:** luôn dùng `bind()`, không ghép giá trị vào câu lệnh.
- **Nhiều câu lệnh ghi:** chạy chung trong `db.batch()` để hỏng thì không lưu nửa chừng.
- **Lịch sử thay đổi:** mọi route ghi dữ liệu đội phải qua `record()` trong `src/lib/history.js`. `crud()` đã làm sẵn, chỉ cần đưa `what` và `snapshot`.
- **Kiểm tra dữ liệu:** dùng `src/lib/validate.js`, câu lỗi nói rõ người dùng cần sửa gì.
- **Tiền** là số nguyên, đơn vị đồng. **Ngày** là chuỗi `YYYY-MM-DD`.
- **Bảng trên giao diện** có cột STT đầu tiên.
- **Điện thoại:** trang không được tràn ngang ở bề rộng 360 px.
- **Thư viện:** không thêm framework, thư viện hay bước build khi chủ dự án chưa đồng ý.

## Bẫy đã gặp

- **Migration đã áp dụng online thì không sửa**, luôn tạo file mới.
- **SQLite không sửa được `CHECK`:** phải tạo lại bảng, và `DROP TABLE` sẽ xoá dây chuyền bảng con. Tạo lại bảng `players` còn làm mất liên kết trong `users.player_id`. Làm theo mẫu `migrations/0003_position_unknown.sql` và thử với database đã có dữ liệu.
- **Sửa `.dev.vars` không tự có hiệu lực:** khởi động lại `npm run dev`.
- **Ảnh:** KV miễn phí cho 1.000 lượt ghi và 1.000 lượt xoá mỗi ngày, mỗi ảnh Alumni tốn 2 lượt, ảnh đại diện tốn 1 lượt. Đổi ảnh thì phải dùng khoá mới, vì KV và trình duyệt còn giữ bản cũ của khoá đã dùng.
- **Đăng nhập Google** không thử tự động được. Test giả lập câu trả lời của Google trong `test/helpers.js`.
- **Mật khẩu của tài khoản số điện thoại** được băm chậm ngay trên máy người dùng (`public/js/lib/phone.js`), vì gói miễn phí không đủ CPU để băm trên server. Đổi công thức băm hay cách chuẩn hoá số là mọi người không đăng nhập được nữa.

## An toàn

- Chỉ thử nghiệm trên localhost. Bản online có dữ liệu thật của đội: không ghi dữ liệu thử, không xoá.
- Không đọc, in ra hay commit mật khẩu và khoá bí mật. `.dev.vars` không được đưa vào git.
- Bảng `users` có mã băm mật khẩu: luôn ghi rõ từng cột khi đọc, không dùng `SELECT *` hay `u.*`.
