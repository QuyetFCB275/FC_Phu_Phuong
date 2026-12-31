---
name: feature
description: Làm một hoặc nhiều tính năng của web FC Phú Phương từ file trong specs/. Dùng khi người dùng gõ /feature, đưa số spec, hoặc nhờ làm các spec đang ở trạng thái Sẵn sàng.
argument-hint: "[số spec, ví dụ 001 002; để trống là mọi spec Sẵn sàng]"
---

# Làm tính năng theo spec

> Created: 2026-12-31 14:37 · Updated: 2026-12-31 16:56

Tham số: $ARGUMENTS

## Spec nằm ở đâu

- `specs/<module>/rules.md`: quy tắc đang áp dụng của module.
- `specs/access-management/<tên>/`: module này chia theo tính năng con (`sign-in`, `members`, `permissions`, `login-log`, `change-history`), mỗi tính năng con có `rules.md` và spec riêng.
- `specs/<module>/NNN-<name>.md`: một yêu cầu thay đổi. Tên file bằng tiếng Anh, ví dụ `specs/fund/001-partial-payment.md`.
- Số `NNN` dùng chung cho mọi module. Spec mới lấy số lớn nhất đang có cộng một.
- Yêu cầu đụng nhiều module thì đặt ở module chính.

## Chọn việc

- Có số: làm đúng các spec đó, theo thứ tự được đưa.
- Để trống: làm mọi spec có trạng thái **Sẵn sàng**, số nhỏ trước.
- Người dùng mô tả bằng lời mà chưa có spec: viết spec từ `specs/_template.md`, đưa cho người dùng duyệt rồi mới làm.

Đọc hết các spec và `rules.md` của những module liên quan trước khi bắt đầu. Gom mọi điểm chưa rõ, hoặc mâu thuẫn với quy tắc hiện tại mà spec không nói là muốn đổi, vào **một lần hỏi duy nhất** ở đầu. Chi tiết nhỏ thì tự chọn cách hợp lý và nêu ở báo cáo cuối.

## Với từng spec

1. Làm theo mục "Thêm một tính năng" và "Quy ước bắt buộc" trong CLAUDE.md.
2. Mỗi dòng ở mục "Xong khi" phải có test, hoặc bước thử trên trình duyệt nếu không test tự động được.
3. Chạy `npm test`. Toàn bộ phải qua, kể cả test của tính năng khác.
4. Có migration mới thì chạy `npm run db:local`. Nếu migration đụng vào bảng cũ, thử với database đã có dữ liệu.
5. Có quyền, route hay dữ liệu đọc mới thì thêm vào các bảng trong `test/access-matrix.test.js`.
6. Có thay đổi giao diện thì mở http://localhost:8787, thử thao tác chính và xem ở bề rộng 360 px. Xem cả bằng tài khoản thiếu quyền. Xong thì xoá dữ liệu thử.
7. Deploy theo skill `/deploy` và kiểm tra bản online.
8. Cập nhật `rules.md` của mọi module bị ảnh hưởng cho khớp với web mới, và README.md nếu người dùng thấy khác. Đánh dấu các dòng "Xong khi", đổi trạng thái spec thành **Xong** và sửa dòng Updated.
9. Commit riêng cho spec đó rồi push lên GitHub.

Spec nào bị kẹt thì ghi lý do, bỏ thay đổi dở dang của riêng spec đó và làm spec tiếp theo.

## Báo cáo

Bảng gồm: STT, spec, kết quả, cách đã kiểm tra. Sau bảng, nêu những gì tự quyết định và những gì chưa kiểm tra được. Ghi Version ID của bản đã deploy vào báo cáo.
