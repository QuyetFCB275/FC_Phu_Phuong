# Lịch sử thay đổi: quy tắc hiện tại

> Created: 2026-12-31 14:58 · Updated: 2026-12-31 16:52

Ai đã thêm, sửa, xoá gì trên web, lúc nào, từ giá trị nào sang giá trị nào.

## Quyền

- **Xem:** quyền *Lịch sử thay đổi: Xem*. Trong các vai trò có sẵn, chỉ Quản lý có quyền này.
- **Thấy số điện thoại trong lịch sử:** cần thêm quyền *Cầu thủ: Xem số điện thoại*. Không có thì chỉ biết là số đã đổi, không thấy số cũ hay số mới.
- Không ai sửa hay xoá được lịch sử trên web.

## Những gì được ghi

- **Cầu thủ:** tên, số áo, vị trí, điện thoại, trạng thái.
- **Đội hình:** ai được thêm vào hoặc bỏ ra. Chỉ đổi chỗ đứng trên sân thì không ghi.
- **Trận đấu:** đối thủ, ngày, tỉ số, ghi chú, ai ra sân, ghi bàn, kiến tạo và nhận thẻ.
- **Quỹ:** đợt thu, ai phải đóng, ai đã đóng, các khoản chi và thu khác.
- **Sự kiện:** tên, ngày, mô tả và số ảnh. Xoá ảnh thì ghi là số ảnh giảm đi. Tải ảnh lên thì không ghi.
- **Tài khoản:** các vai trò và cầu thủ được gắn. Người tự sửa hồ sơ của mình cũng được ghi, tính là sửa cầu thủ. Đổi ảnh đại diện thì chỉ ghi mã ảnh, không giữ ảnh cũ.
- **Mật khẩu của tài khoản số điện thoại:** đặt lại hay tự đổi đều được ghi, nhưng chỉ ghi thời điểm, không ghi mật khẩu.
- **Vai trò:** tên và các quyền.
- Lưu lỗi hoặc bấm lưu mà không đổi gì thì không ghi.

## Cách hiện

- Tài khoản số điện thoại chỉ hiện ba số cuối, ví dụ "số …678".
- Hiện 200 lần lưu gần nhất, giữ trong một năm.
- Sửa mục cũ thì chỉ hiện những chỗ khác trước. Danh sách tên, vai trò, quyền chỉ hiện phần thêm và bớt.
- Cùng một người sửa cùng một mục nhiều lần liền nhau trong 10 phút thì gộp thành một dòng. Database vẫn giữ đủ từng lần.
- Xoá mục hoặc xoá tài khoản thì lịch sử vẫn đọc được. Dòng ghi từ trước khi có vai trò cũng vậy.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Người xem được lịch sử thì thấy thay đổi của mọi phần, kể cả phần họ không có quyền xem như quỹ. Riêng số điện thoại thì được ẩn.
- Người vào bằng mật khẩu quản lý thì lịch sử không biết đó là ai.
- Chuyển cầu thủ sang đã nghỉ làm họ rời đội hình, nhưng lịch sử chỉ ghi phần đổi trạng thái.
- Lịch sử có lưu số điện thoại cũ của cầu thủ, kể cả sau khi xoá cầu thủ đó.
- Chưa có nút khôi phục lại giá trị cũ.
