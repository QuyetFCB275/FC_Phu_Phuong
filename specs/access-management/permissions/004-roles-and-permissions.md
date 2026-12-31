# 004. Vai trò và quyền

> Created: 2026-12-31 15:10 · Updated: 2026-12-31 15:18

**Trạng thái:** Xong

## Mục tiêu

Quản lý giao đúng việc cho từng người: mỗi người có một hoặc nhiều vai trò, mỗi vai trò có quyền riêng theo từng module của web. Thay cho cách chia việc ở [002](002-manager-areas.md).

## Hoạt động thế nào

- **Vai trò của một người:** khi duyệt hoặc sửa tài khoản, quản lý chọn một hoặc nhiều vai trò. Người đó làm được mọi việc mà ít nhất một vai trò của mình cho phép.
- **Quyền của một vai trò:** chọn theo từng module, ví dụ Quỹ có Xem, Thêm và sửa, Xoá. Được thêm, sửa hay xoá thì tự được xem, được xoá thì tự được sửa.
- **Vai trò có sẵn:** Khách, Thành viên, Thủ quỹ, Đội trưởng, Phụ trách ảnh, Quản lý. Có thể tạo thêm vai trò mới.
- **Khách:** tự áp dụng cho mọi người mở web, kể cả chưa đăng nhập. Chỉ cấp được quyền xem của các module Đội bóng.
- **Quản lý:** luôn có mọi quyền.
- **Chờ duyệt:** tài khoản chưa có vai trò nào, chỉ có quyền của Khách.
- **Quản lý truy cập** là một module lớn, vào từ hộp Tài khoản, gồm các tính năng con. Ai có quyền ở phần nào thì chỉ thấy tab của phần đó.

| STT | Tính năng con | Dùng để |
|---|---|---|
| 1 | Đăng nhập | Vào và ra khỏi web, nằm ở nút Tài khoản |
| 2 | Thành viên | Duyệt tài khoản, gán vai trò, gắn với cầu thủ |
| 3 | Phân quyền | Tạo vai trò, chọn quyền cho từng vai trò |
| 4 | Nhật ký đăng nhập | Xem ai đã vào web |
| 5 | Lịch sử thay đổi | Xem ai đã sửa gì |

## Ai được dùng

Bảng này là mức ban đầu của các vai trò có sẵn. Quản lý đổi được bằng cách sửa quyền của vai trò.

| STT | Việc | Khách | Chờ duyệt | Thành viên | Quản lý |
|---|---|:---:|:---:|:---:|:---:|
| 1 | Xem cầu thủ, đội hình, kết quả, thống kê | ✅ | ✅ | ✅ | ✅ |
| 2 | Xem quỹ và ảnh | ❌ | ❌ | ✅ | ✅ |
| 3 | Thêm, sửa, xoá quỹ | ❌ | ❌ | Khi có vai trò Thủ quỹ | ✅ |
| 4 | Xếp đội hình; thêm, sửa, xoá kết quả | ❌ | ❌ | Khi có vai trò Đội trưởng | ✅ |
| 5 | Thêm, sửa, xoá sự kiện và ảnh | ❌ | ❌ | Khi có vai trò Phụ trách ảnh | ✅ |
| 6 | Thêm, sửa, xoá cầu thủ, xem mọi số điện thoại | ❌ | ❌ | ❌ | ✅ |
| 7 | Quản lý truy cập | ❌ | ❌ | ❌ | ✅ |

## Xong khi

- [x] Một người có nhiều vai trò thì có đủ quyền của tất cả các vai trò đó.
- [x] Đổi quyền của một vai trò thì mọi người có vai trò đó được đổi theo.
- [x] Người thiếu quyền ở một module không ghi được và không nhận được dữ liệu của module đó, kể cả khi gọi thẳng server.
- [x] Người mới đăng nhập chưa có vai trò nào và chỉ có quyền của Khách.
- [x] Không cấp được cho Khách quyền sửa, quyền xoá hay quyền ở Quản lý truy cập.
- [x] Không ai trao, sửa hay thu hồi được quyền mà chính mình không có.
- [x] Quản lý truy cập chia thành các tab con, mỗi người chỉ thấy tab mình được xem.
- [x] Giao diện chỉ hiện các nút thêm, sửa, xoá mà người xem có quyền dùng.
- [x] Tài khoản có từ trước giữ nguyên quyền: người phụ trách quỹ, trận đấu, ảnh được chuyển sang vai trò tương ứng.

## Không làm

- Chặn việc bỏ quản lý cuối cùng, xem [gợi ý cải thiện](../improvement-ideas.md).
- Cấp quyền riêng cho một người mà không qua vai trò.
