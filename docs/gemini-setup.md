# Cấu hình lượt thử Gemini Free

Cập nhật: 2026-10-15. food-draft đã refactor một luồng analyze/resolve, giữ verify_jwt=true. 133 test local/build/lint đạt; provider trong test dùng mock. Log local mới xác nhận phân tích Oishi/gà, chọn nguồn, sửa gà và thêm/chọn bánh bao thật; chưa có xác nhận commit UI mới. Audit bổ sung có 251 ca/238 đạt/13 thất bại, xem [báo cáo](ai-edge-case-audit.md) và [luồng đã nối](natural-language-implementation.md).

Hosted food-draft v10 ACTIVE, verify_jwt=true; thay đổi từ v9 chỉ thêm origin https://localhost cho APK Android, không sửa AI. Preflight thật 204, POST không JWT 401. Log v9 có phản hồi thật theo prompt food-draft-v3/2026-10-15 và resolve không gọi Gemini. Chưa xác nhận OAuth/AI trên Android thật, chất lượng toàn bộ corpus hoặc hiệu năng ổn định.

## Thao tác của chủ dự án

1. Mở [Google AI Studio API keys](https://aistudio.google.com/api-keys). Kiểm tra project chứa key ở Free tier và chưa bật billing; không dùng project đã trả phí cho lượt thử. Không gửi key qua chat hoặc thêm vào biến VITE\_.
2. Mở [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/ufaiztpvgmzyhvqjiyto/functions/secrets), thêm secret:

| Name           | Value                           |
| -------------- | ------------------------------- |
| GEMINI_API_KEY | Gemini API key của project Free |

Theo yêu cầu mới, mọi tài khoản Google đăng nhập đều dùng được AI. Không cần secret UUID hoặc duyệt từng tài khoản. Không dùng email/user_metadata để cấp quyền; thư viện và cache vẫn tách theo tài khoản. Secret UUID cũ nếu đã tạo không còn được code đọc, không cần chỉnh để dùng AI.

3. Lưu secrets. Không cần redeploy function để đọc secret mới. Model mặc định được cấu hình trong code là gemini-3.8-flash, được tài liệu Google liệt kê có Free tier và structured output ngày kiểm tra. Quota/tài khoản thực tế vẫn phải thử. Không tự đổi model hay bật billing nếu model chưa dùng được.
4. Trong app online: Nhật ký → Thêm món → Mô tả món ăn. Mọi câu qua Gemini; chọn gợi ý có ảnh hoặc nguồn khác, sửa form rồi xác nhận các dòng thư viện đủ thông tin. Món mới vẫn preview; không có hai tab AI/parser. Model mới phải khai intent và preparationOrigin theo schema.
5. Nếu thư viện có món phù hợp, backend thay số liệu AI bằng đúng dữ liệu thư viện. Số liệu mới là AI ước tính, không gắn nhãn đã tra web. Thử câu bún đậu và vòng sửa theo [llm-trial.md](llm-trial.md); không dùng số kcal mô phỏng trong chat làm đáp án bắt buộc.

## Phần đã triển khai

- React gọi Supabase function bằng session JWT; backend getUser và RPC can_use_dietdiary kiểm tra Google identity thật, truy vấn thư viện bằng JWT/RLS + user_id. Không dùng service-role key.
- Một request chỉ gọi Gemini một lần, Interactions API response theo schema; store=false, không dùng tools/search/SQL. Không gửi identity, ảnh, hồ sơ cơ thể, toàn bộ thư viện/nhật ký. Chỉ gửi câu và các dòng trong draft hiện hành; macro thư viện không gửi provider.
- Validator kiểm tra ngày, ID, số hữu hạn/không âm, tối đa 10 thành phần, tối đa 2 câu hỏi. Code scale/tính tổng; lượng và kcal nguồn giữ riêng. Dòng thiếu không tự coi là đã đủ hoặc bằng 0.
- Resolver chung dùng tên/thuộc tính và gợi ý gần tên, chưa embedding/alias học từ người dùng. Nhiều ứng viên hoặc tên gần cần lựa chọn; source chế biến rõ có xung đột không ghi. Tách preparationOrigin để phân biệt AI tự đoán với người dùng đã nêu. Món thật sự mới có thể ước tính; cần bộ câu thử model thật.
- UI giữ câu/draft khi lỗi và ID request/ID dòng khi retry. Câu bổ sung qua analyze; lựa chọn nguồn qua resolve chỉ JWT/RLS/đọc thư viện, không gọi Gemini. Function vẫn không ghi Food/DiaryEntry; nút xác nhận riêng gọi RPC add_library_entries cho nguồn thư viện đã duyệt. Draft mất khi đóng/reload.
- CORS mặc định cho localhost:5173, 127.0.0.1:5173 và WiFi 192.168.1.11:5173. Nếu đổi IP/hosting, cấu hình DIETDIARY_AI_ORIGINS bằng danh sách origin đầy đủ ngăn cách dấu phẩy; không wildcard. CORS không thay thế auth.

## Giới hạn lượt thử

### Ghi log debug theo yêu cầu chủ dự án

- Khi chạy Vite dev, mỗi lần Phân tích/Cập nhật/Chọn nguồn (không phải mỗi phím gõ) tự ghi artifacts/ai-debug.jsonl trên máy đang chạy Vite, kể cả thao tác trên điện thoại qua Wi-Fi. Bỏ checkbox/bảng copy/download. Mỗi dòng JSON gồm input, draft trước, thời gian tổng và auth/library/Gemini, model/prompt version, text AI, draft AI trước resolver, draft/tổng cuối và lỗi. Tổng AI do code scale từ số liệu AI, không phải tổng model tự cộng; có missing count. Thời gian từng bước chỉ có ở trace mới, log cũ là null.
- Backend chỉ kèm trace khi debug=true và vẫn qua JWT/getUser/Google/RLS của chính người gọi; không ghi trace vào Console/log Supabase, không gửi flag/trace/debug history lên Gemini. Response AI sai schema được giữ dưới dạng text cho người gọi debug, không trở thành dữ liệu món hợp lệ. Không có thêm request AI để tạo log.
- Client chỉ lấy các trường cần thiết, không serialize headers, SDK client, key/token, email hoặc hồ sơ. Có che các dạng credential phổ biến nếu vô tình dán vào input; đây không phải bộ quét bí mật tổng quát. Vite dev tự yêu cầu trace theo quyết định chủ dự án; chỉ dùng mô tả món cần kiểm tra.
- Endpoint ghi chỉ ở dev: POST JSON cùng origin + token dev ngẫu nhiên, body ≤256 KB, queue ≤64, đọc body tối đa 5 giây. Validate schema, bỏ trường ngoài danh sách, tính lại tổng, che credential phổ biến trước append. Không có API đọc log; Vite fs.deny chặn artifacts (giữ deny mặc định Vite 8.3.4, cần kiểm tra lại khi nâng phiên bản). Build/preview không ghi file hoặc tự yêu cầu trace.
- Rotation ở 10 MiB giữ một file ai-debug.previous.jsonl; artifacts đã được .gitignore. File tồn tại qua đóng dialog/reload và có thể chứa ca thử từ các thiết bị dùng máy dev này; không phải kho log online cho tài khoản production. Không lưu localStorage/database. Lỗi ghi file báo riêng và giữ draft; chưa có đáp án thì totals=null, không phải 0.
- Kiểm chứng endpoint bằng HTTP với fixture trên server tạm: append đồng thời, schema/credential, origin/token/body, rotation và chặn đọc file qua Vite. Provider vẫn dùng mock trong test; chưa xác nhận log tự ghi từ UI thật vì công cụ trình duyệt bị chặn.

### Hạn mức request

- Lỗi request đang chạy (AI_REQUEST_RUNNING), chờ 5 giây (AI_RETRY_WAIT), hết 30 lượt/ngày (AI_DAILY_LIMIT) và quota Google (AI_PROVIDER_QUOTA) có thông báo/mã riêng cùng Retry-After. UI đếm thời gian chờ, không tự gửi request lại. Hạn mức ngày chỉ đếm request đã gửi Gemini, không đếm lỗi thư viện trước khi gọi provider.
- Gemini có timeout 75 giây và thinking_level=low (mức thấp nhất của model gemini-3.8-flash); frontend chờ tối đa 120 giây gồm auth/đọc thư viện. Tăng từ 50/90 chỉ nới thời gian chờ, chưa chứng minh cải thiện tốc độ. Timeout trả AI_PROVIDER_TIMEOUT, output sai trả AI_RESPONSE_INVALID; giữ câu/draft, không tự retry. Log Supabase vẫn chỉ feature/code/stage/status/providerStatus; timing và nội dung trả riêng cho client debug để ghi local.
- Mọi Google identity đều dùng được, không giới hạn UUID. Chống request song song, khoảng cách tối thiểu 5 giây và 30 lượt/ngày theo UTC cho từng tài khoản trên mỗi Edge isolate; cache theo user_id + request ID trong 5 phút. Đây là giới hạn trong bộ nhớ, không phải quota toàn cục bền vững: reset khi isolate restart và không chia sẻ giữa isolates. Giới hạn tập trung cho nhiều tài khoản là phần cần bàn/bổ sung sau; không giả vờ đã có quota bền vững.
- Provider free quota vẫn áp dụng cho project Google, có thể thấp hơn giới hạn ứng dụng. Model whitelist không chứng minh project chưa billing; chủ dự án phải kiểm tra Free tier ở AI Studio trước khi dùng key. Khi hết quota/lỗi không chuyển provider/model trả phí.
- Đọc tối đa 500 món thư viện của chủ sở hữu cho lượt thử. Không cam kết tiếng Việt/ước tính chính xác chỉ vì output đúng JSON; 133 test kiểm tra code/handler bằng mock và database bằng PGlite, chưa đánh giá model thật.
- Snapshot độc lập, ghi món mới vào nhật ký rồi hỏi lưu thư viện và thay nhánh tạo món chưa biết macro vẫn cần triển khai sau khi bàn schema. Không âm thầm tạo món ẩn để vượt FK hiện tại.
- Không thêm database migration hoặc chạy db push/reset trong đợt này. Advisors hosted chỉ còn các mục cũ members RLS/no policy và leaked-password-protection; không coi advisors là audit Edge Function đầy đủ.

## Chẩn đoán lỗi đầu tiên

- Log người dùng ngày 2026-10-14: bún đậu 5 thành phần trả 823 kcal, P43,1/C81,7/F35,95 g sau 50.723 ms client (hosted v6 200 sau 50.452 ms). Phép scale/cộng đúng nhưng toàn bộ dinh dưỡng là AI ước tính, giả định chiên/pha chưa có nguồn nhãn. Câu “Đã ghi nhận” gây hiểu nhầm, prompt v2 yêu cầu chỉ mô tả draft.
- Câu “2 gói Oishi 4 lớp màu đen đỏ, mỗi gói 68g” timeout AI_PROVIDER_TIMEOUT sau 51.972 ms client, không có phản hồi/tổng AI. Hosted v6 có các 504 ở stage gemini khoảng 51 giây, không phải lỗi parser/schema hay quota. Chưa biết độ trễ do tải provider, suy luận hay đường truyền; trace mới đo từng bước, timeout Gemini tăng 75 giây. Giữ model/provider, chưa tuyên bố lỗi tốc độ đã hết. Prompt v2 phân biệt lượng 136g với nhận diện loại sản phẩm: màu bao bì không phải nguồn xác thực.

- Xác nhận ngày 2026-10-14: chủ dự án báo đã nhận bản nháp sau khi thử lại câu “150g phở bò tái”. Log hosted v5 ghi ba POST HTTP 200 trong các lượt gần nhất, khoảng 8–24 giây. Đây là bằng chứng API thật đã trả draft hợp lệ và UI nhận kết quả; chưa xác nhận độ chính xác macro, đầy đủ vòng sửa/nhiều món, tài khoản thứ hai hoặc lưu món mới. Không dùng số latency này làm cam kết hiệu năng.
- Chẩn đoán ngày 2026-10-14: log hosted phiên bản 4 có một POST 502 kéo dài khoảng 37 giây và một POST 429; thông báo cũ gộp busy/cooldown/daily limit nên không xác định được nhánh chỉ từ ảnh. V5 tách nhánh và thêm log an toàn. Sau bản sửa V5 đã có HTTP 200 và người dùng nhận draft; không coi timeout 35 giây là nguyên nhân đã chứng minh khi thiếu log stage của phiên bản cũ.

## Nguồn

- [Google API keys](https://ai.google.dev/gemini-api/docs/api-key)
- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)
- [Interactions API](https://ai.google.dev/api/interactions-api)
- [Thinking levels](https://ai.google.dev/gemini-api/docs/thinking)
- [Supabase runtime limits](https://supabase.com/docs/guides/functions/limits)
- [Supabase Secrets](https://supabase.com/docs/guides/functions/secrets)
- [Supabase Auth headers](https://supabase.com/docs/guides/functions/auth-headers)
