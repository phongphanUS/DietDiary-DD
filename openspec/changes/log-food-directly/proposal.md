# Proposal

## Why

Hiện người dùng phải tạo món trong thư viện cá nhân rồi quay lại nhật ký để ghi, kể cả khi chỉ ăn món đó một lần. Ghi trực tiếp giúp hoàn tất thao tác trong ngày đang xem và tạo nền cho chức năng ghi từ kho tra cứu chung.

## What Changes

- Thêm **Nhập trực tiếp** vào hộp **Ghi món**, với số liệu cho phần đã ăn hoặc theo cơ sở g, ml hay khẩu phần được ghi rõ.
- Yêu cầu đủ kcal, protein, carbs và fat trước khi xác nhận. Mỗi chỉ tiêu có thể bằng 0 khi người dùng nhập rõ. Ô trống giữ trạng thái thiếu.
- Lưu một dòng nhật ký riêng tư cùng bản chụp tên và dinh dưỡng tại thời điểm ghi. Việc tạo món trong thư viện cá nhân là thao tác riêng.
- Cho sửa lượng, đổi ngày và xóa dòng qua thao tác nhật ký hiện tại. Tính lại theo cơ sở đã lưu và xử lý thử lại an toàn.
- Phạm vi bản đầu là nhập thủ công và chỗ nối để change `add-nutrition-catalog` tái sử dụng. Cách lưu món mới từ bản nháp AI thuộc thay đổi riêng.

## Capabilities

### New Capabilities

- `direct-diary-logging`: Ghi một món vào ngày đã chọn bằng dữ liệu dinh dưỡng đầy đủ và bản chụp độc lập với thư viện cá nhân.

### Modified Capabilities

## Impact

- Giao diện React, kiểu dữ liệu nhật ký, hàm quy đổi dinh dưỡng, lưu thử cục bộ và lớp lưu Supabase cho web, Windows và Android.
- Migration bổ sung luồng ghi độc lập. Kiểu dữ liệu đọc phải tương thích với bản đang lưu hành và dữ liệu đã có.
- Change `add-nutrition-catalog` phụ thuộc đường ghi này cho thao tác **Ghi vào ngày**.
