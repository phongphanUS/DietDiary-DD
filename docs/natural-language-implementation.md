# Nhập món bằng câu — luồng đã nối

Cập nhật: 2026-10-15. Chủ dự án đã chốt mọi câu tự nhiên đều qua Gemini Free. Chọn/+ món trực tiếp và sửa bằng form không gọi Gemini.

Đã bổ sung nhập bằng giọng nói: APK 0.1.2 dùng SpeechRecognizer trong app và xin quyền Micro theo quyết định mới, thay hộp thoại ngoài của 0.1.1 sau báo lỗi trên iQOO Neo 10; web dùng Web Speech. Chữ cuối vào ô mô tả để sửa → bấm phân tích/cập nhật như cũ. Không gửi audio lên backend, không tự gọi AI/lưu. Có 33 test speech mock, chưa nghiệm thu nghe trên thiết bị thật. Xem [giọng nói](voice-input.md).

Hosted food-draft v10 ACTIVE, verify_jwt=true; source khớp code local. Thay đổi từ v9 chỉ thêm origin Android https://localhost, không sửa AI. Log v9 đã có Gemini thật: Oishi/gà → chọn Oishi → sửa gà và thêm bánh bao → chọn nguồn. Chưa có log xác nhận ghi nhật ký từ UI mới/Android.

## Dữ liệu đi qua đâu

1. NaturalFoodDraft có một lối nhập câu, không còn hai tab Thử AI/Nhập nhanh. Demo không giả làm AI: nhập câu cần phiên Google; chọn món trực tiếp vẫn dùng được.
2. Client gửi câu và draft hiện hành qua food-draft action=analyze bằng JWT. Backend getUser + can_use_dietdiary và đọc thư viện chính người gọi bằng RLS.
3. Gemini trả JSON theo schema: intent append/update/replace/clarify; món, lượng, đơn vị và chế biến specified/inferred/unknown. Model không nhận toàn bộ thư viện, candidate history, ảnh, macro thư viện hoặc identity.
4. Validator kiểm tra ID/số/ngày/cấu trúc. Khi sửa/hỏi, model không được tạo ID mới; khi thêm/hỏi không được bỏ ID cũ. Intent là thông tin model khai, vẫn cần đánh giá hiểu câu thật; validation không chứng minh mọi ý định đã hiểu đúng.
5. food-matching.ts dùng chung chuẩn hóa/đối chiếu tên, thuộc tính và xếp gợi ý gần tên. Điểm so chuỗi chỉ dùng gợi ý, không phải xác suất. Không tự biến bí đao thành bí đỏ, không coi nguồn có thêm nguyên liệu là cùng món.
6. Resolver trả matched/choice/new/conflict với tối đa 5 ứng viên của chính tài khoản. Món khớp dùng đúng macro/basis/version của Food. AI tự đoán cách chế biến không ghi đè trạng thái của nguồn thư viện; cách chế biến người dùng nêu rõ vẫn được kiểm tra xung đột. Giả định dinh dưỡng AI bị bỏ khi dùng nguồn thư viện; lượng ước tính giữ nhãn riêng.
7. Người dùng chọn gợi ý có ảnh hoặc món khác trong thư viện. action=resolve chỉ đọc/xác minh nguồn qua JWT/RLS, không gọi Gemini hay tính vào lượt AI. ID dòng và lượng được giữ; server lấy lại macro/version, không tin macro client.
8. Form sửa lượng/đơn vị/ngày, bỏ/chọn dòng và câu bổ sung cùng dùng một draft. Đổi đơn vị xóa lượng, không ngầm đổi g/ml. Trong lúc request/lưu, khóa sửa để response cũ không ghi đè thay đổi; đóng dialog hủy phía client. Draft chưa được lưu bền vững qua reload/đóng.
9. Người dùng xác nhận các dòng thư viện đủ thông tin. Client gửi ID dòng/food/quantity/date/foodVersion → store → RPC add_library_entries hiện có. Server kiểm tra owner/version, tạo snapshot và lưu nguyên nhóm. Retry giữ ID từng dòng; không gửi nutrition AI vào RPC. Preview mới hơn cache thì tải lại nguồn trước commit; xung đột không được ghi đè.

## Phạm vi đã nối

- Một câu nhiều món; sửa/thêm/bỏ bằng câu qua AI.
- Gợi ý/chọn nguồn, ảnh thư viện, lượng/đơn vị/ngày bằng form; tổng được tính bằng code.
- Xác nhận ghi một/nhóm món đã có thư viện; dòng chưa đủ hoặc món mới không được ghi lén. Hiển thị số dòng được ghi và số dòng bỏ qua.
- Món mới vẫn có draft AI ước tính. Lưu món mới độc lập rồi hỏi lưu thư viện chưa được nối vì schema food_id NOT NULL/snapshot nguồn cần quyết định riêng.
- Không thêm schema/migration, billing, provider hoặc quyền tài khoản.

## Log local

Vite dev tự ghi artifacts/ai-debug.jsonl: analyze/resolve, câu, selections, draft trước, AI trước resolver, ứng viên/reason, nguồn/cơ sở/tổng sau resolver, thời gian và lỗi. Form/bỏ/chọn dòng/xác nhận ghi có sự kiện với model=none; không phải request AI. Lỗi lưu hoặc chưa xác nhận lưu được ghi riêng; không giả là đã ghi thành công. Không log mỗi phím gõ.

Token dev/origin, validation/project/redaction, body/queue/rotation và chặn tải artifacts giữ nguyên. Không ghi production/preview/database/cloud nội dung món; API/cloud log kỹ thuật vẫn chỉ mã/stage/status.

## Kiểm chứng và giới hạn

- 133 kiểm thử local đạt: chuỗi mock AI → gợi ý bí đao → chọn bí đỏ không thêm gọi Gemini → scale/version/ID đúng; ID nguồn ngoài tài khoản; g/ml; xung đột chế biến; ý định và dòng trùng; version cache/preview/commit; các test cũ và PGlite.
- Audit bổ sung 2026-10-15: 251 ca, 238 đạt, 13 thất bại/9 nhóm vấn đề. Xem ai-edge-case-audit.md về nhầm dấu, clarify, scale, giữ lựa chọn/cache, giới hạn nguồn và error. Không coi 133 test cũ đạt là toàn bộ edge case đã đạt.
- Chuỗi nhiều lượt đã chạy tự động qua API client/handler → form/source → repository/store → PGlite; 12 test mới đạt, bộ thường 145/145. Reply model scripted; replay 4 log thật phân tích/chọn nguồn đạt. Chưa có request Gemini mới hoặc UI commit hosted.
- Các test model là mock và fixture, không xác nhận chất lượng tiếng Việt hoặc độ trễ Gemini thật. Tests parser cũ chỉ kiểm tra module prototype, không đại diện cho đường nhập câu hiện tại.
- Build/typecheck/lint đạt. QA trực quan chưa thực hiện: công cụ trình duyệt vẫn bị saved permission chặn. Chưa thử xác nhận ghi từ UI mới bằng Google session thật hoặc đủ hai tài khoản/thiết bị.
- Free quota/thời gian chờ giữ nguyên, không tự retry hoặc chuyển trả phí. Hạn mức vẫn theo bộ nhớ Edge isolate, chưa là quota tập trung bền vững.
- Bộ câu thử cần đánh giá riêng hiểu món/lượng/ý định, tìm nguồn, gợi ý và tính toán. Xem food-logging-review.md; không gọi toàn bộ tính năng NLP đã nghiệm thu chỉ vì test code đạt.
