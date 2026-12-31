# 007. Đăng ký bằng số điện thoại

> Created: 2026-12-31 16:52 · Updated: 2026-12-31 16:55

**Trạng thái:** Xong

## Mục tiêu

Người không dùng Google vẫn có tài khoản riêng trên web, không tốn phí gửi tin nhắn.

## Hoạt động thế nào

- **Hộp Đăng nhập** có nút Google như cũ, ô số điện thoại và mật khẩu, nút **Đăng ký bằng số điện thoại** và nút **Dùng mật khẩu quản lý**.
- **Đăng ký:** nhập tên, số di động Việt Nam 10 số, mật khẩu ít nhất 8 ký tự và nhập lại mật khẩu. Số viết kiểu +84 hay có dấu cách đều được. Mỗi số một tài khoản.
- **Sau khi đăng ký:** vào web luôn nhưng phải chờ quản lý duyệt, giống người vào bằng Google.
- **Xác minh số:** web không tự biết số có đúng chủ không. Danh sách User hệ thống ghi "chưa xác minh", quản lý phải nhận ra người trước khi duyệt.
- **Quên mật khẩu:** nhờ quản lý. Trong User hệ thống, bấm **Sửa** rồi **Đặt lại mật khẩu**. Người đó bị đăng xuất khỏi mọi máy.
- **Đổi mật khẩu:** người đã được duyệt tự đổi trong hộp **Tài khoản**, phải nhập mật khẩu hiện tại. Các máy khác bị đăng xuất.
- **Giữ kín mật khẩu:** mật khẩu gốc không rời máy người dùng. Máy băm mật khẩu rồi mới gửi, server chỉ lưu mã băm của kết quả đó.

## Ai được dùng

| STT | Việc | Quyền cần có | Vai trò mặc định được cấp |
|---|---|---|---|
| 1 | Đăng ký, đăng nhập | Không cần | Mọi người mở web |
| 2 | Đổi mật khẩu của chính mình | Đã được duyệt và có tài khoản số điện thoại | Mọi vai trò được gán |
| 3 | Xem đủ số điện thoại của tài khoản | `members.view` | Chỉ Quản lý |
| 4 | Đặt lại mật khẩu cho người khác | `members.edit` và có mọi quyền của tài khoản đó | Chỉ Quản lý |

## Xong khi

- [x] Đăng ký được bằng số điện thoại, vào web ở trạng thái chờ duyệt, đăng xuất rồi đăng nhập lại được.
- [x] Cùng một số viết theo các kiểu khác nhau vẫn là một tài khoản. Số đã đăng ký thì không đăng ký lại được.
- [x] Sai mật khẩu và số chưa đăng ký báo cùng một câu.
- [x] Quá 5 lần trong một phút từ cùng một mạng thì phải đợi.
- [x] Quản lý đặt lại được mật khẩu: mật khẩu cũ hết dùng được và mọi máy bị đăng xuất.
- [x] Không đặt lại được mật khẩu của tài khoản có quyền mà mình không có, kể cả khi gọi thẳng server.
- [x] Tự đổi mật khẩu phải đúng mật khẩu hiện tại. Máy đang dùng vẫn đăng nhập, các máy khác bị đăng xuất.
- [x] Server không bao giờ trả mã băm mật khẩu về, kể cả cho quản lý.
- [x] Nhật ký đăng nhập và Lịch sử thay đổi chỉ hiện ba số cuối của số đăng ký.
- [x] Đăng nhập bằng Google và bằng mật khẩu quản lý vẫn dùng được như cũ.
- [x] Các hộp thoại không tràn ngang ở bề rộng 360 px.

## Không làm

- Gửi mã xác nhận qua SMS hoặc Zalo: tốn phí theo từng tin và phải đăng ký với nhà cung cấp.
- Gộp tài khoản Google và tài khoản số điện thoại của cùng một người.
- Tự lấy lại mật khẩu khi quên: web không có cách xác minh người đó là ai, nên phải nhờ quản lý.
