# DietDiary

Bản mẫu giao diện nhật ký calories/macro cá nhân, tiếng Việt, dark mode, dùng trên trình duyệt điện thoại và laptop.

## Nhận và chạy mã nguồn

Repo chứa source web, Android, migrations, Edge Function, kiểm thử và tài liệu; không chứa dữ liệu tài khoản, ảnh riêng, khóa API, log debug, APK, dependencies hoặc bộ Java/Android SDK trên máy phát triển. Sau khi clone, chạy `npm.cmd ci`, copy `.env.example` thành `.env.local`, điền cấu hình frontend rồi chạy `npm.cmd run dev`. Có thể mở `/?demo=1` để xem dữ liệu mẫu tách biệt.

Không chia sẻ `.env.local` hoặc khóa bí mật qua Git. Việc được đọc source không cấp quyền vào dữ liệu Supabase của người dùng; môi trường backend riêng cần làm theo [hướng dẫn cấu hình](docs/supabase-setup.md) và [Gemini](docs/gemini-setup.md). Lịch sử migration hiện chưa baseline đầy đủ: không tự chạy `db push` hoặc `db reset` trên project đang dùng.

Build Android trên máy khác cần Java 21 và Android SDK 36 theo [hướng dẫn Android](docs/android-personal.md). Keystore không nằm trong repo; giữ bản sao riêng của keystore cũ để ký bản cập nhật cài đè APK đã phát hành cá nhân.

Trạng thái kiểm thử gần nhất được ghi nhận: bộ thường 184/184, audit AI 238/251; tổng 422/435 và 13 ca còn lỗi. `npm.cmd test` phải trả thất bại khi còn các ca này; xem [audit AI](docs/ai-edge-case-audit.md). Đây không phải tuyên bố mọi tính năng đã nghiệm thu trên thiết bị thật.

## Chạy local

Android APK cá nhân: xem [docs/android-personal.md](docs/android-personal.md). npm.cmd run android:apk dùng bộ Java/SDK portable trong artifacts để build APK chứa sẵn giao diện; không cần chạy Vite để mở app. Google callback cần được thêm trong Supabase. AI giữ nguyên các lỗi audit đã ghi.

Nhập giọng nói: từ APK 0.1.2, nút micro dùng SpeechRecognizer ngay trong DietDiary, xin quyền Micro khi bấm lần đầu, có chữ tạm/Dừng/Hủy. Thay hộp thoại ngoài của 0.1.1 sau báo lỗi trên iQOO Neo 10; chưa nghiệm thu trên máy thật. Chữ cuối nối vào ô nhập để sửa, không tự gửi AI/lưu nhật ký. Web cần trình duyệt hỗ trợ và HTTPS/localhost; HTTP IP LAN dùng nhập chữ hoặc APK. Xem [docs/voice-input.md](docs/voice-input.md).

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

Audit AI riêng tại [docs/ai-edge-case-audit.md](docs/ai-edge-case-audit.md): 251 ca code/mock/PGlite/replay, 238 đạt và 13 thất bại cần xử lý. Script test:ai-audit hiện trả exit code 1, được bao gồm trong npm.cmd test. Với 33 test giọng nói, bộ thường 184/184; tổng 422/435 đạt, 13 thất bại, exit code 1. Bộ 48 câu Gemini thật là kế hoạch thử, chưa được chạy mới trong audit.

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

Script đánh giá riêng, chưa nối UI và không tạo món thật. [Kết quả API và giới hạn](docs/nutrition-label-benchmark.md), [phương án/ngân sách](docs/nutrition-label-scan.md).

- `node scripts/collect-label-benchmark.mjs`: tải nhãn công khai và manifest/hash vào artifacts/label-benchmark (ngoài Git).
- `node scripts/run-label-benchmark.mjs --validate-only`: kiểm tra ảnh/hash, không gọi API.
- `node scripts/run-label-benchmark.mjs --provider gemini --limit 18`: thử Gemini 3.8 Flash; `--provider openai --limit 18 --detail high` hoặc `low`: thử GPT-4o mini, có phí API.
- `node scripts/summarize-label-benchmark.mjs`: tổng hợp response, số liệu, lỗi/quota, thời gian và token.

Key chỉ đặt trong environment hoặc .env.label-eval.local (Git ignore), tên GEMINI_API_KEY/OPENAI_API_KEY; không dùng VITE_ và không gửi key vào chat. Mỗi run dừng khi HTTP lỗi/quota, không retry tự động hoặc paid fallback. Đáp án đọc từ đúng ảnh trước khi gọi model, ở scripts/label-benchmark-ground-truth.json; chưa được người thứ hai kiểm tra độc lập.
