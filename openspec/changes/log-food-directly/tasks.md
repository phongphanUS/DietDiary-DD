# Tasks

## 1. Lưu dòng nhật ký độc lập

- [x] 1.1 Thêm migration và RPC ghi trực tiếp, giữ trigger cũ cho món cá nhân. Dùng PGlite để xác nhận dòng mới có bản chụp hợp lệ và không tạo hàng trong `foods`, còn luồng ghi từ thư viện vẫn hoạt động.
- [x] 1.2 Xác thực dữ liệu và quyền ở backend. Kiểm thử từ chối dòng chỉ có kcal, số âm, số không hữu hạn, đơn vị không hợp lệ và yêu cầu từ tài khoản khác. Kiểm thử chấp nhận macro bằng 0 khi đã nhập rõ.
- [x] 1.3 Giữ mã lần ghi và xử lý thử lại sau khi mất phản hồi. Kiểm thử cùng yêu cầu chỉ tạo một dòng, dùng lại mã với nội dung khác trả xung đột, và sửa ngày hoặc lượng giữ bản chụp.
- [x] 1.4 Bổ sung đường ghi và đồng bộ trạng thái trong repository, store và lưu thử cục bộ. Kiểm thử các adapter trả đúng dòng đã lưu, rồi cập nhật tài liệu mô hình dữ liệu cho trường hợp không có `food_id`.

## 2. Biểu mẫu và thao tác trong nhật ký

- [x] 2.1 Thêm **Nhập trực tiếp** vào `EntryDialog`. Thử hai cách nhập theo cơ sở và theo phần đã ăn, ngày khác hôm nay, lượng g hoặc ml, và kiểm tra kcal gốc được giữ.
- [x] 2.2 Hiện các trường còn thiếu, bản xem trước, trạng thái lưu và lỗi thử lại. Thử nhập chỉ kcal, số 0 rõ ràng, đơn vị không khớp và sự cố mạng để xác nhận form không mất dữ liệu hoặc tự ghi.
- [x] 2.3 Gắn sửa lượng, đổi ngày và xóa vào dòng độc lập. Kiểm thử các tổng ngày thay đổi đúng và hình ảnh món riêng chỉ tra khi dòng có liên kết, rồi cập nhật hướng dẫn ghi trực tiếp trong brief.

## 3. Kiểm tra tích hợp

- [x] 3.1 Mở cùng bộ dữ liệu gồm dòng cũ, dòng từ thư viện và dòng trực tiếp bằng bản web mới và các bản Windows, Android đang sử dụng. Đối chiếu số dòng, tên, lượng và tổng ngày.
- [x] 3.2 Chạy typecheck, lint và bộ kiểm thử của dự án. Chạy luồng nhập, lưu, đổi ngày, tải lại trên hồ sơ thử và ghi lại phạm vi tương thích đã kiểm chứng cùng các lỗi nền còn tồn tại.
