# Đăng nhập: quy tắc hiện tại

> Created: 2026-12-31 14:46 · Updated: 2026-12-31 16:52

Cách vào web. Thuộc phần Quản lý truy cập.

## Quyền

- **Đăng ký, đăng nhập, đăng xuất:** ai cũng dùng được.
- **Tự đổi mật khẩu:** người đã được duyệt và có tài khoản số điện thoại.
- **Đặt lại mật khẩu cho người khác:** xem [quy tắc phần User hệ thống](../members/rules.md).

## Đăng nhập

- **Bằng Google:** dành cho mọi người. Email phải được Google xác minh.
- **Bằng số điện thoại và mật khẩu:** dành cho người đã đăng ký bằng số điện thoại.
- **Bằng mật khẩu quản lý:** dự phòng, dùng chung, vào là có quyền quản lý.
- Lần đầu vào bằng Google thì web tự tạo tài khoản. Tài khoản mới, kể cả đăng ký bằng số điện thoại, chưa có vai trò nào, chỉ xem được những gì Khách xem được cho tới khi được duyệt.
- Mỗi lần đăng nhập giữ được 30 ngày.
- Đổi mật khẩu quản lý thì ai đang vào bằng mật khẩu cũ đều bị đăng xuất. Người vào bằng Google hoặc số điện thoại không bị ảnh hưởng.
- Nhập mật khẩu quá 5 lần trong một phút từ cùng một mạng thì phải đợi. Đăng ký cũng giới hạn như vậy nhưng đếm riêng.
- Sai mật khẩu và số chưa đăng ký báo cùng một câu.

## Đăng ký bằng số điện thoại

- Cần tên, số di động Việt Nam 10 số và mật khẩu ít nhất 8 ký tự. Số viết kiểu +84 hay có dấu cách, dấu chấm vẫn được hiểu là một số.
- Mỗi số chỉ có một tài khoản. Số đã đăng ký thì web báo để người đó đăng nhập hoặc nhờ quản lý.
- Đăng ký xong thì vào web luôn, nhưng phải chờ quản lý duyệt.

## Mật khẩu của tài khoản số điện thoại

- Mật khẩu gốc không rời máy người dùng. Máy băm mật khẩu rồi mới gửi, server chỉ lưu mã băm của kết quả đó.
- Quên mật khẩu thì nhờ quản lý đặt lại.
- Tự đổi trong hộp **Tài khoản**, phải nhập đúng mật khẩu hiện tại. Máy đang dùng vẫn đăng nhập, các máy khác bị đăng xuất.

## Điểm cần biết

Đây là hệ quả của cách làm hiện tại, chưa chắc là điều đội muốn.

- Vào bằng mật khẩu quản lý thì web không biết đó là ai trong đội.
- Web không xác minh số điện thoại có đúng chủ không. Ai cũng đăng ký được bằng số của người khác, nên quản lý phải nhận ra người trước khi duyệt. Xoá tài khoản sai thì số đó đăng ký lại được.
- Một người vừa vào bằng Google vừa đăng ký bằng số điện thoại thì có hai tài khoản riêng.
- Độ dài tối thiểu của mật khẩu chỉ được kiểm tra trên giao diện, vì server không thấy mật khẩu gốc.
- Người đang chờ duyệt chưa tự đổi được mật khẩu.
