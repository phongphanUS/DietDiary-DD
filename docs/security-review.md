# Rà soát kiến trúc và bảo mật

Rà soát mới ngày 2026-11-03: xem [bảo mật và khả năng mở rộng ở 1.000/1 triệu người dùng](security-scalability-2026-11-03.md). Báo cáo mới có metadata/policy/grants hosted, Advisors, dependency audit và kết quả test hiện tại; nội dung bên dưới là lịch sử rà soát 2026-10-14.

Ngày: 2026-10-14. Phạm vi: code frontend/repository, SQL migrations, đọc policy hosted và Supabase Security Advisors; chạy lại kiểm thử. Không phải pentest đầy đủ, không kiểm thử hai phiên Google thật hoặc đọc dữ liệu cá nhân. Không thay schema hay cấu hình hosted.

## Đã xác nhận

- Hosted: profiles, foods, diary_entries, nutrition_targets bật RLS, policy owned_google_user yêu cầu auth.uid() = user_id và Google identity, cả USING/WITH CHECK.
- SQL local giới hạn cột UPDATE, giữ ownership, tạo snapshot nhật ký ở server và version bằng trigger. Repository lọc ownership và kiểm tra version khi sửa/xóa.
- 36 kiểm thử đạt; auth context trong PGlite là mô phỏng, không thay cho kiểm chứng OAuth/PostgREST thật.
- Chủ dự án xác nhận Google login từ điện thoại qua LAN hoạt động sau cấu hình URL. Chưa xác nhận CRUD đầy đủ trên điện thoại hoặc đồng bộ hai thiết bị.
- Không phát hiện đường vượt ownership trong phạm vi đọc code/policy này; không kết luận app an toàn tuyệt đối.

## Điểm cần xử lý

1. LAN đang phục vụ frontend qua HTTP bằng Vite dev server. Request Supabase dùng HTTPS nhưng mã frontend qua HTTP có thể bị can thiệp bởi bên có khả năng kiểm soát đường truyền. Đây là cấu hình thử nghiệm, chưa phải triển khai production. Chọn hosting HTTPS trước dùng ổn định.
2. App gọi crypto.randomUUID() trực tiếp khi tạo món/dòng nhật ký/mục tiêu. API yêu cầu secure context; HTTP LAN không có ngoại lệ localhost, nên thao tác tạo có nguy cơ lỗi trên điện thoại dù login thành công. Chưa tái hiện trên thiết bị. HTTPS giải quyết điều kiện môi trường; nếu tiếp tục hỗ trợ HTTP LAN cần phương án UUID dùng nguồn ngẫu nhiên an toàn.
3. Chưa có quota số bản ghi/request theo tài khoản ở ứng dụng/database. RLS giữ riêng dữ liệu nhưng không ngăn Google account hợp lệ ghi nhiều dữ liệu của họ để tiêu hao quota chung. Giới hạn nền tảng không thay thế quota sản phẩm. Cần bàn phạm vi trước mở công khai.
4. Migration hosted chưa baseline, tên file local sắp sai thứ tự phụ thuộc. Không db push/reset tự động. Cần quy trình migration và kiểm tra schema trước thay database.
5. Chưa có luồng backup/export/restore được kiểm chứng. Lưu cloud và RLS không thay backup.
6. Repository tải toàn bộ lịch sử theo trang 500; dữ liệu dài tăng thời gian tải và bộ nhớ. Chưa có realtime; thiết bị khác cần tải lại. Đây là giới hạn hiệu năng/UX, không phải lỗ hổng phân quyền.
7. Online store suy mutation từ chênh lệch state; App.tsx điều phối nhiều việc và types database ánh xạ thủ công. Cần refactor có phạm vi, không suy ra phải thêm Node.js.

## Advisors

- INFO members có RLS nhưng không policy: cố ý deny client; không thêm policy để xóa cảnh báo. [Giải thích](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- WARN leaked password protection tắt: UI hiện chỉ Google; cảnh báo này không kiểm tra mật khẩu Google. Cần rà phương thức password nếu quyết định hỗ trợ; không bật paid feature trong lần review. [Giải thích](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Nguồn

- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [MDN randomUUID: secure context](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID)
- [Vite build production](https://vite.dev/guide/build.html)

Các bước tiếp theo là đề xuất; chưa chốt hosting, backend riêng hoặc quota cụ thể.

## Cập nhật sau tính năng ảnh (2026-10-14)

- randomUUID trực tiếp đã thay bằng helper UUID v4 dùng crypto.getRandomValues; thao tác tạo ID không còn phụ thuộc secure context. Rủi ro HTTP đường truyền vẫn còn.
- Thêm bucket private food-images, giới hạn JPEG ≤512 KB và policy ownership. SQL constraint/trigger kiểm tra photo_path của đúng user/món và object tồn tại. Không cấp quyền Storage UPDATE, không xóa ảnh đang được tham chiếu.
- food_images có history entry khớp file; legacy migration vẫn chưa baseline. Security Advisors không phát sinh cảnh báo mới (members/kiểm tra mật khẩu như trước).
- 51 test đạt; chính sách Storage chạy PGlite, SDK upload/download dùng mock. Chưa phải pentest hoặc bằng chứng upload qua phiên Google thật.
