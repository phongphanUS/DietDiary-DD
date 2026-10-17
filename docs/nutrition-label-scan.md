# Quét nhãn dinh dưỡng

Ngày cập nhật: 2026-10-15. Trạng thái: đã thu thập 18 ảnh và thử API thật Gemini 3.8 Flash/GPT-4o mini theo yêu cầu chủ dự án; chưa triển khai UI quét/lưu sản phẩm hoặc chốt provider. [Kết quả thử](nutrition-label-benchmark.md).

## Nhu cầu đã xác nhận và quyết định còn mở

Chủ dự án muốn quét nutrition label để tự điền thông tin và thêm sản phẩm vào app; yêu cầu đánh giá GPT-4o mini. Chấp nhận khoảng 10.000 VND/1.000 sản phẩm (~10 VND/món), hoặc miễn phí nếu độ chính xác cao. Chưa chốt provider, giới hạn chi phí hoặc bật billing. Ngân sách này riêng cho quét nhãn; các luồng khác vẫn miễn phí. AI tạo draft và xác nhận trước lưu vẫn áp dụng.

Đề xuất Gemini 3.8 Flash cho bản thử miễn phí: 13/13 phản hồi đọc đúng dữ liệu cốt lõi trong bộ này, nhưng 19 request có 3 lỗi 503 và 3 lỗi 429, còn 5/18 ảnh không có phản hồi để chấm. GPT-4o mini high đúng dữ liệu 16/18, chi phí suy từ token thật khoảng 113.910 VND/1.000 lượt; low đúng 6/18, khoảng 13.298 VND/1.000 lượt. Không chọn cấu hình low chỉ để giảm phí vì lỗi đọc nhiều. Trên 13 ảnh chung có phản hồi, Gemini đúng 13/13, GPT-4o mini high 12/13, low 5/13. Bộ nhỏ, đáp án do trợ lý đọc và chưa có người thứ hai kiểm tra độc lập; không kết luận độ chính xác phổ quát.

Tài liệu Gemini có free input/output cho model, nhưng quota phụ thuộc project/tier; cần xem trong AI Studio, không hứa 1.000 nhãn/ngày. Free tier dùng nội dung để cải thiện sản phẩm của Google. Chưa kiểm tra billing/hóa đơn key; phí 0 chỉ áp dụng nếu project ở Free trong quota. Thử model là script local gửi nhãn công khai, không phải tích hợp ảnh vào Edge Function/UI hiện có. Không lưu Food thật hoặc gửi dữ liệu tài khoản. OpenAI API dùng key người dùng cấu hình ở file riêng; tổng phép thử khoảng 2.290 VND theo token/giá niêm yết và giả định 26.000 VND/USD, chưa gồm thuế/phí.

## Đánh giá GPT-4o mini

- Nhận text/ảnh, trả text và hỗ trợ Structured Outputs: có thể đọc nhãn và trả dữ liệu có cấu trúc trong một lần gọi, không nhất thiết cần OCR riêng.
- Giá niêm yết $0.15/triệu input tokens, $0.60/triệu output tokens; free tier không được hỗ trợ. Ảnh cũng tính token. Ví dụ ảnh 1024 × 1024 ở detail=high theo quy tắc tile: 2833 + 4 × 5667 = 25501 input tokens, khoảng $0.003825 chỉ cho ảnh, chưa gồm prompt/output/retry. Đây là tính toán tham khảo, không phải hóa đơn đo thật.
- Tạm giả định 26.000 VND/USD để dự toán (không phải tỷ giá đã xác minh): ví dụ trên khoảng 99.454 VND/1.000 ảnh, vượt ngân sách gần 10 lần trước prompt/output/retry. Ngay detail=low có 2833 tokens/ảnh, khoảng 11.049 VND/1.000 ảnh chỉ phần ảnh; giảm chi tiết không giải quyết chắc chắn ngân sách và cần kiểm chứng chữ nhỏ. Chi phí cần tính cả các lần quét lỗi/thử lại, không chỉ sản phẩm lưu thành công.
- Tài liệu hiện đánh dấu deprecated; lịch ngừng GPT-4o mini snapshot 2024-07-18 là 2027-01-14. Vì vậy không đề xuất chọn model này làm nền tảng tích hợp mới dài hạn.
- Thử thật đã cho thấy lỗi GPT-4o mini trộn kcal khẩu phần với macro trên 100 ml, đọc sai số kcal ở ảnh thiếu bảng và nhiều lỗi khi detail=low. Kết quả không phải nghiệm thu UI hoặc bảo đảm độ chính xác trên camera điện thoại; cần thêm bộ ảnh độc lập trước quyết định triển khai.

## Luồng đề xuất

1. Người dùng chủ động chọn/chụp ảnh nhãn; có thể bổ sung tên sản phẩm nếu vùng nhãn không chứa tên. Cắt vùng nhãn và giữ chữ đủ rõ; không mặc định dùng preset thumbnail ảnh đại diện 768 px.
2. Gọi backend đã xác thực; provider chỉ trích xuất tên/nhãn hiệu nếu thấy, kcal hoặc kJ, protein, tổng carbohydrate, tổng fat, lượng và đơn vị cơ sở, khối lượng khẩu phần/gói nếu có. Tách các cột, không dùng % nhu cầu ngày làm gram.
3. Validator kiểm tra kiểu/đơn vị/cơ sở và tính quy đổi bằng code. Không suy đường thành tổng carbs, không dùng saturated fat thay total fat, không suy khối lượng tịnh thành khẩu phần, không đổi g ↔ ml khi thiếu cơ sở. Không bịa giá trị không đọc được; giữ null hoặc trạng thái bất đẳng thức như “<1 g” để người dùng xử lý.
4. Hiện draft bên cạnh ảnh: tên, cơ sở (100 g/100 ml/khẩu phần), kcal/P/C/F, trường thiếu hoặc đọc chưa rõ; cho chỉnh rồi xác nhận một lần để lưu vào thư viện. Không tự thêm nhật ký. Giữ kcal nhãn riêng, không ghi đè bằng 4/4/9; nguồn là nhãn do người dùng cung cấp, được AI trích xuất, không gắn nhãn tra web.
5. Tái dùng Food đã lưu không gọi AI. Xác nhận/retry dùng cùng ID để tránh tạo trùng; món gần tên cần kiểm tra trước khi thêm bản mới.

Ảnh nhãn là luồng gửi AI riêng, không tự gửi photo_path/ảnh đại diện hiện có. Chính sách giữ ảnh nhãn và nguồn trích xuất cần thống nhất trước triển khai; đề xuất không lưu ảnh nhãn lâu dài mặc định. Khóa provider ở backend, giới hạn request theo tài khoản; lỗi/quota giữ ảnh/input/draft để sửa tay hoặc thử lại. Không paid fallback.

## Tiêu chí nghiệm thu đề xuất

- Thử khoảng 20–30 nhãn thật, có tiếng Việt/Anh, cột trên 100 g và mỗi khẩu phần, kJ/kcal, dấu phẩy thập phân, bao bì cong/chói/mờ và số liệu thiếu.
- Đánh giá từng trường và chọn đúng cột/cơ sở, không chỉ JSON hợp lệ; ghi thời gian và chi phí/quota thật. Chưa chốt ngưỡng chất lượng trước khi có kết quả.
- Ví dụ nhãn trên 30 g, ăn 68 g: scale bằng 68/30; không coi một gói bằng một khẩu phần nếu nhãn không nói vậy.
- Không lưu khi chưa xác nhận hoặc dữ liệu thiếu chưa được xử lý; retry không nhân đôi, quyền tài khoản được kiểm tra backend/database.

## Nguồn chính thức

Kiểm tra ngày 2026-10-15:

- [GPT-4o mini: modality, Structured Outputs, pricing và free tier](https://developers.openai.com/api/docs/models/gpt-4o-mini).
- [Vision: giới hạn và token ảnh](https://developers.openai.com/api/docs/guides/images-vision).
- [Lịch ngừng model](https://developers.openai.com/api/docs/deprecations).
- [Gemini pricing và điều kiện free tier](https://ai.google.dev/gemini-api/docs/pricing).
- [Gemini đọc ảnh](https://ai.google.dev/gemini-api/docs/image-understanding).
- [Quota theo project/tier](https://ai.google.dev/gemini-api/docs/rate-limits).
