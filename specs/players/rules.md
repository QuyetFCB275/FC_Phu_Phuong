# Cầu thủ và đội hình: quy tắc hiện tại

> Created: 2026-12-31 14:46 · Updated: 2026-12-31 15:10

Danh sách cầu thủ của đội và một đội hình ra sân dùng chung.

## Quyền

Quyền lấy từ các vai trò của tài khoản. Vai trò Quản lý luôn có mọi quyền.

| STT | Quyền | Được làm gì | Vai trò có sẵn được cấp |
|---|---|---|---|
| 1 | Cầu thủ: Xem | Xem danh sách cầu thủ | Khách, Thành viên |
| 2 | Cầu thủ: Thêm, sửa | Thêm, sửa cầu thủ, chuyển sang đã nghỉ | Chỉ Quản lý |
| 3 | Cầu thủ: Xoá | Xoá cầu thủ | Chỉ Quản lý |
| 4 | Cầu thủ: Xem số điện thoại | Xem số điện thoại; sửa số nếu có thêm quyền Thêm, sửa | Chỉ Quản lý |
| 5 | Đội hình: Xem | Xem đội hình ra sân | Khách, Thành viên, Đội trưởng |
| 6 | Đội hình: Xếp đội hình | Xếp và lưu đội hình | Đội trưởng |

- Trang Đội hình chỉ hiện phần mà người xem có quyền. Không có cả hai quyền xem thì trang bị khoá.
- Người đã gắn với cầu thủ xem và sửa được số của chính mình, không cần quyền ở dòng 4.
- Ai có ít nhất một quyền bất kỳ đều tải được tên, số áo, vị trí và trạng thái của cầu thủ, vì trang nào cũng cần tên.

## Cầu thủ

- **Bắt buộc:** tên, tối đa 60 ký tự.
- **Không bắt buộc:** số áo (0 đến 99), vị trí, số điện thoại (tối đa 20 ký tự).
- **Vị trí:** thủ môn, hậu vệ, tiền vệ, tiền đạo hoặc chưa rõ.
- **Trạng thái:** đang đá hoặc đã nghỉ. Chuyển sang đã nghỉ thì tự rời khỏi đội hình.
- **Số điện thoại:** chỉ thay đổi khi người sửa có quyền xem số và thật sự sửa ô đó. Nhờ vậy lưu biểu mẫu mở từ trước không làm mất số mà cầu thủ vừa tự đổi. Người không có quyền xem số mà thêm cầu thủ mới thì số để trống.
- **Sửa người vừa bị xoá:** web báo lỗi, không tạo lại cầu thủ đó.
- **Xoá:** không xoá được người đã có trong trận đấu hoặc đợt thu, phải chuyển sang đã nghỉ.
- **Thứ tự:** người đang đá trước, người đã nghỉ sau. Trong mỗi nhóm xếp theo số áo, chưa có số áo thì ở cuối.

## Đội hình

- Chỉ có một đội hình, lưu lần sau thay cho lần trước.
- Không giới hạn số người, nên dùng được cho sân 5, sân 7 và sân 11.
- Chỉ chọn được người đang đá. Ai vừa nghỉ hoặc bị xoá thì tự rời khỏi bản đang xếp khi trang tải lại dữ liệu. Lưu từ bản cũ thì người đã nghỉ bị bỏ ra, còn nếu có người đã bị xoá thì web báo lỗi và giữ nguyên đội hình đang có.
- Kéo số áo để đổi vị trí. Trên máy tính có thể dùng phím mũi tên.
- Chưa bấm **Lưu đội hình** thì người khác chưa thấy thay đổi.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Hai cầu thủ có thể trùng số áo, web không cảnh báo.
- Đội hình không gắn với trận đấu nào, nên không xem lại được đội hình cũ.
