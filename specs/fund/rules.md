# Quỹ: quy tắc hiện tại

> Created: 2026-12-31 14:46 · Updated: 2026-12-31 17:24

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
- Mỗi đợt có một mức chung cho mọi người. Số tiền từng người thực đóng được ghi riêng và có thể khác mức này.
- Khi tạo đợt mới, mọi người đang đá được chọn sẵn.
- Mỗi đợt hiện danh sách mọi người đang đá, thêm người đã nghỉ nếu họ có trong đợt. Chạm vào một người để ghi số tiền họ đã đóng, ô nhập điền sẵn mức của đợt.
- Số tiền **lớn hơn 0 là đã đóng**, kể cả khi ít hơn mức của đợt. Để trống hoặc 0 là chưa đóng.
- Người chưa có trong đợt thì ghi "Ngoài đợt thu" và không bị tính là nợ. Ghi số tiền cho họ thì họ được thêm vào đợt. Sau đó đổi về 0 thì họ thành người chưa đóng, muốn bỏ hẳn khỏi đợt thì bấm **Sửa**.
- Khi sửa đợt thu, người đã đóng luôn được giữ lại. Muốn bỏ họ ra thì phải đổi số tiền của họ về 0 trước.
- **Tên điền sẵn:** tháng chưa có đợt nào thì điền "Quỹ tháng 12/2026", sửa được.

## Xem theo tháng

- Khoản nào thuộc tháng nào là theo **ngày của đợt thu** hoặc ngày của khoản chi/thu, không theo ngày từng người đóng.
- Ô chọn tháng gồm **Mọi tháng** và 12 tháng của năm, bắt đầu từ 1/2027 đến 12/2027. Sang năm sau thì tự đổi thành 12 tháng của năm đó. Tháng ngoài năm chỉ hiện khi có đợt thu hoặc khoản chi/thu.
- Mở trang là thấy tháng hiện tại. Trước 1/2027 thì mở vào 1/2027.
- Tháng chưa có đợt thu vẫn hiện danh sách cầu thủ, ai cũng mờ. Người giữ quỹ ghi khoản đóng đầu tiên thì web tự tạo đợt "Quỹ tháng …" vào ngày 1 cho mọi người đang đá. Mức mỗi người lấy theo đợt gần nhất trước đó, chưa có đợt nào thì lấy số tiền vừa nhập.
- Xem **Mọi tháng** thì các đợt thu gập lại, bấm vào để mở.
- Đang xem tháng khác tháng hiện tại thì đợt thu và khoản chi/thu mới mặc định vào ngày 1 của tháng đó. Lưu xong thì chuyển sang tháng của mục vừa lưu.
- Tên người chưa đóng hiện mờ, người đã đóng màu xanh có dấu ✓.

## Bộ lọc

- Ba ô chọn nằm chung một hàng, kể cả trên điện thoại, và dùng cùng lúc được: tháng, thành viên, tình trạng (tất cả, đã đóng, chưa đóng).
- Ba ô tổng nằm chung một hàng ngay dưới bộ lọc.
- Lọc theo người và tình trạng chỉ đổi phần **Đóng quỹ** và **Ai chưa đóng** (phần này chỉ hiện khi xem mọi tháng). Ba ô tổng và bảng chi/thu chỉ đổi theo tháng.
- Chọn một người thì hiện thêm người đó đã đóng và còn nợ bao nhiêu trong tháng đang xem.
- Bộ lọc giữ nguyên khi chuyển trang, và trở về tháng mặc định khi tải lại web.

## Khoản chi và thu khác

- **Bắt buộc:** loại (chi hoặc thu khác), nội dung (tối đa 200 ký tự), ngày, số tiền.

## Khi hai người cùng sửa

- Đang sửa một đợt thu hay khoản chi/thu mà người khác vừa xoá thì web báo lỗi, không tạo lại mục đó.

## Cách tính

- **Đã thu** = số tiền từng người thực đóng + thu khác, trong tháng đang xem.
- **Đã chi** = các khoản chi trong tháng đang xem.
- **Còn lại** = mọi khoản thu - mọi khoản chi từ đầu đến hết tháng đang xem, nên tiền dư tháng trước được cộng sang. Có thể âm.
- **Chưa đóng** = mức của đợt × số người chưa đóng trong tháng đang xem, tính cả người đã nghỉ.
- Danh sách ai chưa đóng xếp từ người nợ nhiều nhất.
- **Phần của bạn** hiện ở đầu trang cho người đã được duyệt và đã gắn với cầu thủ: tổng còn nợ và từng đợt chưa đóng, tính mọi tháng.
- Số tiền là số nguyên, từ 1 đến 1.000.000.000 đồng. Riêng số tiền một người đã đóng được phép là 0.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Đổi mức của đợt thu không làm đổi số tiền người khác đã đóng.
- Đóng ít hơn mức vẫn tính là đã đóng, web không báo còn thiếu.
- Xoá đợt thu thì tiền đã đóng của đợt đó cũng bị trừ khỏi quỹ.
- Tháng chưa ai đóng thì chưa có đợt thu, nên chưa tính là ai còn nợ.
- Hai người cùng ghi khoản đầu tiên của một tháng trong tích tắc có thể tạo ra hai đợt.
- Không lưu ngày từng người đóng.
