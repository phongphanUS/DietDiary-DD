# Khẩu phần và cập nhật ứng dụng

Cập nhật 2026-12-01. Chủ dự án đã yêu cầu triển khai cả ba phần.

Ngày 2026-12-01 đã kiểm tra Supabase hosted, chưa có bucket `app-updates` và manifest Windows. Bản Windows cài trên máy là 0.1.2. Mã nguồn 0.1.3 có giao diện mới và mục cập nhật tại trang đăng nhập, đã tạo portable ZIP. Bộ cài 0.1.3 còn thiếu vì `makensis.exe` không chạy được trong môi trường hiện tại. Xem [Windows cá nhân](windows-personal.md).

## Mô tả quét nhãn

Đã xóa đúng mô tả OCR tự sinh trên 24 Food của tài khoản Google chủ dự án. Query có điều kiện user_id và chuỗi mô tả chính xác; kiểm tra lại còn 0. Không sửa macro, tên, ảnh, nhật ký hoặc tài khoản khác. Phiên bản mới không tự thêm mô tả khi quét. Snapshot cũ giữ nguyên trong database; đoạn tự sinh được lọc khi hiển thị.

## Khẩu phần cá nhân — đã nối mã nguồn và hosted schema

Mỗi món có danh sách tên + lượng theo cùng đơn vị cơ sở, tối đa 50 mức. Ví dụ cơ sở 100 g, gói nhỏ/vừa/lớn 30/68/150 g. Khi ghi nhật ký chọn mức và số phần (0,5/1/1,5/2 hoặc tự nhập); 2 gói 68 g ghi 136 g. Kcal/P/C/F tính từ số liệu nguồn × lượng / cơ sở, không làm tròn trung gian. Không gọi AI cho phép tính này.

Triển khai Food.servings dạng JSONB trong chính hàng foods thay bảng Serving riêng đã đề xuất: lưu form một lần là một UPDATE nguyên tử, dùng version/xung đột và RLS hiện có, không cần transaction xuyên bảng. Mỗi phần có id/label/quantity; đơn vị kế thừa Food, không quy đổi g/ml. Validator TS và CHECK database chặn sai cấu trúc, ID trùng, lượng không dương/vượt giới hạn. Trigger chặn đổi đơn vị khi còn khẩu phần, kể cả từ client cũ. Cột mới default [] và optional ở model để đọc snapshot/client cũ; client cũ bỏ qua cột mới khi ghi nên không xóa danh sách.

Nhật ký lưu lượng đã quy đổi theo đơn vị cơ sở; snapshot mới chứa danh sách khẩu phần tại lúc ghi, tên và dinh dưỡng gốc. Sửa/xóa khẩu phần trong thư viện không sửa lịch sử; sửa lượng dòng cũ dùng khẩu phần snapshot, không dùng danh sách hiện tại. Không lưu riêng mức đã chọn dưới dạng nhãn dòng nhật ký: dòng vẫn hiển thị lượng g/ml/phần cơ sở. Khẩu phần chưa rõ g/ml chỉ là bội số đơn vị phần cơ sở, không suy trọng lượng vật lý.

Đã hosted: 20261112044118_food_servings và 20261112045014_food_serving_unit_guard. Không replay migration cũ. CLI không tải được do DNS npm bị chặn; SQL kiểm thử PGlite trước, apply_migration hosted, sau đó đặt tên file theo version thực tế trả từ migration history. Đây là ngoại lệ do không có CLI khả dụng, không tự tạo timestamp giả hoặc db push/reset.

## Updater — mã nguồn, chưa phát hành

- Android 0.1.8/versionCode 9: native DietDiaryUpdater tải APK trong app qua HTTPS, kiểm tra RSA-SHA256 của manifest, SHA256 từng phần/toàn gói, package ID/versionCode và signing certificate khớp app đang cài. Dùng PackageInstaller; Android 12+ yêu cầu USER_ACTION_NOT_REQUIRED, vẫn xử lý STATUS_PENDING_USER_ACTION bằng nút xác nhận. Quyền nguồn cài được xin khi bấm cài; quay lại không tự cài. Android <9 báo không hỗ trợ updater.
- Windows 0.1.2: main process tải/kiểm tra gói, preload chỉ expose check/download/install không nhận URL/file/shell tùy ý. Sau khi người dùng bấm cài, kiểm tra lại file rồi chạy NSIS cùng appId với --updated /S --force-run, không shell; app đóng để bộ cài cập nhật và mở lại. Không có Authenticode, không báo đã ký chứng thư Windows: chữ ký phát hành RSA riêng bảo vệ nguồn cập nhật.
- App kiểm tra phiên bản khi vào nhật ký và báo bản mới ở nút tài khoản. Người dùng bấm kiểm tra, tải hoặc cài trong hộp tài khoản. Mục cập nhật trên trang đăng nhập của bản mới có thể đọc phiên bản đang dùng ngay cả khi nguồn phát hành chưa truy cập được.
- Npm registry không truy cập được để thêm electron-updater; đã dùng updater nhỏ trong desktop thay vì thêm dependency chưa cài/kiểm chứng. Không thay renderer sandbox, OAuth hoặc RLS.

Nguồn tải đang cấu hình trỏ tới bucket dự kiến app-updates trên Supabase hiện có. Bucket này CHƯA tạo: auto-review từ chối vì chưa có sự đồng ý riêng cho điểm tải công khai. Không thử lách qua API/SQL khác. Script SQL ở supabase/pending/app_updates.sql để xem xét. Phạm vi công khai đề xuất chỉ có binary/manifest cập nhật, không có ảnh món, dữ liệu tài khoản hoặc khóa ký. Chưa bật billing/tạo dịch vụ trả phí/phát hành công khai.

Gói chia tối đa 16 MiB/phần (Free giới hạn một file 50 MB). Chữ ký bao trùm thứ tự, tên file, version, kích thước và hash. Nguồn HTTPS được cố định trong native/main; không theo redirect hoặc nhận đường dẫn tùy ý từ renderer. Mỗi gói tối đa 300 MiB. Chi phí lưu lượng vẫn phụ thuộc số thiết bị; không khẳng định miễn phí vô hạn. Khi Free hết hạn mức, cập nhật lỗi và giữ bản đang cài.

## Phát hành sau khi nơi tải được chấp thuận

1. Giữ appId/signer Android, tăng versionCode/versionName; tăng package.json cho Windows và đồng bộ lockfile.
2. Build npm.cmd run android:apk và npm.cmd run windows:exe trên máy có mạng/build tools hoạt động.
3. Khóa RSA riêng đã tạo ở artifacts/updates/signing-private.pem, bị Git ignore. Sao lưu an toàn, không gửi chat/commit/upload; chỉ updates/config.json và assets/update-config.json chứa khóa công khai. Không tạo khóa mới khi đã phân phối app: bản cũ sẽ không tin khóa mới.
4. npm.cmd run updates:prepare tạo phần gói và hai manifest đã ký ở artifacts/updates/release. Lệnh dừng nếu thiếu bản cài đúng version; không dùng bản cũ hoặc fixture thay thế.
5. Sau khi bucket được chấp thuận/tạo, upload phần gói trước, latest-*.json cuối. Có npm.cmd run updates:publish cho operator với SUPABASE_SERVICE_ROLE_KEY chỉ trong environment shell, không VITE_*. Dùng npm.cmd run updates:publish -- --dry-run để xác minh chữ ký/hash tất cả file và xem dung lượng trước khi publish; chỉ các phần được hai manifest hiện tại tham chiếu mới được tải lên. Hoặc upload file bằng Dashboard. Không đưa khóa server vào app; không có tự publish sau build.
6. Cài bản nền có updater một lần; thử bản nền → bản mới trên máy/điện thoại thật. Kiểm tra quyền nguồn cài, hủy, mất mạng, gói hỏng, version cũ, bảo toàn tài khoản/dữ liệu và cài đè. Không hứa rollback binary tự động: hiện chỉ giữ app cũ nếu tải/kiểm tra lỗi trước khi cài; lỗi sau cài cần bản sửa với version tăng.

## Kiểm chứng và giới hạn

Mốc 2026-11-12 sau khi chủ dự án chạy Build-DietDiary.cmd trong terminal thường. Windows và Android build đạt, tạo NSIS 0.1.2 và APK 0.1.8. Agent đã chạy verify-windows.mjs, 22 đường dẫn khớp nguồn và không có file ngoài allowlist. SHA256 APK đọc trực tiếp khớp log 1bebbc9a97bc3aa49dd5e8264600a88e81d4235fb9568e638a788a4cca956fc2. publish-updates.mjs --dry-run xác minh chữ ký manifest và hash 11 file. Chưa thử cài đè hoặc cập nhật qua nguồn phát hành.

Chẩn đoán bổ sung 2026-11-12: DNS ba host github.com/registry.npmjs.org/google.com đều ENOTFOUND; TCP loopback 127.0.0.1 bị EACCES trong probe Node độc lập. Bằng chứng chỉ ra giới hạn mạng/quyền của môi trường chạy lệnh, không chỉ lỗi riêng GitHub hay JVM args. Xem [báo cáo chẩn đoán](build-diagnosis-2026-11-12.md). Đề xuất Actions/Releases vẫn chưa được chốt hoặc triển khai.

Lượt build trong sandbox trước khi chủ dự án chạy terminal thường: production web build vẫn đạt; Windows NSIS vẫn lỗi DNS github.com, Android vẫn không kết nối được daemon cả qua script chuẩn và launcher Java với JVM args khớp. Lượt đó chưa tạo APK/NSIS. Có Build-DietDiary.cmd chạy cùng các script build trong terminal người dùng ngoài sandbox; chỉ build/chuẩn bị chữ ký, không tự publish hoặc tạo public bucket.

Typecheck/lint/production build đạt. 239/239 test không cần HTTP local đạt (gồm khẩu phần/database/updater). Bộ đầy đủ dừng chờ ở test ai-debug-file, đã ngừng; không báo tổng core đạt. Audit riêng 238/251, 13 lỗi cũ. Test SQL dùng PGlite/mô phỏng auth; hosted kiểm tra cột/quyền/RLS/migration, không ghi món/khẩu phần giả vào dữ liệu thật.

Mã Java MainActivity/Updater/Receiver biên dịch bằng Java 21 với SDK36 và dependency cache đạt. Android Gradle trong sandbox không nối được daemon; APK 0.1.8 sau đó đã được build thành công ngoài sandbox. Windows --dir build/allowlist/hash/source verify đạt, 22 paths, 0 file ngoài allowlist; NSIS 0.1.2 sau đó đã build thành công ngoài sandbox. Không coi javac hoặc bản Windows thư mục là APK/bộ cài đã nghiệm thu. Chưa QA trực quan/thiết bị/cài đè/updater thực tế, không chạy surface khác để vượt quyền browser trước đó.

Đã đóng gói thư mục Windows vào artifacts/windows/DietDiary-0.1.2-Windows-portable.zip để chạy thử giao diện/khẩu phần bằng DietDiary.exe sau khi giải nén toàn bộ. Đây là bản portable, không thay NSIS nền cho quá trình cập nhật; chưa chạy UI/Google login thật trong lượt này.

Nguồn API: [PackageInstaller](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams), [quyền nguồn cài](https://developer.android.com/reference/android/content/pm/PackageManager#canRequestPackageInstalls()), [NSIS updater](https://www.electron.build/v26/docs/features/auto-update/), [Storage limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
