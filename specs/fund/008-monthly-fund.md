# 008. Quỹ theo tháng

> Created: 2026-12-31 17:07 · Updated: 2026-12-31 17:24

**Trạng thái:** Xong

## Mục tiêu

Xem được quỹ của từng tháng và biết ngay ai chưa đóng.

## Hoạt động thế nào

- **Theo tháng:** chọn từ 1/2027 đến 12/2027, mở trang ra là tháng hiện tại.
- **Danh sách cầu thủ:** mỗi tháng hiện toàn bộ cầu thủ, ai chưa đóng thì mờ. Chạm vào một người thì mở ô nhập số tiền họ đã đóng. Lớn hơn 0 thì tự hiện đã đóng kèm số tiền.
- **Bộ lọc:** ba ô chọn chung một hàng: tháng, thành viên, tình trạng. Dùng cùng lúc được.
- **Ba ô tổng:** đã thu, đã chi và còn lại, chung một hàng. Còn lại gồm cả tiền dư các tháng trước.

Quy tắc chi tiết nằm ở `rules.md`.

## Ai được dùng

Quyền giữ như cũ: `fund.view` để xem và lọc, `fund.edit` để tạo đợt thu và ghi số tiền đã đóng, `fund.delete` để xoá.

## Xong khi

- [x] Chọn tháng nào thì chỉ thấy đợt thu và khoản chi/thu của tháng đó.
- [x] Hiện toàn bộ cầu thủ, chạm vào một người thì nhập được số tiền của riêng người đó.
- [x] Nhập lớn hơn 0 thì thành đã đóng, để trống hoặc 0 thì thành chưa đóng.
- [x] Tháng chưa có đợt thu thì ghi khoản đầu tiên là web tự tạo đợt.
- [x] Người chưa có trong đợt thu mà đã đóng thì được thêm vào đợt.
- [x] Người chưa đóng hiện mờ, kể cả với người chỉ có quyền xem.
- [x] Kết hợp được ba bộ lọc.
- [x] Đã thu và đã chi tính trong tháng, còn lại cộng dồn từ các tháng trước.
- [x] Chỉ có quyền xem thì không thấy nút sửa và không chạm tên để đổi được.
- [x] Bộ lọc chung một hàng, ba ô tổng chung một hàng, kể cả trên điện thoại.
- [x] Trang không tràn ngang ở bề rộng 360 px.

## Không làm

- Tự tạo đợt thu khi chưa ai đóng.
- Báo còn thiếu khi đóng ít hơn mức, hoặc lưu ngày từng người đóng.
