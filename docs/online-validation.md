# Kiểm tra luồng online

Ngày: 2026-10-13.

## Đã kiểm tra

- npm run typecheck, npm run build và npm run lint đạt.
- npm test: 25 kiểm thử đạt, 0 lỗi. Gồm logic dinh dưỡng, SQL/RLS/snapshot trên PGlite và online-store: dùng version/snapshot server, giữ dữ liệu khi lỗi, chặn reset nhiều bản ghi, định tuyến mutation đúng và chặn ghi đồng thời.
- Hosted Auth settings: HTTP 200, Google provider bật. Không đưa key/secret vào tài liệu.
- Giao diện / hiện đăng nhập Google; bấm nút chuyển tới Google Accounts với callback đúng project Supabase. Không hoàn tất đăng nhập thay người dùng.
- Demo ?demo=1 vẫn hiển thị nhật ký mẫu và giữ riêng dữ liệu local; không nhập fixture lên database.
- Ảnh giao diện: artifacts/google-login-preview.png.
- Chủ dự án đã cung cấp UUID sau Google login; auth.users có Google identity và email đã xác nhận. Đã cấp membership đúng tài khoản này, kiểm tra danh sách chỉ có một thành viên. Không ghi UUID/email vào tài liệu repo.
- Trên hosted, mô phỏng auth context của UUID đã cấp quyền dưới role authenticated: can_use_dietdiary() trả true, SELECT foods/diary_entries trả 0 bản ghi. Đây là kiểm tra SQL quyền truy cập, chưa thay thế xác nhận qua phiên trình duyệt/Data API.
- Sau đó chủ dự án thêm món thủ công và ghi nhật ký qua app; kiểm tra SQL hosted xác nhận cả food và diary entry đã tồn tại, có cơ sở g và snapshot dinh dưỡng. Không ghi nội dung nhật ký cá nhân vào tài liệu. Đã có bằng chứng bước thêm/lưu hosted; chưa kiểm chứng tải lại UI, sửa/xóa, xung đột và hai thiết bị.

## Cần kiểm chứng với tài khoản thật

1. Đăng nhập tài khoản Google thứ hai; mở thư viện/nhật ký trống và không cần duyệt UUID.
3. Thêm món, thêm/sửa/xóa lượng ăn, lưu mục tiêu; tải lại và kiểm tra dữ liệu vẫn còn.
4. Đăng nhập cùng tài khoản trên thiết bị thứ hai và tải lại để kiểm tra đồng bộ. Cần địa chỉ frontend truy cập được từ điện thoại; localhost hiện chỉ dành cho máy đang chạy.
5. Kiểm tra tài khoản thứ hai không đọc/sửa/xóa dữ liệu tài khoản thứ nhất, non-Google/anonymous bị chặn, lỗi mạng, xung đột version và retry không tạo trùng qua Data API hosted.

Đã xác nhận bản ghi thêm từ app tồn tại hosted; chưa đủ bằng chứng cho toàn bộ CRUD hoặc đồng bộ hai thiết bị. Kiểm thử cục bộ không thay thế các bước còn lại.

## Mở quyền cho mọi Google account

- 2026-10-13: bỏ duyệt membership theo yêu cầu chủ dự án. Đã áp dụng SQL allow_google_accounts bằng execute_sql sau lỗi requestState của apply_migration; không có migration history entry mới do thực thi trực tiếp.
- Hosted có policy owned_google_user trên bốn bảng, USING/WITH CHECK đều giữ auth.uid() = user_id và Google identity. Helper private search_path rỗng, anon không execute, authenticated được execute. Dữ liệu hiện có vẫn giữ nguyên.
- Build, lint và 26 kiểm thử đạt, gồm Google không có membership vẫn vào được, legacy membership/user_metadata không cấp quyền non-Google, ownership/snapshot/version vẫn đúng.
- Security advisor: INFO members không policy là bảng private deny client cũ. WARN leaked-password protection chưa bật liên quan phương thức password; giao diện hiện chỉ Google. Không bật billing để xử lý thông báo. [Advisor members](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [Password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- Google chỉ xin openid/email/profile có ngoại lệ không cần Test users ngay cả Testing; Audience cần External để hỗ trợ account ngoài tổ chức. Chưa đổi Google Cloud settings hoặc thử OAuth account thứ hai. [Google Audience](https://support.google.com/cloud/answer/15549945?hl=en).
