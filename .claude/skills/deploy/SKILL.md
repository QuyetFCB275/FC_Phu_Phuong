---
name: deploy
description: Đưa web FC Phú Phương lên Cloudflare và kiểm tra bản online. Dùng khi web có thay đổi và test đã qua, trước khi cập nhật tài liệu và commit, hoặc khi người dùng gõ /deploy.
---

# Đưa lên mạng

> Created: 2026-12-31 14:37 · Updated: 2026-12-31 16:56

Dừng lại và báo người dùng ngay khi một bước thất bại.

1. **Kiểm tra trước:** chạy `git status --short` và `npm test`. Thay đổi chưa commit là bình thường, vì commit làm sau khi deploy, nhưng phải là việc vừa làm xong. Có thay đổi lạ thì hỏi trước. Test hỏng thì dừng.
2. **Xem migration sắp chạy:** `npx wrangler d1 migrations list DB --remote`. Migration có `DROP`, `DELETE` hoặc tạo lại bảng thì nói rõ ảnh hưởng và chờ người dùng đồng ý.
3. **Ghi lại số liệu trước:** gọi `GET /api/data` online, đếm số cầu thủ và số trận.
4. **Cập nhật database:** `npm run db:remote` (bỏ qua nếu không có migration mới).
5. **Đưa code lên:** `npm run deploy`. Ghi lại Version ID.
6. **Kiểm tra online, chỉ đọc, không đăng nhập:**
   - Trang chủ và mọi file `.js`, `.css` trong `public/` trả về 200. Ngay sau khi deploy có thể thoáng gặp 404, nên thử lại vài vòng trước khi kết luận là lỗi.
   - `GET /api/data` có số cầu thủ và số trận như bước 3; quỹ, ảnh, tài khoản và nhật ký rỗng; cầu thủ không có số điện thoại.
   - `PUT /api/players/x` trả về 401.
   - `GET /api/auth/google` chuyển hướng tới accounts.google.com.
7. **Báo cáo:** link, Version ID, kết quả từng mục kiểm tra và những gì người dùng cần tự thử sau khi đăng nhập.

**Khi bản mới bị lỗi:** đề nghị người dùng cho quay lại bản trước bằng `npx wrangler rollback`. Lệnh này chỉ quay lại code, không quay lại database.
