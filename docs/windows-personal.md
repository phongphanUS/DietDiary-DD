# DietDiary Windows cá nhân

Ngày 2026-12-08 đã cài đè Windows 0.1.8 lên **0.1.10** để thử giao diện đã chỉnh bo góc và khoảng cách với màu nhấn xanh dương dịu. Bộ cài trả mã 0. Đã xác nhận phiên bản, đối chiếu SHA-256 của chương trình và `app.asar` với bản đóng gói rồi mở lại DietDiary. Bộ cài tại `artifacts/windows/DietDiary-0.1.10-Windows-x64-Setup.exe`.

Ngày 2026-12-07 đã cài đè Windows 0.1.6 lên **0.1.8** bằng NSIS, có phân trang Tra cứu. Bộ cài trả mã 0. Đã đọc đúng phiên bản, đối chiếu SHA-256 của chương trình và `app.asar` với bản đóng gói rồi mở lại cửa sổ DietDiary để chủ dự án thử. Bộ cài tại `artifacts/windows/DietDiary-0.1.8-Windows-x64-Setup.exe`.

Ngày 2026-12-07 đã cài đè Windows 0.1.5 lên 0.1.6 có **Tra cứu riêng** bằng NSIS. Bộ cài trả mã 0, Windows đọc phiên bản 0.1.6.0 và SHA-256 của chương trình cùng ASAR đã cài khớp bản đóng gói. Sau khi mở lại, giao diện dừng ở màn hình tải nhật ký trong thời gian kiểm tra. Chưa xác nhận mục riêng bằng phiên Google thật trên Windows. Bộ cài cá nhân tại `artifacts/windows/DietDiary-0.1.6-Windows-x64-Setup.exe`.

Cập nhật 2026-12-07. Windows 0.1.5 tinh giản nhãn, làm đều ô ảnh món và chừa khoảng cách cho các nút Tra cứu. Đã cài đè 0.1.4 bằng NSIS x64, đối chiếu tệp chương trình và `app.asar` với bản build rồi mở lại DietDiary. Smoke trên hồ sơ riêng đạt, cấu hình trùng môi trường Supabase chính của 0.1.4.

Bản Windows 0.1.4 bổ sung Ghi trực tiếp và Tra cứu. Updater dùng chữ ký RSA cho nguồn phát hành. Hai lượt cài 0.1.4 và 0.1.5 chạy trực tiếp bộ cài trên máy. Xem [trạng thái nguồn phát hành](updates-and-servings.md).

Mốc 0.1.3 ngày 2026-12-03 có bản ZIP portable đã xác minh. Lỗi `Illegal System DLL Relocation` của `makensis.exe` ở mốc đó khiến bộ cài NSIS 0.1.3 dừng. Bộ cài NSIS 0.1.4 đã build thành công ngày 2026-12-07.

## Phạm vi đã chốt

Chủ dự án chọn Electron để tận dụng React/TypeScript. Windows dùng Electron 45.0.0, electron-builder 26.18.0 và NSIS x64 trên Windows 10/11. Phiên bản Windows theo package.json, đánh số riêng với Android.

Bộ cài chứa giao diện build, không cần Node/Vite/máy phát triển đang chạy. Vẫn cần mạng cho Google login, dữ liệu/ảnh Supabase và AI. Dùng chung dữ liệu theo Google account với web/Android; thay đổi từ thiết bị khác cần bấm tải lại, chưa Realtime. Phiên đăng nhập Windows nằm trong profile Electron riêng.

Micro Windows chưa hỗ trợ: dịch vụ SpeechRecognizer Android không chạy trong Electron; không mặc định Chromium có dịch vụ Web Speech của Chrome. UI báo rõ giới hạn; nhập chữ và phân tích AI giữ luồng hiện có. Không thêm provider audio hoặc sửa cách nhận giọng nói Android.

## Cài và cập nhật

1. Với bản portable 0.1.3, giải nén toàn bộ ZIP rồi mở `DietDiary.exe`. Với bản cài, dùng file `DietDiary-<version>-Windows-x64-Setup.exe` tương ứng.
2. Chọn thư mục cài, mở DietDiary từ Desktop hoặc Start Menu.
3. Đăng nhập Google trong trình duyệt mặc định và cho phép mở DietDiary khi được hỏi.

Bộ cài cá nhân chưa ký chứng thư nhà phát hành; Windows có thể cảnh báo ứng dụng chưa xác minh. Không cần tắt Defender/SmartScreen toàn hệ thống. File SHA256 cạnh bộ cài kiểm tra toàn vẹn, không thay thế chữ ký nhà phát hành.

Bản chưa có updater cần cài bản nền mới một lần. Sau khi updater có nguồn phát hành hoạt động, bản mới được tải/cài từ hộp tài khoản. Mỗi lần phát hành vẫn tăng version package.json và build NSIS. Giữ appId `com.dietdiary.windows`, tên app và scheme để cài đè. Không tự xóa profile/dữ liệu server khi gỡ app. Không dùng OTA giao diện; updater mới cập nhật toàn gói NSIS. Backend có thể cập nhật riêng nếu tương thích client đã cài.

## Kiến trúc và bảo mật

```text
DietDiary.exe → Electron main → renderer sandbox → React đã build
  → Supabase Auth / Data API / Storage / food-draft qua HTTPS

Google login → supabase-js tạo PKCE URL → preload → main lọc URL
  → trình duyệt mặc định → Google → Supabase
  → com.dietdiary.app://auth/callback?code=...
  → Windows mở DietDiary → main lọc callback → renderer đổi code bằng PKCE
```

Main phục vụ assets tại origin nội bộ `https://localhost` bằng protocol handler: không cổng TCP, không chứng chỉ tự ký, không tắt TLS/CORS hoặc sửa Origin. API tới đúng project Supabase qua net.fetch với bypassCustomProtocolHandlers để tránh lặp handler; kiểm tra TLS/CORS vẫn bật. Origin giống Android nên dùng CORS backend hiện có; đây là profile Electron riêng, không phải Vite/server trên máy.

Callback dùng cùng URL đã cấu hình cho Android; không cần đổi Google OAuth Client/Site URL nếu URL này vẫn có trong Supabase Redirect URLs. NSIS đăng ký scheme Windows. Callback chuyển vào instance hiện tại hoặc chờ renderer khi mở mới; PKCE kiểm tra verifier, callback trùng không exchange hai lần. Không log code/token/URL OAuth. Bỏ dở trình duyệt thì sau 3 phút nút login được giải phóng.

- Renderer không Node integration; bật contextIsolation/sandbox/webSecurity, không webview, không cấp micro/camera nền.
- IPC nhận callback, mở Google login và cung cấp các thao tác cập nhật cố định gồm xem phiên bản, kiểm tra, tải và cài. Các handler kiểm tra đúng webContents, mainFrame và origin.
- Callback đúng scheme/host/path, một code hoặc lỗi OAuth; từ chối access/refresh token. Mở login chỉ đúng project HTTPS, authorize path, Google, callback cố định và PKCE S256.
- Chặn điều hướng lạ; liên kết tham khảo chỉ mở HTTPS ở PubMed/Pearson.
- Allowlist assets/CSP; không phục vụ .env, source maps, artifacts hoặc desktop source. Runtime không kèm dependencies dự án/secrets/log.
- Fuses tắt RunAsNode/Node options/Node inspector/đặc quyền file://; chỉ nạp ASAR và kiểm tra toàn vẹn ASAR. Không thay RLS/database.
- Phiên Supabase theo cơ chế client hiện có, trong profile tài khoản Windows; không tuyên bố localStorage được mã hóa.

## Build và kiểm tra

```cmd
npm.cmd ci
npm.cmd run windows:exe
npm.cmd run test:windows
npm.cmd run test:windows:smoke
npm.cmd run windows:run
```

Cần .env.local có URL HTTPS và Publishable key Supabase; không service-role/API AI/Google secret. scripts/build-windows.ps1 tải ZIP Electron đúng version từ GitHub chính thức, kiểm tra SHA256 theo checksums npm package. Tải dở được tiếp tục, hash sai thì dừng. Stage dùng allowlist, NSIS không publish; bộ cài/SHA256/cache trong artifacts và ignored. scripts/create-windows-icon.ps1 tạo lại icon từ favicon hiện có.

windows:run chạy stage, không đăng ký callback khi chưa packaged; Google login đầy đủ cần bản cài. Smoke dùng profile trống tách biệt, không dữ liệu thật: kiểm tra login/demo, sandbox, asset boundary, IPC và preflight AI hosted. Harness không nằm trong bộ cài.

## Kiểm chứng

Mốc 0.1.3. Build web, lint và 239 kiểm thử ngoài bộ cần máy chủ HTTP loopback đều đạt. Bộ audit AI đạt 238/251, còn 13 ca lỗi đã biết. Đã kiểm tra ASAR gồm 22 đường dẫn, khớp phiên bản và desktop source, không có file ngoài allowlist. ZIP kiểm tra toàn vẹn đạt. Smoke Electron và cài đè NSIS còn chờ.

Mốc 0.1.1/OCR: build NSIS đạt, gói khớp source và không có file ngoài allowlist. Core236/236, audit238/251; chưa QA trực quan/camera/Luna thật, không chạy lại smoke UI qua surface khác khi browser bị chặn. Các kết quả smoke dưới đây thuộc mốc Windows0.1.0 trước OCR.

- TypeScript/lint và 15 test Windows/native callback đạt; trao đổi session dùng mock.
- Bộ thường 207/207; audit AI 238/251, còn 13 lỗi cũ; tổng 445/458, npm test exit 1.
- Smoke trên assets trong app.asar của bản đóng gói đạt: màn hình login/demo tải được, secure origin, sandbox/context isolation bật, renderer không Node, từ chối đọc .env/desktop config và mở shell URL lạ. Preflight AI hosted thực tế trả 204; không gọi Gemini hoặc gửi dữ liệu cá nhân trong lượt kiểm tra.
- NSIS x64 build đạt; kiểm tra allowlist gói không có node_modules/source maps/secrets/log; source runtime khớp bản kiểm tra. Đã đọc fuses từ DietDiary.exe, phù hợp cấu hình. Bộ cài chưa ký. File SHA256 và báo cáo artifacts/windows-verification.json được tạo sau build; artifacts/windows-smoke.json ghi phạm vi đã thử.
- Chưa nghiệm thu Google login/CRUD thật, NSIS cài đè hoặc nhiều phiên Windows.

Nguồn: [Electron security](https://www.electronjs.org/docs/latest/tutorial/security), [protocol](https://www.electronjs.org/docs/latest/api/protocol), [deep links](https://www.electronjs.org/docs/latest/tutorial/launch-app-from-url-in-another-app), [Supabase deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking), [NSIS](https://www.electron.build/nsis/).
