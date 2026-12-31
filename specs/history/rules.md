# Lịch sử thay đổi: quy tắc hiện tại

> Created: 2026-12-31 14:58 · Updated: 2026-12-31 15:03

Ai đã thêm, sửa, xoá gì trên web, lúc nào, từ giá trị nào sang giá trị nào.

## Quyền

- **Xem:** chỉ quản lý.
- Không ai sửa hay xoá được lịch sử trên web.

## Những gì được ghi

- **Cầu thủ:** tên, số áo, vị trí, điện thoại, trạng thái.
- **Đội hình:** ai được thêm vào hoặc bỏ ra. Chỉ đổi chỗ đứng trên sân thì không ghi.
- **Trận đấu:** đối thủ, ngày, tỉ số, ghi chú, ai ra sân, ghi bàn, kiến tạo và nhận thẻ.
- **Quỹ:** đợt thu, ai phải đóng, ai đã đóng, các khoản chi và thu khác.
- **Sự kiện:** tên, ngày, mô tả và số ảnh. Xoá ảnh thì ghi là số ảnh giảm đi. Tải ảnh lên thì không ghi.
- **Tài khoản:** quyền, cầu thủ được gắn và việc phụ trách. Người tự sửa số điện thoại của mình cũng được ghi.
- Lưu lỗi hoặc bấm lưu mà không đổi gì thì không ghi.

## Cách hiện

- Hiện 200 lần lưu gần nhất, giữ trong một năm.
- Sửa mục cũ thì chỉ hiện những chỗ khác trước. Danh sách tên chỉ hiện phần thêm và bớt.
- Cùng một người sửa cùng một mục nhiều lần liền nhau trong 10 phút thì gộp thành một dòng. Database vẫn giữ đủ từng lần.
- Xoá mục hoặc xoá tài khoản thì lịch sử vẫn đọc được.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Người vào bằng mật khẩu quản lý thì lịch sử không biết đó là ai.
- Chuyển cầu thủ sang đã nghỉ làm họ rời đội hình, nhưng lịch sử chỉ ghi phần đổi trạng thái.
- Lịch sử có lưu số điện thoại cũ của cầu thủ, kể cả sau khi xoá cầu thủ đó.
- Chưa có nút khôi phục lại giá trị cũ.
