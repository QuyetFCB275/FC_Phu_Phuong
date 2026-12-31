# Phân quyền: quy tắc hiện tại

> Created: 2026-12-31 15:11 · Updated: 2026-12-31 16:38

Các vai trò trong đội và mỗi vai trò được làm gì trên web. Gán vai trò cho từng người thì làm ở tab User hệ thống.

## Quyền

- **Phân quyền: Xem:** xem các vai trò và quyền của chúng. Người có quyền *User hệ thống: Xem* cũng tải được danh sách này để biết ai giữ vai trò gì.
- **Phân quyền: Thêm, sửa:** tạo vai trò mới, đổi tên và đổi quyền của vai trò.
- **Phân quyền: Xoá:** xoá vai trò.
- Trong các vai trò có sẵn, chỉ Quản lý có ba quyền này.

## Vai trò có sẵn

Đây là quyền lúc ban đầu, có thể đã được đổi trên web.

| STT | Vai trò | Quyền ban đầu | Sửa | Xoá |
|---|---|---|---|---|
| 1 | Khách | Xem cầu thủ, đội hình, kết quả, thống kê | Chỉ đổi được quyền xem | Không |
| 2 | Thành viên | Xem cầu thủ, đội hình, kết quả, thống kê, quỹ, alumni | Được | Không |
| 3 | Thủ quỹ | Xem, thêm, sửa, xoá quỹ | Được | Được |
| 4 | Đội trưởng | Xem và xếp đội hình; xem, thêm, sửa, xoá kết quả | Được | Được |
| 5 | Phụ trách ảnh | Xem, thêm, sửa, xoá alumni | Được | Được |
| 6 | Quản lý | Luôn có mọi quyền, kể cả quyền của tính năng thêm sau này | Không | Không |

## Cách tính quyền của một người

- Một người có thể giữ nhiều vai trò. Quyền được cộng dồn: chỉ cần một vai trò có quyền là làm được.
- Không có cách cấm riêng một quyền. Muốn bỏ quyền thì phải bỏ ở mọi vai trò người đó đang giữ.
- Bật quyền sửa, xoá hay quyền khác của một module thì quyền xem module đó tự bật theo.
- Bật quyền Xoá thì quyền Thêm, sửa tự bật theo, vì nút Xoá nằm trong màn hình sửa.
- Đổi quyền của vai trò có hiệu lực ngay với mọi người đang giữ, không cần đăng nhập lại.

## Vai trò Khách

- Tự áp dụng cho mọi người mở web, kể cả chưa đăng nhập và đang chờ duyệt. Không gán tay cho ai.
- Mọi người đều có ít nhất các quyền của Khách.
- Chỉ bật được quyền xem cầu thủ, đội hình, kết quả, thống kê, quỹ và alumni. Không đổi được tên.

## Thêm, sửa, xoá vai trò

- Tên bắt buộc, tối đa 40 ký tự, không trùng tên vai trò khác, kể cả khi chỉ khác chữ hoa và chữ thường.
- Vai trò không có quyền nào vẫn lưu được.
- Đang gán cho ai đó thì không xoá được, phải gỡ khỏi mọi người trước.
- Mọi lần thêm, sửa, xoá đều được ghi vào Lịch sử thay đổi.

## Chặn leo quyền

- Không ai thêm được vào vai trò một quyền mà chính mình không có.
- Không ai sửa hay xoá được vai trò đang có quyền mà chính mình không có, kể cả khi chỉ muốn đổi tên hoặc bớt quyền.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Bật quyền xem quỹ hay alumni cho Khách thì ai có link web cũng xem được.
- Có một quyền bất kỳ là thấy danh sách tên cầu thủ, vì trang nào cũng cần tên. Số điện thoại vẫn cần quyền riêng.
- Người được giao quyền sửa vai trò có thể tự bớt quyền của vai trò mình đang giữ. Khi đó cần Quản lý bật lại.
- Hai người cùng sửa một vai trò thì lần lưu sau đè lần lưu trước.
