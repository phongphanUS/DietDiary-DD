# Quét nhãn dinh dưỡng

Ngày cập nhật: 2026-10-27. Trạng thái: đã thử API thật Gemini 3.8 Flash/GPT-4o mini và Astra/Sol; đã thử thêm Tesseract.js/PaddleOCR local trên 26 ảnh theo yêu cầu ngày 2026-10-26. Ưu tiên độ chính xác trong trần 300.000 VND/1.000 lần quét. Đã chọn GPT-5.6 Luna cho quét nhãn theo quyết định chủ dự án ngày 2026-10-27; đã nối tab Chụp nhãn/backend v1 và quota; chưa nghiệm thu Luna production/camera thật. Xem [triển khai](nutrition-label-implementation.md). [Kết quả API](nutrition-label-benchmark.md), [thử OCR local](nutrition-label-local-ocr-2026-10-26.md).

## Nhu cầu đã xác nhận và quyết định còn mở

Chủ dự án muốn quét nutrition label để tự điền thông tin và thêm sản phẩm vào app. Trần chi phí quét nhãn đã chốt ngày 2026-10-20: tối đa 300.000 VND/1.000 lần quét (300 VND/lần), ưu tiên độ chính xác trong trần này. Dự toán phải tính cả lượt lỗi, thử lại, đối chiếu và thuế/phí liên quan, không chỉ lần lưu thành công. Trần vận hành này không phải quyền tự chi cho benchmark: trước mọi đợt thử API trả phí mới phải nêu dự toán và được chủ dự án xác nhận tổng ngân sách đợt thử. Đã chọn Luna cho quét nhãn; đã chốt quota 20 lượt/ngày và 600 lượt/tháng toàn app, không tự bật billing, chi tiêu không giới hạn hoặc thêm paid fallback. Thay đổi chỉ áp dụng cho quét nhãn, các luồng khác giữ chính sách hiện hành. AI tạo draft và xác nhận trước lưu vẫn áp dụng.

Kết quả ban đầu: Gemini 3.8 Flash đúng dữ liệu 13/13 phản hồi, nhưng 19 request có 3 lỗi 503 và 3 lỗi 429, còn 5/18 ảnh không có phản hồi để chấm. GPT-4o mini high đúng dữ liệu 16/18, chi phí suy từ token thật khoảng 113.910 VND/1.000 lượt; low đúng 6/18, khoảng 13.298 VND/1.000 lượt. Trên 13 ảnh chung có phản hồi, Gemini đúng 13/13, GPT-4o mini high 12/13, low 5/13. Bộ nhỏ, đáp án chưa có người thứ hai kiểm tra độc lập; chưa đủ chọn provider. Đề xuất ưu tiên Gemini vì miễn phí không còn là kết luận hiện hành. Loại cấu hình low khỏi hướng đề xuất do lỗi đọc nhiều; không coi trả phí hoặc model lớn hơn là bằng chứng chính xác hơn.

Đề xuất đánh giá tiếp bằng nhãn mới chưa dùng chỉnh prompt, ưu tiên nhãn Việt/ảnh chụp thực tế, chấm lỗi cột/cơ sở, số liệu, báo thiếu và lỗi bị lọt mà không cảnh báo. Giữ chất lượng ảnh đủ đọc; khi thiếu thông tin phải báo thiếu/chụp lại, không dùng kiến thức món để đoán số nhãn. Trần chi phí đã chốt là 300.000 VND/1.000 lần quét; ngưỡng nghiệm thu chất lượng còn cần thống nhất trước lựa chọn triển khai.

Ngày 2026-10-20, sau khi chủ dự án cập nhật key, đã chạy 26 ảnh/model với Astra và Sol: Astra khớp đáp án/quy tắc 18/18 bộ cũ, Sol 17/18; cả hai 7/8 bộ mới. Một ảnh lóa không xác minh được lượng: Astra trả 140 g, Sol 190 g và không cảnh báo, nên cả hai không đạt yêu cầu báo thiếu của ca này. Không coi Astra chắc chắn đúng 140 g hoặc suy độ chính xác phổ quát từ bộ nhỏ. Argon vẫn inference 429, chưa chấm được. Chi phí suy từ token ở detail=original khoảng 958.000 VND/1.000 lượt Astra và 393.000 VND/1.000 lượt Sol (giả định 26.000 VND/USD, chưa hóa đơn/thuế/phí). Tổng đợt thử OpenAI khoảng 35.128 VND. Xem [báo cáo ứng viên](nutrition-label-candidates-2026-10-20.md).

Theo trần mới, không đề xuất triển khai Astra hoặc Sol ở cấu hình đã thử: cả hai đều vượt 300.000 VND/1.000 lần quét; gọi cả hai càng vượt trần. Mini high có chi phí đo được nằm trong trần nhưng còn lỗi nên chưa đủ chọn; Gemini Free còn vướng quota và thiếu kết quả. Đề xuất tiếp tục phân tích dữ liệu đã có; chưa gọi thêm API trả phí, chưa chốt provider. Nếu sau này đánh giá cấu hình khác, cần kiểm chứng lại cả độ chính xác và tổng chi phí, không suy từ giá token riêng.

Tài liệu Gemini có free input/output cho model, nhưng quota phụ thuộc project/tier; cần xem trong AI Studio, không hứa 1.000 nhãn/ngày. Free tier dùng nội dung để cải thiện sản phẩm của Google. Chưa kiểm tra billing/hóa đơn key; phí 0 chỉ áp dụng nếu project ở Free trong quota. Thử model là script local gửi nhãn công khai, không phải tích hợp ảnh vào Edge Function/UI hiện có. Không lưu Food thật hoặc gửi dữ liệu tài khoản. OpenAI API dùng key người dùng cấu hình ở file riêng; tổng vòng thử mini cũ khoảng 2.290 VND theo token/giá niêm yết và giả định 26.000 VND/USD, chưa gồm thuế/phí.

## Thử OCR thư viện local

Phạm vi mới được xác nhận ngày 2026-10-26: thử Tesseract.js/PaddleOCR local trên 26 ảnh đã lưu, không dùng API trả phí hoặc tự tích hợp web. OCR cần bộ phân tích hàng/cột và validation riêng; không coi OCR ra chữ là đã lấy đúng dinh dưỡng. So với Sol bằng response cũ, tách chẩn đoán đọc số khỏi điểm đúng dữ liệu cuối, ghi cả trường thiếu và lỗi không cảnh báo. Xem [báo cáo OCR local](nutrition-label-local-ocr-2026-10-26.md).

Hoàn tất 2026-10-27: PaddleOCR + parser v2 khớp đủ 9/26 ảnh (v1: 5/26), hai cấu hình Tesseract + parser đều 0/26; Sol cũ 24/26. PaddleOCR có 119/124 giá trị số đáp án xuất hiện đâu đó trong OCR, nhưng đây không phải tỷ lệ nhận dạng chính xác hoặc chọn đúng cột. Hạn chế lớn của prototype hiện ở parser/bố cục, cùng lỗi OCR còn lại; chưa đủ thay Sol. V2 được sửa từ quan sát bộ đang thử, cần bộ mới để kiểm chứng độc lập. Phí API 0, chưa đo trên web/điện thoại hoặc chốt kiến trúc triển khai.

## Ứng viên giá thấp: Luna

Ngày 2026-10-27 đã duyệt thử GPT-5.6 Luna trên 26 ảnh hiện có, trần riêng 5.000 VND; đã hoàn tất sau khi chủ dự án cập nhật/lưu key. Cùng cấu hình Sol (original/medium), Luna khớp 22/26 (16/18 cũ, 6/8 bổ sung), so với Sol 24/26. Có hai ca không khớp mà không cảnh báo: lượng trên ảnh lóa chưa xác minh và kcal 380 thay vì 386. Phí suy từ token khoảng 637 VND cho 26 lượt, ~24.499 VND/1.000 lượt; chưa hóa đơn/thuế/phí. Đơn giá input/output $0,20/$1,20 mỗi triệu token. Chủ dự án đã xem ảnh/kết quả và chọn Luna để áp dụng ngày 2026-10-27; đây là quyết định sản phẩm, không phải bằng chứng chất lượng tổng quát hoặc tích hợp production đã đạt. Đã triển khai quota 20/ngày,600/tháng toàn app và ảnh tạm theo quyền chủ động; không tự dùng ngân sách benchmark dư chạy thêm. Xem [kết quả Luna và từng lỗi](nutrition-label-luna-2026-10-27.md).

## Quyết định sau khi xem ảnh ngày 2026-10-27

Chủ dự án chọn Luna để áp dụng. Ảnh lóa vẫn đọc rõ đơn vị g; ground truth null cả lượng/đơn vị là quy tắc thận trọng của benchmark cũ, không phải bằng chứng model đọc sai chữ g. Luồng tích hợp sẽ tách các trường: giữ g nếu thấy rõ, lượng chưa rõ cần người dùng kiểm tra/sửa; chưa xác minh lượng thật 150/190 g. Không đổi điểm lịch sử hoặc coi xác nhận này là phép đo mới. Ảnh Nutella thiếu bảng được chủ dự án chấp nhận là ca khó; vẫn không điền số không có căn cứ như fat 4,6 g. Ảnh tiếng Tây Ban Nha có “Por porción 18 g”: Luna đọc macro nhưng bỏ thiếu cơ sở; chưa đủ bằng chứng quy lỗi cho ngôn ngữ. Draft cuối vẫn cho sửa và xác nhận trước lưu.

Tốc độ API đã đo trên 26 lượt: trung vị 2,62 giây, trung bình 3,61 giây; 24/26 dưới 5 giây, nhanh nhất 1,86 giây, chậm nhất 18,84 giây (Nutella thiếu bảng). Thời gian đo bao gồm request/response từ máy thử tới API; chưa đo toàn luồng frontend → backend → API, khởi tạo backend hoặc trải nghiệm trên điện thoại.

## Đánh giá GPT-4o mini

- Nhận text/ảnh, trả text và hỗ trợ Structured Outputs: có thể đọc nhãn và trả dữ liệu có cấu trúc trong một lần gọi, không nhất thiết cần OCR riêng.
- Giá niêm yết $0.15/triệu input tokens, $0.60/triệu output tokens; free tier không được hỗ trợ. Ảnh cũng tính token. Ví dụ ảnh 1024 × 1024 ở detail=high theo quy tắc tile: 2833 + 4 × 5667 = 25501 input tokens, khoảng $0.003825 chỉ cho ảnh, chưa gồm prompt/output/retry. Đây là tính toán tham khảo, không phải hóa đơn đo thật.
- Tạm giả định 26.000 VND/USD để dự toán (không phải tỷ giá đã xác minh): ví dụ trên khoảng 99.454 VND/1.000 ảnh chỉ phần ảnh; còn phải cộng prompt/output/retry và thuế/phí để so với trần 300.000 VND/1.000 lần quét. Ngay detail=low có 2833 tokens/ảnh, khoảng 11.049 VND/1.000 ảnh chỉ phần ảnh; giảm chi tiết không giải quyết chắc chắn ngân sách và cần kiểm chứng chữ nhỏ. Chi phí cần tính cả các lần quét lỗi/thử lại, không chỉ sản phẩm lưu thành công.
- Tài liệu hiện đánh dấu deprecated; lịch ngừng GPT-4o mini snapshot 2024-07-18 là 2027-01-14. Vì vậy không đề xuất chọn model này làm nền tảng tích hợp mới dài hạn.
- Thử thật đã cho thấy lỗi GPT-4o mini trộn kcal khẩu phần với macro trên 100 ml, đọc sai số kcal ở ảnh thiếu bảng và nhiều lỗi khi detail=low. Kết quả không phải nghiệm thu UI hoặc bảo đảm độ chính xác trên camera điện thoại; cần thêm bộ ảnh độc lập trước quyết định triển khai.

## Luồng đề xuất

1. Người dùng chủ động chọn/chụp ảnh nhãn; có thể bổ sung tên sản phẩm nếu vùng nhãn không chứa tên. Cắt vùng nhãn và giữ chữ đủ rõ; không mặc định dùng preset thumbnail ảnh đại diện 768 px.
2. Gọi backend đã xác thực; provider chỉ trích xuất tên/nhãn hiệu nếu thấy, kcal hoặc kJ, protein, tổng carbohydrate, tổng fat, lượng và đơn vị cơ sở, khối lượng khẩu phần/gói nếu có. Tách các cột, không dùng % nhu cầu ngày làm gram.
3. Validator kiểm tra kiểu/đơn vị/cơ sở và tính quy đổi bằng code. Không suy đường thành tổng carbs, không dùng saturated fat thay total fat, không suy khối lượng tịnh thành khẩu phần, không đổi g ↔ ml khi thiếu cơ sở. Không bịa giá trị không đọc được; giữ null hoặc trạng thái bất đẳng thức như “<1 g” để người dùng xử lý.
4. Hiện draft bên cạnh ảnh: tên, cơ sở (100 g/100 ml/khẩu phần), kcal/P/C/F, trường thiếu hoặc đọc chưa rõ; cho chỉnh rồi xác nhận một lần để lưu vào thư viện. Không tự thêm nhật ký. Giữ kcal nhãn riêng, không ghi đè bằng 4/4/9; nguồn là nhãn do người dùng cung cấp, được AI trích xuất, không gắn nhãn tra web.
5. Tái dùng Food đã lưu không gọi AI. Xác nhận/retry dùng cùng ID để tránh tạo trùng; món gần tên cần kiểm tra trước khi thêm bản mới.

Ảnh nhãn là luồng gửi AI riêng, không tự gửi photo_path/ảnh đại diện hiện có. Ảnh nhãn không lưu lâu dài mặc định, provenance ghi trong mô tả món đã duyệt; xem nutrition-label-implementation.md. Khóa provider ở backend, giới hạn request theo tài khoản; lỗi/quota giữ ảnh/input/draft để sửa tay hoặc thử lại. Không paid fallback.

## Tiêu chí nghiệm thu đề xuất

- Thử khoảng 20–30 nhãn thật, có tiếng Việt/Anh, cột trên 100 g và mỗi khẩu phần, kJ/kcal, dấu phẩy thập phân, bao bì cong/chói/mờ và số liệu thiếu.
- Đánh giá từng trường và chọn đúng cột/cơ sở, không chỉ JSON hợp lệ; ghi thời gian và chi phí/quota thật. Chưa chốt ngưỡng chất lượng trước khi có kết quả.
- Chọn theo độ chính xác trong trần 300.000 VND/1.000 lần quét: dùng bộ nhãn mới, báo riêng số liệu đúng, trường thiếu, cảnh báo dư và lỗi đọc sai nhưng không cảnh báo. Không ép giảm chi tiết ảnh để đạt ngân sách cũ; không hứa độ chính xác tuyệt đối từ bộ thử nhỏ.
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
