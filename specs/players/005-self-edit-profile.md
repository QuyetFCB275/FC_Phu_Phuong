# 005. Tự sửa hồ sơ của mình

> Created: 2026-12-31 16:24 · Updated: 2026-12-31 16:28

**Trạng thái:** Xong

## Mục tiêu

Mỗi thành viên tự giữ thông tin của mình cho đúng, có ảnh và vài dòng giới thiệu, không phải nhờ quản lý sửa giúp.

## Hoạt động thế nào

- **Đổi tên tab:** tab Đội hình đổi thành **Thành viên đội bóng**. Đường dẫn cũ vẫn mở được.
- **Hồ sơ cầu thủ** có thêm ảnh đại diện và mô tả (tối đa 500 ký tự). Chạm tên trong danh sách để xem.
- **Tự sửa:** người đã được duyệt và đã gắn với cầu thủ sửa được tên, số áo, vị trí, số điện thoại, ảnh đại diện và mô tả của chính mình. Nút **Sửa hồ sơ của tôi** nằm trên danh sách cầu thủ và trong hộp **Tài khoản**.
- **Chưa gắn với cầu thủ:** trang nhắc nhờ quản lý gắn tài khoản với tên của mình.
- **Ảnh** được cắt vuông và thu nhỏ ngay trên máy, bỏ luôn vị trí chụp. Đổi hoặc xoá ảnh thì ảnh cũ bị xoá hẳn.

## Ai được dùng

| STT | Việc | Quyền cần có | Vai trò mặc định được cấp |
|---|---|---|---|
| 1 | Xem ảnh đại diện và mô tả | `players.view` | Khách, Thành viên |
| 2 | Sửa hồ sơ của chính mình | Đã được duyệt và đã gắn với cầu thủ | Mọi vai trò được gán |
| 3 | Sửa hồ sơ, đổi hoặc xoá ảnh của người khác | `players.edit` | Chỉ Quản lý |

## Xong khi

- [x] Thành viên đã gắn với cầu thủ sửa được đủ 6 thông tin của mình.
- [x] Không ai sửa được hồ sơ hay ảnh của người khác nếu thiếu quyền Cầu thủ: Thêm, sửa, kể cả khi gọi thẳng server.
- [x] Đổi hoặc xoá ảnh, hoặc xoá cầu thủ, thì địa chỉ ảnh cũ không mở được nữa.
- [x] Người thiếu quyền Cầu thủ: Xem không nhận được ảnh và mô tả.
- [x] Quản lý lưu biểu mẫu mở từ trước không làm mất mô tả hay số điện thoại mà thành viên vừa đổi.
- [x] Mọi thay đổi có trong Lịch sử thay đổi.
- [x] Mọi tab trên menu nhìn thấy được ở bề rộng 360 px.

## Không làm

- Thành viên tự đổi trạng thái Đang đá, Đã nghỉ: việc này ảnh hưởng tới đội hình nên vẫn do quản lý đặt.
- Hiện ảnh đại diện trên sân.
