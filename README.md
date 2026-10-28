# DietDiary

## Đọc nhãn dinh dưỡng bằng Luna

Mở **Thư viện → Thêm món → Chụp nhãn**: chụp/chọn/kéo thả/dán ảnh, bấm Đọc nhãn, sửa bản nháp rồi xác nhận lưu. Backend nutrition-label v1/migration đã triển khai; cần OPENAI_API_KEY trong Supabase Secrets. Hạn mức20/ngày,600/tháng toàn app. Xem [cấu hình và kiểm chứng](docs/nutrition-label-implementation.md), [câu hỏi/quyết định quan trọng](docs/decisions.md).

Mốc sau OCR: core236/236, auditAI238/251, tổng474/487; npm test vẫn exit1 do13 lỗi AI cũ. Đã kiểm tra component offline/CORS/gateway/quyền, chưa nghiệm thu camera/UI responsive hoặc Luna production thật.

Bản để cài thử OCR: Android [0.1.7 APK](artifacts/android/DietDiary-0.1.7.apk), Windows [0.1.1 Setup](artifacts/windows/DietDiary-0.1.1-Windows-x64-Setup.exe). Files artifacts không lên Git; người clone phải build. Backend cần OPENAI_API_KEY trong Secrets trước lượt dùng thật.

Bản mẫu giao diện nhật ký calories/macro cá nhân, tiếng Việt, dark mode, dùng trên trình duyệt điện thoại và laptop.

## Ứng dụng Windows cá nhân

Đã chọn Electron cho Windows 10/11 x64. Build bằng `npm.cmd run windows:exe`, bộ cài ở `artifacts/windows/DietDiary-0.1.0-Windows-x64-Setup.exe`. Không cần Vite; Google login/Supabase/AI vẫn cần mạng. Chưa có micro Windows hoặc tự cập nhật. Xem [cài đặt, build và kiểm chứng](docs/windows-personal.md).

Kiểm tra riêng: `npm.cmd run test:windows`; smoke sau build: `npm.cmd run test:windows:smoke`. Bộ thường hiện 207/207, AI audit 238/251, tổng 445/458, exit 1 do 13 lỗi AI đã biết. Số thấp hơn trong lịch sử bên dưới là mốc trước Windows.

## Nhận và chạy mã nguồn

Repo chứa source web, Android, migrations, Edge Function, kiểm thử và tài liệu; không chứa dữ liệu tài khoản, ảnh riêng, khóa API, log debug, APK, dependencies hoặc bộ Java/Android SDK trên máy phát triển. Sau khi clone, chạy `npm.cmd ci`, copy `.env.example` thành `.env.local`, điền cấu hình frontend rồi chạy `npm.cmd run dev`. Có thể mở `/?demo=1` để xem dữ liệu mẫu tách biệt.

Không chia sẻ `.env.local` hoặc khóa bí mật qua Git. Việc được đọc source không cấp quyền vào dữ liệu Supabase của người dùng; môi trường backend riêng cần làm theo [hướng dẫn cấu hình](docs/supabase-setup.md) và [Gemini](docs/gemini-setup.md). Lịch sử migration hiện chưa baseline đầy đủ: không tự chạy `db push` hoặc `db reset` trên project đang dùng.

Build Android trên máy khác cần Java 21 và Android SDK 36 theo [hướng dẫn Android](docs/android-personal.md). Keystore không nằm trong repo; giữ bản sao riêng của keystore cũ để ký bản cập nhật cài đè APK đã phát hành cá nhân.

Trạng thái kiểm thử 2026-10-19: bộ thường 198/198, audit AI 238/251; tổng 436/449 và 13 ca còn lỗi. `npm.cmd test` phải trả thất bại khi còn các ca này; xem [audit AI](docs/ai-edge-case-audit.md). Đây không phải tuyên bố mọi tính năng đã nghiệm thu trên thiết bị thật.

## Chạy local

Android APK cá nhân: xem [docs/android-personal.md](docs/android-personal.md). npm.cmd run android:apk dùng bộ Java/SDK portable trong artifacts để build APK chứa sẵn giao diện; không cần chạy Vite để mở app. Google callback cần được thêm trong Supabase. AI giữ nguyên các lỗi audit đã ghi.

Nhập giọng nói: APK 0.1.6 dùng SpeechRecognizer ngay trong DietDiary, ưu tiên Speech Recognition & Synthesis của Google (com.google.android.tts), rồi dịch vụ Google cũ nếu đang bật. Cho chọn dịch vụ khác, hiện mã lỗi/thời gian/stage, và có nút tải dữ liệu tiếng Việt khi dịch vụ báo chưa sẵn sàng (mã 13, Android API 34+); chỉ tải khi người dùng bấm, không tự nghe sau tải. 0.1.6 thêm binding while-in-use từ Activity tới Google Speech để xử lý audio bị Android silenced; chỉ tồn tại trong lượt nghe, không đổi quyền nền lâu dài. Bản debug lưu tối đa 32 sự kiện bước/mã lỗi/thời gian vào file riêng trong app để đọc qua USB; không ghi chữ, audio hoặc identity. Trạng thái tải nằm cạnh nút và lỗi có mã thiết lập riêng. Xin quyền Micro khi bấm lần đầu, có chữ tạm/Dừng/Hủy; Chủ dự án đã nhận chữ trên iQOO Neo 10 ngày 2026-10-19; log có kết quả và metadata phiên thu silenced=false. Chưa nghiệm thu toàn bộ Hủy/rời app/nhiều lượt hoặc tải model. Chữ cuối nối vào ô nhập để sửa, không tự gửi AI/lưu nhật ký. Web cần trình duyệt hỗ trợ và HTTPS/localhost; HTTP IP LAN dùng nhập chữ hoặc APK. Xem [docs/voice-input.md](docs/voice-input.md).

Môi trường đã kiểm tra: Node.js 22.21.0, npm 10.9.4. Dependency được khóa trong package-lock.json. React 19.3.0, Vite 8.3.4, TypeScript 6.0.3 (tương thích typescript-eslint đang dùng).

Trên PowerShell Windows:

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở URL Local do Vite in ra. Mặc định server chỉ bind 127.0.0.1. Không đồng nghĩa điện thoại có thể mở localhost của laptop; để thử điện thoại thật cần cấu hình mạng local hoặc hosting riêng ở bước tiếp theo.

## Lệnh kiểm tra

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:ai-audit
npm.cmd run build
npm.cmd run format
```

Build ra dist/. `npm.cmd run preview` mở bản build trên loopback. Test dùng Node built-in test runner với hỗ trợ strip TypeScript. npm.cmd test chạy bộ thường và audit AI, báo tổng và trả exit code 1 nếu một bộ không đạt. test:core và test:ai-audit chỉ chạy từng phần, không đại diện kết quả toàn bộ.

## Hiện đã làm

- Nhật ký theo ngày: thêm/sửa/xóa, lượng ăn g/ml/khẩu phần, tổng kcal/P/C/F và sửa ngày trước.
- Thư viện: tìm, lọc đơn vị, thêm thủ công, chỉnh số liệu, ẩn món mà giữ nhật ký cũ.
- Mục tiêu tự nhập, kcal 4/4/9 hoặc nhập riêng và báo chênh lệch, ngày hiệu lực. Tab Tính TDEE dùng Mifflin–St Jeor × hệ số vận động, cho chuyển kết quả calories sang form mục tiêu cùng macro gợi ý để chỉnh và xác nhận lưu.
- Luồng ví dụ ước tính trứng: chỉnh lượng trứng/dầu hoặc trực tiếp sửa macro, xác nhận mới lưu.
- Lưu trải nghiệm trên trình duyệt, kiểm tra dữ liệu đầu vào, hoàn tác thay đổi gần nhất trong phiên.
- Giao diện theo UI/UX Pro Max: nền đen #000000, thẻ xám trung tính, nhấn xanh dương dịu; chữ và vùng bấm lớn hơn trên điện thoại. Sidebar/header/hộp tài khoản dùng tên Google hoặc Gmail. Quy chuẩn tại design-system/dietdiary/MASTER.md; CSS cũ và mới dùng chung tokens trong src/ui.css.

## Giới hạn

Audit AI riêng tại [docs/ai-edge-case-audit.md](docs/ai-edge-case-audit.md): 251 ca code/mock/PGlite/replay, 238 đạt và 13 thất bại cần xử lý. Script test:ai-audit hiện trả exit code 1, được bao gồm trong npm.cmd test. Với 47 test giọng nói/thiết lập ngôn ngữ, bộ thường 198/198; tổng 436/449 đạt, 13 thất bại, exit code 1. Bộ 48 câu Gemini thật là kế hoạch thử, chưa được chạy mới trong audit.

Chuỗi nhiều lượt tại tests/ai-conversation.test.ts đã nối API client/handler, sửa form/chọn nguồn, repository/store và PostgreSQL cục bộ; 12 test mới đạt ở mốc trước Android/giọng nói (khi đó bộ thường 145/145). Gemini/Auth/transport trong chuỗi này là mô phỏng, không phải UI hoặc provider thật.

- Debug AI khi chạy Vite dev: tự ghi mỗi lượt Phân tích/Cập nhật (cả lỗi) vào artifacts/ai-debug.jsonl trên laptop. Điện thoại qua cùng Vite cũng ghi về đây; mỗi dòng là một JSON gồm input, AI trước resolver, kết quả cuối, kcal/macro, lỗi và thời gian từng bước. Không cần bật checkbox/sao chép log. Rotation 10 MiB giữ ai-debug.previous.jsonl; không có endpoint đọc file qua web, không ghi ở build/preview hoặc Supabase. Lỗi ghi file báo riêng, không làm mất draft. Xem docs/gemini-setup.md.
- Mô tả món ăn: mọi câu tự nhiên qua Gemini Free để hiểu/tạo/sửa draft; không còn hai tab AI/parser. Gợi ý món gần tên có ảnh, chọn nguồn/sửa form không gọi thêm Gemini. Xác nhận ghi các dòng thư viện đủ thông tin qua RPC hiện có; món mới vẫn chỉ preview. [Luồng đã nối](docs/natural-language-implementation.md).
- Thử câu nhiều món rồi sửa “gà còn 100g, bỏ Oishi”; chọn gợi ý nếu tên chưa rõ. Phần mềm dùng đúng macro/basis/version thư viện, tính lại bằng code; source không rõ hoặc g/ml không quy đổi không được ghi lén. Chọn/+ trực tiếp từ thư viện vẫn không gọi AI.
- Cập nhật 2026-10-15: một draft cho hiểu câu, tìm/chọn và xác nhận món thư viện. Build/lint và 133 test local đạt; phần model dùng mock, chưa QA trực quan/UI commit mới qua Google thật.

- Trang / nối Google Auth và repository Supabase. Migration allow_google_accounts đã áp dụng hosted, bỏ duyệt UUID; mọi Google account có dữ liệu riêng. 184 kiểm thử thường đạt; đã xác nhận thêm món/nhật ký hosted, chưa thử OAuth account thứ hai hoặc đầy đủ CRUD/hai thiết bị.
- Dữ liệu mẫu mặc định nằm trong src/data/sample.ts, có nhãn rõ. Mì/ham/sữa là fixture minh họa, không phải giá trị người dùng cung cấp hoặc sản phẩm cụ thể.
- Gemini preview đã trả bản nháp ở lượt thử thật; preset macro theo cân nặng đã triển khai. Bộ tính TDEE chạy cục bộ trong frontend, không gửi hồ sơ cơ thể lên AI hoặc lưu hồ sơ này vào database.
- localStorage là bộ nhớ prototype, không phải kiến trúc lưu trữ cuối. Xóa dữ liệu trình duyệt sẽ mất trải nghiệm đã lưu. Các origin localhost và 127.0.0.1 có bộ nhớ riêng.
- Ảnh đại diện thư viện đã nối Supabase Storage private: tạo/sửa món → chọn file/kéo thả/dán ảnh bằng Ctrl+V (⌘V trên Mac) trong form → xem trước → lưu; có Đổi ảnh/Gỡ ảnh. Input JPG/PNG/WebP ≤15 MB, chuyển JPEG ≤512 KB/cạnh tối đa 768 px ngay trên thiết bị. Món chưa có ảnh dùng icon. Xem [thiết kế ảnh](docs/food-images.md).
- Chưa có ảnh chụp riêng từng dòng nhật ký, chưa hỗ trợ offline sync, chưa triển khai hosting.

## Tổ chức code

- src/domain/: mô hình, tính khẩu phần/tổng, lịch sử mục tiêu, ngày địa phương và validation.
- src/data/: fixture, adapter localStorage cho demo và repository/store Supabase cho chế độ online.
- src/Root.tsx: Google auth, kiểm tra Google identity và tải dữ liệu trước khi mở nhật ký.
- src/components/: form món, modal ghi nhật ký, tạo món và mục tiêu.
- src/App.tsx: điều hướng, nhật ký/thư viện và thao tác state.
- src/ui.css: lớp thiết kế mới nạp sau src/styles.css; design-system/dietdiary/MASTER.md và design.md mô tả tokens/bố cục.
- tests/: kiểm thử các bất biến về số học, snapshot, ngày và mục tiêu.
- supabase/migrations/: schema, membership, quyền truy cập và trigger database; tests/database.test.ts chạy PostgreSQL WASM (PGlite) cục bộ với auth context mô phỏng.

## Chuẩn bị Supabase

Backend Supabase Free, mọi tài khoản Google được dùng app với dữ liệu riêng sau migration allow_google_accounts. Đọc [kiến trúc](docs/architecture.md) và làm theo [hướng dẫn tạo project/cấu hình](docs/supabase-setup.md).

Trang / dùng Supabase; /?demo=1 là demo local riêng, không tự đưa fixture hoặc localStorage lên tài khoản. Thiếu env hiển thị lỗi cấu hình, không âm thầm lưu online sang localStorage. Copy .env.example sang .env.local và điền Project URL + Publishable key; không điền Google secret, database password hoặc secret/service-role key vào frontend. Tài khoản Google mới có thư viện trống, không cần duyệt UUID.

Chế độ online bỏ reset/undo toàn state, thao tác thường ghi từng bản ghi; nhóm món thư viện dùng RPC transaction riêng, lưu version và snapshot server trả về. Tải lại dữ liệu bằng nút trên header để nhận thay đổi từ thiết bị khác; chưa realtime. Lỗi lưu giữ form/input, sửa đồng thời báo xung đột. Dùng UUID ổn định khi retry thêm.

Initial và allow_google_accounts đã được kiểm thử PostgreSQL WASM cho RLS, Google identity, quyền sở hữu, ràng buộc và snapshot. Project hiện tại đã áp dụng cả hai qua SQL. Với project mới, chạy initial trước rồi allow_google_accounts; tên initial legacy không đúng timestamp UTC nên không chạy db push/reset theo thứ tự file trước khi baseline history. Kiểm thử cục bộ không chứng minh OAuth account thứ hai hoặc đồng bộ thiết bị.

Migration 20261013205110_food_images.sql đã áp dụng hosted qua apply_migration, có history entry khớp file. Legacy initial/allow_google_accounts chưa baseline. Với project mới: initial → allow_google_accounts → food_images. Không chạy lại các SQL đã áp dụng trên project hiện tại. Có 133 test, gồm chính sách Storage trên PGlite và SDK mock; chưa kiểm chứng upload/download ảnh qua phiên Google thật hoặc QA trực quan.

Yêu cầu: [brief.md](brief.md). Quy tắc: [AGENTS.md](AGENTS.md). Thiết kế: [design.md](design.md). Dữ liệu: [docs/data-model.md](docs/data-model.md).

Kết quả kiểm chứng bản mẫu: [docs/prototype-validation.md](docs/prototype-validation.md).

## Thử model đọc nhãn dinh dưỡng

Đợt thử Luna 2026-10-27 đã hoàn tất 26 ảnh sau khi cập nhật key: 22/26 khớp dữ liệu, phí token suy khoảng 637 VND (chưa hóa đơn/thuế/phí), dưới trần đợt thử 5.000 VND; xem [kết quả và ngân sách](docs/nutrition-label-luna-2026-10-27.md). `python -X utf8 scripts/report-label-luna.py` chỉ xuất báo cáo từ response đã lưu, không gọi API. Runner yêu cầu `--budget-ledger artifacts/label-luna-2026-10-27/budget.json` cho Luna, dự trù trước request và giữ reservation khi thiếu usage; không xóa ledger để chạy lại. `node --test scripts/label-eval-budget.test.mjs` kiểm tra chính sách giới hạn/không retry/không cộng reasoning hai lần.

Thử OCR local ngày 2026-10-26 theo yêu cầu chủ dự án: [báo cáo Tesseract.js/PaddleOCR](docs/nutrition-label-local-ocr-2026-10-26.md). Đây là benchmark riêng trên 26 ảnh cũ, không gọi API trả phí, không đổi dependencies app hoặc tích hợp web. Môi trường, model, chữ/tọa độ OCR, draft, JSON/CSV và báo cáo HTML nằm trong `artifacts/local-ocr-2026-10-26` (ngoài Git). Parser quy tắc tách khỏi engine, giữ thiếu là null và không suy kcal 4/4/9. Chưa có bản chép toàn văn để chấm CER/WER; chẩn đoán số xuất hiện trong OCR không phải độ chính xác trích xuất. Lệnh tái chạy/cấu hình/giới hạn ở báo cáo.

Script đánh giá riêng, chưa nối UI và không tạo món thật. [Kết quả API và giới hạn](docs/nutrition-label-benchmark.md), [phương án/ngân sách](docs/nutrition-label-scan.md).

- `node scripts/collect-label-benchmark.mjs`: tải nhãn công khai và manifest/hash vào artifacts/label-benchmark (ngoài Git).
- `node scripts/run-label-benchmark.mjs --validate-only`: kiểm tra ảnh/hash, không gọi API.
- `node scripts/run-label-benchmark.mjs --provider gemini --limit 18`: thử Gemini 3.8 Flash; `--provider openai --limit 18 --detail high` hoặc `low`: thử GPT-4o mini, có phí API.
- `node scripts/summarize-label-benchmark.mjs`: tổng hợp response, số liệu, lỗi/quota, thời gian và token.

Vòng ưu tiên độ chính xác 2026-10-20: [kết quả Astra/Sol/Argon](docs/nutrition-label-candidates-2026-10-20.md). Bộ cũ và 8 nhãn mới được báo riêng; không dùng giá GPT-4o mini để tính phí model mới.

- `node scripts/collect-label-holdout.mjs`: tải nhãn mới thuộc mã sản phẩm khác bộ cũ vào artifacts/label-holdout-2026-10-20; phải đọc/chốt đáp án từ đúng ảnh trước khi gọi model, không tự dùng metadata làm đáp án.
- `node scripts/run-label-benchmark.mjs --provider openai --model gpt-6-astra --detail original --limit 18`: thử Astra trên bộ cũ; thay model bằng gpt-5.6-sol để so sánh. Mặc định reasoning=medium/max output=4096, có `--reasoning` và `--max-output` để khai cấu hình rõ ràng.
- Thêm `--manifest artifacts/label-holdout-2026-10-20/manifest.json --truth scripts/label-holdout-2026-10-20-ground-truth.json --limit 8` để dùng bộ nhãn mới; mỗi model nhận cùng ảnh/prompt/schema.
- `node scripts/report-label-candidates.mjs`: tổng hợp lượt ứng viên đã hoàn tất, không gọi API. Runner ghi hash manifest/đáp án, usage gồm cached/reasoning; không cộng reasoning hai lần vào output OpenAI. Cấu hình original có thể tốn hơn high do giữ độ phân giải ảnh; số liệu chấm có ca chưa xác minh được lượng do lóa, không đồng nghĩa mọi đáp án là số đo chắc chắn.

Key chỉ đặt trong environment hoặc .env.label-eval.local (Git ignore), tên GEMINI_API_KEY/OPENAI_API_KEY; không dùng VITE_ và không gửi key vào chat. Mỗi run dừng khi HTTP lỗi/quota, không retry tự động hoặc paid fallback. Đáp án đọc từ đúng ảnh trước khi gọi model, ở scripts/label-benchmark-ground-truth.json; chưa được người thứ hai kiểm tra độc lập.
