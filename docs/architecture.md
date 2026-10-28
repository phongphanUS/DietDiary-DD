# Kiến trúc DietDiary

Ngày cập nhật: 2026-10-27.

## Quyết định đã chốt

- OCR nhãn: Edge Function nutrition-label → GPT-5.6 Luna original/medium, tách khỏi food-draft/Gemini. Ledger PostgreSQL private + RPC backend-only, 20 lượt/ngày và 600/tháng toàn app, giờ Việt Nam. Ảnh tạm, draft sửa/xác nhận FoodEditor. Đã deploy v1/migration; đã có3 lượt hosted success sau cấu hình Secret; chưa đối chiếu số liệu/UI/lưu Food thật. Xem [triển khai OCR](nutrition-label-implementation.md).

- Windows cá nhân đã chốt 2026-10-26: Electron 45.0.0, NSIS x64, React build đóng gói sẵn; dùng cùng backend/Google PKCE callback Android. Main/preload tách khỏi renderer sandbox, origin nội bộ https://localhost không mở cổng. Micro Windows chưa hỗ trợ, không tự thêm provider. Xem [Windows cá nhân](windows-personal.md).

- Frontend React + TypeScript + Vite.
- Giọng nói đã chốt 2026-10-15 và đổi sau lỗi 0.1.1 trên iQOO Neo 10: plugin Capacitor nội bộ dùng Android SpeechRecognizer trong app, xin quyền RECORD_AUDIO khi bấm; Web Speech khi hỗ trợ. Chuyển tiếng Việt thành chữ để sửa rồi gửi Gemini hiện có. Session ID/listener, Dừng/Hủy và cleanup theo vòng đời; không endpoint/schema/provider trả phí mới hoặc lưu audio. Dịch vụ hệ thống/trình duyệt có thể xử lý âm thanh trên máy chủ. Xem [nhập giọng nói](voice-input.md).
- Android cá nhân đã chốt 2026-10-15: Capacitor đóng gói dist vào APK, giữ backend/data model; không viết lại React Native hoặc publish. Google login dùng Browser + PKCE/deep link com.dietdiary.app://auth/callback; origin https://localhost. Xem [Android cá nhân](android-personal.md). Các lỗi AI audit được giữ theo chỉ dẫn mới.
- Backend Supabase Free: PostgreSQL, Auth với Google và Data API có sẵn. Chưa cần dựng API server riêng.
- Gemini Free qua Supabase food-draft: mọi câu tự nhiên qua analyze, chọn nguồn qua resolve không gọi AI. Đã nối draft chung/gợi ý/commit món thư viện; món mới độc lập vẫn chờ schema. Đã nhận draft thật ở phiên bản trước, chưa xác nhận chất lượng và UI commit phiên bản mới. Xem [luồng đã nối](natural-language-implementation.md).
- Mọi tài khoản Google được dùng app sau đăng nhập, không cần duyệt từng UUID. Một database, dữ liệu riêng theo user_id. Riêng quét nhãn dinh dưỡng ưu tiên độ chính xác trong trần đã chốt ngày 2026-10-20: 300.000 VND/1.000 lần quét, gồm lỗi/thử lại/đối chiếu và thuế/phí. Đã chọn GPT-5.6 Luna cho quét nhãn ngày 2026-10-27 vì chi phí phù hợp và chủ dự án chấp nhận kết quả thử; đã chốt hạn mức 20/ngày và 600/tháng toàn app; không tự bật billing. Quyết định này không thay provider hoặc chính sách miễn phí của luồng nhập câu hiện hành. Xem [đánh giá quét nhãn](nutrition-label-scan.md).
- Cùng bàn quyết định kiến trúc quan trọng trước triển khai. Đây là dự án xây sản phẩm; không mặc định tổ chức bài học.

## Luồng online hiện tại

Debug AI: khi chạy Vite dev, client tự gửi debug=true; Edge Function trả AI trước resolver cùng draft cuối và timing qua JWT/RLS. Client → POST cùng origin /\_\_dev/ai-debug → middleware Vite validate/project/redact → artifacts/ai-debug.jsonl trên máy dev. Đây là công cụ phát triển, không thay backend sản phẩm: build/preview không có endpoint ghi hoặc tự yêu cầu trace. Token dev, giới hạn body/queue, rotation và fs.deny bảo vệ file; không gửi history log lên provider, không ghi cloud log nội dung món hoặc lưu database. Không có thêm request Gemini. Xem docs/gemini-setup.md.

Nhập câu → food-draft JWT/RLS → Gemini schema → validator/resolver thư viện → draft chọn/sửa → xác nhận → store/repository → RPC add_library_entries (invoker, ownership, version, transaction). Lựa chọn từ gợi ý/selector qua resolve chỉ đọc nguồn, không gọi Gemini. ID dòng giữ khi retry; snapshot do server tạo từ Food/version, không dùng macro AI. Không sửa schema cho đợt này.

Cập nhật ngày 2026-10-15: bỏ hai đường nhập câu độc lập; food-matching.ts chuẩn hóa/đối chiếu/so gần dùng chung. Tên gần chỉ gợi ý; lượng/ý định do LLM bóc tách, tính dinh dưỡng từ source bằng code. Parser library-sentence.ts cũ không còn nằm trên đường UI nhập câu. Giới hạn chất lượng và snapshot món mới ở natural-language-implementation.md.

```mermaid
flowchart LR
    UI[React trên điện thoại / laptop] --> Auth[Supabase Auth / Google]
    UI --> Repo[Repository dữ liệu]
    Repo --> API[Supabase Data API]
    API --> DB[(PostgreSQL: grants + RLS + Google identity)]
    UI --> Fn[Edge Function food-draft: auth và bản nháp]
    Fn --> Gemini[Gemini Free: phân tích mô tả món]
    Fn --> DB
```

Giao diện gọi API HTTPS, không mở kết nối SQL bằng mật khẩu database. Publishable key định danh ứng dụng; Supabase access token định danh người dùng. Database kiểm tra quyền thao tác, Google identity và user_id. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Data API security](https://supabase.com/docs/guides/api/securing-your-api).

## Vì sao chọn hướng này

Bộ tính TDEE là hàm thuần frontend (src/domain/tdee.ts), không cần API/AI. Thông tin cơ thể giữ tạm trong form, kết quả chỉ được lưu thành mục tiêu kcal explicit cùng macro gợi ý hoặc tự nhập sau khi người dùng xác nhận. 4/4/9 vẫn là năng lượng từ macro, độc lập với phép tính tiêu hao TDEE. Xem docs/nutrition.md.

App cá nhân cần đăng nhập, dữ liệu riêng và đồng bộ online. Dùng dịch vụ có sẵn giảm số phần phải xây/vận hành. Đánh đổi là phụ thuộc Supabase Auth/Data API và phải cấu hình SQL/RLS cẩn thận. Logic tính dinh dưỡng vẫn là hàm TypeScript tách khỏi giao diện và adapter; có thể thay adapter khi nhu cầu đổi.

## Database bước đầu

Ảnh thư viện: frontend nén JPEG ≤512 KB/768 px → Supabase Storage private → lưu photo_path vào Food. Storage/database đều kiểm tra tài khoản; read có JWT trả Blob URL, không public URL. Upload trước, commit bản ghi theo version, rồi dọn ảnh cũ. Bucket và column đã áp dụng hosted; chưa QA upload qua Google session thật. Xem [thiết kế ảnh](food-images.md).

| Bảng                | Vai trò                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| app_private.members | Bảng duyệt tài khoản cũ được giữ lại; không còn tham gia quyết định quyền và client không được đọc/ghi |
| profiles            | Múi giờ và metadata tài khoản; UI chưa dùng để thay múi giờ hiện tại                                   |
| foods               | Món có cơ sở/đơn vị và kcal/P/C/F; archive thay cho hard-delete                                        |
| diary_entries       | Ngày, lượng ăn, liên kết món cùng chủ sở hữu và snapshot được tạo tại database                         |
| nutrition_targets   | Macro/kcal, cách nhập và ngày hiệu lực; một phiên bản cho mỗi ngày hiệu lực                            |

Mỗi bảng public bật RLS; mọi truy cập cần auth.uid() = user_id và app_private.is_google_user(). Hàm private SECURITY DEFINER với search_path rỗng chỉ kiểm tra Google identity của auth.uid() trong auth.identities; không tin user_metadata do người dùng sửa được. Không cấp quyền anonymous. Không lọc riêng đuôi @gmail.com: mọi tài khoản đăng nhập qua Google đều dùng được, kể cả Google Workspace. Tài khoản mới không có dữ liệu và không đọc được dữ liệu người khác. can_use_dietdiary() giữ cùng RPC nhưng chuyển sang kiểm tra Google identity; không cần chèn membership.

DiaryEntry INSERT lấy snapshot từ Food tại server. UPDATE chỉ sửa ngày/lượng và giữ snapshot; sửa món thư viện không thay lịch sử. Cơ sở món g/ml/serving được lưu rõ; không tự quy đổi g/ml. Tổng ngày tính từ snapshot và lượng, không lưu thêm tổng dễ sai lệch.

Database dùng numeric có ràng buộc, ngày lịch dùng date, timestamp dùng timestamptz. Mục tiêu derived được trigger tính 4P+4C+9F; explicit giữ kcal riêng. Số liệu món giữ kcal nguồn.

Sửa/xóa từ repository có điều kiện version đang đọc. Nếu không khớp, báo ConflictError để UI giữ nội dung và yêu cầu tải lại. Trigger tự tăng version, client không được sửa trực tiếp metadata. UUID tạo một lần cho mỗi thao tác thêm; retry dùng lại UUID và kiểm tra bản ghi đã tồn tại để tránh thêm trùng. Không tự retry vô hạn.

## Trạng thái thực tế

- Đã viết migration 202610130001_initial.sql, kiểm thử trên PostgreSQL WASM (PGlite).
- Đã có SDK, client OAuth PKCE và repository load/saveFood/addEntry/editEntry/deleteEntry/saveTarget. Món mẫu không tự nhập lên database.
- Root.tsx quản lý Google login và phiên đăng nhập; App.tsx gọi online-store/repository cho từng thao tác. Trang / dùng online; ?demo=1 là demo localStorage riêng. Màn hình chờ duyệt UUID đã bỏ.
- Plugin Supabase đã kết nối. Project DietDiary (ufaiztpvgmzyhvqjiyto, ap-south-1, PostgreSQL 17) hoạt động; bốn bảng public và members đã tồn tại, đều bật RLS. Legacy initial/allow_google_accounts chưa baseline; food_images đã có history entry. Không chạy lại SQL tạo bảng; schema hiện có phù hợp với file initial được chạy trực tiếp.
- .env.local đã có URL và Publishable key đúng project; API Auth trả 200, đọc foods bằng anonymous trả 401. Google provider đã bật. Đã xác nhận một món/dòng nhật ký do chủ dự án thêm tồn tại hosted. Migration allow_google_accounts đã áp dụng bằng execute_sql sau khi apply_migration lỗi requestState; policy bốn bảng là owned_google_user. Kiểm tra quyền chủ dự án vẫn true và dữ liệu còn nguyên. Chưa thử OAuth với tài khoản Google thứ hai hoặc đầy đủ CRUD/hai thiết bị.
- UI chỉ báo lưu thành công sau phản hồi server, dùng snapshot/version server trả về, giữ form khi lỗi và ngăn lưu đồng thời. Tải lại dữ liệu bằng nút riêng; không có reset demo hoặc hoàn tác toàn bộ state trong chế độ online.
- Advisors có thông tin RLS không policy trên members (cố ý deny client), foreign key diary_entries(user_id, food_id) chưa có covering index và index ngày chưa sử dụng do database còn trống. Xem docs/supabase-connection-check.md; chưa thay schema trong lần kiểm tra này.
- Ảnh đại diện thư viện đã có Storage riêng tư; chưa có ảnh riêng từng dòng nhật ký, realtime hoặc hosting frontend. Nhập câu đã có Gemini preview thật; OCR Luna đã có3 lượt hosted success do chủ dự án thử, chưa đối chiếu độ đúng từng số. Load repository hiện đọc toàn bộ dữ liệu của tài khoản theo trang; không phải một snapshot giao dịch xuyên các bảng. Mỗi mutation cập nhật bản ghi/nhóm bản ghi được server trả về; thay đổi từ thiết bị khác cần tải lại. Khi dữ liệu lớn, cân nhắc tải theo ngày/tháng.
- Không copy dữ liệu localStorage hay fixture vào tài khoản online tự động. Nếu muốn chuyển món thật đã nhập, cần một luồng import riêng có xem trước.

## Lộ trình tiếp nối

Chủ dự án đã xác nhận mở trang và hoàn tất Google login từ điện thoại qua Wi-Fi sau cấu hình Firewall/redirect. Chưa xác nhận CRUD đầy đủ hoặc đồng bộ hai thiết bị. Rà soát ngày 2026-10-14 xác nhận policy RLS hosted hiện hành và 85 kiểm thử đạt; rủi ro HTTP LAN, quota, migration và backup; randomUUID đã được thay bằng helper getRandomValues trong đợt ảnh được ghi tại [docs/security-review.md](security-review.md). Chưa thay backend hoặc chốt hosting.

1. Đăng nhập Google bằng tài khoản thứ hai để kiểm chứng thư viện trống và dữ liệu riêng qua Data API thật.
2. Kiểm chứng sửa/xóa trên hosted, tải lại trên hai thiết bị, xung đột và retry. Code đã có 85 kiểm thử cục bộ, bao gồm Google account không cần membership, non-Google không dùng membership/user_metadata để vượt quyền và dữ liệu tách giữa tài khoản; đây chưa phải bằng chứng đồng bộ thực tế.
3. Cùng chọn hosting frontend để dùng điện thoại thuận tiện và tích hợp AI miễn phí sau khi luồng dữ liệu cơ bản chạy ổn.

## Lịch sử migration

Initial SQL legacy đã chạy trực tiếp, tên file 202610130001_initial.sql không phải timestamp UTC chuẩn 14 chữ số. File mới 20261012234446_allow_google_accounts.sql được CLI sinh theo UTC nên sắp tên trước initial legacy. Với database mới hiện phải chạy initial trước, allow_google_accounts sau; không dùng db push/reset để suy ra thứ tự từ tên file. Hosted history vẫn cần baseline/đồng bộ trong một việc riêng trước khi dùng CLI deploy tự động. Food images (20261013205110) đã áp dụng qua apply_migration, history khớp file. Không chạy lại các SQL đã áp dụng trên project hiện tại.

## Giới hạn Free đã kiểm tra

500 MB database, 1 GB file storage; project có thể pause sau một tuần không hoạt động; không có automatic backups trong gói Free. Không coi lưu online là đã có kế hoạch sao lưu; bàn thêm export/backup trước khi dùng như nhật ký chính. [Supabase pricing](https://supabase.com/pricing).
