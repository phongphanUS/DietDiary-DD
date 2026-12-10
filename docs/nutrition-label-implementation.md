# Triển khai đọc nhãn bằng Luna

Cập nhật: 2026-11-12.

## Phạm vi

Tab **Chụp nhãn** trong Thêm món. Chụp/chọn/kéo thả/dán ảnh → bấm Đọc nhãn → draft để sửa/xác nhận → lưu thư viện bằng FoodEditor. Không tự ghi nhật ký hoặc tạo Food khi quét xong. Ảnh nhãn không lưu trong Storage/database/log hoặc tự làm ảnh đại diện.

Model khóa `gpt-5.6-luna`, original/medium, tối đa 4096 output tokens như lượt thử. Schema/prompt bổ sung kJ, servingLabel và giữ đơn vị rõ khi lượng chưa rõ; điểm cũ 22/26 không phải nghiệm thu prompt/schema mới. Gemini/food-draft không thay.

## Luồng và dữ liệu

```text
Ảnh + request UUID + JWT → nutrition-label Edge Function
  → Auth user + can_use_dietdiary → kiểm tra ảnh/dự toán
  → service-only RPC giữ chỗ hạn mức trong PostgreSQL
  → OpenAI Chat Completions / Luna (store=false)
  → validate JSON → draft sửa/xác nhận → repository lưu Food
```

- JPG/PNG/WebP tĩnh ≤8 MB; không dùng bộ nén avatar 768px/512KB, giữ nguyên file/pixel. Ảnh vượt giới hạn thì yêu cầu cắt riêng vùng nhãn, không tự hạ chất lượng. Backend kiểm tra header/kích thước thật; không tải URL ngoài.
- Camera dùng input image/* + capture=environment, phù hợp nhánh camera của Capacitor. Sau chọn vẫn chỉ chấp nhận JPG/PNG/WebP. Dùng camera hệ thống, không thêm plugin/quyền camera nền; desktop có thể chỉ mở file picker.
- Giữ null thành ô trống, số 0 thật vẫn 0; không mặc định thiếu cơ sở thành 100 g. Thiếu kcal OCR phải bổ sung, không tự thay bằng 4/4/9. Chỉ kJ thì đổi kcal=kJ/4.184 bằng code, không làm tròn trung gian; hiển thị kJ và phép đổi trong bước review, không tự thêm mô tả.
- Chống bấm lặp, có Ngừng chờ; giữ ảnh/draft khi lỗi và bỏ response cũ khi hủy/đổi ảnh/rời form. Ngừng chờ không bảo đảm hủy provider đã nhận.
- Không gửi hồ sơ cơ thể, identity, toàn bộ nhật ký/thư viện hoặc ảnh đại diện sang OpenAI. store=false không tương đương Zero Data Retention; chính sách giữ dữ liệu API của nhà cung cấp vẫn áp dụng.
- Theo yêu cầu 2026-11-12, review để trống mô tả; giữ ghi chú do người dùng nhập. Mã nguồn xóa đúng đoạn OCR tự sinh khi mở/lưu form và khi hiển thị thư viện/nhật ký cũ; không sửa snapshot lịch sử trong database. Sau xác nhận vẫn lưu source_kind=manual để client cũ đọc được; badge dùng “Đã lưu”, không khẳng định người dùng đã tự nhập số liệu. Chưa bổ sung trường provenance riêng. Khi sửa mọi món đã lưu, kcal bắt buộc nhập cụ thể để tránh mất kcal nguồn sau khi xóa marker OCR; món nhập tay mới vẫn có thể tính kcal từ macro.
- Đã xác minh owner và xóa đúng đoạn tự sinh của 24 Food thuộc tài khoản chủ dự án; query có user_id, kiểm tra lại còn 0. Không sửa macro/snapshot/tài khoản khác; giữ version/conflict trigger. Client cũ vẫn có thể tự chèn đoạn này đến khi cài bản mới.

## Hạn mức đã chọn

**20 lượt/ngày, 600 lượt/tháng toàn app**, giờ Asia/Ho_Chi_Minh. Tính lượt đã giữ chỗ dù lỗi, không tự retry/fallback/refund lượt. Validation/auth/config lỗi trước giữ chỗ không gọi provider và không tiêu lượt.

- Migration additive 20261027023145_nutrition_label_ocr đã hosted, không replay initial/db push/reset. Private policy/requests bật RLS, deny client direct access là chủ đích.
- Public RPC SECURITY INVOKER chỉ service_role; hàm private SECURITY DEFINER khóa search_path, kiểm tra Google identity từ auth.identities. Edge lấy user_id từ Auth server, không body/metadata. Advisory transaction lock bảo vệ giữ chỗ/đếm, UUID chống gửi trùng.
- Ledger chỉ user_id/request_id/thời gian/trạng thái/usage/chi phí ước tính; không ảnh/base64/nội dung/response/token. Xóa tài khoản bỏ user_id nhưng giữ số lượt; chưa tự dọn metadata lịch sử.
- Dự toán input theo patch 32px × 32px ×1.2 + text/schema/overhead; gate tối đa **300 VND/yêu cầu**, không phải mức phí cố định.
- Giá tham chiếu input/output $0.20/$1.20 mỗi triệu token, 26.000 VND/USD +25% dự phòng phí/tỷ giá. Usage tính reasoning trong output, không cộng lại. Đây là dự toán, không hóa đơn.
- Khi có usage, ledger ghi chi phí ước tính từ token thực tế; nếu timeout/thiếu usage thì giữ dự phòng và token=null. Không báo phần dự phòng là tiền đã bị nhà cung cấp trừ. Usage vượt dự toán sẽ tạm dừng policy để kiểm tra.
- 600 lượt giống benchmark ≈15.000 VND tiền token, chưa thuế/phí. Nếu tất cả chạm trần thì giới hạn lý thuyết 180.000 VND/tháng; chưa có cap tổng tiền thấp hơn ngoài giới hạn lượt. Không dùng dư ngân sách benchmark cũ.

## Lượt thử hosted thật ngày 2026-10-27

Ba lượt success có tổng phí token suy $0.0077694, khoảng 202 VND theo tỷ giá dự toán26.000; khoảng66–68 VND/lượt chưa thuế/phí. Ledger ghi252,51 VND sau dự phòng25% (~83–85/lượt), không phải hóa đơn đã đối soát. Token đầu vào11.499/lượt cao hơn bộ benchmark, nên không dùng mốc25 đồng như giá cố định. Các phần giữ chỗ258,03/lượt được thay bằng ước tính theo usage sau thành công, không trừ cố định300. Không lưu ảnh/nội dung draft nên ledger chỉ chứng minh xử lý backend và usage, không đo độ đúng từng số.

## Cấu hình và trạng thái

Function **nutrition-label v2 ACTIVE** sau cập nhật Secrets, verify_jwt=true; metadata bundle hash giữ nguyên so với bản v1 đã deploy. Dùng CORS hiện có, gồm https://localhost cho Android/Windows. Backend dùng key Supabase môi trường server có sẵn để auth/RPC; không key server ở frontend.

Chủ dự án đã xác nhận đặt **OPENAI_API_KEY** tại Supabase → Edge Functions → Secrets ngày 2026-10-27; sau đó ledger ghi nhận 3 lượt success qua backend thật, xác nhận provider đã chấp nhận key và trả draft hợp lệ. Key local benchmark không tự chuyển lên hosted. Tool kết nối không có thao tác set Secret; chủ dự án đã tự cấu hình, không lấy credential trình duyệt để thay. Hướng dẫn: mở [Secrets](https://supabase.com/dashboard/project/ufaiztpvgmzyhvqjiyto/functions/secrets) → thêm tên OPENAI_API_KEY, giá trị key đã thử → Save. Không gửi key trong chat hoặc đặt prefix VITE_.

## Kiểm chứng

- 29 ca OCR mới đạt: validator/null/0/kJ, ảnh/chi phí, auth/quota/idempotency/lỗi, mock provider và render component offline. PGlite mô phỏng auth/roles; không thay hosted concurrency/camera/OAuth/model thật.
- Core **236/236**; audit AI **238/251**; tổng **474/487**, exit 1 do 13 lỗi AI cũ.
- Hosted đã xác nhận policy 20/ngày,600/tháng và ledger 0 lượt ở mốc kiểm tra; anon/authenticated không EXECUTE RPC, service_role có. OPTIONS thật 204 + CORS https://localhost; POST không JWT 401 gateway, không phải model chạy.
- Chủ dự án đã chủ động thử app ngày 2026-10-27: ledger có 3/3 lượt success, 4,903–7,113 giây từ giữ chỗ đến finish; 11.499 input tokens/lượt, tổng 725 output tokens. Xác nhận key/provider/validator/accounting đã chạy thật. Đây không phải đợt benchmark mới do agent tự gọi. Chưa đối chiếu nội dung draft với ảnh, xác nhận UI/camera cụ thể hoặc lưu Food. Browser vẫn bị saved permission chặn localhost, không báo QA trực quan hoặc dùng surface khác để bypass.
- Mã nguồn mới cần build/cài APK/Windows mới; bản cài cũ không có tab OCR. Mọi đợt benchmark API trả phí mới vẫn cần dự toán/tổng ngân sách riêng.

Bản cài đã build: Android0.1.7/versionCode8 (v2 signature), Windows0.1.1 NSIS x64 (chưa ký chứng thư nhà phát hành). Windows package verify có19 paths,0 file ngoài allowlist, khớp source; APK vẫn dùng cùng debug signer. Chưa cài đè lên máy/điện thoại trong lượt này.

Nguồn: [Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna), [vision](https://developers.openai.com/api/docs/guides/images-vision), [API data controls](https://developers.openai.com/api/docs/guides/your-data), [Supabase Auth](https://supabase.com/docs/guides/functions/auth-legacy-jwt).
