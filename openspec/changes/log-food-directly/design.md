# Design

## Context

`EntryDialog` nhận món đã có trong thư viện rồi chuyển lượng và ngày sang luồng ghi của repository. Bảng `diary_entries` có khóa `food_id NOT NULL` và trigger `app_private.entry_snapshot` lấy số liệu từ món riêng của chủ sở hữu. Tiện ích `scaleNutrition` và tổng ngày đã tính từ bản chụp; `entryFrom` kiểm tra bản chụp theo kiểu `Food`. [EntryDialog.tsx](../../../src/components/EntryDialog.tsx) · [repository.ts](../../../src/data/supabase/repository.ts) · [migration khẩu phần](../../../supabase/migrations/20261112044118_food_servings.sql)

## Goals / Non-Goals

**Goals**

- Dùng lại hiển thị nhật ký, chọn ngày, quy đổi dinh dưỡng, kiểm soát phiên bản khi sửa và quy tắc quyền của từng tài khoản.
- Giữ kiểu dữ liệu đọc được bởi các bản Windows và Android đang dùng. Cho catalog tái sử dụng phần lưu một dòng độc lập.

**Non-Goals**

- Ghi bản nháp AI mới, chỉnh lại dinh dưỡng của dòng đã lưu, ảnh riêng của dòng, nút sao chép từ nhật ký sang thư viện và đồng bộ offline thuộc phạm vi khác.

## Decisions

### Mô hình dòng nhật ký

Dùng lại `diary_entries` và cho phép `food_id` rỗng đối với dòng độc lập. Luồng có món cá nhân tiếp tục dùng khóa ngoại theo chủ sở hữu và trigger lấy bản chụp từ món. Dòng độc lập có bản chụp riêng và mã ổn định, không cần tạo hàng trong `foods`. Phương án dùng bảng nhật ký thứ hai sẽ phải thay cách tải danh sách, cộng tổng và chỉnh lịch sử của các bản cũ.

Giữ các trường hiện có của bản chụp, bốn giá trị dinh dưỡng dạng số và giá trị `source` mà bộ đọc cũ chấp nhận. Xuất xứ chi tiết có thể dùng trường tùy chọn riêng để catalog bổ sung về sau. Client mới dùng liên kết món thực sự khi tìm ảnh hoặc điều hướng, tránh xem mã bản chụp độc lập là mã món trong thư viện.

### Xác nhận và lưu

Thêm một RPC hẹp cho nhập trực tiếp. RPC xác định chủ sở hữu từ phiên đăng nhập hợp lệ, kiểm tra ngày, tên, đơn vị, lượng cơ sở, lượng ăn, bốn số liệu và kết quả quy đổi rồi tạo bản chụp hợp lệ trên server. Chỉ cho phép luồng này tạo dòng độc lập và giữ quyền sửa hoặc xóa theo chủ sở hữu. Cấp quyền ghi trực tiếp cột `snapshot` cho client sẽ làm mờ ranh giới giữa dữ liệu nhập tay đã kiểm tra và bản chụp lấy từ thư viện.

Giữ mã lần ghi qua lỗi mạng. Kiểm tra dữ liệu chuẩn hóa khi gặp mã đã tồn tại để trả lại dòng đúng chủ và cùng nội dung, hoặc báo xung đột. Thêm đường lưu rõ ràng trong repository và store cho loại dòng mới. Với người dùng demo, dùng chung chuẩn dữ liệu nhưng chỉ ghi vào bộ lưu thử cục bộ.

### Nhập liệu và quy đổi

Biểu mẫu đề xuất mặc định cơ sở 100 g cho nhập theo đơn vị. Khi người dùng chọn số liệu cho cả phần đã ăn, mặc định một khẩu phần có nhãn rõ. Giữ ô chưa điền ở dạng trống đến lúc xác thực. Dùng chung `validNutrition` và `scaleNutrition` với các giới hạn phía server. Hiện kết quả cho ngày và lượng đã chọn trước khi xác nhận. Form giữ bản nháp nếu lưu thất bại. Số kcal nhập tay được giữ nguyên dù khác giá trị quy đổi từ macro.

## Risks / Trade-offs

- Bản cũ có thể đọc sai kiểu bản chụp mới. Dùng fixture theo đúng contract hiện tại và kiểm tra bản Windows, Android đang sử dụng trước khi bật ghi trên hosted.
- Nếu áp dụng migration xong rồi client mới lỗi, các dòng đã ghi vẫn cần đọc được. Giữ schema bổ sung và tạm dừng đường tạo dòng mới khi rollback ứng dụng.
- Form và backend có thể giải thích khác nhau về đơn vị hoặc số hữu hạn. Dùng cùng bộ ví dụ kiểm thử cho g, ml, khẩu phần, ô trống, giá trị 0 và số liệu vượt giới hạn.

## Migration Plan

1. Tạo migration bổ sung dựa trên trigger hiện tại và các ràng buộc đã áp dụng. Kiểm tra quyền, snapshot và retry bằng PGlite cùng fixture cho các luồng đang có.
2. Kiểm tra bản đọc hiện tại với nhật ký chứa cả hai nguồn trước khi bật ghi trực tiếp trên hosted. Khi đến bước triển khai, đối chiếu migration history và triển khai thay đổi bổ sung trước client ghi mới.
3. Khi rollback client, giữ bản chụp đã lưu. Chỉ khôi phục ràng buộc `food_id NOT NULL` nếu kiểm tra thấy không còn dòng độc lập.
