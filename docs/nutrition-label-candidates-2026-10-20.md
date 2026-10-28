# Thử ứng viên đọc nhãn — 2026-10-20

Đường dẫn script cập nhật ngày 2026-10-28 sau khi gom vào `scripts/label-evaluation/`; giữ nguyên kết quả của đợt thử.

Ngày cập nhật: 2026-10-20. Đã chạy API thật bằng key người dùng cập nhật; không thay model của cuộc chat để giả lập kết quả. Các kết quả cũ 401 vẫn là lịch sử trước đổi key, không phải trạng thái hiện tại.

## Kết quả

| Model | Bộ cũ: khớp dữ liệu cốt lõi | Bộ mới: khớp dữ liệu cốt lõi | Lệch/không rõ nhưng không cảnh báo | Trung vị request | Phí suy /1.000 lượt |
| --- | --- | --- | --- | --- | --- |
| gpt-6-astra | 18/18 | 7/8 | 1 | 4.01 s | 957.960 VND |
| gpt-5.6-sol | 17/18 | 7/8 | 1 | 3.48 s | 393.104 VND |
| gemini-4-argon | 0/0 | 0/0 | 0 | — s | Chưa đo |

0/0 nghĩa là chưa có response để chấm, không phải độ chính xác bằng 0. Argon chỉ có metadata 200; inference trả 429 và đã dừng. Không bật billing hay tự chuyển provider. Tổng chi phí OpenAI suy từ token thật khoảng **35.128 VND** cho 52 lượt; chưa kiểm tra hóa đơn/thuế/phí thanh toán.

## Cách đọc số liệu

- Dữ liệu cốt lõi: lượng, đơn vị cơ sở và kcal/P/C/F. Chấm needsReview riêng; không chỉ kiểm tra JSON hợp lệ. Sai số số học <0.000001, null khác 0.
- Bộ cũ: 18 ảnh thuộc 11 nhóm, gồm 4 biến thể cùng nhãn FDA và nhiều ảnh cùng sản phẩm; không coi là 18 sản phẩm độc lập. Bộ mới: 8 ảnh của 8 mã sản phẩm khác bộ cũ, ảnh bao bì do Open Food Facts contributors tải lên, không phải ảnh camera người dùng vừa chụp.
- Đáp án bộ mới được trợ lý đọc từ ảnh trước khi gửi model; không dùng database nutriments/model output làm đáp án. Chưa có người thứ hai kiểm tra độc lập. Metadata ngôn ngữ vi/en của nguồn có thể sai; bộ mới chỉ có một nhãn Việt/Anh rõ ràng, còn lại chủ yếu Anh/Pháp/Malay. Chưa đủ nghiệm thu nhãn Việt ngoài thực tế.
- Cả Astra/Sol dùng cùng prompt/schema, detail=original, reasoning_effort=medium, max_completion_tokens=4096; giữ ảnh gốc không nén thêm. Prompt không được sửa sau khi nhìn output. Bộ mới không dùng để chỉnh prompt; chỉ quan sát một lượt mỗi model/ảnh.
- Giá niêm yết Standard kiểm tra 2026-10-20: Astra input $10/M, cached $1/M, output $50/M; Sol $4/$0.4/$20. Token thinking của OpenAI đã nằm trong output, không cộng hai lần. Quy đổi tạm 26.000 VND/USD, không phải tỷ giá xác minh hoặc hóa đơn. Chi phí trong bảng chỉ của bộ/độ phân giải này; thêm retry/đối chiếu làm tăng phí.
- Không so giá một model original trực tiếp với model cũ high như thể cùng ngân sách ảnh: provider có thể resize/tokenize khác nhau. Kết quả mini vòng trước ở [báo cáo cũ](nutrition-label-benchmark.md).

## Những trường hợp quyết định

1. Nhãn Nutella trong bộ cũ: Sol trả 81 kcal/15 g, là số thật trên ảnh, nhưng prompt yêu cầu cột 100 g đang thấy (546 kcal). Đây là lỗi tuân thủ chọn cột/cơ sở chuẩn, không phải bịa 81 kcal. Macro thiếu vẫn null và needsReview=true; không tính là lỗi nguy hiểm không cảnh báo. Astra chọn đúng cột yêu cầu.
2. Nhãn mới bị lóa ở chữ 1?0 g: người chấm không xác minh được chữ số giữa nên đáp án thận trọng là basis=null, needsReview=true. Astra trả 140 g, Sol trả 190 g; cả hai needsReview=false. Chưa có ảnh rõ để kết luận lượng thật là bao nhiêu. Đây là ca bất đồng/không đạt yêu cầu báo thiếu, không phải bằng chứng chắc chắn cả hai đều sai con số. Không sửa đáp án cho xanh sau khi thấy output.
3. Nhãn protein <1 g: cả hai giữ protein=null, needsReview=true và ghi bất đẳng thức trong issues; không biến thành 0 hoặc 1 g. Bảy ảnh mới còn lại đều khớp số liệu rõ theo đáp án.

## Lựa chọn đề xuất

Trần mới đã chốt ngày 2026-10-20 là 300.000 VND/1.000 lần quét (300 VND/lần), gồm lỗi/thử lại/đối chiếu và thuế/phí. Astra (~958.000 VND) và Sol (~393.000 VND) ở cấu hình đã thử đều vượt trần, nên rút đề xuất dùng làm model chính hoặc gọi cả hai thường xuyên. Mini high (~114.000 VND/1.000 lượt ở vòng cũ) nằm trong trần theo token đã đo nhưng còn lỗi; Gemini Free còn vướng quota. Chưa đủ bằng chứng chọn provider. Không gọi thêm API trả phí trước khi nêu dự toán và được chủ dự án xác nhận tổng ngân sách đợt thử.

Với ưu tiên chính xác, đề xuất thử cơ chế đối chiếu độc lập: nếu số/cơ sở khác nhau thì yêu cầu chụp rõ vùng nhãn hoặc người dùng sửa trước xác nhận; không lấy trung bình hoặc mặc định chọn kết quả model đắt hơn. Trong ca lóa này, đối chiếu phát hiện được 140/190 g, nhưng hai model vẫn có thể cùng sai nên đây không phải bảo đảm tuyệt đối. Mô hình hai lượt Astra/Sol vượt trần hiện hành, nên đoạn này chỉ ghi nhận bài học từ kết quả cũ, không còn là đề xuất triển khai trong ngân sách.

Chưa chọn provider chính thức, chưa sửa backend/UI, chưa tạo Food hay gửi dữ liệu tài khoản. Cần thêm nhãn Việt chụp thực tế và kiểm tra đáp án độc lập trước nghiệm thu.

## Dữ liệu tái kiểm tra

- Mẫu mới: artifacts/label-holdout-2026-10-20/manifest.json, URL nguồn/ảnh, SHA-256; ảnh CC BY-SA, metadata ODbL (Open Food Facts contributors).
- Đáp án mới: scripts/label-evaluation/label-holdout-2026-10-20-ground-truth.json. Nhãn cũ: scripts/label-evaluation/label-benchmark-ground-truth.json.
- Response/schema/prompt/usage/model thực trả: artifacts/label-benchmark/runs; tổng hợp máy đọc được: artifacts/label-benchmark/candidates-2026-10-20.json.
- node scripts/label-evaluation/probe-label-models.mjs: kiểm tra metadata, chỉ log mã trạng thái/lỗi whitelist; không key/headers/raw error.
- node scripts/label-evaluation/run-label-benchmark.mjs --provider openai --model gpt-6-astra --detail original --limit 18: bộ cũ; dùng gpt-5.6-sol để so.
- Thêm --manifest artifacts/label-holdout-2026-10-20/manifest.json --truth scripts/label-evaluation/label-holdout-2026-10-20-ground-truth.json --limit 8 để chạy bộ mới.
- node scripts/label-evaluation/report-label-candidates.mjs: tổng hợp lượt đã hoàn thành, không gọi API. Không dùng script báo cáo mini cũ để tính phí Astra/Sol.

## Nguồn chính thức

- [GPT-6 Astra: tính năng/giá](https://developers.openai.com/api/docs/models/gpt-6-astra).
- [GPT-5.6 Sol: tính năng/giá](https://developers.openai.com/api/docs/models/gpt-5.6-sol).
- [OpenAI vision và detail](https://developers.openai.com/api/docs/guides/images-vision).
- [Gemini 4 Argon](https://ai.google.dev/gemini-api/docs/generate-content/latest-model).
