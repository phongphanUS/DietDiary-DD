# Câu hỏi và quyết định quan trọng

Cập nhật: 2026-11-12. Chỉ giữ quyết định còn ảnh hưởng đến sản phẩm.

| Ngày | Câu hỏi/vấn đề | Kết quả |
| --- | --- | --- |
| 2026-11-12 | Mô tả dài của món quét nhãn? | Chủ dự án yêu cầu bỏ ở lượt mới và xóa đoạn tự sinh trong món cũ. Đã xóa mô tả tự sinh trong 24 Food của đúng owner; kiểm tra lại 0. Không sửa macro/nhật ký/tài khoản khác. |
| 2026-11-12 | Nhiều khẩu phần cho một món? | Yêu cầu đã xác nhận: cỡ gói/tên/lượng riêng, scale từ cơ sở nhãn hoặc nhập tay. Đã triển khai Food.servings JSONB để lưu nguyên tử cùng món, UI chọn số phần, snapshot và guard đổi đơn vị. Hosted hai migration mới đã áp dụng. |
| 2026-11-12 | Cập nhật app khi chủ dự án muốn phát hành? | Chủ dự án yêu cầu triển khai updater toàn app Android/Windows. Có mã native PackageInstaller và NSIS launcher với manifest RSA; Đã có APK 0.1.8 và NSIS 0.1.2 do chủ dự án build ngoài sandbox, đã đối chiếu hash/package và gói đã ký; chưa thử cài đè/updater thật. Nguồn tải public Supabase mới là đề xuất, auto-review chặn tạo bucket, cần chấp thuận riêng; chưa publish. Xem updates-and-servings.md. |
| 2026-10-26 | Đóng gói Windows bằng gì? | Chủ dự án chọn Electron, NSIS x64, dùng cùng backend. |
| 2026-10-27 | Model OCR nhãn? | Chủ dự án chọn GPT-5.6 Luna đã thử, original/medium; không đổi thành GPT-6 Luna/fallback. |
| 2026-10-27 | Hạn mức theo tiền hay lượt? | Chủ dự án chọn 600 lượt/tháng và 20 lượt/ngày. Giữ phạm vi toàn app của câu hỏi trước, không nhân theo tài khoản; đặt lại lúc 00:00 giờ Việt Nam. |
| 2026-10-27 | 300 đồng có phải giá Luna mỗi lượt? | Không: khoảng 25 đồng là phí token trung bình của bộ thử, 300 đồng là trần một yêu cầu. Ghi chi phí ước tính từ usage thực tế, không trừ cứng 300 đồng/lượt. |
| 2026-10-27 | Không trả lời câu hỏi vì bận? | Chủ dự án ủy quyền tiếp tục theo đề xuất trong phạm vi đang giao; ghi lại câu hỏi/quyết định quan trọng. Không tự coi cấu hình ngoài hệ thống đã hoàn tất. |
| 2026-10-27 | Giữ ảnh nhãn? | Áp dụng đề xuất theo quyền chủ động: bộ nhớ form; chỉ gửi OpenAI khi bấm Đọc nhãn. Không Storage/database/log hoặc tự làm ảnh đại diện. Chính sách nhà cung cấp độc lập. |
| 2026-10-27 | Key Luna hosted đã có? | Chủ dự án xác nhận đã đặt OPENAI_API_KEY trong Supabase Secrets. Function nutrition-label ACTIVE v2 sau cập nhật Secrets, sau đó ghi nhận3/3 lượt success qua app, key/provider/validator đã chạy thật; chưa đối chiếu độ đúng số liệu/UI/lưu Food. |

Xem [triển khai OCR](nutrition-label-implementation.md) để biết phần đã kiểm chứng và còn thiếu.
