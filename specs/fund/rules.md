# Quỹ: quy tắc hiện tại

> Created: 2026-12-31 14:46 · Updated: 2026-12-31 15:13

Các đợt thu, ai đã đóng, khoản chi và khoản thu khác.

## Quyền

Mỗi vai trò được bật riêng từng quyền ở trang Phân quyền:

| STT | Quyền | Làm được gì | Vai trò có sẵn quyền này |
|---|---|---|---|
| 1 | Quỹ: Xem | Xem toàn bộ trang quỹ | Thành viên, Thủ quỹ, Quản lý |
| 2 | Quỹ: Thêm, sửa | Tạo, sửa đợt thu và khoản chi/thu, đánh dấu đã đóng | Thủ quỹ, Quản lý |
| 3 | Quỹ: Xoá | Xoá đợt thu và khoản chi/thu | Thủ quỹ, Quản lý |

- Khách không xem được quỹ, trừ khi vai trò Khách được bật quyền xem.
- Nút Xoá nằm trong biểu mẫu sửa, nên trang Phân quyền tự cấp kèm quyền Thêm, sửa khi chọn Xoá.

## Đợt thu

- **Bắt buộc:** tên (tối đa 100 ký tự), ngày, số tiền mỗi người, ít nhất một người phải đóng.
- Mọi người trong một đợt đóng cùng một số tiền.
- Khi tạo đợt mới, mọi người đang đá được chọn sẵn.
- Chạm tên để đánh dấu đã đóng, chạm lần nữa để bỏ.
- Khi sửa đợt thu, người đã đóng luôn được giữ lại. Muốn bỏ họ ra thì phải bỏ đánh dấu đã đóng trước.

## Khoản chi và thu khác

- **Bắt buộc:** loại (chi hoặc thu khác), nội dung (tối đa 200 ký tự), ngày, số tiền.

## Khi hai người cùng sửa

- Đang sửa một đợt thu hay khoản chi/thu mà người khác vừa xoá thì web báo lỗi, không tạo lại mục đó.

## Cách tính

- **Đã thu** = tiền của những người đã đóng + thu khác.
- **Còn trong quỹ** = đã thu - đã chi. Có thể âm.
- **Chưa đóng** = tổng tiền của những người chưa đóng, tính cả người đã nghỉ.
- Danh sách ai chưa đóng xếp từ người nợ nhiều nhất.
- **Phần của bạn** hiện ở đầu trang cho người đã được duyệt và đã gắn với cầu thủ: tổng còn nợ và từng đợt chưa đóng.
- Số tiền là số nguyên, từ 1 đến 1.000.000.000 đồng.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Đổi số tiền của đợt thu thì người đã đóng cũng tính theo số mới, nên số dư thay đổi.
- Xoá đợt thu thì tiền đã đóng của đợt đó cũng bị trừ khỏi quỹ.
- Chưa ghi được việc đóng một phần, và không lưu ngày từng người đóng.
