# Hướng dẫn làm việc trong DietDiary

Ngày 2026-12-07, kho Tra cứu trên Supabase chính và QA có 1.005 bản ghi USDA đã xuất bản. Bộ lọc chặn chênh lệch lớn giữa kcal nguồn và macro, giữ kcal gốc cho dòng đạt. Tra cứu ưu tiên đúng tên và biến thể, hiện tổng số, phân trang tối đa 24 món và cho lùi, tiến hoặc chọn số trang. Gợi ý sửa lỗi gõ phải ghi rõ gần đúng và chỉ xuất hiện khi tìm theo từ khóa chưa có kết quả. Xem [dữ liệu và cách tra cứu](docs/nutrition-catalog.md).

Tra cứu riêng đã bật trên Supabase chính cho tài khoản chủ dự án theo Google identity. Kiểm tra ID chủ sở hữu ở máy chủ cho cả tra cứu và hai luồng lưu. Lô của Viện Dinh dưỡng đang chờ xác nhận phạm vi tái sử dụng trước khi nhập.

Cập nhật 2026-12-08. Ghi trực tiếp và Tra cứu đã nghiệm thu trên Supabase QA và có trên Supabase chính. Đã cài đè Windows 0.1.10 và Android 0.1.11/versionCode12. Kiểm tra quyền kho riêng bằng phiên Google trên giao diện cài đặt còn chờ. Xem [bàn giao](openspec/changes/DIETDIARY-APPLY-HANDOFF.md) và [Windows cá nhân](docs/windows-personal.md).

Mốc 2026-12-01: giao diện đã chỉnh theo [design.md](design.md). Bản 0.1.3 có gói portable và lỗi NSIS đã ghi trong [Windows cá nhân](docs/windows-personal.md). Windows 0.1.4 và 0.1.5 đều chạy trực tiếp bộ cài trên máy.

Cập nhật yêu cầu 2026-11-12: bỏ mô tả OCR tự sinh ở lượt quét mới và dọn đúng đoạn đó trong món cũ của tài khoản chủ dự án; không dùng mô tả để lưu provenance nữa. Source enum giữ tương thích client cũ; snapshot lịch sử giữ nguyên. Food.servings JSONB đã triển khai/hosted cùng snapshot và guard đổi đơn vị; xóa mô tả OCR 24 món đúng owner đã xong. Chủ dự án đã yêu cầu triển khai updater: mã nguồn tải/cài APK và NSIS có chữ ký RSA riêng đã có, chưa phát hành; public bucket bị auto-review từ chối, cần đồng ý riêng, không coi đã tạo. Chủ dự án đã build thành công ngoài sandbox: Windows 0.1.2 NSIS và Android 0.1.8/versionCode9; đã đối chiếu hash APK, verify package Windows và chữ ký/hash gói phát hành. Chưa publish hoặc nghiệm thu cài đè/updater thật. Chi tiết trạng thái: docs/updates-and-servings.md; nội dung này thay yêu cầu provenance trong mô tả ở mốc OCR 2026-10-27 bên dưới.

Cập nhật: 2026-10-28.

## Đọc và thứ tự ưu tiên

- Đọc brief.md trước khi thay đổi sản phẩm; đọc docs/data-model.md và docs/nutrition.md khi làm phần liên quan.
- Chỉ dẫn trực tiếp mới nhất của chủ dự án được ưu tiên. Cập nhật tài liệu khi họ thay đổi yêu cầu.
- Phân biệt yêu cầu đã xác nhận, đề xuất kỹ thuật và quyết định còn mở. Không biến đề xuất thành yêu cầu đã được chốt.
- Giao tiếp và nội dung sản phẩm bằng tiếng Việt; tên biến và code có thể dùng tiếng Anh. Theo yêu cầu 2026-10-28, README, trang hướng dẫn chính của repository và commit message trên GitHub dùng tiếng Anh; tài liệu sản phẩm/làm việc chi tiết giữ tiếng Việt để trao đổi với chủ dự án.

## Cập nhật tài liệu theo quá trình phát triển

- Chủ dự án cho phép chủ động sửa brief.md, AGENTS.md và tài liệu liên quan khi cần hoặc khi họ bổ sung ý tưởng. Không cần xin phép lại cho việc cập nhật tài liệu trong phạm vi này.
- Khi có yêu cầu mới hoặc thay đổi rõ ràng, cập nhật mục tương ứng, tiêu chí nghiệm thu và tài liệu bị ảnh hưởng; sửa nội dung cũ để tránh mâu thuẫn, không chỉ nối thêm ghi chú.
- Nếu người dùng đang nêu ý tưởng để cân nhắc, ghi là ý tưởng/đề xuất hoặc quyết định còn mở; không tự coi là tính năng bắt buộc hay được phép triển khai ngay.
- Có thể bổ sung quy tắc từ bài học thực tế nếu phù hợp yêu cầu hiện hành. Không dùng việc sửa rules để tự mở rộng quyền, bỏ qua ràng buộc miễn phí hoặc đổi quyết định đã chốt.
- Chỉ hỏi khi điểm mơ hồ ảnh hưởng đáng kể đến sản phẩm hoặc công việc phụ thuộc vào câu trả lời. Tiếp tục phần độc lập trong lúc chờ.
- Quyền chủ động 2026-10-27: khi chưa trả lời vì bận, chủ dự án cho tiếp tục theo đề xuất trong phạm vi đã giao; ghi câu hỏi/quyết định quan trọng vào docs/decisions.md, phân biệt trả lời trực tiếp với mặc định theo ủy quyền. Không coi cấu hình ngoài hệ thống đã xong chỉ vì không có phản hồi.
- Thông báo ngắn cho người dùng các tài liệu và thay đổi đáng chú ý. Giữ tài liệu gọn, phản ánh trạng thái hiện tại; ghi ngày cập nhật khi nội dung thay đổi.

## Cùng xây app và học qua từng việc

Cập nhật 2026-12-09.

- Chủ dự án muốn vừa xây DietDiary phù hợp nhu cầu, vừa học cách thiết kế, triển khai, kiểm chứng và vận hành app qua công việc thực tế.
- Mỗi lượt làm việc, giải thích ít nhất một điều gắn với việc đang làm, kể cả khi chỉ sửa giao diện, sửa lỗi hoặc cập nhật tài liệu. Chọn điều hữu ích nhất trong tình huống đó, chẳng hạn cách một phần hoạt động, lý do chọn cách làm hoặc cách kiểm chứng. Dùng ví dụ từ DietDiary và giải thích thuật ngữ mới bằng tiếng Việt dễ hiểu. Một hoặc hai câu thường đủ cho việc nhỏ.
- Trước quyết định kiến trúc quan trọng (backend, database, đăng nhập/phân quyền, đồng bộ, tích hợp AI, hosting), nêu vấn đề thực tế của app, giải thích các lựa chọn và đánh đổi, rồi hỏi câu hỏi thiết yếu để cùng quyết định. Không tự chốt hoặc triển khai phần phụ thuộc khi chưa thảo luận.
- Khi cần ý kiến, tập trung vào một nhóm quyết định mỗi lượt. Hỏi về nhu cầu và ưu tiên thực tế của chủ dự án, kèm đề xuất có lý do.
- Lồng phần giải thích vào trao đổi hoặc bàn giao và tiếp tục công việc trong phạm vi đã giao. Chỉ tổ chức bài học riêng, xây lộ trình học hoặc giao bài tập khi chủ dự án yêu cầu.
- Ghi quyết định và lý do đã thống nhất vào tài liệu kiến trúc khi phát sinh; giữ đề xuất và quyết định đã chốt tách biệt. Công việc độc lập, sửa lỗi thường lệ và cập nhật tài liệu vẫn tiến hành trong phạm vi đã được giao.

## Mục tiêu sản phẩm

- Mọi tài khoản Google được dùng app sau đăng nhập, không cần duyệt UUID từng người; dùng online trên điện thoại và laptop. Database phải kiểm tra Google identity từ auth.identities và quyền sở hữu bằng auth.uid() = user_id. Không dùng user_metadata để cấp quyền, không chia sẻ dữ liệu giữa tài khoản. Bảng members cũ được giữ nhưng không còn quyết định quyền sau migration allow_google_accounts.
- Giao diện tối, tối giản, nền đen #000000, thẻ/bề mặt xám trung tính và nhấn xanh dương dịu #8ab4f8. Từ 2026-12-08 ưu tiên bo góc đồng tâm ở khung lồng nhau và khoảng cách theo bước 4 px. Dùng token trong src/ui.css theo design-system/dietdiary/MASTER.md. Nhật ký theo ngày với kcal/protein/carbs/fat trên từng dòng.
- Văn bản UI trực tiếp: nhãn, số liệu, hướng dẫn cần thiết và lỗi; không thêm khẩu hiệu, lời động viên hoặc khối trang trí chỉ chứa câu sáo rỗng. Ví dụ: “Thêm từ thư viện”, “Mục tiêu dinh dưỡng”, không “Mục tiêu là một hướng dẫn”.
- Thư viện riêng, ban đầu trống; tái sử dụng món đã lưu không cần gọi AI.
- Nếu các thành phần món đã có trong thư viện, lấy đúng bản ghi và lượng người dùng chọn để tính; không hỏi lại macro hoặc thay bằng món tương tự trên web. Xem docs/flow-trial.md để hiểu tình huống thử, không coi đó là dữ liệu thật đã lưu.
- Ưu tiên dịch vụ miễn phí cho các luồng hiện hành. Riêng quét nutrition label: Trần chi phí quét nhãn đã chốt ngày 2026-10-20: tối đa 300.000 VND/1.000 lần quét (300 VND/lần), ưu tiên độ chính xác trong trần này. Dự toán phải tính cả lượt lỗi, thử lại, đối chiếu và thuế/phí liên quan, không chỉ lần lưu thành công. Trần vận hành này không phải quyền tự chi cho benchmark: trước mọi đợt thử API trả phí mới phải nêu dự toán và được chủ dự án xác nhận tổng ngân sách đợt thử. Đã chọn GPT-5.6 Luna cho quét nhãn ngày 2026-10-27 sau khi chủ dự án xem kết quả và chấp nhận giới hạn của bộ thử; đã chốt và triển khai hạn mức 20 lượt/ngày, 600 lượt/tháng toàn app; còn cần nghiệm thu camera/UI, số liệu và lưu món thật; không coi trả phí là bằng chứng chính xác hơn, không giảm chất lượng ảnh chỉ để đạt giá cũ. Đánh giá bằng nhãn mới, đúng cột/cơ sở và khả năng báo thiếu thay vì đoán; AI vẫn chỉ điền draft để xác nhận. Không tự bật billing, chi tiêu không giới hạn hoặc thêm paid fallback. Các luồng khác giữ quyết định miễn phí hiện hành.

## Quy tắc dữ liệu

- Mọi dữ liệu người dùng, API và ảnh phải kiểm tra quyền sở hữu ở backend/database, không chỉ ẩn trong UI.
- Có user_id từ đầu; không gộp thư viện hoặc cache nội dung riêng giữa người dùng.
- Kcal là kcal; protein/carbs/fat là gram; g/ml là đơn vị lượng món, không nhầm với gram macro.
- Dinh dưỡng phải gắn với lượng và đơn vị cơ sở rõ ràng. Quy đổi chính xác g ↔ ml hoặc khẩu phần ↔ g/ml cần cơ sở riêng. Luồng ước tính được dùng lượng đại diện theo món/ngữ cảnh, nhưng lưu riêng giả định và nhãn ước tính, không trình bày như quy đổi đã đo.
- Nhật ký lưu snapshot dinh dưỡng và tên món tại thời điểm ghi. Chỉnh thư viện không thay nhật ký cũ.
- Tổng tính từ các dòng của đúng ngày theo múi giờ người dùng; tránh lấy ngày UTC làm ngày nhật ký.
- Mục tiêu có ngày hiệu lực, không viết lại lịch sử khi cập nhật mục tiêu hiện tại.
- Giữ độ chính xác khi tính; chỉ làm tròn ở hiển thị. Giá trị chưa biết là null/trạng thái thiếu, không phải 0.

## Ước tính món và mục tiêu

- Hỏi theo thông tin người dùng biết, cho trả lời không biết; hiện giả định và nguồn có thật.
- Chủ dự án chấp nhận sai số khi không cân đo: với “một đĩa”, “nửa bát”, “lưng bát”, ưu tiên tạo draft ước tính để sửa/duyệt, không bắt nhập gram hoặc xác nhận riêng từng khẩu phần. Chỉ hỏi thêm khi thiếu thông tin quyết định loại món hoặc có mâu thuẫn lớn; giữ đúng lượng cụ thể người dùng đã nhập. Một lần xác nhận draft cuối trước khi lưu là đủ.
- Phân biệt dữ liệu tra cứu, nhập tay, tính từ công thức món và AI ước tính. Không bịa URL hoặc nhãn đã tra web.
- AI chỉ tạo bản nháp; chỉ lưu món sau xác nhận rõ ràng. Mọi lần sửa phải tính lại từ bản nháp hiện hành.
- Luồng nhập câu tự nhiên đã được yêu cầu dùng LLM phân tích đầu vào, gồm món mới như “phở”, không giới hạn ở khớp thư viện. Parser quy tắc hiện có chưa hoàn thành yêu cầu. Tách hiểu câu khỏi tra nguồn và tính macro; đã chọn Gemini Free qua backend Supabase ngày 2026-10-14; đã nối xác nhận nguồn thư viện sau draft; món mới vẫn preview, chưa ghi món mới độc lập. Xem docs/gemini-setup.md.
- Khi lỗi/hết quota: giữ dữ liệu người dùng nhập, cho sửa thủ công/thử lại, không chuyển sang trả phí.
- Phần chưa biết không được tự coi bằng 0. Có thể lấp phần thiếu bằng giả định theo món/ngữ cảnh để tạo kết quả ước tính có nhãn; phần vẫn chưa thể ước tính phải giữ trạng thái thiếu. Không coi tổng ước tính là số đo chính xác.
- Mục tiêu tự nhập không bắt khai hồ sơ cơ thể; mục tiêu gợi ý dùng công thức có nguồn, có phiên bản, cho sửa và xác nhận.
- Không tự đặt một tỷ lệ macro thành chuẩn chung. Các hệ số chưa chốt phải được ghi là đề xuất.
- Preset macro DietDiary đã chọn (cập nhật 2026-10-13): giảm cân P1.8/F0.85 g/kg; giữ cân P1.8/F1; tăng cân P1.9/F1. Carbs = (kcal mục tiêu sau điều chỉnh − 4P − 9F)/4. Không làm tròn trung gian; kcal không đủ thì báo lỗi và cho chỉnh/nhập thủ công, không trả carbs âm hoặc âm thầm đổi hệ số. Preset không ghi đè nhánh tự nhập; xem docs/nutrition.md.
- TDEE hiện dùng Mifflin–St Jeor (PMID 2305711) × hệ số vận động 1.2/1.375/1.55/1.725/1.9. Hệ số là preset calculator tham khảo, không phải phần phương trình gốc. Giữ nguyên kcal nguồn món và 4/4/9 cho macro; TDEE là calories tiêu hao/giữ cân, không thay hai phép tính này. Tăng/giảm cân dùng mức cộng/trừ người dùng nhập; macro gợi ý theo preset cân nặng của DietDiary, cho chỉnh trước khi lưu. Chỉ lưu mục tiêu khi xác nhận form cuối.
- Giữ kcal người dùng/nguồn nhập riêng; 4P + 4C + 9F là giá trị suy ra, không được âm thầm ghi đè kcal nguồn.

## Cách triển khai

- OCR nhãn chốt 2026-10-27: tab Chụp nhãn, GPT-5.6 Luna original/medium qua nutrition-label; 20 lượt/ngày, 600/tháng toàn app, giờ Việt Nam, tính lỗi/không tự retry. Private ledger + RPC service-only đã hosted, OPENAI_API_KEY cần Secrets. Ảnh tạm không Storage/log/ảnh đại diện. Draft nullable rồi xác nhận FoodEditor; kcal không fallback 4/4/9. Giữ source_kind manual để tương thích client cũ, provenance Nhãn dinh dưỡng · Luna trong mô tả. 29 test OCR, core236/236; audit vẫn13 lỗi. Đã kiểm tra CORS/gateway/quyền; sau khi chủ dự án đặt Secret và thử app, ledger có3/3 lượt success với Luna/schema mới. Chưa đối chiếu ảnh/số liệu hoặc nghiệm thu camera/UI/lưu Food thật. Xem docs/nutrition-label-implementation.md và docs/decisions.md.

- Windows cá nhân chốt 2026-10-26: Electron 45.0.0/electron-builder 26.18.0, NSIS x64. Build npm.cmd run windows:exe → artifacts/windows; không publish/auto-update. Main/preload trong desktop, renderer sandbox không Node. Bridge chỉ mở Google OAuth URL đúng project, callback PKCE com.dietdiary.app://auth/callback. Assets https://localhost qua protocol handler, không TCP/TLS bypass; dùng CORS Android hiện có. Micro Windows chưa hỗ trợ, UI báo rõ. Smoke profile trống không thay OAuth/CRUD thật; xem docs/windows-personal.md. Bộ thường 207/207, audit vẫn 13 lỗi; không báo tất cả test đạt.

- Frontend React + TypeScript + Vite; backend Supabase Free (Google Auth, PostgreSQL, Data API), chưa cần API server riêng. Google provider bật, allow_google_accounts đã áp dụng hosted: mọi Google identity vào được, RLS owned_google_user giữ dữ liệu riêng. Root.tsx nối auth, App.tsx lưu online qua repository/store và demo riêng ?demo=1. 198 kiểm thử thường đạt (2026-10-19); đã xác nhận thêm món/nhật ký hosted, chưa kiểm chứng OAuth account thứ hai hoặc đầy đủ CRUD/hai thiết bị. Initial SQL tên legacy và hosted migration history chưa baseline: không db push/reset tự động theo thứ tự tên file. Hosting frontend chưa chốt; Gemini Free qua Edge Function đã chọn cho lượt thử. Xem docs/architecture.md và docs/supabase-setup.md.
- Trước scaffold, kiểm tra môi trường, phiên bản tương thích và hướng dẫn hiện có. Ghi stack đã chọn trong tài liệu khi quyết định.
- Các lệnh thật: npm.cmd ci, npm.cmd run dev, npm.cmd run build, npm.cmd run lint, npm.cmd run typecheck, npm.cmd test và npm.cmd run format. Trên shell khác có thể dùng npm thay npm.cmd.
- Cập nhật README.md khi script hoặc kiến trúc thay đổi; test dùng Node built-in test runner. Test database dùng PostgreSQL WASM (PGlite) với auth context mô phỏng, không thay thế kiểm chứng Supabase hosted/OAuth/PostgREST thật.
- Adapter localStorage hiện chỉ cho prototype. Không coi đó là đồng bộ online, lưu dữ liệu production hoặc phân quyền tài khoản. Dữ liệu mẫu phải giữ nhãn khi hiển thị.
- Tách tính toán thuần khỏi UI, API và provider AI; dùng validation ở ranh giới dữ liệu.
- Demo/fixture tách khỏi dữ liệu thật. Không dùng fixture để báo tích hợp Google/AI đã chạy thành công.
- Dùng thao tác lưu an toàn khi retry để tránh nhân đôi; báo xung đột thay vì âm thầm ghi đè sửa từ thiết bị khác.
- Ảnh riêng tư, tối ưu dung lượng, không bắt ảnh khi tạo món; lỗi upload không làm mất bản ghi.
- Ảnh đại diện thư viện dùng bucket private food-images, foods.photo_path = user_id/food_id/image_id.jpg. Upload mới không ghi đè; commit món rồi mới dọn ảnh cũ. Download có JWT → Blob URL theo phiên tài khoản, không lưu public/signed URL vào database. Frontend nén JPEG cạnh tối đa 768 px, ≤512 KB; input JPG/PNG/WebP ≤15 MB. Server kiểm tra prefix, Google identity, MIME/dung lượng bucket và tham chiếu món. Không lưu ảnh vào snapshot nhật ký hoặc gửi AI. Demo dùng data URL riêng, không chuyển lên online.
- Khi cần UUID trong trình duyệt, dùng src/domain/id.ts (crypto.getRandomValues), không gọi randomUUID trực tiếp vì bản thử HTTP LAN không phải secure context.
- Nhập câu đã gộp: mọi câu tự nhiên qua Gemini action=analyze; action=resolve cho lựa chọn form không gọi AI. Một draft UI và resolver food-matching.ts/food-draft.ts chung, gợi ý gần tên cần người dùng chọn. Đã nối xác nhận món thư viện qua RPC add_library_entries với foodVersion preview và ID retry. Món mới chỉ preview, không tạo Food ẩn. Parser cũ chỉ còn module/test prototype, không có tab riêng hoặc fallback NLP. Xem docs/natural-language-implementation.md.
- Model phải khai intent append/update/replace/clarify và preparationOrigin specified/inferred/unknown. Validator chặn tạo dòng mới khi sửa/hỏi hoặc bỏ dòng khi thêm/hỏi; không coi intent/điểm so tên là xác suất hiểu đúng. Chế biến AI tự đoán không chặn nguồn thư viện, nhưng trạng thái người dùng nêu rõ phải kiểm tra. So gần chỉ gợi ý; không bỏ khác nguyên liệu/loài/màu/có-không da để tự chọn.
- Vùng ảnh hỗ trợ chọn file, kéo thả và dán file ảnh bằng Ctrl+V/⌘V trong form. Cùng dùng preparePhoto; không chiếm thao tác dán văn bản, không đọc clipboard nền hoặc tải URL ảnh bên ngoài thay người dùng.
- Món đã ăn lấy ảnh đại diện hiện tại của Food theo snapshot.id (kể cả Food archived) để hiển thị; tên và dinh dưỡng vẫn theo snapshot, không ghi ảnh vào snapshot. Thay/gỡ ảnh cập nhật hình nhật ký. Từ 2026-12-07, ảnh và biểu tượng mặc định dùng cùng một ô vuông trong từng danh sách để tên món và chiều cao dòng căn đều.
- Không thêm chart, offline sync, social hoặc nhận diện ảnh khi chưa thuộc phạm vi.
- Đã chốt Android APK cá nhân 2026-10-15: Capacitor 8.5.3, app ID com.dietdiary.app, assets dist, Java 21/SDK 36/Gradle 9.1.0; giữ AI, chưa publish/React Native/offline. Google dùng Browser + PKCE/deep link đúng route, không OAuth WebView hoặc log code/token. Build npm.cmd run android:apk, xem docs/android-personal.md. Không coi test callback mock hoặc apksigner verify là Google login/UX Android đã chạy thật.
- Giọng nói cập nhật theo quyết định mới 2026-10-15: sau lỗi hộp thoại 0.1.1 trên iQOO Neo 10, chủ dự án chọn SpeechRecognizer ngay trong app thay Activity ngoài. Được khai RECORD_AUDIO và xin quyền Micro cho DietDiary khi bấm; vi-VN, chữ tạm/Dừng/Hủy, không file/audio buffer lưu lại hoặc audio gửi Supabase/Gemini. Web vẫn Web Speech khi hỗ trợ/secure context. Nối chữ cuối vào mô tả để sửa, không tự gửi AI/lưu; không cam kết offline vì dịch vụ có thể xử lý trên máy chủ. Native khớp sessionId, dọn listener/cancel/destroy khi hủy/đóng/rời app, timeout khởi tạo 10 giây/nghe 45 giây/chờ kết quả 8 giây; không tự bắt đầu sau callback quyền của lượt đã hủy. Phân biệt lỗi quyền/thiếu dịch vụ/bridge và có kiểm tra lại/cài đặt. Giữ input khi lỗi/quá dài, không cắt mất lượng. Bản 0.1.3 (2026-10-19) tìm RecognitionService đã cài qua PackageManager, ưu tiên Google nếu có, cho chọn lại mặc định/component đã xác minh; không tự cài dịch vụ hoặc retry sau lỗi/hủy. Lỗi CLIENT/SERVER và trước ready được phân biệt; UI chỉ hiện mã Android/thời gian/stage đã whitelist, không serialize exception/SDK/transcript. Bản 0.1.4 ưu tiên com.google.android.tts trước Google app cũ; mã 13 là dữ liệu ngôn ngữ chưa sẵn sàng, khác mã 12 không hỗ trợ. Chỉ bấm nút tải tiếng Việt mới gọi triggerModelDownload (API 34+, vi-VN, service đã xác minh), không tự tải khi mở form/lỗi hoặc tự nghe sau tải. Phân biệt ready/scheduled/lỗi; timeout chờ 120 giây; đóng/ngừng chờ chỉ dọn observer, không hứa hủy download do dịch vụ quản lý. Bản debug 0.1.5 ghi file riêng files/speech-diagnostic.txt, tối đa 32 sự kiện/8 KiB, chỉ enum bước/provider/mã lỗi/số liệu thời gian; không transcript/audio/identity/exception hoặc upload. Release không ghi. Đọc qua adb run-as khi debug USB, không cần người dùng chép lỗi; không coi probe chạy dưới shell là kết quả của phiên app. Bản 0.1.6: sau khi xác nhận Google Speech capture silenced, binding Activity BIND_INCLUDE_CAPABILITIES/BIND_ADJUST_WITH_ACTIVITY chỉ cho service Google đã chọn/public/không permission riêng, API >=30; giữ SpeechRecognizer, bind trước start và unbind khi kết thúc/hủy/lỗi/pause. Timeout 10 giây gồm bind; không giữ service sau rời app, không đổi app-op lâu dài. Mã 7 sau ready là NO_MATCH riêng, không coi như chưa nói. Phép thử app-op tạm đã được user cho phép nhưng đọc lại vẫn foreground; không báo override thành công. 47 test mock và 12 JVM policy/log test đạt. Đã kiểm chứng thật 2026-10-19: chủ dự án có chữ trên iQOO Neo 10, log bound/ready/speech/result, audio silenced=false, app-op vẫn foreground, không thấy client binding sau kết quả. Chỉ nghiệm thu lượt nói thành chữ này, không suy ra mọi câu/Hủy/rời app/nhiều lượt/tải model đã đạt; xem docs/voice-input.md.

## Bí mật và dịch vụ

- Không ghi khóa API, Google client secret hoặc service-role key vào repo, frontend, log hay tài liệu.
- Chủ dự án muốn tự ghi file debug thay bảng log trên web: Vite dev nhận POST cùng origin + token phát sinh mỗi lần chạy, validate/project/redact lại rồi ghi artifacts/ai-debug.jsonl. Ghi input đã gửi, draft trước, AI trước resolver, số liệu cuối, lỗi và thời gian auth/library/Gemini; không serialize SDK/headers/key/token/identity. Không bật endpoint hoặc trace tự động ở production/preview. Body ≤256 KB, hàng đợi ≤64, rotation 10 MiB giữ một file trước; thư mục artifacts không phục vụ qua HTTP, không đưa vào Git. Khi nâng Vite kiểm tra lại danh sách fs.deny trong scripts/dev/ai-debug-server.ts để giữ đầy đủ deny mặc định. Log nội dung chỉ nằm trên máy đang chạy Vite; cloud log vẫn chỉ mã/stage/status, không gửi trace lồng trong draft trước lên Gemini.
- Dùng biến môi trường; .env.example chỉ chứa placeholder. Publishable key chỉ dùng đúng quyền cho phép và có bảo vệ dữ liệu.
- Provider AI/tra dữ liệu chạy qua backend. Không gửi hồ sơ sức khỏe, identity hoặc toàn bộ nhật ký để ước tính một món.
- Gemini Free qua food-draft verify_jwt=true + getUser + can_use_dietdiary/RLS, mọi Google identity dùng được và dữ liệu/cache/quota riêng. GEMINI_API_KEY chỉ ở Secrets; model gemini-3.8-flash, không billing/fallback trả phí. Câu tự nhiên và câu sửa qua AI; chọn nguồn đọc backend không dùng quota Gemini. Đã nối commit món thư viện, món mới độc lập còn chờ schema. Giới hạn bộ nhớ không phải quota bền vững. Không coi test mock/PGlite hay 401 gateway là bằng chứng model mới/UI commit đã chạy thật. Xem docs/gemini-setup.md.
- Kiểm tra free tier hiện hành, quota và chính sách dữ liệu trước tích hợp; giới hạn request và tránh retry vô hạn.
- Gemini preview đã được xác nhận thật ngày 2026-10-14: chủ dự án nhận draft với “150g phở bò tái”, log food-draft v5 HTTP 200. Chỉ kết luận kết nối/nhận draft hoạt động; chưa coi macro chính xác, vòng sửa/nhiều món hoặc lưu món mới đã nghiệm thu. Xem docs/gemini-setup.md.
- Không tự tạo tài khoản dịch vụ, bật billing hoặc triển khai công khai khi công việc hiện tại chỉ là tài liệu/phát triển local.

## Kiểm chứng và bàn giao

- Test phần quan trọng: scale g/ml/khẩu phần, tổng ngày, snapshot, mục tiêu 4/4/9, ngày hiệu lực, ngày địa phương.
- Kiểm tra luồng bản nháp → sửa → xác nhận, lỗi/quota, không nhân đôi khi retry và phân quyền giữa tài khoản.
- Audit AI 2026-10-15: npm.cmd run test:ai-audit chạy tests/ai-edge-cases.audit.ts riêng, hiện 251 ca/238 đạt/13 thất bại; npm.cmd test phải bao gồm audit và báo trạng thái thất bại toàn bộ khi còn ca lỗi, không chỉ báo riêng bộ thường; exit 1 phản ánh vấn đề thật, không sửa assertion cho thành xanh. Xem docs/ai-edge-case-audit.md và bộ câu model còn chờ ở docs/ai-language-corpus.md. Các sửa kiến trúc/quota/schema vẫn cần bàn; log mới chứng minh phân tích/sửa/chọn nguồn thật, chưa chứng minh commit UI mới.
- Khi có UI, kiểm tra trên kích thước điện thoại/laptop, trạng thái trống/lỗi/tải và thao tác bàn phím.
- Giao diện hiện dùng hướng dẫn UI/UX Pro Max, quy chuẩn design-system/dietdiary/MASTER.md và lớp src/ui.css nạp sau styles.css. Tên tài khoản lấy từ Google metadata, thiếu tên dùng email; metadata chỉ hiển thị, tuyệt đối không dùng để cấp quyền. Không tuyên bố QA trực quan nếu công cụ trình duyệt bị chặn.
- Với thay đổi chỉ tài liệu, kiểm tra nhất quán và link, không dựng test code chỉ để kiểm tra nội dung markdown.
- Báo rõ cái đã làm, kiểm tra đã chạy, giới hạn và việc cần cấu hình. Không tuyên bố kết nối thật nếu chỉ có mock.
- Nếu blocker chỉ ảnh hưởng một phần, tiếp tục phần độc lập. Hỏi thông tin cần thiết trước hành động phụ thuộc; không hỏi lại quyết định đã được trả lời.
