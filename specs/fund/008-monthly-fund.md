# 008. Quỹ theo tháng

> Created: 2026-12-31 17:07 · Updated: 2026-12-31 17:07

**Trạng thái:** Xong

## Mục tiêu

Xem được quỹ của từng tháng và biết ngay ai chưa đóng.

## Hoạt động thế nào

- **Theo tháng:** hàng tháng ở đầu trang, mở ra là tháng này. Tên người chưa đóng hiện mờ.
- **Bộ lọc:** theo tháng, theo người, theo đã đóng hay chưa đóng. Dùng cùng lúc được.
- **Ba ô tổng:** đã thu, đã chi và còn lại. Còn lại gồm cả tiền dư các tháng trước.

Quy tắc chi tiết nằm ở `rules.md`.

## Ai được dùng

Quyền giữ như cũ: `fund.view` để xem và lọc, `fund.edit` để tạo đợt thu và đánh dấu đã đóng, `fund.delete` để xoá.

## Xong khi

- [x] Chọn tháng nào thì chỉ thấy đợt thu và khoản chi/thu của tháng đó.
- [x] Người chưa đóng hiện mờ, kể cả với người chỉ có quyền xem.
- [x] Kết hợp được ba bộ lọc.
- [x] Đã thu và đã chi tính trong tháng, còn lại cộng dồn từ các tháng trước.
- [x] Chỉ có quyền xem thì không thấy nút sửa và không chạm tên để đổi được.
- [x] Trang không tràn ngang ở bề rộng 360 px.

## Không làm

- Tự tạo đợt thu mỗi tháng.
- Đóng một phần, hoặc lưu ngày từng người đóng.
