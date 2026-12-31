# 002. Chia quyền theo việc

> Created: 2026-12-31 14:54 · Updated: 2026-12-31 14:54

**Trạng thái:** Sẵn sàng

## Mục tiêu

Người giữ quỹ, người nhập trận đấu và người đăng ảnh làm được đúng việc của mình mà không cần toàn quyền.

## Hoạt động thế nào

- Khi sửa một tài khoản, quản lý đánh dấu người đó phụ trách: **Quỹ**, **Trận đấu và đội hình**, **Ảnh**. Một người có thể giữ nhiều việc.
- Người phụ trách thấy các nút thêm, sửa, xoá ở đúng phần của mình.
- Người có quyền **Quản lý** vẫn làm được mọi việc.
- Danh sách thành viên ghi rõ ai phụ trách việc gì.

## Ai được dùng

| STT | Việc | Khách | Chờ duyệt | Thành viên | Quản lý |
|---|---|:---:|:---:|:---:|:---:|
| 1 | Phân công người phụ trách | ❌ | ❌ | ❌ | ✅ |
| 2 | Sửa quỹ | ❌ | ❌ | Khi phụ trách Quỹ | ✅ |
| 3 | Sửa trận đấu, xếp đội hình | ❌ | ❌ | Khi phụ trách Trận đấu và đội hình | ✅ |
| 4 | Tạo sự kiện, tải và xoá ảnh | ❌ | ❌ | Khi phụ trách Ảnh | ✅ |
| 5 | Thêm, sửa, xoá cầu thủ, xem mọi số điện thoại | ❌ | ❌ | ❌ | ✅ |

## Xong khi

- [ ] Người phụ trách một việc ghi được việc đó và không ghi được các việc khác.
- [ ] Người phụ trách không xem được số điện thoại, danh sách tài khoản và nhật ký.
- [ ] Người bị chuyển về chờ duyệt thì mất luôn việc phụ trách.
- [ ] Trên giao diện chỉ hiện nút của việc mình phụ trách.

## Không làm

- Phân quyền chi tiết hơn từng nút, ví dụ chỉ được thêm mà không được xoá.
