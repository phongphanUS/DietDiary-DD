# Design

## Context

`foods` là dữ liệu theo tài khoản, có cơ sở dinh dưỡng, phiên bản và khẩu phần riêng. `diary_entries` lưu bản chụp của từng lần ghi. Kho tra cứu cần cung cấp cùng dữ liệu cho người dùng và hỗ trợ hai thao tác ghi đích riêng. [docs/data-model.md](../../../docs/data-model.md) · [log-food-directly](../log-food-directly/proposal.md)

## Goals / Non-Goals

**Goals**

- Tìm kiếm dữ liệu đã kiểm tra trong PostgreSQL hiện có, cung cấp nguồn và cơ sở rõ ràng cho mỗi kết quả.
- Đối chiếu dữ liệu lúc xác nhận với dữ liệu đã xem và giữ nguồn gốc khi tạo bản sao hoặc bản chụp.

**Non-Goals**

- Đồng bộ liên tục với bên thứ ba, trộn các bản ghi có công thức khác nhau thành một số trung bình, dùng dữ liệu riêng của người dùng để bổ sung kho và tích hợp tìm kiếm ngoài theo thời gian thực nằm ngoài thiết kế.

## Decisions

### Mô hình kho chung và quyền truy cập

Thêm bảng catalog trên Supabase hiện có. Mỗi bản ghi gồm ID, tên và biến thể, từ khóa tìm kiếm, cơ sở, bốn số liệu, nguồn và mã gốc, phiên bản, nhãn ước tính khi có và trạng thái hiển thị. Giữ kho chung độc lập với bảng `foods` theo chủ sở hữu để tránh mở quyền đọc thư viện cá nhân hoặc sao chép toàn bộ kho vào từng tài khoản. Người dùng đã đăng nhập chỉ được đọc các bản ghi đã duyệt. Luồng nhập dữ liệu chạy bằng quyền vận hành đã có, với thông tin xác thực ở phía server.

### Dữ liệu ban đầu và cập nhật

Chọn một tập thực phẩm phổ biến từ dữ liệu tải về của USDA FoodData Central cho bản đầu đề xuất. Giữ nguyên mã nguồn và phiên bản phát hành để có thể tái tạo. Chuẩn hóa g, ml và khẩu phần theo dữ liệu nguồn, kiểm tra đủ bốn chỉ tiêu hữu hạn và lọc bản ghi thiếu cơ sở hoặc chưa xác minh được quyền sử dụng. Nhập lặp theo cặp nguồn và mã thực phẩm. Giữ phiên bản khi dữ liệu chuẩn hóa không đổi và ghi phiên bản mới khi nội dung có thay đổi.

Nhập theo lô giúp tra cứu dựa vào dữ liệu đã kiểm tra ngay trong app. Phương án tìm trực tiếp hoặc cào nhiều trang theo mỗi truy vấn sẽ làm kết quả phụ thuộc vào cấu trúc trang, hạn mức và điều kiện tái sử dụng của từng nguồn. Kiểm tra độ phủ riêng cho món Việt và sản phẩm có thương hiệu, ví dụ phở bò tái và Oishi bí đỏ. Chỉ mở rộng khi có bản ghi và cơ sở đủ rõ. [USDA FoodData Central API Guide](https://fdc.nal.usda.gov/api-guide/) · [Downloadable datasets](https://fdc.nal.usda.gov/download-datasets/)

### Tìm và chọn kết quả

Thêm tab **Tra cứu** ngang hàng với **Nhật ký**, **Thư viện** và **Mục tiêu**. Dùng chung cấu hình điều hướng để tab có mặt ở thanh bên trên desktop và thanh điều hướng dưới trên điện thoại. **Tra cứu** mở kho dinh dưỡng chung. **Thư viện** là nơi quản lý món của tài khoản và chỉnh các bản sao đã thêm.

Chuẩn hóa dấu, chữ hoa và khoảng trắng khi tìm. Xếp tên trùng trước, rồi đến tên kèm biến thể và từ khóa. Hỗ trợ một số từ vùng miền, đảo thứ tự từ và gõ dở từ cuối. Chỉ gợi ý sửa một lỗi gõ nhỏ khi tìm theo từ khóa không có kết quả. Giao diện ghi rõ kết quả gần đúng và để người dùng chọn sống, chín, có da, không da hoặc biến thể khác. Mỗi trang có tối đa 24 dòng, kèm tổng số theo quyền đọc và thao tác lùi, tiến hoặc chọn số trang.

### Hai đường xác nhận

| Thao tác | Dữ liệu backend dùng | Kết quả |
| --- | --- | --- |
| **Thêm vào thư viện cá nhân** | ID và phiên bản bản ghi đang xem | Tạo một `Food` thuộc tài khoản và giữ nguồn gốc riêng với mô tả. Báo thêm thành công để người dùng có thể mở **Thư viện** và sửa bằng form hiện tại. |
| **Ghi vào ngày** | ID và phiên bản bản ghi đang xem, ngày, lượng và đơn vị | Đọc lại số liệu từ catalog rồi gọi phần lưu dòng độc lập của `log-food-directly`. Bản chụp giữ số liệu và nguồn lúc xác nhận. |

Backend đọc nguồn theo ID và phiên bản, kiểm tra quyền và tạo bản ghi đúng đích tương ứng. Khi nguồn đã đổi hoặc không còn khả dụng, giữ lượng và ngày người dùng nhập rồi yêu cầu xem lại dữ liệu trước khi tiếp tục. Mỗi thao tác có mã thử lại riêng. Bản sao giữ thông tin xuất xứ ban đầu. Các thay đổi về tên, cơ sở, macro và khẩu phần được ghi vào bản sao trong **Thư viện**.

## Risks / Trade-offs

- Tập USDA đầu tiên có thể thiếu món Việt và thương hiệu địa phương. Đánh giá bằng nhóm truy vấn đã biết và đo cả số trường hợp vắng kết quả lẫn gợi ý nhầm biến thể. Giữ lối nhập tay ở trang kết quả.
- Số liệu giống nhau về tên có thể khác do đơn vị, trạng thái chế biến hoặc nguồn. Giữ từng bản ghi gốc và yêu cầu chọn biến thể trước khi dùng.
- Bản ghi nguồn có thể cần gỡ hoặc cập nhật sau khi được sử dụng. Ẩn bản ghi khỏi tra cứu khi cần và giữ dữ liệu của bản sao cá nhân, dòng nhật ký đã tạo.

## Migration Plan

1. Thêm bảng, quyền và đường đọc. Chạy thử pipeline trên dữ liệu tải về đã chọn, đối chiếu lỗi đơn vị, giá trị thiếu, nguồn và nhập lặp trước khi đưa lô đầu vào môi trường sử dụng.
2. Kiểm tra hai tài khoản và hai thao tác đích. Bật **Ghi vào ngày** sau khi `log-food-directly` sẵn sàng. Kiểm tra thêm trường hợp nguồn đổi giữa lúc mở kết quả và xác nhận.
3. Khi cần rollback, ẩn giao diện tra cứu hoặc tạm ngưng một lô. Giữ bản sao cá nhân và lịch sử nhật ký đã ghi.
