---
name: feature
description: Làm một hoặc nhiều tính năng của web FC Phú Phương từ file trong specs/. Dùng khi người dùng gõ /feature, đưa số spec, hoặc nhờ làm các spec đang ở trạng thái Sẵn sàng.
argument-hint: "[số spec, ví dụ 001 002; để trống là mọi spec Sẵn sàng]"
---

# Làm tính năng theo spec

> Created: 2026-12-31 14:37 · Updated: 2026-12-31 14:37

Tham số: $ARGUMENTS

## Chọn việc

- Có số: làm đúng các spec đó, theo thứ tự được đưa.
- Để trống: làm mọi spec có trạng thái **Sẵn sàng**, số nhỏ trước.
- Người dùng mô tả bằng lời mà chưa có spec: viết spec từ `specs/_template.md`, đưa cho người dùng duyệt rồi mới làm.

Đọc hết các spec trước khi bắt đầu. Gom mọi điểm chưa rõ hoặc mâu thuẫn vào **một lần hỏi duy nhất** ở đầu. Chi tiết nhỏ thì tự chọn cách hợp lý và nêu ở báo cáo cuối.

## Với từng spec

1. Làm theo mục "Thêm một tính năng" và "Quy ước bắt buộc" trong CLAUDE.md.
2. Mỗi dòng ở mục "Xong khi" phải có test, hoặc bước thử trên trình duyệt nếu không test tự động được.
3. Chạy `npm test`. Toàn bộ phải qua, kể cả test của tính năng khác.
4. Có migration mới thì chạy `npm run db:local`. Nếu migration đụng vào bảng cũ, thử với database đã có dữ liệu.
5. Có thay đổi giao diện thì mở http://localhost:8787, thử thao tác chính và xem ở bề rộng 360 px. Xem cả vai trò không đủ quyền. Xong thì xoá dữ liệu thử.
6. Cập nhật README.md, đánh dấu các dòng "Xong khi", đổi trạng thái spec thành **Xong** và sửa dòng Updated.
7. Commit riêng cho spec đó trên máy. Không push.

Spec nào bị kẹt thì ghi lý do, bỏ thay đổi dở dang của riêng spec đó và làm spec tiếp theo.

## Báo cáo

Bảng gồm: STT, spec, kết quả, cách đã kiểm tra. Sau bảng, nêu những gì tự quyết định và những gì chưa kiểm tra được. Không tự deploy; nhắc người dùng gõ `/deploy` khi muốn đưa lên.
