# Cầu thủ và đội hình: quy tắc hiện tại

> Created: 2026-12-31 14:46 · Updated: 2026-12-31 16:38

Tab **Thành viên đội bóng**: danh sách cầu thủ, hồ sơ của từng người và một đội hình ra sân dùng chung. Đưa tài khoản web vào đội thì xem [quy tắc phần User đội bóng](../access-management/team-members/rules.md).

## Quyền

Quyền lấy từ các vai trò của tài khoản. Vai trò Quản lý luôn có mọi quyền.

| STT | Quyền | Được làm gì | Vai trò có sẵn được cấp |
|---|---|---|---|
| 1 | Cầu thủ: Xem | Xem danh sách, ảnh đại diện và mô tả của cầu thủ | Khách, Thành viên |
| 2 | Cầu thủ: Thêm, sửa | Thêm, sửa cầu thủ, đổi hoặc bỏ ảnh của người khác, chuyển sang đã nghỉ | Chỉ Quản lý |
| 3 | Cầu thủ: Xoá | Xoá cầu thủ | Chỉ Quản lý |
| 4 | Cầu thủ: Xem số điện thoại | Xem số điện thoại; sửa số nếu có thêm quyền Thêm, sửa | Chỉ Quản lý |
| 5 | Đội hình: Xem | Xem đội hình ra sân | Khách, Thành viên, Đội trưởng |
| 6 | Đội hình: Xếp đội hình | Xếp và lưu đội hình | Đội trưởng |

- Tab này chỉ hiện phần mà người xem có quyền. Không có cả hai quyền xem thì trang bị khoá.
- Người đã được duyệt và thuộc đội bóng (tài khoản đã gắn với tên trong danh sách) sửa được hồ sơ của chính mình, không cần quyền nào ở trên. Khách và user chưa thuộc đội thì không sửa được.
- Ai có ít nhất một quyền bất kỳ đều tải được tên, số áo, vị trí và trạng thái của cầu thủ, vì trang nào cũng cần tên. Ảnh và mô tả thì cần quyền ở dòng 1.

## Cầu thủ

- **Bắt buộc:** tên, tối đa 60 ký tự.
- **Không bắt buộc:** số áo (0 đến 99), vị trí, số điện thoại (tối đa 20 ký tự), mô tả (tối đa 500 ký tự), ảnh đại diện.
- **Vị trí:** thủ môn, hậu vệ, tiền vệ, tiền đạo hoặc chưa rõ.
- **Trạng thái:** đang đá hoặc đã nghỉ. Chuyển sang đã nghỉ thì tự rời khỏi đội hình.
- **Số điện thoại:** chỉ thay đổi khi người sửa có quyền xem số và thật sự sửa ô đó. Nhờ vậy lưu biểu mẫu mở từ trước không làm mất số mà cầu thủ vừa tự đổi. Mô tả cũng chỉ thay đổi khi người sửa thật sự sửa ô đó. Người không có quyền xem số mà thêm cầu thủ mới thì số để trống.
- **Sửa người vừa bị xoá:** web báo lỗi, không tạo lại cầu thủ đó.
- **Xoá:** không xoá được người đã có trong trận đấu hoặc đợt thu, phải chuyển sang đã nghỉ.
- **Thứ tự:** người đang đá trước, người đã nghỉ sau. Trong mỗi nhóm xếp theo số áo, chưa có số áo thì ở cuối.

## Tự sửa hồ sơ

- **Sửa được:** tên, số áo, vị trí, số điện thoại, ảnh đại diện và mô tả của chính mình.
- **Không sửa được:** trạng thái đang đá hay đã nghỉ, vì ảnh hưởng tới đội hình. Việc này do quản lý đặt.
- **Chỗ bấm:** nút **Sửa hồ sơ của tôi** trên danh sách cầu thủ hoặc trong hộp Tài khoản. Đã được duyệt nhưng chưa thuộc đội thì trang nhắc nhờ quản lý thêm vào đội.
- **Ảnh đại diện:** được cắt vuông và thu nhỏ trên máy người dùng, bỏ luôn vị trí chụp. Đổi ảnh, bỏ ảnh hoặc xoá cầu thủ thì ảnh cũ bị xoá hẳn và địa chỉ cũ không mở được nữa.
- **Chưa có ảnh:** hiện chữ cái đầu của tên gọi.

## Đội hình

- Chỉ có một đội hình, lưu lần sau thay cho lần trước.
- Không giới hạn số người, nên dùng được cho sân 5, sân 7 và sân 11.
- Chỉ chọn được người đang đá. Ai vừa nghỉ hoặc bị xoá thì tự rời khỏi bản đang xếp khi trang tải lại dữ liệu. Lưu từ bản cũ thì người đã nghỉ bị bỏ ra, còn nếu có người đã bị xoá thì web báo lỗi và giữ nguyên đội hình đang có.
- Kéo số áo để đổi vị trí. Trên máy tính có thể dùng phím mũi tên.
- Chưa bấm **Lưu đội hình** thì người khác chưa thấy thay đổi.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Ai có link web cũng xem được ảnh đại diện và mô tả, vì vai trò Khách được xem cầu thủ.
- Thành viên đổi tên hay số áo thì có hiệu lực ngay, không cần quản lý duyệt. Ai đổi gì đều có trong Lịch sử thay đổi.
- Hai cầu thủ có thể trùng số áo, web không cảnh báo.
- Đội hình không gắn với trận đấu nào, nên không xem lại được đội hình cũ.
