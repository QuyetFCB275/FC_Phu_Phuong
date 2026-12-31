# 006. User hệ thống và User đội bóng

> Created: 2026-12-31 16:38 · Updated: 2026-12-31 16:40

**Trạng thái:** Xong

## Mục tiêu

Quản lý phân biệt rõ người dùng web với người của đội bóng, và đưa được người vào đội dù họ đã từng đăng nhập hay chưa.

## Hoạt động thế nào

- **Hai tab trong Quản lý truy cập:**
  - **User hệ thống** (tên cũ là Thành viên): mọi người từng đăng nhập bằng Google.
  - **User đội bóng** (mới): mọi người trong đội, ghi rõ ai đã có tài khoản web, ai chưa từng đăng nhập.
- **Từ User hệ thống:** ai chưa thuộc đội có nút **Thêm vào đội bóng**. Trong hộp thoại, chọn người này là ai trong danh sách của đội, hoặc chọn **Người mới** rồi nhập tên, số áo, vị trí.
- **Từ User đội bóng:**
  - **Thêm thủ công:** thêm người chưa từng đăng nhập.
  - **Thêm từ user hệ thống:** chọn một tài khoản để đưa vào đội.
  - **Gắn tài khoản:** ở mỗi người chưa có tài khoản, dùng khi họ đã đăng nhập.
- **Người đang chờ duyệt** mà được đưa vào đội thì được duyệt luôn với vai trò Thành viên. Ai đã có vai trò thì giữ nguyên.
- **Đưa ra khỏi đội:** trong User hệ thống, bấm **Sửa** rồi chọn **Không thuộc đội bóng**. Tên trong danh sách đội vẫn còn.
- **Tự sửa hồ sơ:** chỉ người đã được duyệt và thuộc đội bóng mới sửa được hồ sơ của mình.

## Ai được dùng

| STT | Việc | Quyền cần có | Vai trò mặc định được cấp |
|---|---|---|---|
| 1 | Xem hai tab | `members.view` | Chỉ Quản lý |
| 2 | Đưa tài khoản vào đội, chọn người có sẵn | `members.edit` | Chỉ Quản lý |
| 3 | Đưa tài khoản vào đội, tạo người mới | `members.edit` và `players.edit` | Chỉ Quản lý |
| 4 | Thêm thủ công | `players.edit` | Chỉ Quản lý |
| 5 | Sửa hồ sơ của chính mình | Đã được duyệt và thuộc đội bóng | Mọi vai trò được gán |

## Xong khi

- [x] Đưa được một user hệ thống vào đội bằng cả hai cách: chọn người có sẵn và tạo người mới.
- [x] Người chờ duyệt được đưa vào đội thì có vai trò Thành viên. Người đã có vai trò thì vai trò không đổi.
- [x] Thêm thủ công được người chưa từng đăng nhập, sau đó gắn được tài khoản cho họ.
- [x] Một người trong đội không gắn được với hai tài khoản, và ngược lại.
- [x] Thiếu quyền Cầu thủ: Thêm, sửa thì không tạo được người mới, kể cả khi gọi thẳng server.
- [x] Không đưa được vào đội một tài khoản có quyền mà mình không có.
- [x] Khách, người chờ duyệt và user chưa thuộc đội không sửa được hồ sơ nào, kể cả khi gọi thẳng server.
- [x] Việc đưa vào đội có trong Lịch sử thay đổi.
- [x] Hai tab không tràn ngang ở bề rộng 360 px.

## Không làm

- Tự nhận ra tài khoản là ai trong đội. Quản lý phải tự chọn để tránh gắn nhầm.
- Người dùng tự xin vào đội.
