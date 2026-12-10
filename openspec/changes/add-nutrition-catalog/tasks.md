# Tasks

## 1. Kho dữ liệu và lô đầu

- [x] 1.1 Tạo schema catalog có thông tin nguồn, phiên bản, tên tìm kiếm và quyền đọc riêng. Kiểm thử hai tài khoản đọc được cùng dữ liệu đã duyệt, tài khoản thường không ghi được và dữ liệu cá nhân vẫn theo chủ sở hữu.
- [x] 1.2 Chuẩn bị lô chọn lọc từ FoodData Central. Đối chiếu mã thực phẩm, nguồn, cơ sở và đủ bốn chỉ tiêu với bản nguồn cho một mẫu gồm nguyên liệu phổ biến và biến thể sống/chín. Ghi rõ quyền dùng và quy trình tái tạo lô trong tài liệu nhập dữ liệu.
- [x] 1.3 Thêm luồng nhập theo lô và báo cáo bản ghi bị loại. Kiểm thử nhập lặp không tạo trùng, thay đổi được phân phiên bản, dữ liệu thiếu bị loại còn giá trị 0 được giữ. Đối chiếu kích thước lô và chỉ mục trong môi trường thử.

## 2. Tra cứu trong app

- [x] 2.1 Nối truy vấn catalog có số kết quả giới hạn và tìm tên tiếng Việt. Kiểm thử có dấu, không dấu, biến thể sống/chín và trường hợp nguồn chưa có món phù hợp.
- [x] 2.2 Thêm tab **Tra cứu** vào điều hướng chính. Kiểm tra bốn mục điều hướng, trạng thái đã chọn và các trạng thái tải, trống, lỗi của màn tra cứu trên điện thoại và desktop. Ghi cách nhận biết đơn vị, nguồn và nhãn ước tính trong tài liệu tính năng.

## 3. Hai thao tác từ kết quả đã chọn

- [x] 3.1 Nối **Thêm vào thư viện cá nhân** với bước xem lại và xác nhận. Kiểm thử món xuất hiện trong tab **Thư viện**, giữ xuất xứ và cơ sở dinh dưỡng, và sửa tên, macro hoặc khẩu phần bằng form hiện có chỉ cập nhật bản sao.
- [x] 3.2 Sau khi `log-food-directly` cung cấp đường lưu độc lập, nối **Ghi vào ngày** với bước chọn lượng, đơn vị và ngày. Kiểm thử lượng 150 g từ cơ sở 100 g ghi đúng hệ số, không tạo món riêng và dữ liệu thiếu bất kỳ chỉ tiêu nào bị từ chối.
- [x] 3.3 Đối chiếu phiên bản nguồn, giữ form khi lỗi và ổn định mã thử lại cho cả hai thao tác. Kiểm thử nguồn đổi trước xác nhận, mất phản hồi sau lưu và nguồn đổi sau khi đã có dòng lịch sử. Cập nhật tài liệu hai thao tác cùng giới hạn dữ liệu bản đầu.

## 4. Kiểm tra tích hợp

- [x] 4.1 Chạy truy vấn thử với ức gà sống/chín, phở bò tái và Oishi bí đỏ. Ghi lại kết quả khớp đúng hoặc vắng dữ liệu, đồng thời xác nhận app không tự thay bằng biến thể khác.
- [x] 4.2 Chạy lint, typecheck và bộ kiểm thử tích hợp trên hồ sơ thử. Đối chiếu luồng tìm, lưu bản sao và ghi ngày với hai tài khoản cùng trường hợp tải lại.
