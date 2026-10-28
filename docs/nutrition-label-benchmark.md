# Thử đọc nhãn dinh dưỡng

Đường dẫn script cập nhật ngày 2026-10-28 sau khi gom vào `scripts/label-evaluation/`; giữ nguyên kết quả của đợt thử.

Ngày cập nhật: 2026-10-20. Lượt thử API: 2026-10-15. Kết quả chỉ của model thực sự được gọi bên dưới; không dùng khả năng đọc ảnh của trợ lý hiện tại để giả lập GPT-4o mini.

## Kết quả và lựa chọn

Đã chạy đúng GPT-4o mini qua OpenAI key được cấu hình trên máy (model trả về gpt-4o-mini-2024-07-18), không sử dụng gói Plus làm quyền gọi model này. Gemini cũng được gọi bằng API key, không mô phỏng.

| Cấu hình | Đúng số liệu cốt lõi / phản hồi | Hoàn tất đúng / ảnh đã thử | Trung vị | Phí suy cho 1.000 lượt |
| --- | --- | --- | --- | --- |
| gemini:gemini-3.8-flash:default-image | 13/13 | 13/18 | 6.65 s | 0 trong quota Free nếu project ở Free |
| openai:gpt-4o-mini:high | 16/18 | 16/18 | 2.24 s | 113.910 VND |
| openai:gpt-4o-mini:low | 6/18 | 6/18 | 1.53 s | 13.298 VND |

Số liệu cốt lõi = lượng, đơn vị cơ sở và cả kcal/P/C/F. needsReview được chấm riêng phía dưới. Chi phí OpenAI tính từ token thật + giá niêm yết và tỷ giá giả định 26.000 VND/USD, chưa phải hóa đơn; tổng phép thử OpenAI khoảng 2.290 VND.

Quyết định mới 2026-10-20: ưu tiên độ chính xác trong trần 300.000 VND/1.000 lần quét, gồm lỗi/thử lại/đối chiếu và thuế/phí; chưa chốt provider. Đề xuất ưu tiên Gemini vì miễn phí ở lượt thử 2026-10-15 không còn là kết luận hiện hành; cần đánh giá trên nhãn mới và kiểm tra lỗi bị lọt. Thống kê ban đầu giữ nguyên: Gemini có 3 lỗi 503 và 3 lỗi 429 trong 19 request, 13 phản hồi chấm được, 5 ảnh còn không có kết quả sau một lần thử lại chủ động thành công. Lệnh cuối thử các ảnh riêng tiếp tục hai request sau 429 trước khi trả kết quả; không gọi thêm sau đó. Không biết quota phút/ngày vì không lưu nội dung lỗi provider.

GPT-4o mini high vượt mức ngân sách cũ 10.000 VND/1.000 món, nhưng mức này không còn là trần bắt buộc. Các lỗi đọc thực tế vẫn cần xử lý; không loại high chỉ vì giá hoặc chọn lại chỉ vì đã tăng ngân sách. Low sai nhiều nên không đề xuất. Chưa chốt provider hoặc nối UI lưu sản phẩm.

### So sánh trên cùng ảnh có phản hồi

Có 13 ảnh chung; lỗi API/quota không được coi là lỗi đọc ảnh trong phép so này, vẫn nằm trong thống kê hoàn tất.

| Cấu hình | Đúng dữ liệu cốt lõi |
| --- | --- |
| gemini:gemini-3.8-flash:default-image | 13/13 |
| openai:gpt-4o-mini:high | 12/13 |
| openai:gpt-4o-mini:low | 5/13 |

### Lỗi đáng chú ý

- GPT-4o mini high: ảnh Nutella thiếu bảng trả 811 kcal/15 g; nhãn có 81 kcal/15 g và 546 kcal/100 g. Các macro không thấy vẫn null, nhưng năng lượng/cơ sở sai.
- GPT-4o mini high: một ảnh kem nhiều cột lấy 123 kcal của khẩu phần 43,1 ml, còn cơ sở và macro dùng cột 100 ml (đúng là 286 kcal). JSON hợp lệ vẫn có thể trộn cột.
- GPT-4o mini low: protein 3 g trong mẫu FDA thành 19 hoặc 23 g; ảnh Oishi dùng đường 10 g thay carbs 21 g.
- Gemini: các phản hồi đúng trong bộ nhỏ này không đảm bảo chính xác với mọi nhãn/camera. Các mẫu cùng sản phẩm có tương quan; đáp án do trợ lý đọc, chưa được kiểm tra độc lập.

## Bộ ảnh

- 18 ảnh tải về thành công: 14 ảnh bao bì thuộc 10 mã sản phẩm Open Food Facts, 4 hình giáo dục FDA của cùng một nhãn. Tổng 11 nhóm; không phải 18 sản phẩm độc lập.
- Đáp án trích trực quan từ đúng ảnh trước khi gọi provider; do trợ lý lập, chưa được một người thứ hai kiểm tra độc lập. Không lấy database nutriments làm ground truth.
- Chấm lượng, đơn vị cơ sở, kcal, protein, tổng carbs, tổng fat và needsReview. Số liệu phải khớp nhãn với sai số số học <0.000001; không chấm tên sản phẩm tự động.
- Khi có cột 100 g/ml, dùng cột đó; nếu không thì khẩu phần in trên nhãn. Không chấm các số quy đổi từ cột khác như thể nhãn đã in chúng.
- Có nhãn Việt/Anh, nhiều ngôn ngữ khác, dấu phẩy thập phân, kJ/kcal, nhiều cột, ánh chói/cong và 2 ảnh thiếu bảng/cơ sở. Bộ nhỏ, thiên về ảnh có chữ đọc được, chưa đủ đánh giá camera thực tế hoặc chứng minh độ chính xác phổ quát.

### Số liệu cốt lõi và chi phí — gemini:gemini-3.8-flash:default-image

- Đúng lượng, đơn vị cơ sở và cả kcal/P/C/F: **13/18 ảnh**.
- Có 6 lỗi request trong 19 lượt gọi (giữ lại cả lỗi trước khi thử lại chủ động).
- Giá Free là 0 trong quota nếu project/key ở Free. Chưa đọc trạng thái billing hoặc hóa đơn; không suy giá từ token của paid tier thành phí thực tế.

## gemini:gemini-3.8-flash:default-image

- Đã gọi API: 19 lượt; 18/18 ảnh có lần thử, 13 phản hồi chấm được.
- Đúng cả 7 trường (gồm needsReview): 13/18 ảnh đã thử (lỗi request vẫn nằm trong mẫu số).
- Nhóm nhãn: 11; 7 nhóm đúng tất cả biến thể đã thử.
- Trung vị thời gian một request: 6.65 giây, không gồm khoảng nghỉ quota 13 giây.
- Token API báo: input 17214, output 783, thinking 3542.

| Trường | Đúng / ảnh đã thử |
| --- | --- |
| basisQuantity | 13/18 |
| basisUnit | 13/18 |
| kcal | 13/18 |
| proteinG | 13/18 |
| carbsG | 13/18 |
| fatG | 13/18 |
| needsReview | 13/18 |

| Ảnh | Kết quả | Sai/thiếu |
| --- | --- | --- |
| off-4800194173223-en | Đúng | — |
| off-8934673501354-en | Đúng | — |
| fda-1 | Đúng | — |
| fda-2 | Đúng | — |
| fda-3 | Đúng | — |
| fda-4 | Đúng | — |
| off-3017620422003-en | Đúng | — |
| off-3017620422003-es | Đúng | — |
| off-4800194151320-en | Đúng | — |
| off-4800194179904-it | Đúng | — |
| off-4891208040136-en | Đúng | — |
| off-5000159484695-da | Đúng | — |
| off-5000159484695-de | Chưa đạt | api_error 503 |
| off-8934673501354-vi | Chưa đạt | api_error 503 |
| off-8934673607827-en | Đúng | — |
| off-5449000000996-az | Chưa đạt | api_error 429 |
| off-5449000000996-bg | Chưa đạt | api_error 429 |
| off-7622210449283-fr | Chưa đạt | api_error 429 |

Các lần thử kết thúc với: hoàn thành, http_503, http_503, http_503, hoàn thành, http_429, http_429, http_429.

### Số liệu cốt lõi và chi phí — openai:gpt-4o-mini:high

- Đúng lượng, đơn vị cơ sở và cả kcal/P/C/F: **16/18 ảnh**.
- Có 0 lỗi request trong 18 lượt gọi (giữ lại cả lỗi trước khi thử lại chủ động).
- Giá suy từ token API và giá niêm yết (input $0.15/M, output $0.60/M, tạm quy đổi 26.000 VND/USD): **$0.078861 ≈ 2.050 VND** cho 18 lượt; tương đương **113.910 VND/1.000 lượt quét**. Chưa gồm thuế/phí thanh toán; giả định input không cached, không phải hóa đơn xác nhận.

## openai:gpt-4o-mini:high

- Đã gọi API: 18 lượt; 18/18 ảnh có lần thử, 18 phản hồi chấm được.
- Đúng cả 7 trường (gồm needsReview): 15/18 ảnh đã thử (lỗi request vẫn nằm trong mẫu số).
- Nhóm nhãn: 11; 9 nhóm đúng tất cả biến thể đã thử.
- Trung vị thời gian một request: 2.24 giây, không gồm khoảng nghỉ quota 13 giây.
- Token API báo: input 522276, output 866, thinking 0.

| Trường | Đúng / ảnh đã thử |
| --- | --- |
| basisQuantity | 17/18 |
| basisUnit | 18/18 |
| kcal | 16/18 |
| proteinG | 18/18 |
| carbsG | 18/18 |
| fatG | 18/18 |
| needsReview | 17/18 |

| Ảnh | Kết quả | Sai/thiếu |
| --- | --- | --- |
| fda-1 | Đúng | — |
| fda-2 | Đúng | — |
| fda-3 | Đúng | — |
| fda-4 | Đúng | — |
| off-3017620422003-en | Chưa đạt | basisQuantity, kcal |
| off-3017620422003-es | Chưa đạt | needsReview |
| off-4800194151320-en | Đúng | — |
| off-4800194173223-en | Đúng | — |
| off-4800194179904-it | Đúng | — |
| off-4891208040136-en | Đúng | — |
| off-5000159484695-da | Đúng | — |
| off-5000159484695-de | Chưa đạt | kcal |
| off-5449000000996-az | Đúng | — |
| off-5449000000996-bg | Đúng | — |
| off-7622210449283-fr | Đúng | — |
| off-8934673501354-en | Đúng | — |
| off-8934673501354-vi | Đúng | — |
| off-8934673607827-en | Đúng | — |

Các lần thử kết thúc với: hoàn thành, hoàn thành.

### Số liệu cốt lõi và chi phí — openai:gpt-4o-mini:low

- Đúng lượng, đơn vị cơ sở và cả kcal/P/C/F: **6/18 ảnh**.
- Có 0 lỗi request trong 18 lượt gọi (giữ lại cả lỗi trước khi thử lại chủ động).
- Giá suy từ token API và giá niêm yết (input $0.15/M, output $0.60/M, tạm quy đổi 26.000 VND/USD): **$0.009206 ≈ 239 VND** cho 18 lượt; tương đương **13.298 VND/1.000 lượt quét**. Chưa gồm thuế/phí thanh toán; giả định input không cached, không phải hóa đơn xác nhận.

## openai:gpt-4o-mini:low

- Đã gọi API: 18 lượt; 18/18 ảnh có lần thử, 18 phản hồi chấm được.
- Đúng cả 7 trường (gồm needsReview): 3/18 ảnh đã thử (lỗi request vẫn nằm trong mẫu số).
- Nhóm nhãn: 11; 2 nhóm đúng tất cả biến thể đã thử.
- Trung vị thời gian một request: 1.53 giây, không gồm khoảng nghỉ quota 13 giây.
- Token API báo: input 57582, output 948, thinking 0.

| Trường | Đúng / ảnh đã thử |
| --- | --- |
| basisQuantity | 17/18 |
| basisUnit | 16/18 |
| kcal | 13/18 |
| proteinG | 8/18 |
| carbsG | 11/18 |
| fatG | 14/18 |
| needsReview | 8/18 |

| Ảnh | Kết quả | Sai/thiếu |
| --- | --- | --- |
| fda-1 | Chưa đạt | proteinG, needsReview |
| fda-2 | Chưa đạt | proteinG, carbsG, needsReview |
| fda-3 | Chưa đạt | proteinG, carbsG, needsReview |
| fda-4 | Chưa đạt | proteinG, carbsG, fatG, needsReview |
| off-3017620422003-en | Chưa đạt | basisQuantity, basisUnit, kcal |
| off-3017620422003-es | Chưa đạt | needsReview |
| off-4800194151320-en | Chưa đạt | carbsG, needsReview |
| off-4800194173223-en | Đúng | — |
| off-4800194179904-it | Chưa đạt | needsReview |
| off-4891208040136-en | Chưa đạt | proteinG |
| off-5000159484695-da | Chưa đạt | kcal, proteinG, carbsG, fatG |
| off-5000159484695-de | Chưa đạt | basisUnit, kcal, proteinG, carbsG, fatG, needsReview |
| off-5449000000996-az | Chưa đạt | kcal, proteinG, carbsG, fatG |
| off-5449000000996-bg | Chưa đạt | proteinG, needsReview |
| off-7622210449283-fr | Chưa đạt | kcal, proteinG |
| off-8934673501354-en | Đúng | — |
| off-8934673501354-vi | Chưa đạt | needsReview |
| off-8934673607827-en | Đúng | — |

Các lần thử kết thúc với: hoàn thành.

## GPT-4o mini và lựa chọn

Xem kết quả OpenAI phía trên.

Đề xuất hiện tại vẫn là thử Gemini trong quota Free, chỉ điền draft rồi xác nhận một lần. Nếu có lỗi cơ sở/đơn vị hoặc bịa trường thiếu, sửa prompt/validator và thử trên một bộ nhãn mới trước khi triển khai. Kết quả bộ này không tự chốt provider và không cho phép tự lưu sản phẩm. Chi phí GPT-4o mini tại [đánh giá ban đầu](nutrition-label-scan.md) là dự toán, không phải kết quả chạy model.

## Nguồn và cách chạy lại

- [FDA: mẫu nhãn giáo dục](https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/nutrition-facts-label-images-download).
- Open Food Facts contributors: ảnh CC BY-SA, metadata ODbL; URL và SHA-256 từng ảnh ở artifacts/label-benchmark/manifest.json. Ảnh/response nằm ngoài Git; không thêm Food thật, không gửi dữ liệu tài khoản.
- Đáp án và tags: scripts/label-evaluation/label-benchmark-ground-truth.json. Kết quả có prompt/schema, model báo về, token và phản hồi từng ảnh ở artifacts/label-benchmark/runs.
- node scripts/label-evaluation/collect-label-benchmark.mjs: thu thập; node scripts/label-evaluation/run-label-benchmark.mjs --validate-only: kiểm tra file/hash, không gọi API.
- node scripts/label-evaluation/run-label-benchmark.mjs --provider gemini --limit 18: thử Gemini.
- node scripts/label-evaluation/run-label-benchmark.mjs --provider openai --limit 18 --detail high: thử đúng gpt-4o-mini, cần API key/quyền sử dụng và sẽ có phí. Không tự chạy khi chưa có key.
- node scripts/label-evaluation/summarize-label-benchmark.mjs: tổng hợp những lượt đã hoàn thành. Không retry tự động; dừng khi HTTP lỗi/quota. Khóa đọc từ .env.label-eval.local hoặc environment, không ghi vào log.
