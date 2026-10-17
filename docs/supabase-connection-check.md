# Kiểm tra project Supabase hosted

Ngày: 2026-10-13. Đọc qua plugin Supabase và HTTP API bằng Publishable key trong .env.local; không ghi hoặc xóa dữ liệu hosted.

## Kết quả

- DietDiary, project ref ufaiztpvgmzyhvqjiyto, region ap-south-1, ACTIVE_HEALTHY, PostgreSQL 17.
- public.profiles, public.foods, public.diary_entries, public.nutrition_targets và app_private.members đã tồn tại, đều bật RLS, dữ liệu còn trống.
- Chính sách owned_member cho bốn bảng public yêu cầu auth.uid() = user_id và app_private.is_member(), với cả USING/WITH CHECK.
- is_member là SECURITY DEFINER có search_path rỗng, chỉ kiểm tra UUID người gọi trên bảng private; quyền execute chỉ postgres/authenticated. Các trigger và wrapper public dùng SECURITY INVOKER.
- Migration history hosted trống; schema phù hợp initial SQL chạy trực tiếp. Không áp dụng lại initial SQL để tránh lỗi bảng đã tồn tại. Lần thay đổi tiếp theo cần quản lý migration có lịch sử rõ ràng.
- URL local khớp https://ufaiztpvgmzyhvqjiyto.supabase.co; key có dạng Publishable. Không ghi giá trị key vào báo cáo.
- /auth/v1/settings trả 200; Google provider false, email provider true.
- Anonymous GET /rest/v1/foods?select=id&limit=1 trả 401; dữ liệu không được đọc công khai.
- Chưa có Google OAuth client, tài khoản auth được cấp membership hoặc UI login nối vào repository. Không coi các kiểm tra này là Google login/đồng bộ đã thành công.

## Advisors

- INFO: app_private.members bật RLS nhưng không có policy. Đây là thiết kế cố ý: client không được đọc/ghi danh sách, lookup chỉ qua hàm kiểm tra chính người gọi. Không thêm policy public để làm hết thông báo. [Giải thích advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- INFO: FK diary_entries(user_id, food_id) chưa có covering index; nên bổ sung qua migration trước khi dữ liệu lớn. Không cần xóa hay tạo lại bảng. [Hướng dẫn index FK](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys).
- INFO: diary_entries_user_date chưa được sử dụng do app/database còn trống; giữ index phục vụ đọc nhật ký theo ngày. [Unused index](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).

## Cập nhật sau cấu hình Google (cùng ngày)

- Auth settings trả 200 và Google provider true. UI online đã nối vào Auth/repository/store.
- Bấm đăng nhập chuyển sang Google với callback đúng project Supabase. Chưa nhập thông tin đăng nhập hoặc hoàn tất OAuth thay người dùng.
- Build, typecheck, lint và 25 kiểm thử đạt. Xem docs/online-validation.md.
- Sau khi chủ dự án cung cấp UUID: kiểm tra Google identity/email xác nhận, cấp membership cho đúng tài khoản và kiểm tra chỉ có một thành viên. SQL dưới role authenticated với UUID này trả can_use_dietdiary() = true; foods/diary_entries trống. Chưa kiểm chứng CRUD qua phiên trình duyệt/Data API.

## Việc tiếp theo

Quyết định sau cùng ngày: mở app cho mọi Google account. Đã áp dụng allow_google_accounts qua execute_sql sau lỗi requestState của apply_migration; bốn policy chuyển sang owned_google_user, giữ ownership và Google identity. Bảng members giữ lại nhưng không còn cấp quyền. 26 kiểm thử đạt; kiểm tra hosted quyền chủ dự án true và dữ liệu vẫn còn. Xem docs/online-validation.md.

Tiếp theo thử OAuth tài khoản Google thứ hai, đầy đủ CRUD hosted và hai thiết bị. Secret chỉ nhập trong Google/Supabase Dashboard, không gửi qua chat hoặc VITE_*.
