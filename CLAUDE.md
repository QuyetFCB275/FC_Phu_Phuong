# FC Phú Phương: hướng dẫn cho agent

> Created: 2026-12-31 14:37 · Updated: 2026-12-31 15:03

Web quản lý đội bóng phong trào. Người dùng là thành viên đội, đa số mở bằng điện thoại. Giao diện, câu báo lỗi và chú thích code đều viết bằng tiếng Việt.

- **Online:** https://fc-phu-phuong.fc-phu-phuong.workers.dev
- **Nền tảng:** Cloudflare Workers, D1 (SQLite), KV để lưu ảnh. Gói miễn phí.
- **Giao diện:** JavaScript thuần, ES modules, không có bước build.

## Quy tắc của chủ dự án

<!-- Chủ dự án bổ sung ở đây. Khi mâu thuẫn với phần dưới thì phần này được ưu tiên. -->

- README.md chỉ mô tả tính năng cho người dùng, không viết về code hay cách deploy.
- Sửa lỗi hoặc làm tính năng xong một module, test đã qua, thì tự commit và push lên GitHub, không cần hỏi. Trước khi push phải kiểm tra không có mật khẩu hay khoá bí mật. Push không phải là deploy: đưa lên mạng vẫn chỉ làm khi được yêu cầu.

## Lệnh

| STT | Lệnh | Việc |
|---|---|---|
| 1 | `npm run dev` | Chạy trên máy tại http://localhost:8787 |
| 2 | `npm test` | Chạy toàn bộ test, mất khoảng 10 giây |
| 3 | `node --test test/fund.test.js` | Chạy test của một tính năng |
| 4 | `npm run db:local` | Áp dụng migration mới vào database trên máy |

Đưa lên mạng: chỉ làm khi chủ dự án yêu cầu, theo skill `/deploy`.

## Code nằm ở đâu

| STT | Module | Tính năng | Server | Giao diện | Test |
|---|---|---|---|---|---|
| 1 | `players` | Cầu thủ, đội hình | `src/features/players.js` | `public/js/pages/squad.js` | `test/players.test.js` |
| 2 | `matches` | Kết quả | `src/features/matches.js` | `public/js/pages/matches.js` | `test/matches.test.js` |
| 3 | `stats` | Thống kê | Không có, tính từ dữ liệu trận | `public/js/pages/stats.js` | Chưa có |
| 4 | `fund` | Quỹ | `src/features/fund.js` | `public/js/pages/fund.js` | `test/fund.test.js` |
| 5 | `alumni` | Alumni | `src/features/alumni.js` | `public/js/pages/alumni.js` | `test/alumni.test.js` |
| 6 | `members` | Thành viên, phân quyền | `src/features/members.js` | `public/js/pages/members.js` | `test/permissions.test.js` |
| 7 | `auth` | Đăng nhập, nhật ký | `src/features/auth.js` | `public/js/account.js`, `public/js/pages/audit.js` | `test/auth.test.js` |
| 8 | `history` | Lịch sử thay đổi | `src/lib/history.js`, `src/features/history.js` | `public/js/pages/history.js`, `public/js/lib/changes.js` | `test/history.test.js` |

Quy tắc đang áp dụng của từng module nằm ở `specs/<module>/rules.md`. Đọc file này trước khi sửa module, và cập nhật nó khi quy tắc thay đổi.

Phần dùng chung ở `src/lib/` và `public/js/lib/`. Xem trước khi viết hàm mới.

## Thêm một tính năng

1. **Database:** tạo file `migrations/000N_ten.sql` mới.
2. **Server:** tạo `src/features/ten.js` export `{ read, routes }`, rồi thêm vào `FEATURES` trong `src/worker.js`. Bảng thêm, sửa, xoá thông thường thì dùng `crud()`.
3. **Giao diện:** tạo `public/js/pages/ten.js` export `{ hash, view, forms, actions }`, rồi thêm vào `PAGES` trong `public/js/app.js` và menu trong `public/index.html`.
4. **Test:** tạo `test/ten.test.js`, dùng hàm trong `test/helpers.js`. Bảng mới phải thêm vào danh sách dọn dữ liệu trong `beforeEach`. Route ghi mới phải thêm vào test "không phải quản lý thì không ghi được gì".
5. **Tài liệu:** tạo `specs/ten/rules.md`, thêm module vào bảng trên, cập nhật phần tính năng, ma trận phân quyền và dòng Updated trong README.

## Quy ước bắt buộc

- **Phân quyền ở server:** mỗi route khai báo `public`, `member`, `admin` hoặc tên một việc phụ trách trong `src/lib/areas.js` (`fund`, `team`, `photos`). Giao diện hiện nút theo `data.can.<việc>`. Dữ liệu nhạy cảm phải bị chặn trong `read()`, ẩn trên giao diện là chưa đủ.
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
- **Ảnh:** KV miễn phí cho 1.000 lượt ghi và 1.000 lượt xoá mỗi ngày, mỗi ảnh tốn 2 lượt.
- **Đăng nhập Google** không thử tự động được. Test giả lập câu trả lời của Google trong `test/helpers.js`.

## An toàn

- Chỉ thử nghiệm trên localhost. Bản online có dữ liệu thật của đội: không ghi dữ liệu thử, không xoá.
- Không đọc, in ra hay commit mật khẩu và khoá bí mật. `.dev.vars` không được đưa vào git.
