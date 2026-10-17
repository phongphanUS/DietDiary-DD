# Ghi nhật ký bằng câu tự nhiên

Cập nhật: 2026-10-15. Đã chốt mọi câu tự nhiên qua Gemini Free và một draft/tìm-chọn nguồn chung. Đã nối chọn nguồn, sửa, ảnh và xác nhận ghi món thư viện; không còn tab parser riêng.

Trạng thái code, API, log và kiểm chứng ở [luồng đã nối](natural-language-implementation.md). Rà soát khoảng thiếu và bộ tiêu chí ở [food-logging-review.md](food-logging-review.md). Cấu hình/quota ở [gemini-setup.md](gemini-setup.md).

Món đã có thư viện dùng đúng Food/basis/version; tên gần chỉ gợi ý để chọn. Chọn/+ trực tiếp và form không gọi Gemini. Mọi câu bổ sung/sửa dùng AI, validator giữ ID và kiểm tra ý định; code tính kcal/macro.

Món mới như phở vẫn tạo draft ước tính với giả định, cho sửa/không biết và chấp nhận sai số khẩu phần khi không cân. Chưa nối lưu món mới độc lập hoặc hỏi lưu thư viện sau đó, vì diary_entries.food_id NOT NULL và trigger hiện yêu cầu Food trước. Đề xuất snapshot độc lập và lời mời lưu Food sau nhật ký cần cùng quyết định trước migration; không tạo Food ẩn.

Luồng tạo món chưa biết macro từ thư viện chưa dùng API chung này; pipeline dự kiến dùng lại với purpose=library, không tự ghi là đã ăn. Micro đã được bổ sung ngày 2026-10-15 theo luồng nói thành chữ → sửa → gửi phân tích hiện có; dùng dịch vụ hệ thống/trình duyệt, chưa thử thu âm trên thiết bị thật. Xem [nhập giọng nói](voice-input.md).

133 test local/build/lint đạt; các test provider là mock. Log mới đã xác nhận phân tích nhiều món, sửa lượng/thêm món và chọn nguồn thật; chưa có commit UI mới. Audit riêng có 251 ca/238 đạt/13 thất bại, xem [báo cáo](ai-edge-case-audit.md). Không coi test parser cũ hoặc replay log là bằng chứng chất lượng toàn bộ NLP.
