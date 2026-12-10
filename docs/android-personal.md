# Android cá nhân — DietDiary

Ngày 2026-12-07 đã cài đè Android 0.1.10 lên 0.1.11/versionCode12 có **Tra cứu riêng** trên iQOO Neo10 sau khi chủ dự án mở khóa. ADB trả thành công, đọc lại đúng phiên bản và khởi chạy DietDiary. Chữ ký APK v2 và chứng thư ký khớp bản trước. Điện thoại khóa lại trước khi xác nhận mục riêng. APK tại `artifacts/android/DietDiary-0.1.11.apk`.

Cập nhật 2026-12-07. Android 0.1.10/versionCode11 tinh giản nhãn, làm đều ô ảnh món và chừa khoảng cách cho các nút Tra cứu. Đã xác minh APK dùng Supabase chính, khớp build giao diện và có cùng chứng thư ký với 0.1.9. Sau khi chủ dự án chấp thuận trên iQOO Neo10, đã cài đè qua USB, đọc lại đúng phiên bản và mở DietDiary thành công. Bản 0.1.9 trước đó bổ sung Ghi trực tiếp và Tra cứu. Xem [bàn giao](../openspec/changes/DIETDIARY-APPLY-HANDOFF.md).

Cập nhật 2026-11-12: mã nguồn 0.1.8/versionCode9 có khẩu phần và updater APK native có chữ ký. Chủ dự án đã build APK 0.1.8 thành công trong terminal thường; v2 signature verify đạt, agent đối chiếu SHA256 khớp log. Chưa thử cài đè/Google login/updater thật. Nguồn tải public chưa được chấp thuận/tạo hoặc phát hành. Xem [chi tiết](updates-and-servings.md). Các bản cài kiểm chứng bên dưới là lịch sử.

Cập nhật 2026-10-27. APK dùng cá nhân, chưa sửa các lỗi AI đã audit và chưa phát hành Google Play/App Store.

Bản 0.1.7 (versionCode 8) bổ sung tab Chụp nhãn Luna. APK: artifacts/android/DietDiary-0.1.7.apk, 4.463.394 bytes; SHA256 7f27bf7a0d81456bb9df54ef0f7ebd674d44951c51358f5bec27d7056d4d03e2. Đã build/xác minh v2 signature, chưa cài/thử camera/Luna thật trên thiết bị. Không thay code giọng nói Java. Bản 0.1.6 bên dưới là mốc giọng nói đã được chủ dự án xác nhận, không suy ra OCR đã nghiệm thu. Xem [OCR](nutrition-label-implementation.md).

## Kiến trúc

- Capacitor core/android/CLI 8.5.3, App 8.1.2, Browser 8.0.5; giữ React/Vite/domain/repository/Supabase hiện có.
- Application ID com.dietdiary.app, tên DietDiary, versionName 0.1.10, versionCode 11. WebDir dist; không server.url hay IP laptop. 0.1.0 là APK đầu tiên; 0.1.1 bổ sung hộp thoại giọng nói ngoài; 0.1.2 chuyển SpeechRecognizer trong app. 0.1.3 tìm dịch vụ đã cài, ưu tiên Google nếu có, cho đổi dịch vụ và hiện mã lỗi/thời gian/stage sau báo lỗi dừng khoảng 0,4 giây. 0.1.4 ưu tiên gói Google Speech mới và thêm bước tải dữ liệu tiếng Việt do người dùng bấm khi gặp mã 13. 0.1.5 thêm chẩn đoán debug riêng và trạng thái tải cạnh nút; 0.1.6 truyền while-in-use capability từ Activity tới Google service đang dùng; đã xác nhận nhận chữ trên iQOO Neo 10 và phiên thu hết silenced ngày 2026-10-19. Giữ các lỗi AI audit.
- Android minSdk 24, compile/target 36; Java 21, Gradle 9.1.0 (SHA256 distribution được pin), Android Gradle Plugin 8.13.0.
- Gradle template 8.14.3 gặp AccessDeniedException khi đổi tên cache trên Windows. Đã chuyển 9.1.0 theo xác nhận sửa của maintainer: https://github.com/gradle/gradle/issues/38921. Không tắt antivirus hoặc đổi chính sách bảo vệ máy.
- Web assets nằm trong APK; mở giao diện không cần Vite/laptop. Đăng nhập, thư viện/nhật ký/ảnh và Gemini vẫn cần mạng; chưa thêm offline sync.
- Origin Android https://localhost; Edge food-draft v10 chỉ bổ sung CORS origin này, giữ nguyên logic/prompt/model/verify_jwt/RLS. Preflight thật trả 204 đúng origin, POST không JWT vẫn 401.
- Bản cá nhân là APK debug đã ký bằng debug keystore, không phải AAB phát hành. Không mở billing, tạo tài khoản dịch vụ hoặc publish.

## Google login

1. Supabase Authentication → URL Configuration → Redirect URLs: thêm chính xác com.dietdiary.app://auth/callback rồi Save. Giữ nguyên Site URL và các URL web. Chủ dự án đã nói sẽ thêm; chưa xác nhận đã lưu.
2. App giữ PKCE verifier trong WebView riêng, mở Google bằng Chrome Custom Tabs qua Capacitor Browser (không mở Google OAuth trong WebView).
3. Intent filter Android nhận scheme/host/path trên; code TypeScript kiểm tra lại route, từ chối fragment access/refresh token và code trùng/không hợp lệ.
4. exchangeCodeForSession kiểm tra PKCE qua Supabase, auth event nạp dữ liệu của chính tài khoản. Callback lạnh/ấm được deduplicate; không log URL/code/token.
5. Khi quay lại/hủy login, nút đăng nhập dùng lại được. Khi app vào background/foreground, stop/start refresh token; không thêm realtime hoặc tự đổi quyền tài khoản.

## Thao tác và dữ liệu

- Nút Back đóng dialog hoặc quay từ Thêm món về Thư viện, từ tab khác về Nhật ký; ở Nhật ký/đăng nhập thu nhỏ app. Khi đang lưu không đóng form bằng Back.
- Nền và splash đen, icon vector DietDiary xanh dương; SystemBars native insets và chữ sáng, adjustResize cho bàn phím. Không thêm màn hình quảng bá.
- File ảnh dùng picker WebView hiện có; ảnh riêng tư/basis/snapshot không thay đổi. Chưa thêm camera/barcode hoặc quyền lưu trữ rộng.
- Nút Nhập bằng giọng nói dùng SpeechRecognizer ngay trong DietDiary (vi-VN), xin quyền Micro khi bấm lần đầu; có chữ tạm, Dừng/Hủy và lỗi dịch vụ/quyền rõ ràng. Chữ cuối vào ô nhập để sửa rồi bấm Phân tích/Cập nhật bản nháp. Plugin DietDiarySpeech không file/audio buffer lưu lại hoặc audio gửi Supabase/Gemini; dịch vụ hệ thống có thể xử lý trên máy chủ. Session ID/listener và native lifecycle dọn capture, không tự thu nền. Xem [giọng nói](voice-input.md).
- App khai INTERNET và RECORD_AUDIO theo lựa chọn mới của chủ dự án; chỉ xin Micro khi bấm nhận giọng nói. AndroidX bổ sung quyền signature riêng com.dietdiary.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION. Không có quyền vị trí/danh bạ/SMS/lưu trữ rộng. Backup/device-transfer bị tắt; không service role/Gemini key trong APK. Publishable key và Supabase URL là cấu hình public.
- Vite debug endpoint/trace tự động không bật trong APK production web bundle. Log AI vẫn chỉ tự ghi file khi dùng web qua Vite dev.

## Build trên máy này

Java/CLI/SDK tải từ Adoptium và Google, checksum kiểm tra trước giải nén. Đặt trong artifacts/android-tools và artifacts/android-sdk; Gradle cache/Android user files trong artifacts. Không cài Android Studio hoặc đổi JAVA_HOME/PATH toàn máy.

- npm.cmd run android:sync: web build và đồng bộ Android.
- npm.cmd run android:apk: scripts/build-android.ps1 build/sync → assembleDebug → apksigner verify → copy artifacts/android/DietDiary-<versionName>.apk và .sha256. Script đọc versionName từ app/build.gradle; hiện 0.1.7 (cập nhật 2026-10-28). File PowerShell giữ UTF-8 BOM để Windows PowerShell 5 đọc đúng thông báo tiếng Việt.
- Có thể chạy script với -SkipWebBuild sau khi đã build web hiện hành.
- local.properties và generated assets/build/cache/keystore bị ignore; nguồn Android/Gradle wrapper/config được giữ.
- Giữ debug keystore riêng tư cho lần cập nhật tiếp theo. Không xóa cache/artifacts tùy tiện trong khi build.
- Đã đối chiếu certificate SHA-256 của APK 0.1.0 và 0.1.1: trùng nhau, giữ application ID; bản 0.1.1 có thể cài đè dưới dạng cập nhật. Chưa thực hiện cài trên điện thoại thật trong lượt này.

## Kiểm chứng và giới hạn hiện tại

- Typecheck/lint đạt ngày 2026-10-19; 47 test giọng nói/thiết lập ngôn ngữ dùng mock đạt, 12 JVM policy/log test đạt. Bộ thường 198/198, audit 238/251; tổng 436/449, vẫn 13 ca AI cũ thất bại theo yêu cầu giữ nguyên. Tests giọng nói không chứng minh thu âm/độ chính xác trên điện thoại.
- Trong lượt build chưa có thiết bị để QA. Sau phản hồi 0.1.3 ngày 2026-10-19, đã kết nối ADB với iQOO V2425A/SDK 36: BlueLM là RecognitionService duy nhất bật; GoogleRecognitionService có khai báo nhưng bị tắt; com.google.android.tts chưa cài. Chủ dự án thử micro vẫn lỗi 5 trước ready. Chưa nghiệm thu sửa micro, Google login hoặc chọn ảnh qua thao tác thiết bị của agent. Chi tiết tại voice-input.md.
- Không dùng emulator/trình duyệt khác để né quyền browser bị chặn. Tests callback là mock, không chứng minh OAuth Android thật.
- Mốc 0.1.0: Gradle assembleDebug thành công (153 task); apksigner verify đạt APK Signature Scheme v2, phù hợp minSdk 24. File artifacts/android/DietDiary-0.1.0.apk có 4.436.646 byte. SHA256 f2a308a3f2cabe21cad95316a2bfb0e995726f27991b5684bf9f39e09e5cf574, kèm file .sha256. Đây là kết quả APK đầu tiên, không phải checksum bản 0.1.1.
- Bản 0.1.1: Gradle assembleDebug thành công (35 giây, 153 task); apksigner verify v2 đạt. File artifacts/android/DietDiary-0.1.1.apk có 4.442.817 byte, SHA256 6786648d1a099134c1b73051dfe62050ae2172bcdeeb3bf87ad907245bf6d107, kèm .sha256. AAPT xác nhận versionCode 2/versionName 0.1.1, không thêm quyền microphone/lưu trữ; DEX có plugin và assets có UI giọng nói. APK không server.url/.env/keystore/source maps/endpoint debug. Log build artifacts/android-build-0.1.1.txt; chưa thử trên thiết bị thật.
- Bản 0.1.2: assembleDebug thành công (1 phút 36 giây, 153 task), chữ ký v2 đạt và certificate trùng 0.1.1. AAPT xác nhận versionCode 3/versionName 0.1.2, RECORD_AUDIO và queries RecognitionService. File artifacts/android/DietDiary-0.1.2.apk có 4.447.638 byte, SHA256 5fd201910d34dfbcdec1e2942de4c3340d7b24c45c970ac7247ccfee31ff1534. DEX có SpeechRecognizer; assets không server.url/.env/keystore/source maps/endpoint dev. Log artifacts/android-build-0.1.2.txt; chưa nghiệm thu trên iQOO Neo 10.
- Bản 0.1.3 ngày 2026-10-19: 5 test SpeechServicePolicyTest đạt (JVM local; task còn chạy 1 test template cũ), log artifacts/android-unit-voice-0.1.3.txt. Web build/typecheck/lint đạt; assembleDebug thành công (1 phút 10 giây, 153 task). apksigner v2 đạt, certificate SHA-256 trùng 0.1.2, application ID giữ nguyên, versionCode 4/versionName 0.1.3. APK artifacts/android/DietDiary-0.1.3.apk có 4.451.106 byte, SHA256 2491126fe848a8810811206ff1a4b5de50759e66d9d6ab315b869763ec7005d5. AAPT xác nhận min 24/target 36 và chỉ các quyền cũ. ZIP/DEX xác nhận policy native, giao diện chọn dịch vụ và chi tiết lỗi; không server.url, secret pattern, .env, keystore, source map hoặc endpoint dev. Log artifacts/android-build-0.1.3.txt. Chưa thử micro trên điện thoại; browser localhost vẫn bị saved permission chặn, chưa QA trực quan.
- Bản 0.1.4: web build/typecheck/lint đạt, 46 test giọng nói/setup mock và 7 JVM policy test đạt. assembleDebug thành công (42 giây, 153 task), apksigner v2 đạt và certificate trùng 0.1.3. AAPT versionCode 5/versionName 0.1.4, min 24/target 36, không thêm quyền so với 0.1.3. APK artifacts/android/DietDiary-0.1.4.apk có 4.616.048 byte, SHA256 5550e36d1f741188bea1d88741c0a6413659fcb38c45c77a8ea1655ebb881dcf. Log artifacts/android-build-0.1.4.txt, artifacts/android-unit-voice-0.1.4.txt. Ngày 2026-10-19, sau khi chủ dự án lưu nội dung và cho phép cập nhật, adb install -r trả Success; đọc lại package trên điện thoại xác nhận versionName 0.1.4/versionCode 5. Chưa nghiệm thu download tiếng Việt hoặc nghe trên bản này.
- Bản 0.1.5 ngày 2026-10-19: build/typecheck/lint đạt, 47 test giọng nói mock và 11 JVM policy/log test đạt. Bộ thường 198/198, audit AI 238/251 (13 lỗi cũ), tổng 436/449, npm test exit 1. assembleDebug thành công (50 giây, 154 task), chữ ký v2 đạt. AAPT xác nhận versionCode 6/versionName 0.1.5; APK artifacts/android/DietDiary-0.1.5.apk có 4.457.938 byte, SHA256 40bd829e66547e7b0efff203e6b607900d43a24a7c8e2aed9096cd5134bb0f9d. DEX có file diagnostic, assets có mã lỗi thiết lập, không .env/keystore/source maps trong APK. Log artifacts/android-build-0.1.5.txt và artifacts/android-unit-voice-0.1.5.txt. Lượt cài qua USB đầu bị INSTALL_FAILED_ABORTED: User rejected permissions. Sau khi chủ dự án mở khóa/đồng ý, lượt cài lại trả Success; đọc package xác nhận versionName 0.1.5/versionCode 6. Đã đọc file của lượt thử thật: Google Speech báo LANGUAGE_MISSING/Android 13 sau 82 ms, rồi bước tải hết 120.000 ms không có terminal callback (DOWNLOAD_TIMEOUT). Sau khi chủ dự án đồng ý, đã cấp riêng Micro cho Google Speech qua USB và xác nhận granted=true; lượt thử sau đó đã ready nhưng mã 7, metadata audio silenced. Chưa nghiệm thu thu âm/tải model; xem voice-input.md về bản sửa 0.1.6.
- Bản 0.1.6 ngày 2026-10-19: typecheck/lint và 47 test giọng nói mock đạt; 8 JVM policy + 4 JVM log đạt. Bộ thường 198/198, audit AI 238/251, tổng 436/449 (13 lỗi AI cũ), npm test exit 1. assembleDebug thành công (52 giây, 154 task), apksigner v2 đạt, certificate trùng 0.1.5. AAPT versionName 0.1.6/versionCode 7; APK artifacts/android/DietDiary-0.1.6.apk có 4.459.042 byte, SHA256 b4bde95e90a828554977875f6d7477585962b1bf91fec0a359cd169395a1d168. DEX có capture_bound/capture_result; không .env/keystore/source maps. Log artifacts/android-build-0.1.6.txt và artifacts/android-unit-voice-0.1.6.txt. Hai lượt cài đầu bị điện thoại trả INSTALL_FAILED_ABORTED: User rejected permissions. Sau khi chủ dự án xác nhận sẽ chọn Cài đặt trên máy, lần gửi lại thành công; ADB đọc package xác nhận versionName 0.1.6/versionCode 7. Lượt thử sau cài: chủ dự án xác nhận có chữ; native log bound 8 ms/ready 249 ms/speech 796 ms/result 6.302 ms. Phiên audio mới update/stop silenced=false, app-op UID vẫn foreground; không thấy client binding DietDiary sau kết quả. Đã kiểm chứng lượt nhận chữ này, chưa nghiệm thu toàn bộ Hủy/rời app/nhiều lượt hay tải model. Log riêng artifacts/android-speech-device-0.1.6.txt và artifacts/android-speech-audio-policy-0.1.6.json không chứa transcript/audio.
- AAPT xác nhận package/version/SDK/deep link, backup/cleartext bị tắt. ZIP inspection xác nhận assets/config hiện hành, không server.url, không .env/source maps/artifacts, không mẫu khóa secret/Gemini hoặc endpoint dev debug. Kiểm tra này không thay thế OAuth/UX trên thiết bị.

## Cài và thử

Sau khi APK được tạo, chuyển file sang điện thoại (USB/Drive), mở bằng trình quản lý tệp và cho phép ứng dụng đó cài từ nguồn này nếu Android hỏi. Cài DietDiary rồi đăng nhập cùng Google; dữ liệu cloud cùng thư viện/nhật ký laptop.

Kiểm tra lần đầu: Google trở lại app, mở lại còn phiên, thêm món/nhật ký, chọn ảnh, Back/dialog, bàn phím và AI. Nếu Google quay về localhost trong trình duyệt, kiểm tra Redirect URL bước trên. Không gửi auth code/token hoặc client secret vào chat.

Với 0.1.3: cài đè, xem dịch vụ được chọn (ưu tiên Google đã cài), bấm micro → cho phép Micro khi dùng app → nói → Dừng → kiểm tra chữ. Chủ dự án đã thử và báo vẫn ERROR_CLIENT (5) trước ready: mặc định 8–10 ms, BlueLM Copilot 6 ms; micro chưa nghiệm thu. Cần kiểm tra cấu hình recognition service và log Android liên quan, không dùng màn hình trợ lý mặc định Google để kết luận dịch vụ speech đã hoạt động. Nếu đã từ chối quyền Micro, dùng cài đặt quyền của DietDiary. Không kết luận nguyên nhân OEM/service hoặc hết lỗi chỉ từ build thành công.

Với 0.1.4: đã cài Google Speech thì app tự chọn service mới. Nếu gặp mã 13, bấm Tải dữ liệu tiếng Việt và chấp nhận tải nếu Google hỏi; chờ ready rồi bấm micro riêng. Scheduled chỉ là đã lên lịch; không khẳng định đã tải. Ngừng chờ/đóng form không cam kết dừng download do Google quản lý. Native download chỉ có trên API 34+, không tự mở mic hoặc gửi audio tới AI. Sau khi chủ dự án cài com.google.android.tts, ADB đã xác nhận service Google bật; lượt thử 0.1.3 đổi sang mã 13/372 ms, chưa nhận được lời nói.

## Nguồn triển khai

- https://capacitorjs.com/docs/getting-started
- https://capacitorjs.com/docs/apis/app
- https://capacitorjs.com/docs/apis/browser
- https://capacitorjs.com/docs/apis/system-bars
- https://supabase.com/docs/guides/auth/native-mobile-deep-linking
- https://supabase.com/docs/reference/javascript/auth-exchangecodeforsession
