# Thử OCR local cho nutrition label — 2026-10-26

Đường dẫn script cập nhật ngày 2026-10-28 sau khi gom vào `scripts/label-evaluation/`; giữ nguyên kết quả của đợt thử.

Lượt chạy: 2026-10-26. Hoàn tất báo cáo: 2026-10-27. Phí API: 0.

Điểm chính bên dưới dùng parser v2 phát triển trên bộ đã biết, không phải kiểm chứng độc lập. Cột v1 giữ baseline đóng băng ban đầu.

| Cấu hình | v1 khớp 6 trường | v2 khớp 6 trường | v2 bộ cũ /18 | v2 bộ mới /8 | v2 khớp cả cờ kiểm tra | Trung vị CPU |
|---|---:|---:|---:|---:|---:|---:|
| tesseract | 0/26 | 0/26 | 0 | 0 | 0/26 | 2.04 giây |
| tesseract-enhanced | 0/26 | 0/26 | 0 | 0 | 0/26 | 3.08 giây |
| paddleocr | 5/26 | 9/26 | 7 | 2 | 7/26 | 9.89 giây |
| Sol original, kết quả cũ | — | 24/26 | 17 | 7 | 24/26 | 3,48 giây API |

## Chẩn đoán đọc số và trích xuất

- tesseract: 62/124 trường số có giá trị xuất hiện ở đâu đó trong OCR; 2/26 ảnh có đủ tất cả số đáp án đã biết xuất hiện (chưa chứng minh ghép đúng cột); 3 ảnh không đọc được chữ; 26/26 draft cần kiểm tra; 0 ca không khớp nhưng không cảnh báo.
- tesseract-enhanced: 70/124 trường số có giá trị xuất hiện ở đâu đó trong OCR; 3/26 ảnh có đủ tất cả số đáp án đã biết xuất hiện (chưa chứng minh ghép đúng cột); 0 ảnh không đọc được chữ; 26/26 draft cần kiểm tra; 0 ca không khớp nhưng không cảnh báo.
- paddleocr: 119/124 trường số có giá trị xuất hiện ở đâu đó trong OCR; 23/26 ảnh có đủ tất cả số đáp án đã biết xuất hiện (chưa chứng minh ghép đúng cột); 0 ảnh không đọc được chữ; 19/26 draft cần kiểm tra; 0 ca không khớp nhưng không cảnh báo.

| Engine | Cơ sở | Đơn vị | Kcal | Protein | Carbs | Fat | Cờ kiểm tra |
|---|---:|---:|---:|---:|---:|---:|---:|
| tesseract | 7/26 | 8/26 | 6/26 | 11/26 | 9/26 | 8/26 | 4/26 |
| tesseract-enhanced | 9/26 | 9/26 | 6/26 | 10/26 | 8/26 | 7/26 | 4/26 |
| paddleocr | 19/26 | 19/26 | 15/26 | 19/26 | 16/26 | 16/26 | 11/26 |

## Cách thử và giới hạn

- Chạy local trên Windows, ảnh công khai có sẵn: 18 ảnh cũ + 8 ảnh mới, SHA-256 khớp manifest. 26 ảnh không tương đương 26 sản phẩm độc lập: bộ cũ có ảnh cùng sản phẩm/biến thể FDA. Chỉ một phần nhãn là Việt/Anh; chưa đại diện camera thực tế.
- Không gọi API suy luận, không đọc `.env`, không gửi ảnh ra ngoài. Có tải package/trọng số công khai; phí API lượt thử này là 0. Chưa tính điện, dung lượng tải hoặc hosting nếu triển khai online.
- Tesseract.js 7.0.0 chạy WASM trong Node, AUTO (PSM 3), model eng+vie+fra+ita. Chạy ảnh gốc, không crop/deskew thủ công. Worker báo thiếu ita.special-words khi khởi tạo nhưng hoàn thành inference; lưu giới hạn này, không coi bộ từ điển phụ đã được tải đầy đủ.
- Có cấu hình Tesseract thứ hai: SINGLE_BLOCK (PSM 6), chuyển xám/autocontrast, phóng ảnh nhỏ tối đa 2x và unsharp. Áp dụng cùng công thức cho tất cả 26 ảnh, không cắt tay/không chọn cấu hình tốt nhất theo đáp án từng ảnh. Cấu hình này bổ sung sau khi thấy baseline đọc kém; là phép thử phát triển trên bộ đã biết, không phải holdout độc lập. Parser v1 giữ nguyên.
- PaddleOCR dùng CPU, PP-OCRv5_mobile_det + latin_PP-OCRv5_mobile_rec (có tiếng Việt), tắt xoay/dewarp/text-line orientation, MKLDNN tắt, 2 threads; resize detection mặc định. Chọn tường minh cả detector/recognizer để tránh mặc định phiên bản khác. Đây là một cấu hình baseline, không phải kết luận về mọi model/cấu hình PaddleOCR. Chi tiết phiên bản/model và thời gian khởi tạo trong JSON.
- Có thăm dò detector server trước khi chạy đủ bộ: ảnh fda-3 hoàn thành khoảng 78 giây, nên chuyển sang detector mobile để phù hợp CPU. Giữ JSON thăm dò trong paddleocr-server-partial; không trộn điểm/thời gian vào bộ mobile. Một số lượt khởi tạo/inference bị dừng khi chuyển cấu hình, chưa có output để chấm; không báo chúng là inference hoàn thành.
- Cả hai dùng chung parser quy tắc dựa trên chữ/tọa độ: chọn cơ sở/cột, phân biệt %DV, kcal/kJ, macro tổng/phụ và bất đẳng thức. Không tra thương hiệu, không truyền đáp án vào inference/parser, không tính kcal từ 4/4/9. V1 đóng băng trước chấm đầu, có SHA-256, mã nguồn riêng và kết quả giữ nguyên.
- Sau khi thấy lỗi baseline, v2 sửa ghép dòng khác cỡ chữ, cơ sở xuống dòng và loại footnote chế độ ăn khỏi kcal sản phẩm. Đây là thay đổi phát triển từ quan sát bộ đang thử, không phải kết quả mù; v2 không chứng minh tổng quát hóa. Có 9 kiểm tra chính sách tổng hợp và SHA-256 v2. Báo cả điểm v1/v2, không gọi v2 là cùng cấu hình đóng băng ban đầu. Không dùng giá trị nhãn/ID cụ thể trong rule.
- Chấm đúng 6 trường: cơ sở, đơn vị, kcal, P/C/F; null khác 0, dung sai số <0.000001. Chấm thêm needsReview riêng. Báo thiếu cũng làm không khớp dữ liệu khi nhãn có số rõ; có cảnh báo không biến số sai thành đúng.
- Nếu mọi draft đều bị gắn needsReview thì số lỗi không cảnh báo bằng 0 không chứng minh bộ phát hiện lỗi tốt; xem cả số cảnh báo dư và khả năng điền đủ dữ liệu. Điểm trong bảng là OCR + parser baseline, không phải điểm OCR thuần hoặc mức trần của thư viện.
- Đáp án cũ do trợ lý đọc ảnh, chưa có người thứ hai xác minh độc lập. Ảnh lóa 1?0g giữ cơ sở null theo quy tắc thận trọng; chưa biết chữ số thật. Giữ nguyên đáp án cũ, không sửa theo kết quả OCR.
- “Số đúng xuất hiện trong OCR” chỉ là chẩn đoán khả năng đọc số: một số nằm ở cột sai hoặc xuất hiện trùng vẫn được tính. Không gọi đó là độ chính xác OCR, CER hoặc WER; chưa có bản chép toàn văn có tọa độ để chấm các chỉ số đó. Lỗi end-to-end có thể do OCR, ghép dòng/cột hoặc parser.
- Thời gian local không gồm cài package/tải model/khởi tạo; không so trực tiếp với độ trễ API Sol như cùng môi trường. Chưa đo trên trình duyệt/điện thoại, chưa tích hợp web/APK, chưa kiểm chứng offline trên thiết bị.

## Kết luận sử dụng

PaddleOCR đáng tiếp tục nghiên cứu ở phần đọc chữ: 119/124 giá trị số đáp án xuất hiện trong OCR, và 23/26 ảnh có đủ mọi số đáp án đã biết xuất hiện. Tuy nhiên, vị trí/cột chưa được chấm ở chỉ số này: cùng con số xuất hiện ở chỗ khác vẫn có thể được tính. Không diễn giải thành “OCR chính xác 96%”.

Luồng hoàn chỉnh PaddleOCR + parser mới đúng đủ 9/26 ảnh (v1: 5/26), so với Sol cũ 24/26. Hai cấu hình Tesseract + parser đều 0/26; đây là mức đúng đủ cơ sở/đơn vị/kcal/P/C/F của prototype, không phải Tesseract không đọc được chữ nào. Phần trích xuất hiện là hạn chế lớn, bên cạnh những lỗi OCR thật còn lại. Chưa đủ thay Sol hoặc tích hợp như tính năng đã đạt.

Ví dụ: ảnh holdout-8801073114814-en có đủ các số trong OCR nhưng parser chưa xử lý được bố cục ngang, nên bỏ thiếu toàn bộ trường. Ảnh holdout-8934563138165-vi có protein đáp án 8,3 nhưng parser lấy 5,8 ở vị trí khác; metadata “vi” không chứng minh nhãn thực sự tiếng Việt. Ảnh lóa holdout-8801073115378-en trả cơ sở 110 g và kcal 3, có gắn cần kiểm tra; lượng thật vẫn chưa xác minh, không coi OCR local tránh được lỗi ảnh lóa.

Đề xuất còn mở: nếu tiếp tục hướng miễn phí, ưu tiên sửa chọn cột/bố cục ngang/nhãn nhiều ngôn ngữ, rồi đánh giá bằng ảnh mới và kiểm tra đáp án độc lập trước khi chọn provider. Không tự thêm Sol làm fallback trả phí. Thời gian PaddleOCR trung vị khoảng 9,89 giây CPU ở cấu hình chưa tối ưu này không đại diện hiệu năng web/điện thoại hoặc mọi cấu hình PaddleOCR.

## Tái chạy

Môi trường riêng dưới `artifacts/local-ocr-2026-10-26/runtime-js` và `runtime-py`, không đổi dependencies app. Thứ tự: `python scripts/label-evaluation/prepare-local-ocr.py`; `node scripts/label-evaluation/run-local-tesseract.mjs`; `python scripts/label-evaluation/prepare-ocr-images.py` và `node scripts/label-evaluation/run-local-tesseract.mjs --enhanced` cho cấu hình thứ hai; `artifacts/local-ocr-2026-10-26/runtime-py/Scripts/python.exe scripts/label-evaluation/run-local-paddleocr.py`; `python scripts/label-evaluation/test-local-ocr-parser.py`; `python -X utf8 scripts/label-evaluation/report-local-ocr.py`. Giữ hash v1/v2 trong frozen-config.json; nếu chỉnh rule phải tạo phiên bản/vòng đánh giá mới. Không chạy script provider trả phí.

Nguồn: [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md), [PaddleOCR cài đặt](https://www.paddleocr.ai/latest/en/version3.x/installation.html), [PP-OCRv5 đa ngôn ngữ](https://www.paddleocr.ai/latest/en/version3.x/algorithm/PP-OCRv5/PP-OCRv5_multi_languages.html).

## Kết quả từng ảnh

| Ảnh | Tesseract AUTO | Tesseract xử lý ảnh + BLOCK | PaddleOCR | Sol cũ |
|---|---|---|---|---|
| fda-3 | Không khớp | Không khớp | Đúng | Đúng |
| fda-1 | Không khớp | Không khớp | Đúng | Đúng |
| fda-4 | Không khớp | Không khớp | Không khớp | Đúng |
| fda-2 | Không khớp | Không khớp | Đúng | Đúng |
| off-8934673501354-vi | Không khớp | Không khớp | Đúng | Đúng |
| off-8934673501354-en | Không khớp | Không khớp | Đúng | Đúng |
| off-8934673607827-en | Không khớp | Không khớp | Đúng | Đúng |
| off-4800194173223-en | Không khớp | Không khớp | Không khớp | Đúng |
| off-4800194179904-it | Không khớp | Không khớp | Đúng | Đúng |
| off-4891208040136-en | Không khớp | Không khớp | Không khớp | Đúng |
| off-4800194151320-en | Không khớp | Không khớp | Không khớp | Đúng |
| off-3017620422003-en | Không khớp | Không khớp | Không khớp | Không khớp |
| off-3017620422003-es | Không khớp | Không khớp | Không khớp | Đúng |
| off-5449000000996-az | Không khớp | Không khớp | Không khớp | Đúng |
| off-5449000000996-bg | Không khớp | Không khớp | Không khớp | Đúng |
| off-5000159484695-da | Không khớp | Không khớp | Không khớp | Đúng |
| off-5000159484695-de | Không khớp | Không khớp | Không khớp | Đúng |
| off-7622210449283-fr | Không khớp | Không khớp | Không khớp | Đúng |
| holdout-8935217400393-en | Không khớp | Không khớp | Đúng | Đúng |
| holdout-8801073114814-en | Không khớp | Không khớp | Không khớp | Đúng |
| holdout-3760311994029-en | Không khớp | Không khớp | Không khớp | Đúng |
| holdout-3250391232192-fr | Không khớp | Không khớp | Đúng | Đúng |
| holdout-0015000045203-en | Không khớp | Không khớp | Không khớp | Đúng |
| holdout-8934563138165-vi | Không khớp | Không khớp | Không khớp | Đúng |
| holdout-8801073115378-en | Không khớp | Không khớp | Không khớp | Không khớp |
| holdout-9555030107614-en | Không khớp | Không khớp | Không khớp | Đúng |
