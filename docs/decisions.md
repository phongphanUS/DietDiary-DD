# Câu hỏi và quyết định quan trọng

Cập nhật: 2026-10-27. Chỉ giữ quyết định còn ảnh hưởng đến sản phẩm.

| Ngày | Câu hỏi/vấn đề | Kết quả |
| --- | --- | --- |
| 2026-10-26 | Đóng gói Windows bằng gì? | Chủ dự án chọn Electron, NSIS x64, dùng cùng backend. |
| 2026-10-27 | Model OCR nhãn? | Chủ dự án chọn GPT-5.6 Luna đã thử, original/medium; không đổi thành GPT-6 Luna/fallback. |
| 2026-10-27 | Hạn mức theo tiền hay lượt? | Chủ dự án chọn 600 lượt/tháng và 20 lượt/ngày. Giữ phạm vi toàn app của câu hỏi trước, không nhân theo tài khoản; đặt lại lúc 00:00 giờ Việt Nam. |
| 2026-10-27 | 300 đồng có phải giá Luna mỗi lượt? | Không: khoảng 25 đồng là phí token trung bình của bộ thử, 300 đồng là trần một yêu cầu. Ghi chi phí ước tính từ usage thực tế, không trừ cứng 300 đồng/lượt. |
| 2026-10-27 | Không trả lời câu hỏi vì bận? | Chủ dự án ủy quyền tiếp tục theo đề xuất trong phạm vi đang giao; ghi lại câu hỏi/quyết định quan trọng. Không tự coi cấu hình ngoài hệ thống đã hoàn tất. |
| 2026-10-27 | Giữ ảnh nhãn? | Áp dụng đề xuất theo quyền chủ động: bộ nhớ form; chỉ gửi OpenAI khi bấm Đọc nhãn. Không Storage/database/log hoặc tự làm ảnh đại diện. Chính sách nhà cung cấp độc lập. |
| 2026-10-27 | Key Luna hosted đã có? | Chủ dự án xác nhận đã đặt OPENAI_API_KEY trong Supabase Secrets. Function nutrition-label ACTIVE v2 sau cập nhật Secrets, sau đó ghi nhận3/3 lượt success qua app, key/provider/validator đã chạy thật; chưa đối chiếu độ đúng số liệu/UI/lưu Food. |

Xem [triển khai OCR](nutrition-label-implementation.md) để biết phần đã kiểm chứng và còn thiếu.
