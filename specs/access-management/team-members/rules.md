# User đội bóng: quy tắc hiện tại

> Created: 2026-12-31 16:38 · Updated: 2026-12-31 16:52

Mọi người trong đội bóng và tài khoản web của từng người. Tài khoản và vai trò thì xem [quy tắc phần User hệ thống](../members/rules.md), hồ sơ và đội hình thì xem [quy tắc phần Cầu thủ](../../players/rules.md).

## Hai loại user

- **User hệ thống:** người có tài khoản trên web, vào bằng Google hoặc đăng ký bằng số điện thoại. Họ có thể không thuộc đội.
- **User đội bóng:** người có tên trong danh sách của đội. Họ có thể chưa từng đăng nhập.
- Một người là cả hai khi tài khoản của họ được gắn với tên trong đội. Mỗi người trong đội chỉ gắn với một tài khoản, và mỗi tài khoản chỉ gắn với một người.

## Quyền

- **Xem tab:** quyền *User hệ thống: Xem*.
- **Đưa tài khoản vào đội:** quyền *User hệ thống: Duyệt, gán vai trò*. Muốn tạo người mới thì cần thêm quyền *Cầu thủ: Thêm, sửa*.
- **Thêm thủ công:** quyền *Cầu thủ: Thêm, sửa*.
- Không đưa được vào đội một tài khoản đang có quyền mà mình không có. Người đang chờ duyệt thì mình phải có đủ quyền của vai trò Thành viên.
- Trong các vai trò có sẵn, chỉ Quản lý có những quyền này.

## Thêm người vào đội

- **Đã từng đăng nhập:** bấm **Thêm vào đội bóng** ở tab User hệ thống, hoặc **Thêm từ user hệ thống** ở tab User đội bóng. Chọn người này là ai trong danh sách, hoặc chọn **Người mới** rồi nhập tên, số áo, vị trí.
- **Chưa từng đăng nhập:** bấm **Thêm thủ công**. Khi họ đăng nhập rồi thì bấm **Gắn tài khoản** ở tên của họ.
- Người đang chờ duyệt được duyệt luôn với vai trò Thành viên. Ai đã có vai trò thì giữ nguyên.
- Người mới luôn bắt đầu ở trạng thái đang đá.
- Tài khoản đã thuộc đội hoặc người đã có tài khoản thì không gắn thêm được.
- Thêm từ tài khoản được ghi vào Lịch sử thay đổi, gồm cả việc tạo người mới và gắn tài khoản.

## Đưa ra khỏi đội

- Ở tab User hệ thống, bấm **Sửa** rồi chọn **Không thuộc đội bóng**. Tài khoản và vai trò vẫn còn, tên trong danh sách đội cũng vẫn còn.
- Người không đá nữa thì chuyển sang đã nghỉ, xem quy tắc phần Cầu thủ.

## Tự sửa hồ sơ

- Chỉ người đã được duyệt và thuộc đội bóng mới sửa được hồ sơ của chính mình.
- Khách, người chờ duyệt và user chưa thuộc đội thì không sửa được, server cũng chặn.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Web không tự nhận ra tài khoản là ai trong đội. Chọn **Người mới** cho người đã có tên trong danh sách thì họ bị trùng hai lần.
- Đưa ra khỏi đội không bỏ vai trò. Muốn người đó không xem được quỹ và ảnh nữa thì phải bỏ cả vai trò.
