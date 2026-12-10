# Proposal

## Why

Thư viện cá nhân chỉ chứa món người dùng đã lưu, nên khi gặp món mới họ vẫn phải đi tìm số liệu ở nơi khác. Kho tra cứu chung cung cấp một nơi tìm theo tên, xem căn cứ dinh dưỡng và dùng lại kết quả trong DietDiary.

## What Changes

- Thêm tab **Tra cứu** trong điều hướng chính để mở kho dinh dưỡng chung. Kết quả có tên, biến thể hoặc cách chế biến khi có, kcal, protein, carbs, fat, lượng cơ sở, đơn vị và nguồn.
- Cho người dùng chọn **Thêm vào thư viện cá nhân** để tạo bản sao thuộc tài khoản. Họ có thể mở **Thư viện** để chỉnh tên, cơ sở dinh dưỡng, macro và khẩu phần của bản sao.
- Cho người dùng chọn **Ghi vào ngày** từ kết quả tra cứu để chọn lượng và ghi nhật ký trực tiếp.
- Nhập theo lô một tập thực phẩm phổ biến từ nguồn được phép tái sử dụng, có mã nguồn, phiên bản và tên hoặc từ khóa tiếng Việt. Ưu tiên khảo sát tập tải về của USDA FoodData Central cho bản đầu.
- Tìm kiếm tiếng Việt có dấu và không dấu. Các biến thể mơ hồ được trình bày để người dùng chọn. Trường hợp chưa có dữ liệu phù hợp có lối mở form nhập tay.
- Phạm vi bản đầu giới hạn ở dữ liệu đã kiểm tra. Việc mở thêm nhà cung cấp, thu thập từ trang web, quét mã vạch và gọi dịch vụ bên ngoài trong lúc tìm nằm ngoài change này.

## Capabilities

### New Capabilities

- `shared-nutrition-catalog`: Tra cứu dữ liệu dinh dưỡng chung có nguồn, tạo bản sao cá nhân và ghi kết quả đã chọn vào nhật ký.

### Modified Capabilities

## Impact

- Giao diện tra cứu, đường đọc dữ liệu và kiểm soát quyền trong Supabase, công cụ nhập theo lô và kiểm thử dữ liệu nguồn.
- Bản sao cá nhân dùng quy tắc quyền của thư viện hiện tại. Dữ liệu kho chung có quyền đọc riêng.
- Tìm kiếm và tạo bản sao cá nhân có thể phát triển độc lập. **Ghi vào ngày** phụ thuộc `log-food-directly` và yêu cầu đủ bốn chỉ tiêu dinh dưỡng.
