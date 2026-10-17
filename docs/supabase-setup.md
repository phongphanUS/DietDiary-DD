# Thiết lập Supabase cho DietDiary

Ngày kiểm tra hướng dẫn: 2026-10-13. App dùng Supabase Free; mọi tài khoản Google đăng nhập được dùng dữ liệu riêng, không cần duyệt từng UUID. Code đã nối hosted; các bước dưới là hướng dẫn thiết lập và kiểm chứng.

Tiến độ: project/schema/RLS và URL/key đã kiểm tra; Google provider bật. Đã áp dụng allow_google_accounts trên hosted, policy owned_google_user giữ auth.uid() = user_id. UI / bỏ màn hình chờ duyệt; ?demo=1 giữ demo riêng. Cần thử Google account thứ hai và đầy đủ CRUD/hai thiết bị. Không chạy lại SQL đã áp dụng.

## 1. Tạo tài khoản và project Free

1. Mở [Supabase Dashboard](https://supabase.com/dashboard), đăng ký/đăng nhập.
2. Tạo organization ở gói Free nếu chưa có. Chọn New project.
3. Đặt tên DietDiary, tạo mật khẩu database và lưu trong password manager của bạn. App frontend không cần mật khẩu này.
4. Chọn APAC / Southeast Asia (Singapore) nếu có trong danh sách; đây là đề xuất gần khu vực sử dụng tại Việt Nam, chưa phải kết quả đo độ trễ. [Regions](https://supabase.com/docs/guides/platform/regions).
5. Tạo project và chờ trạng thái sẵn sàng. Giữ gói Free, không bật billing hoặc add-on trả phí.

## 2. Cấu hình kết nối local

Mở Connect của project để lấy Project URL và Publishable key (sb_publishable_...). Nếu cần xem riêng key: Settings → API Keys. [Hướng dẫn chính thức](https://supabase.com/docs/guides/getting-started/api-keys).

Trong repo, copy .env.example sang .env.local và điền:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Chỉ dùng Publishable key ở frontend. Không đặt secret/service_role key, Google Client Secret hoặc database password vào VITE_* hay gửi chúng trong chat. VITE_* được đóng gói vào JavaScript phía trình duyệt. .env.local được .gitignore bỏ qua.

Khởi động lại Vite sau khi đổi env. Trang / hiển thị Google login; ?demo=1 vẫn dùng localStorage riêng. Mọi Google account mở được dữ liệu của mình sau đăng nhập.

## 3. Áp dụng schema

Với project mới dành riêng cho DietDiary: mở SQL Editor, tạo query mới, copy nguyên nội dung supabase/migrations/202610130001_initial.sql và Run một lần. Chưa có Supabase CLI config trong repo, nên hướng dẫn hiện dùng SQL Editor. File có transaction; nếu lỗi thì kiểm tra nguyên nhân, không chạy từng đoạn bỏ qua lỗi.

Kiểm tra bốn bảng public.profiles, public.foods, public.diary_entries, public.nutrition_targets đều bật RLS. Có bảng app_private.members riêng; initial SQL không seed món mẫu hoặc membership. Chỉ public là schema API cho dữ liệu app; không thêm app_private vào Exposed schemas. [Grants và RLS](https://supabase.com/docs/guides/api/securing-your-api).

Không dùng migration này trên project đã có schema DietDiary cùng tên. Các lần thay đổi tiếp theo cần migration mới; không xóa bảng để làm lại khi đã có nhật ký thật.

Với project mới, chạy initial SQL trước rồi 20261012234446_allow_google_accounts.sql để mở mọi Google account. Project hiện tại đã áp dụng cả hai, không chạy lại. Do initial dùng tên legacy không chuẩn UTC, không tự chạy db push/reset theo thứ tự tên file trước khi baseline migration history; xem docs/architecture.md.

## 4. Cấu hình Google OAuth

1. Trong Supabase Authentication, mở cấu hình provider Google và lấy callback URL hiển thị tại đó. Với project DietDiary đã xác định: https://ufaiztpvgmzyhvqjiyto.supabase.co/auth/v1/callback.
2. Tạo project trong [Google Cloud Console](https://console.cloud.google.com/), cấu hình Google Auth Platform: Branding, Audience và Data Access. Audience chọn External để hỗ trợ mọi Google account. Khi chỉ xin openid/email/profile, Google cho phép người ngoài Test users đăng nhập kể cả Testing; không cần mở thêm scopes hoặc bật billing.
3. Chỉ yêu cầu openid, email và profile. Không cần quyền Gmail, Drive hoặc Calendar.
4. Tạo OAuth client loại Web application. Authorized JavaScript origins cho phát triển có thể dùng http://localhost:5173. Khi thiết lập URL callback của app, dùng nhất quán một origin đã đăng ký; localhost có vùng localStorage khác 127.0.0.1.
5. Authorized redirect URIs của Google: dùng callback URL SUPABASE HOSTED lấy ở bước 1, không dùng URL frontend hoặc callback local Supabase CLI :54321.
6. Điền Client ID và Client Secret vào provider Google trên Supabase Dashboard, bật provider. Secret chỉ nằm trong cấu hình provider, không ghi vào repo/env frontend.
7. Supabase Authentication → URL Configuration: Site URL và Redirect URLs dùng địa chỉ frontend đang thử, ví dụ http://localhost:5173/. Nếu dùng http://127.0.0.1:5173/ thì thêm chính địa chỉ đó vào redirect allowlist Supabase. Hosting frontend sẽ thêm URL HTTPS sau khi chọn.
8. Bản đầu chỉ cần provider Google; tắt phương thức đăng nhập khác không dùng.

[Hướng dẫn Google chính thức của Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google), [Google Audience và ngoại lệ cho đăng nhập cơ bản](https://support.google.com/cloud/answer/15549945?hl=en). Chưa tự thay đổi Google Cloud Audience/Publishing; nếu account khác bị chặn ở Google, kiểm tra External và scopes thực tế. Chính sách Google Workspace của người đăng nhập cũng có thể giới hạn app.

## 5. Quyền truy cập tự động

Không cần gửi UUID, chèn membership hoặc duyệt tài khoản. can_use_dietdiary() kiểm tra Google identity của người gọi. RLS giữ auth.uid() = user_id; bảng members cũ không còn quyết định quyền. Tài khoản chỉ email/password không có Google identity vẫn bị chặn, dù có membership cũ hoặc tự khai provider trong user_metadata.

## 6. Kiểm chứng online sau khi nối UI

- Google login hoạt động, tài khoản mới bắt đầu với thư viện/nhật ký trống và không phải chờ duyệt.
- Thêm món thủ công, ghi 150 g, tải lại vẫn giữ đúng số liệu.
- Sửa món thư viện không làm thay tổng nhật ký cũ.
- Cùng Google trên hai thiết bị thấy dữ liệu sau tải lại; frontend cần hosting HTTPS hoặc cấu hình LAN riêng để mở từ điện thoại thật.
- Google account thứ hai không đọc/sửa/xóa dữ liệu account thứ nhất. Anonymous và non-Google không đọc/ghi được.
- Hai bản sửa cùng version: bản sau bị báo xung đột; lỗi mạng không báo lưu thành công hoặc tự lưu sang demo.
- Retry thêm với cùng UUID không tạo hai dòng; kiểm tra hạn mức/quyền trong project thật.

Test PostgreSQL cục bộ trong tests/database.test.ts kiểm tra migration với auth context mô phỏng. Nó chưa kiểm chứng Supabase Auth, OAuth Google, PostgREST hosted hoặc đồng bộ thiết bị.
