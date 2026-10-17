# Kiểm tra luồng AI và đề xuất sửa

Cập nhật 2026-10-15. Đây là báo cáo kiểm tra và đề xuất, chưa phải quyết định triển khai các thay đổi bên dưới. Không sửa logic sản phẩm, schema, prompt hoặc function hosted trong lượt audit.

## Kết quả và phạm vi

- Bộ trước đợt mở rộng: 133/133 test đạt, lưu kết quả trước audit trong artifacts/test-before-ai-audit.txt.
- Audit mới: 251 ca thực thi, 238 đạt, 13 thất bại thuộc 9 nhóm bên dưới. Các assertion mô tả hành vi mong muốn; không đổi assertion để che lỗi.
- npm.cmd test chạy cả bộ thường và audit, hiện tổng 422/435 đạt (gồm 6 test Android và 33 test giọng nói), 13 thất bại và exit code 1. Không dùng riêng kết quả bộ thường để kết luận toàn bộ chức năng đạt. Có thể chạy độc lập npm.cmd run test:core hoặc npm.cmd run test:ai-audit; cả hai vẫn được typecheck/lint.
- Mã audit: tests/ai-edge-cases.audit.ts. Kết quả chi tiết: artifacts/ai-edge-audit-results.json và artifacts/ai-edge-audit-output.txt; artifacts không vào Git/HTTP.
- 96 ca ma trận số nằm trong nhóm Scale: đơn vị g/ml/serving × 4 cơ sở × 8 lượng. Đây không phải 96 câu gửi Gemini. Các ca khác kiểm tra nguồn, sửa, biên dữ liệu, API, transaction và replay.
- Provider/Auth/Data API mô phỏng. Transaction chạy bằng PostgreSQL WASM/PGlite với auth context mô phỏng, không ghi hosted database.
- Replay 4 phản hồi phân tích/chọn nguồn thật có sẵn trong file log, chạy lại resolver/tổng theo các nguồn quan sát được. Không gọi Gemini mới, không dùng replay để chứng minh chất lượng mọi câu hoặc latency hiện tại.
- Trình duyệt vẫn bị saved permission chặn. Chưa kiểm tra trực quan, thao tác focus/đóng hộp/tải lại hoặc lần xác nhận ghi từ UI mới bằng phiên Google thật. Không lấy token từ trình duyệt hoặc giả danh người dùng để vượt giới hạn này.

| Nhóm                 |  Ca | Đạt | Thất bại |
| -------------------- | --: | --: | -------: |
| Scale / số liệu      | 107 | 104 |        3 |
| Đối chiếu tên        |  25 |  21 |        4 |
| Chế biến             |   8 |   8 |        0 |
| Validation           |  54 |  54 |        0 |
| Sửa bản nháp         |   8 |   6 |        2 |
| Payload xác nhận     |   2 |   2 |        0 |
| Backend API          |  26 |  23 |        3 |
| Client API           |   2 |   1 |        1 |
| Dữ liệu gửi/log      |   1 |   1 |        0 |
| Database transaction |  14 |  14 |        0 |
| Replay log thật      |   4 |   4 |        0 |

## Những phần đã vượt qua kiểm tra

- Scale nhiều lượng/cơ sở/đơn vị, số lẻ và số 0 đã biết; giữ kcal nguồn độc lập với 4/4/9. Dòng thiếu tăng missing, không giả hoàn chỉnh.
- Tên không dấu, đảo từ, phi lê/file/fillet, đùi tỏi gà; không tự chọn bí đao thành bí đỏ, thịt heo thành bò, sữa có/không đường hoặc nguồn có thêm nguyên liệu. Nhiều biến thể yêu cầu chọn; ứng viên tối đa 5 và vẫn chọn nguồn ngoài 5 gợi ý được.
- Sống/chín, luộc/chiên, tươi/khô và có/không da có xung đột; chế biến AI inferred không ghi đè nguồn đã lưu.
- Reject âm/NaN/Infinity/string/null thiếu, ngày sai, ID trùng/lạ, quá 10 dòng, thao tác và selections không hợp lệ.
- Sửa form không double scale; g/ml không tự đổi. Payload xác nhận chỉ có dòng đủ/chọn, ổn định ID, không gửi nutrition AI để ghi DB.
- JWT/Google, nguồn ngoài thư viện, CORS/method, thiếu key, 500/501 món, JSON lỗi/provider chưa hoàn thành, provider 400/403/429/500/503, timeout, retry cache, resolve không gọi provider, resolve đồng thời không mở khóa analysis đang chạy.
- PostgreSQL: batch không hợp lệ bị rollback; nguồn của người khác làm rollback cả nhóm; ID lặp/đổi payload bị chặn; hai dòng cùng món nhưng ID khác hợp lệ; retry không nhân đôi; source đổi version chặn commit mới và không viết lại snapshot của retry đã ghi.

## 9 nhóm cần sửa hoặc củng cố

P1: ảnh hưởng trực tiếp kết quả/draft hoặc có thể làm hỏng preview. P2: dữ liệu hợp lý, duy trì lựa chọn hoặc tính nhất quán. P3: phòng vệ cho phản hồi bất thường. Mức ưu tiên này là đề xuất kỹ thuật.

| ID vấn đề / ca      | Mức | Tái hiện và tác động                                                                                                                                                                                                        | Đề xuất                                                                                                                                                                                                                                                      |
| ------------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F1 — E126–128, E130 | P1  | Bỏ dấu gộp Bơ/Bò, Cà/Cá, Đỗ/Đỏ. Chỉ có Bò thì câu Bơ bị auto dùng Bò; có cả Bơ và Bò thì Bơ đúng chính tả vẫn bị yêu cầu chọn.                                                                                              | Xếp khớp Unicode có dấu trước; dùng bản không dấu cho tìm gợi ý. Khi từ có dấu xung đột, cấm auto chọn. Kiểm tra lại cả corpus không dấu để không làm mất tiện ích hiện có.                                                                                  |
| F2 — E105, E106     | P1  | quantity=1.000.000 hoặc basis=1e-300 được parser nhận; draftTotals sau đó throw vì overflow/giới hạn nutrition áp lên số đã scale. UI gọi hàm này lúc render và không bắt lỗi tại đó. Chưa tái hiện crash bằng trình duyệt. | Tách validation cơ sở khỏi tổng sau scale; kiểm tra factor/số hữu hạn và giới hạn tại ranh giới; trả lỗi dòng có thể sửa, không throw trong render. Không âm thầm đổi lượng người dùng.                                                                      |
| F3 — E107           | P2  | AI trả protein=200 g trên cơ sở 100 g vẫn được nhận là ước tính. Các giá trị riêng lẻ nằm trong giới hạn nhưng không hợp lý cùng nhau.                                                                                      | Kiểm tra hợp lý cho cơ sở g, phát hiện macro vượt khối lượng rõ ràng; cảnh báo/đánh dấu thiếu. Không ép kcal nguồn bằng 4/4/9, không bắt nhập gram cho phần tương đối.                                                                                       |
| F4 — E200           | P1  | Model khai clarify, giữ đúng ID nhưng đổi lượng 150 thành 500 vẫn qua validator. Validator hiện chỉ bảo vệ số/ID dòng.                                                                                                      | Với clarify, giữ nguyên dữ liệu dinh dưỡng/lượng/ngày của draft trước, chỉ nhận câu hỏi/message. Hiện tóm tắt thay đổi của update/append/replace để người dùng dễ phát hiện hiểu sai. Model có thể khai sai intent; sửa này không giải quyết mọi lỗi hiểu ý. |
| F5 — E202           | P2  | Người dùng đã chọn Bánh bao thịt heo trứng muối, AI dùng lại tên ngắn Bánh bao trứng muối khi sửa lượng thì mất source đã chọn và phải chọn lại.                                                                            | Lưu dấu nguồn/alias đã được người dùng xác nhận theo ID dòng; giữ khi lượng-only edit, bỏ khi có bằng chứng đổi món/thuộc tính. Không giữ source mù quáng theo ID.                                                                                           |
| F6 — E228           | P2  | Retry cùng requestId đọc cache trước thư viện, trả version 1 dù source hiện đã version 2. Server commit vẫn kiểm tra version, nên test này không chứng minh DB lưu nhầm.                                                    | Cache kết quả hiểu câu rồi chạy resolver lại với thư viện hiện tại, hoặc revalidate nguồn trước trả cached preview. Giữ requestId/idempotency và không gọi lại Gemini chỉ để cập nhật nguồn.                                                                 |
| F7 — E229           | P3  | Adapter dùng Number(null), biến nutrition null thành 0 và trả thành công.                                                                                                                                                   | Reject null/chuỗi rỗng trước chuyển số. Schema hosted hiện NOT NULL: đây là lỗ hổng phòng vệ khi API/mock/adapter trả sai contract, chưa phải lỗi dữ liệu null quan sát được trên hosted.                                                                    |
| F8 — E230           | P2  | Một món không liên quan có cơ sở 100.000 g/kcal 100.001 nằm trong giới hạn SQL nhưng vượt draftNutrition tối đa 100.000; nó khiến tất cả analysis không đọc được thư viện.                                                  | Đồng nhất giới hạn domain/API/SQL và xử lý bản ghi không phù hợp theo dòng; báo nguồn lỗi rõ, không làm hỏng mọi món khác. Schema thay đổi chỉ sau bàn bạc.                                                                                                  |
| F9 — E232           | P3  | Error API có message dài hơn 499 ký tự làm client bỏ cả code/countdown, thành lỗi kết nối chung.                                                                                                                            | Giới hạn/chuẩn hóa message, nhưng giữ code/Retry-After hợp lệ; debug parse lỗi không nên làm mất lỗi chính.                                                                                                                                                  |

Code liên quan: supabase/functions/\_shared/food-matching.ts; food-draft.ts; food-draft-handler.ts; src/domain/natural-draft.ts; src/data/supabase/food-draft.ts; src/components/AiFoodDraft.tsx.

## Log thực tế bổ sung bằng chứng

### Chuỗi nhiều lượt đã tự chạy thêm

tests/ai-conversation.test.ts thêm 12 test (một tổng thể và 11 bước): sentence → chọn Oishi → form gà 150→125 g → câu sửa còn 100 g/thêm bao → chọn nửa bao → bỏ Oishi → hỏi không đổi số → đổi hôm qua → commit mất phản hồi → retry → xác nhận lặp → nguồn thay đổi. Bộ thường hiện 145/145 đạt; kết quả artifacts/test-after-ai-conversation.txt.

Chuỗi dùng createFoodDraftApi, handler, domain, openRepository, online store và SQL migrations thật trong PGlite. Transport/Auth và phản hồi Gemini là scripted fixtures; đoạn form gọi đúng domain helper, không thao tác trình duyệt. Input thực gửi provider sau sửa form được kiểm tra chứa 125 g và không chứa macro nguồn thư viện.

Các checkpoint kcal theo fixture: gà 150 g = 168; chọn Oishi = 501,2; gà 100 g + Oishi + nửa bao = 595,2; bỏ Oishi = 262. Sau commit mất phản hồi, DB có hai dòng nhưng store chưa báo thành công; retry phục hồi đúng hai dòng/ngày hôm qua, không nhân đôi. Nguồn thay đổi chặn commit mới và giữ tổng lịch sử 262 kcal.

Replay log nay gồm cả phân tích #6/#8 và chọn nguồn #7/#9, đều đạt đối chiếu dòng/ID/lượng và tổng. Đây là replay dữ liệu thật đã có, không phải bốn request Gemini mới.

Trong artifacts/ai-debug.jsonl hiện có 9 sự kiện; số này là snapshot lúc audit, không phải tổng request trên cloud.

- Hai sự kiện cũ: bún đậu nhận draft khoảng 50,7 giây; Oishi hai gói timeout khoảng 52 giây.
- Các sự kiện mới có một lần client hủy và hai AI_PROVIDER_REJECTED. Chưa xác định HTTP nguyên nhân provider từ log local; truy vấn cloud trong cửa sổ này không trả bản ghi mã tương ứng, không suy ra đã hết quota hoặc key lỗi.
- Câu Oishi bí đao 68 g + gà 150 g nhận draft khoảng 11,3 giây: Oishi cần chọn, gà dùng thư viện 168 kcal.
- Chọn Oishi bí đỏ: không gọi Gemini, tổng thành 501,2 kcal.
- Câu sửa gà còn 100 g, thêm nửa bánh bao: nhận draft khoảng 7,2 giây, giữ Oishi và sửa gà; bánh bao cần chọn.
- Chọn bánh bao nguồn thư viện: không gọi Gemini, tổng thành 595,2 kcal.
- Chưa có sự kiện xác nhận ghi nhật ký trong 9 dòng log này. Log xác nhận nhiều món/sửa/chọn thật đã hoạt động ở các lượt trên, không chứng minh toàn bộ corpus hay commit mới.

## Phần cần thử với model/UI thật

48 tình huống ở ai-language-corpus.md chưa gửi Gemini mới. Cần chấm riêng extraction, ý định, lựa chọn nguồn, tính số và thao tác lưu, không lấy một điểm pass chung cho cả câu. Không đặt ngưỡng kcal “chính xác tuyệt đối” cho món không cân.

Các rủi ro rà code chưa được chạy qua UI: đóng/reload mất draft; lỗi upload/ảnh vẫn chọn được món; mất mạng khi save rồi retry; timeout đóng hộp; phiên hết hạn; bấm nhanh/Enter/Tab; đăng nhập tài khoản khác; màn hình nhỏ; tổng draft so với tổng dòng được chọn; món mới vẫn preview và không thể ghi trực tiếp.

Quota ngày/cache/busy còn nằm trong bộ nhớ Edge isolate, không tập trung giữa nhiều instance. Đây là giới hạn kiến trúc đã ghi trước, không nằm trong 13 ca thất bại. Đề xuất quota bền vững cần bàn trước thay đổi DB; không khôi phục giới hạn UUID hay bật billing.

## Thứ tự đề xuất

1. F1, F2, F4: ưu tiên sửa lỗi chọn sai món, preview không an toàn và thay đổi ngoài ý định; giữ tests thất bại làm regression.
2. F5, F6, F8: duy trì lựa chọn và nhất quán nguồn/cache/giới hạn.
3. F3, F7, F9: kiểm tra hợp lý, bảo vệ adapter và thông báo lỗi.
4. Chạy corpus Gemini thật theo lô nhỏ khi có quyền/phiên hợp lệ; dùng log và bảng thay đổi, không bật billing hoặc tạo credentials test giả danh.
5. Bàn riêng snapshot món mới/lời mời lưu thư viện và khôi phục draft; không gộp migration lớn vào các sửa nhỏ bên trên.
