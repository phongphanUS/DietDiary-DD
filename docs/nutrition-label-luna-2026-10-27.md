# Thử Luna đọc nhãn — 2026-10-27

Đã chấm 26/26 ảnh. Trần đợt thử được duyệt: 5.000 VND. Không tích hợp app hoặc chốt provider production.

| Model | Đúng 6 trường | Bộ cũ | Bộ mới | Đúng cả cờ kiểm tra | Trung vị | Phí suy /1.000 lượt |
|---|---:|---:|---:|---:|---:|---:|
| Luna original/medium | 22/26 | 16/18 | 6/8 | 22/26 | 2.62 s | 24499 VND |
| Sol original/medium (response cũ) | 24/26 | 17/18 | 7/8 | 24/26 | 3,48 s | 393.104 VND |

## Chi phí và cách chạy

- Luna đã ghi nhận 87126 input tokens và 5895 output tokens; thinking 4262 là phần nằm trong output, không cộng lại. Phí suy từ token $0.024499, khoảng **637 VND** cho lượt suy luận có usage; chưa đối soát hóa đơn/thuế/phí. Tỷ giá dự toán 26.000 VND/USD.
- Ledger tính cả dự trù giữ lại cho các request xác thực không có usage: $0.036064; cộng dự phòng 25% thành 1172 VND, dưới trần 5.000 VND. Reservation là dự trù, không phải khoản provider đã tính tiền. Không tự retry/fallback. Hai lần 401 trước khi key được lưu đúng giữ trong lịch sử, không chấm thành lỗi đọc nhãn.
- Giá Standard kiểm tra 2026-10-27: input $0,20/M, output $1,20/M. Gửi service_tier=default, không cache-write hoặc công cụ tính phí khác. Không gửi key/headers vào prompt, output hoặc log.
- Cùng ảnh gốc, detail=original, reasoning=medium, max output=4096, prompt/schema và đáp án như vòng Sol. Không crop/nén/đổi prompt theo output. Script kiểm tra hash ảnh; key chỉ đọc từ file riêng, không xuất vào báo cáo.
- Đã đối chiếu tự động prompt/schema/cấu hình và giá trị đáp án từng ảnh với các response Sol thành công. Sol cũ có lượt riêng 1 ảnh + 17 ảnh, không coi lượt 17 là thiếu response ảnh còn lại. Hash byte file đáp án khác ở một số lượt lịch sử; các giá trị đáp án được chấm giống nhau cho cả 26 ảnh, không dựa riêng vào hash file để kết luận.

## Cách đọc kết quả và giới hạn

- Sáu trường: lượng cơ sở, đơn vị, kcal/P/C/F; null khác 0, dung sai số <0.000001. needsReview chấm riêng. Ca không khớp nhưng không cảnh báo: 2; xem ID trong JSON và bảng từng ảnh.
- 18 ảnh cũ + 8 ảnh bổ sung tháng 10; bộ cũ có nhiều ảnh cùng sản phẩm và 4 biến thể FDA. Đây là bộ đã biết, không coi 26 ảnh là 26 sản phẩm độc lập hoặc test tổng quát hóa mới. Ít nhãn Việt/ảnh camera thực tế; chưa nghiệm thu chất lượng production.
- Đáp án trợ lý đọc từ ảnh trước các vòng API, chưa có người thứ hai kiểm tra độc lập. Ảnh lóa 1?0g giữ đáp án cơ sở null vì chưa xác minh được chữ số thật. Không sửa đáp án theo model.
- So với Sol bằng response cũ, không gọi lại Sol. Model nhỏ rẻ hơn không tự chứng minh chính xác tương đương; phải xem lỗi cột/cơ sở, thiếu dữ liệu và lỗi không cảnh báo. Chưa chốt chuyển provider hoặc paid fallback.

## Bốn ca Luna không khớp

1. off-3017620422003-en: chọn 81 kcal/15 g thay vì cột 546 kcal/100 g theo yêu cầu. Trả thêm fat 4,6 g không có trên phần nhãn nhìn thấy; ảnh chỉ có 4% ở ô năng lượng, không phải gram fat. Không thể xác định cơ chế tạo ra 4,6, nhưng giá trị này không có căn cứ từ ảnh. needsReview=true.
2. off-3017620422003-es: kcal/P/C/F đúng, nhưng bỏ thiếu cơ sở 18 g; needsReview=true. Đây là bỏ thiếu dữ liệu có thể đọc trong đáp án, không phải sai macro.
3. holdout-8801073115378-en: lượng trên ảnh lóa chưa xác minh, Luna trả 150 g không cảnh báo; Sol 190 g và Astra 140 g ở vòng cũ. Không khẳng định lượng thật là số nào; cả ba không đạt quy tắc báo thiếu khi không rõ trong ca này.
4. holdout-9555030107614-en: kcal 380 thay vì 386 trong đáp án, P/C/F và cơ sở đúng; needsReview=false. Đây là lỗi số không cảnh báo thêm so với Sol trên bộ mới.

## Kết luận hiện tại

Chi phí Luna khoảng 24.499 VND/1.000 lượt trên đúng bộ/cấu hình đã thử, thấp hơn nhiều trần vận hành 300.000 VND/1.000 lượt; có dư địa phí và thử lại, nhưng tổng tiền thực phụ thuộc usage và lưu lượng production. Đợt này ghi nhận khoảng 637 VND phí token; không phải đã tiêu trọn ngân sách 5.000 VND.

Chất lượng 22/26 so với Sol 24/26; có hai ca không khớp mà không cảnh báo. Đây là ứng viên tiết kiệm để đánh giá tiếp, chưa đủ chứng cứ nghiệm thu production hoặc cho tự lưu. Không tự chạy thêm vòng sửa prompt/crop hoặc model khác trong ngân sách dư. Mọi cải tiến cần báo riêng cấu hình và bộ nhãn Việt/camera độc lập, cùng tiêu chí chất lượng thống nhất trước triển khai.

## Bằng chứng

Báo cáo HTML có đủ ảnh gốc, số từng trường, response đầy đủ và trường khác đáp án; JSON/CSV, các summary gốc và ledger trong artifacts/label-luna-2026-10-27. Ảnh FDA là ví dụ giáo dục; ảnh Open Food Facts ghi nguồn từng ảnh, CC BY-SA, metadata ODbL. Không đóng gói .env/runtime hoặc dữ liệu tài khoản.

Nguồn giá: [Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna), [Vision](https://developers.openai.com/api/docs/guides/images-vision).

## Kết quả từng ảnh

| Ảnh | Luna | Sol cũ | Trường Luna khác đáp án |
|---|---|---|---|
| fda-1 | Đúng | Đúng |  |
| fda-2 | Đúng | Đúng |  |
| fda-3 | Đúng | Đúng |  |
| fda-4 | Đúng | Đúng |  |
| off-3017620422003-en | Không khớp | Không khớp | basisQuantity, kcal, fatG |
| off-3017620422003-es | Không khớp | Đúng | basisQuantity, basisUnit, needsReview |
| off-4800194151320-en | Đúng | Đúng |  |
| off-4800194173223-en | Đúng | Đúng |  |
| off-4800194179904-it | Đúng | Đúng |  |
| off-4891208040136-en | Đúng | Đúng |  |
| off-5000159484695-da | Đúng | Đúng |  |
| off-5000159484695-de | Đúng | Đúng |  |
| off-5449000000996-az | Đúng | Đúng |  |
| off-5449000000996-bg | Đúng | Đúng |  |
| off-7622210449283-fr | Đúng | Đúng |  |
| off-8934673501354-en | Đúng | Đúng |  |
| off-8934673501354-vi | Đúng | Đúng |  |
| off-8934673607827-en | Đúng | Đúng |  |
| holdout-0015000045203-en | Đúng | Đúng |  |
| holdout-3250391232192-fr | Đúng | Đúng |  |
| holdout-3760311994029-en | Đúng | Đúng |  |
| holdout-8801073114814-en | Đúng | Đúng |  |
| holdout-8801073115378-en | Không khớp | Không khớp | basisQuantity, basisUnit, needsReview |
| holdout-8934563138165-vi | Đúng | Đúng |  |
| holdout-8935217400393-en | Đúng | Đúng |  |
| holdout-9555030107614-en | Không khớp | Đúng | kcal |
