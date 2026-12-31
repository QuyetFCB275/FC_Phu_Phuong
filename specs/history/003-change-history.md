# 003. Lịch sử thay đổi

> Created: 2026-12-31 14:54 · Updated: 2026-12-31 14:54

**Trạng thái:** Sẵn sàng

## Mục tiêu

Quản lý biết ai đã thêm, sửa, xoá gì, lúc nào, từ giá trị nào sang giá trị nào. Quan trọng nhất là tiền quỹ.

## Hoạt động thế nào

- Quản lý bấm **Tài khoản**, chọn **Lịch sử thay đổi**.
- Mỗi dòng ghi thời gian, ai làm, làm gì và những chỗ khác trước. Ví dụ "Số tiền: 100.000 → 150.000".
- Danh sách tên thì chỉ ghi phần thêm và bớt, ví dụ "Đã đóng: thêm Nam".
- Một người sửa cùng một mục nhiều lần liền nhau trong 10 phút thì gộp thành một dòng cho dễ đọc.
- Ghi thay đổi của cầu thủ, đội hình, trận đấu, quỹ, sự kiện, tài khoản và việc xoá ảnh.

## Ai được dùng

| STT | Việc | Khách | Chờ duyệt | Thành viên | Quản lý |
|---|---|:---:|:---:|:---:|:---:|
| 1 | Xem lịch sử thay đổi | ❌ | ❌ | ❌ | ✅ |

## Xong khi

- [ ] Thêm, sửa, xoá đều được ghi đúng người và đúng giá trị trước, sau.
- [ ] Lưu lỗi thì không ghi lịch sử, và không có thay đổi nào thiếu lịch sử.
- [ ] Bấm lưu mà không đổi gì thì không ghi.
- [ ] Xoá tài khoản hoặc xoá mục thì lịch sử vẫn đọc được.
- [ ] Chỉ quản lý xem được.

## Không làm

- Nút khôi phục lại giá trị cũ.
- Ghi từng ảnh tải lên, vì tải một album sẽ làm đầy lịch sử.
