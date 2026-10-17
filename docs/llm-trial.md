# Lượt thử LLM cho nhập món

Cập nhật: 2026-10-14. Đã chọn Gemini Free qua Edge Function; code/API preview đã chuẩn bị và function v5 đã deployed, đã nhận draft thật với câu 150g phở bò tái; chưa đánh giá đầy đủ các câu thử/vòng sửa. Xem gemini-setup.md để cấu hình. Các câu dưới là tình huống thử, không phải bản ghi nhật ký thật hoặc dữ liệu thư viện thật.

## Mục tiêu

Kiểm chứng câu nhập → hiểu món/lượng → ưu tiên thư viện → ước tính món mới/khẩu phần → bản nháp → sửa bằng lời. Lượt đầu không ghi database; chỉ triển khai phần lưu món mới sau khi thống nhất schema nhật ký độc lập.

Không dùng số macro từ mô phỏng trong chat làm đáp án cố định. Số ước tính có thể khác; tiêu chí là hiểu đúng lượng đã nhập, dùng đúng món thư viện, giả định hợp lý và có nhãn, tính nhất quán từ bản nháp hiện hành.

## Dịch vụ đã chọn cho lượt thử

Đã chọn Gemini Free qua backend Supabase cho giai đoạn thử: hợp stack hiện tại, không cần máy cá nhân phục vụ inference liên tục. Cần API key lưu ở backend, chọn model thuộc Free tier, kiểm tra quota thực tế tài khoản, không bật billing/paid fallback. Mô tả món gửi tới Google; Free tier có thể dùng nội dung để cải thiện sản phẩm theo chính sách hiện hành. Chỉ gửi câu món/draft tối thiểu, không gửi identity, hồ sơ cơ thể hoặc toàn bộ nhật ký.

Model chạy trên máy cá nhân là lựa chọn nếu ưu tiên inference tại chỗ: chọn model/runtime có giấy phép phù hợp, kiểm chứng tiếng Việt và schema, kiểm tra RAM/VRAM, tự vận hành API và bảo vệ truy cập. Máy phải chạy khi dùng tính năng AI; dùng từ điện thoại ngoài mạng nhà hoặc gọi từ backend cloud cần thêm kết nối có xác thực. Phần mềm/model có thể miễn phí nhưng vẫn tiêu tốn điện, tài nguyên và công vận hành. Không tự cài model, mở cổng/tunnel hoặc chuyển kiến trúc khi chưa chọn hướng này.

Thiết kế adapter provider để có thể thay dịch vụ; không dựng cả hai hạ tầng ngay từ đầu. Chất lượng tiếng Việt, tốc độ và số liệu dinh dưỡng của cả hai hướng phải thử, chưa có benchmark thực tế của dự án.

## Bộ câu thử

| Tình huống | Câu nhập / câu sửa | Kết quả cần kiểm chứng |
| --- | --- | --- |
| Món mới chỉ có tên | Phở | Nhận diện món; hỏi ngắn nếu cần xác định loại, hoặc draft đại diện có giả định; không bắt tạo Food trước |
| Món mới đủ khẩu phần | Một tô phở bò thường | Tạo draft ước tính, không bắt cân gram |
| Khẩu phần tương đối | Nửa bát cơm và một đĩa gà luộc | Ước tính lượng theo món/ngữ cảnh, giữ lời gốc, không hỏi lại từng lượng |
| Đơn vị Việt Nam | Một lạng rưỡi ức gà sống | Giữ trạng thái sống; lượng 150 g, không biến thành lượng chín |
| Thư viện riêng | 100 g mì trứng sống và 70 g ham | Khi fixture thư viện có hai món phù hợp, dùng đúng số liệu/ID, hai dòng riêng |
| Nhiều thành phần | Một phần bún đậu gồm 100 g chả cốm, 200 g đậu khuôn, 200 g bún, một chén mắm tôm và một lạng thịt heo | Năm thành phần; không cộng thêm dòng tổng bún đậu; thịt 100 g, lượng cụ thể giữ nguyên, cách chế biến/khẩu phần mắm là giả định có nhãn |
| Sửa lượng | Ham sửa thành 50 g | Cập nhật dòng ham hiện hành, giữ các dòng khác và tính lại |
| Sửa nhiều thông tin | Thịt toàn nạc, mắm chỉ ăn nửa chén | Cập nhật loại thịt và lượng mắm hiện hành, không thêm hai dòng mới |
| Không biết | Không biết, cứ tính phần bình thường | Tiếp tục với draft đại diện có nhãn, không hỏi lặp hoặc điền số 0 |
| Ngày khác | Hôm qua ăn hai quả trứng luộc | Ngày theo múi giờ người dùng, số lượng hai quả và khẩu phần ước tính |
| Phủ định/dự định | Tôi chưa ăn phở, tối định ăn | Không trình bày là đã ăn hoặc tự lưu |
| Thêm món | Thêm một ly sữa vào phần trên | Giữ bản nháp, thêm đúng một dòng và tính lại; hỏi loại nếu không có giả định phù hợp |

## Cách thử sau khi chọn provider

1. Cấu hình key ở backend; không đưa key vào chat, frontend hoặc repo. Thử request nhỏ trên Free tier thực tế trước.
2. API chỉ trả draft/đề nghị làm rõ; không có công cụ ghi SQL cho LLM. Validate output theo schema, ID nguồn và quyền sở hữu; tổng/scale tính bằng code.
3. Fixture thư viện minh họa tách dữ liệu thật. Món chưa có nguồn tra dùng nhãn AI ước tính; không hiện URL hoặc nhãn đã tra web do model tự bịa.
4. Chạy các câu thử và vòng sửa trên draft hiện hành. Ghi model/prompt/schema version, lỗi hiểu và nhận xét; không log key hoặc nội dung cá nhân ngoài phạm vi được phép.
5. Thử lỗi/hết quota/output thiếu, giữ câu/draft để sửa/thử lại; giới hạn request/retry, không chuyển paid. Chưa triển khai quota cụ thể hoặc tuyên bố các ca này đã đạt.
6. Khi kết quả hữu ích, nối UI dùng chung rồi bàn schema/commit cho món mới và lời mời lưu thư viện. Luồng món thư viện hiện có vẫn dùng được.

## Nguồn đã kiểm tra

- [Gemini pricing và chính sách Free tier](https://ai.google.dev/gemini-api/docs/pricing)
- [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)
- [Ollama FAQ: local inference, bộ nhớ và kết nối](https://docs.ollama.com/faq)
- [Ollama hardware support](https://docs.ollama.com/gpu)
- [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs)
