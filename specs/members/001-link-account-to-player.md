# 001. Gắn tài khoản với cầu thủ

> Created: 2026-12-31 14:54 · Updated: 2026-12-31 14:54

**Trạng thái:** Sẵn sàng

## Mục tiêu

Web biết tài khoản nào là cầu thủ nào, để mỗi người xem được phần của mình.

## Hoạt động thế nào

- Trang **Thành viên** có nút **Duyệt** (người đang chờ) hoặc **Sửa** (người đã duyệt), mở biểu mẫu chọn quyền và chọn cầu thủ.
- Có thể để trống cầu thủ, ví dụ người nhà hoặc cổ động viên.
- Mỗi cầu thủ chỉ gắn với một tài khoản. Chọn trùng thì web báo lỗi.
- Trang **Quỹ** hiện ngay trên đầu: bạn còn nợ bao nhiêu, những đợt nào.
- Nút **Tài khoản** cho biết bạn là cầu thủ nào và cho tự sửa số điện thoại của mình.

## Ai được dùng

| STT | Việc | Khách | Chờ duyệt | Thành viên | Quản lý |
|---|---|:---:|:---:|:---:|:---:|
| 1 | Gắn tài khoản với cầu thủ | ❌ | ❌ | ❌ | ✅ |
| 2 | Xem mình còn nợ quỹ bao nhiêu | ❌ | ❌ | ✅ | ✅ |
| 3 | Tự sửa số điện thoại của mình | ❌ | ❌ | ✅ | ✅ |

## Xong khi

- [ ] Duyệt và gắn cầu thủ trong một lần lưu.
- [ ] Một cầu thủ không gắn được với hai tài khoản.
- [ ] Xoá cầu thủ thì tài khoản vẫn còn, chỉ mất liên kết.
- [ ] Người đã gắn sửa được số điện thoại của mình, không sửa được của người khác.
- [ ] Người chờ duyệt hoặc chưa gắn cầu thủ thì không sửa được số nào.
- [ ] Số điện thoại của người khác vẫn chỉ quản lý thấy.
- [ ] Trang Quỹ hiện đúng số tiền còn nợ của người đang xem.

## Không làm

- Tự đoán cầu thủ theo tên hoặc email.
- Để cầu thủ tự nhận mình là ai.
