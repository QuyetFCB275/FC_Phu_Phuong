# Kết quả: quy tắc hiện tại

> Created: 2026-12-31 14:46 · Updated: 2026-12-31 15:13

Các trận đã đá và số liệu của từng người trong trận.

## Quyền

Quyền gán theo vai trò. Ban đầu Khách và Thành viên chỉ được xem, Đội trưởng có đủ ba quyền, Quản lý luôn có mọi quyền.

- **Xem** (`matches.view`): xem trận, đối thủ, ghi chú và số liệu từng người.
- **Thêm, sửa** (`matches.edit`): không kèm quyền xoá.
- **Xoá** (`matches.delete`): nút Xoá nằm trong màn hình sửa, nên trang Phân quyền tự cấp kèm quyền Thêm, sửa khi chọn Xoá.
- Sửa trận vừa bị người khác xoá thì báo lỗi, không tạo lại trận.

## Trận đấu

- **Bắt buộc:** ngày, đối thủ (tối đa 60 ký tự), tỉ số (mỗi đội 0 đến 99 bàn).
- **Không bắt buộc:** ghi chú, tối đa 300 ký tự.
- **Thứ tự:** trận mới nhất ở trên.
- **Xoá trận** thì xoá luôn số liệu của trận đó.

## Số liệu từng người

- Đánh dấu ai ra sân, rồi nhập bàn thắng, kiến tạo, thẻ vàng (tối đa 2) và thẻ đỏ (tối đa 1).
- Nhập số liệu cho ai thì người đó tự được đánh dấu ra sân. Bỏ đánh dấu thì số liệu của người đó bị xoá.
- Tổng bàn của cầu thủ không được nhiều hơn số bàn đội ghi. Ít hơn thì được, ví dụ khi đối thủ phản lưới.
- Tổng kiến tạo không được nhiều hơn số bàn đội ghi.
- Khi thêm trận chỉ hiện người đang đá. Khi sửa trận cũ thì hiện thêm người đã nghỉ có ra sân trận đó.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Vai trò Khách ban đầu có quyền xem, nên ai mở web cũng đọc được cả ghi chú của trận.
- Chỉ lưu trận đã có tỉ số, chưa có lịch thi đấu sắp tới.
