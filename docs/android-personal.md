# Android cá nhân — DietDiary 0.1.2

Cập nhật 2026-10-15. Chủ dự án yêu cầu làm APK dùng cá nhân trước, chưa sửa các lỗi AI đã audit và chưa phát hành Google Play/App Store.

## Kiến trúc

- Capacitor core/android/CLI 8.5.3, App 8.1.2, Browser 8.0.5; giữ React/Vite/domain/repository/Supabase hiện có.
- Application ID com.dietdiary.app, tên DietDiary, versionName 0.1.2, versionCode 3. WebDir dist; không server.url hay IP laptop. 0.1.0 là APK đầu tiên; 0.1.1 bổ sung hộp thoại giọng nói ngoài; 0.1.2 chuyển SpeechRecognizer trong app theo lựa chọn mới sau báo lỗi trên iQOO Neo 10, giữ các lỗi AI audit.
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
- npm.cmd run android:apk: scripts/build-android.ps1 build/sync → assembleDebug → apksigner verify → copy artifacts/android/DietDiary-<versionName>.apk và .sha256. Script đọc versionName từ app/build.gradle; hiện 0.1.2. File PowerShell giữ UTF-8 BOM để Windows PowerShell 5 đọc đúng thông báo tiếng Việt.
- Có thể chạy script với -SkipWebBuild sau khi đã build web hiện hành.
- local.properties và generated assets/build/cache/keystore bị ignore; nguồn Android/Gradle wrapper/config được giữ.
- Giữ debug keystore riêng tư cho lần cập nhật tiếp theo. Không xóa cache/artifacts tùy tiện trong khi build.
- Đã đối chiếu certificate SHA-256 của APK 0.1.0 và 0.1.1: trùng nhau, giữ application ID; bản 0.1.1 có thể cài đè dưới dạng cập nhật. Chưa thực hiện cài trên điện thoại thật trong lượt này.

## Kiểm chứng và giới hạn hiện tại

- Web build/typecheck/lint đạt; 6 test native callback/CORS và 33 test giọng nói đạt. Bộ thường 184/184, audit 238/251; tổng 422/435, vẫn 13 ca AI cũ thất bại theo yêu cầu giữ nguyên. Tests giọng nói dùng mock, không chứng minh thu âm/độ chính xác trên điện thoại.
- Không có thiết bị trong adb devices khi kiểm tra; chưa cài/chạy APK, thử Google login hoặc chọn ảnh trên Android thật.
- Không dùng emulator/trình duyệt khác để né quyền browser bị chặn. Tests callback là mock, không chứng minh OAuth Android thật.
- Mốc 0.1.0: Gradle assembleDebug thành công (153 task); apksigner verify đạt APK Signature Scheme v2, phù hợp minSdk 24. File artifacts/android/DietDiary-0.1.0.apk có 4.436.646 byte. SHA256 f2a308a3f2cabe21cad95316a2bfb0e995726f27991b5684bf9f39e09e5cf574, kèm file .sha256. Đây là kết quả APK đầu tiên, không phải checksum bản 0.1.1.
- Bản 0.1.1: Gradle assembleDebug thành công (35 giây, 153 task); apksigner verify v2 đạt. File artifacts/android/DietDiary-0.1.1.apk có 4.442.817 byte, SHA256 6786648d1a099134c1b73051dfe62050ae2172bcdeeb3bf87ad907245bf6d107, kèm .sha256. AAPT xác nhận versionCode 2/versionName 0.1.1, không thêm quyền microphone/lưu trữ; DEX có plugin và assets có UI giọng nói. APK không server.url/.env/keystore/source maps/endpoint debug. Log build artifacts/android-build-0.1.1.txt; chưa thử trên thiết bị thật.
- Bản 0.1.2: assembleDebug thành công (1 phút 36 giây, 153 task), chữ ký v2 đạt và certificate trùng 0.1.1. AAPT xác nhận versionCode 3/versionName 0.1.2, RECORD_AUDIO và queries RecognitionService. File artifacts/android/DietDiary-0.1.2.apk có 4.447.638 byte, SHA256 5fd201910d34dfbcdec1e2942de4c3340d7b24c45c970ac7247ccfee31ff1534. DEX có SpeechRecognizer; assets không server.url/.env/keystore/source maps/endpoint dev. Log artifacts/android-build-0.1.2.txt; chưa nghiệm thu trên iQOO Neo 10.
- AAPT xác nhận package/version/SDK/deep link, backup/cleartext bị tắt. ZIP inspection xác nhận assets/config hiện hành, không server.url, không .env/source maps/artifacts, không mẫu khóa secret/Gemini hoặc endpoint dev debug. Kiểm tra này không thay thế OAuth/UX trên thiết bị.

## Cài và thử

Sau khi APK được tạo, chuyển file sang điện thoại (USB/Drive), mở bằng trình quản lý tệp và cho phép ứng dụng đó cài từ nguồn này nếu Android hỏi. Cài DietDiary rồi đăng nhập cùng Google; dữ liệu cloud cùng thư viện/nhật ký laptop.

Kiểm tra lần đầu: Google trở lại app, mở lại còn phiên, thêm món/nhật ký, chọn ảnh, Back/dialog, bàn phím và AI. Nếu Google quay về localhost trong trình duyệt, kiểm tra Redirect URL bước trên. Không gửi auth code/token hoặc client secret vào chat.

Với 0.1.2: cài đè, bấm micro → cho phép Micro khi dùng app → nói → Dừng → kiểm tra chữ. Nếu đã từ chối, dùng nút Cài đặt Micro/giọng nói hoặc Android → Ứng dụng → DietDiary → Quyền → Micro. Dùng Kiểm tra lại sau khi sửa quyền/dịch vụ. Báo lỗi hiển thị nếu vẫn chưa nghe được; chưa kết luận nguyên nhân của 0.1.1 chỉ từ triệu chứng rung.

## Nguồn triển khai

- https://capacitorjs.com/docs/getting-started
- https://capacitorjs.com/docs/apis/app
- https://capacitorjs.com/docs/apis/browser
- https://capacitorjs.com/docs/apis/system-bars
- https://supabase.com/docs/guides/auth/native-mobile-deep-linking
- https://supabase.com/docs/reference/javascript/auth-exchangecodeforsession
