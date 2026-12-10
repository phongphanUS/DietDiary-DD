# Ý tưởng tính năng DietDiary

Cập nhật trạng thái 2026-11-12: khẩu phần cá nhân trong bảng bên dưới đã được chủ dự án yêu cầu và đã triển khai trong mã nguồn/hosted schema, gồm nhiều cỡ cho mỗi món và scale từ cơ sở nhãn/nhập tay; không còn chỉ là brainstorm. Đã có bản cài mới, còn cần thử thiết bị/cài đè, xem [cập nhật và khẩu phần](updates-and-servings.md). Các ý tưởng khác vẫn chưa chốt.

Cập nhật: 2026-10-28. Trạng thái: brainstorm theo yêu cầu chủ dự án; chưa chốt triển khai, kiến trúc hoặc thay đổi phạm vi MVP.

## Người dùng và nhu cầu giả định

Từ brief: người theo dõi kcal/macro cá nhân, dùng điện thoại và laptop, xây thư viện riêng và thường tái sử dụng món. Có cả lượng cân đo và khẩu phần ước tính. Đây là giả thuyết sản phẩm để thảo luận, chưa phải kết quả nghiên cứu người dùng.

Ưu tiên đề xuất: giảm thao tác ghi hằng ngày, giữ cơ sở tính rõ ràng và tận dụng dữ liệu riêng mà không cần thêm lượt AI.

## Các ý tưởng để cân nhắc

| Ý tưởng | Ví dụ sử dụng | Giá trị và giới hạn bản đầu đề xuất |
| --- | --- | --- |
| Ăn lại / tổ hợp thường ăn | Chọn các dòng hôm qua, đổi lượng rồi thêm hôm nay; lưu tổ hợp mì + ham để dùng lại | Giảm nhập lặp. Tổ hợp giữ từng thành phần riêng, khác công thức món nấu chung. Cần chốt dùng snapshot cũ hay Food hiện tại khi sao chép và hiện số liệu trước xác nhận. Không phụ thuộc phân loại sáng/trưa/tối. |
| Món gần đây và ghim món | Đưa các món hay chọn lên đầu thư viện/picker | Rút ngắn tìm kiếm; chỉ dùng lịch sử của tài khoản. Không cần AI. |
| Khẩu phần cá nhân | Người dùng đặt một gói = 68 g cho đúng sản phẩm, hoặc bát riêng của món có lượng đã cân | Tránh nhập lại gram. Phân biệt cơ sở đo với giả định ước tính; không áp dụng một trọng lượng chung cho mọi bát hoặc tự đổi g/ml. Hỗ trợ khẩu phần tổng quát đã có trong brief; phần mới là quản lý nhiều khẩu phần riêng cho từng món. |
| Công thức và chia mẻ | Cộng dinh dưỡng nguyên liệu, nhập khối lượng thành phẩm rồi ghi lượng đã ăn | Phù hợp người tự nấu/meal prep. Giữ nguyên liệu, dầu/sốt và cơ sở sống/chín rõ ràng; không suy ra khối lượng chín từ tổng nguyên liệu sống. Thiết kế tính từ công thức đã có trong tài liệu, tính năng quản lý công thức còn chưa chốt. |
| Lọc món theo macro còn lại | Người dùng tự đặt điều kiện protein tối thiểu và kcal tối đa để tìm trong thư viện riêng | Hỗ trợ lựa chọn món bằng số liệu đã lưu; hiện lượng dùng để so sánh. Không tự kê thực đơn hoặc tự đổi mục tiêu. Có thể tính bằng code, không cần AI. |
| Tổng kết tuần bằng bảng ngắn | Xem kcal/P/C/F theo ngày và trung bình những ngày người dùng xác nhận ghi đủ | Giúp xem lại nhiều ngày. Chưa có dòng không đồng nghĩa không ăn; cần phân biệt ngày chưa ghi/ghi một phần/ghi đủ. Không tự chấm điểm sức khỏe, suy ra thâm hụt thực tế hoặc thêm biểu đồ nâng cao. |
| Ghi chú ngày | Ghi “ăn ngoài, lượng ước tính” để xem lại cùng nhật ký | Bổ sung ngữ cảnh tùy chọn; không bắt khai cảm xúc hoặc hồ sơ mới, không gửi ghi chú cho AI mặc định. Đây là ý tưởng đã còn mở trong brief. |
| Xuất và khôi phục dữ liệu | Tải bản sao thư viện/nhật ký/mục tiêu; xem trước khi nhập lại | Giữ quyền chủ động với dữ liệu. Đã là đề xuất trong brief. Xuất CSV để đọc và định dạng backup để khôi phục là hai mục đích khác nhau; import cần kiểm tra dữ liệu và tránh trùng. |

## Thứ tự gợi ý

1. Ăn lại/tổ hợp thường ăn: giá trị trực tiếp cho việc ghi nhật ký lặp lại.
2. Món gần đây/ghim và khẩu phần cá nhân: bổ trợ tốc độ chọn món, nhập lượng.
3. Công thức/chia mẻ nếu chủ dự án thường tự nấu; lọc theo macro nếu thường chọn giữa các món sẵn có.

Trước khi phát triển tính năng mới, vẫn cần hoàn thiện luồng món mới từ AI vốn đang chỉ preview và nghiệm thu quét nhãn/lưu món thật. Đây là công việc hiện hành, không tính thành ý tưởng tính năng mới.

Các đề xuất trên chưa cho phép triển khai schema, thay backend, thêm AI trả phí hoặc mở rộng thành lập thực đơn. Khi chủ dự án chọn hướng, bàn hành vi và các quyết định kiến trúc liên quan trước khi triển khai.
