# Phân tích ứng dụng hiện có cho PA#1 — Idea and Wireframe

**Môn học:** CSC13008 — Web Application Development.  
**Tên sản phẩm trong mã nguồn:** DietDiary. **MacroMate:** tên ý tưởng trong yêu cầu bài tập, chưa phải tên đã đổi trong sản phẩm.  
**Ngày rà soát:** 17/10/2026, múi giờ Asia/Saigon.  
**Nhóm:** tối đa 3 sinh viên; tên, MSSV và phân công chưa được cung cấp.  
**Hạn nộp được cung cấp trong yêu cầu:** 19/10/2026 lúc 22:00; chưa có rubric/đề chính thức để đối chiếu độc lập.

**Phạm vi:** phân tích và viết báo cáo. Không sửa code, tính năng, cấu hình, schema, dữ liệu thật, brief hoặc thiết kế. File đầu ra duy nhất của lượt này là `MACROMATE_PROJECT_AUDIT.md`. Các đề xuất bên dưới chưa phải quyết định triển khai.

Quy ước trạng thái:

- **IMPLEMENTED:** có đường thực thi trong code và bằng chứng phù hợp; không đồng nghĩa đã nghiệm thu đầy đủ trên hệ thống thật.
- **PARTIAL:** có một phần nhưng thiếu tích hợp, dữ liệu hoặc kiểm chứng quan trọng.
- **PLANNED:** có trong yêu cầu/tài liệu hoặc thử nghiệm tách rời, chưa hoàn thành trong sản phẩm.
- **NOT IMPLEMENTED:** không tìm thấy bằng chứng chức năng tương ứng trong phạm vi đã đọc.

Phân biệt ba loại bằng chứng: **mã nguồn hiện tại**, **metadata hosted được đọc ngày rà soát**, và **kiểm chứng lịch sử** từ tài liệu/log đã có. Không lấy số lượng test mock làm bằng chứng đăng nhập, UI hoặc AI thật đã thành công.

## A. Project Overview

### 1. Tên và mô tả sản phẩm

DietDiary là ứng dụng nhật ký ăn uống cá nhân bằng tiếng Việt. Người dùng đăng nhập Google, tự tạo thư viện món với cơ sở dinh dưỡng rõ ràng, chọn món đã lưu, chỉnh lượng ăn, ghi vào ngày cần theo dõi và xem tổng kcal/protein/carbs/fat so với mục tiêu. Dữ liệu online lưu theo từng tài khoản trên Supabase; demo tách riêng dùng fixture/localStorage. App có thêm tính TDEE, ảnh món và luồng AI phân tích câu tự nhiên, nhưng các phần mở rộng có mức hoàn thiện khác nhau.

### 2. Người dùng và vấn đề

- **Theo ý tưởng PA#1:** người tập gym tự chuẩn bị món, thường lặp lại một tập món quen, cần theo dõi dinh dưỡng cho tăng cơ/giảm mỡ/giữ cân và giảm nhập lại nguyên liệu.
- **Theo sản phẩm hiện tại:** người dùng cá nhân muốn ghi kcal/macro; không có phân loại riêng người tập gym, huấn luyện viên hoặc phòng gym. Form gợi ý mục tiêu có tăng/giảm/giữ **cân**, chưa có mô hình riêng về tăng cơ hoặc giảm mỡ.
- **Vấn đề đã giải quyết:** nhập lại tên món và số liệu dinh dưỡng mỗi ngày; app tái sử dụng bản ghi Food và scale theo lượng ăn.
- **Vấn đề chưa giải quyết đầy đủ:** tạo một món từ danh sách nguyên liệu có cấu trúc, lưu công thức đó, rồi thay lượng từng nguyên liệu hoặc số phần thành phẩm.

### 3. Giá trị cốt lõi

Ý tưởng bài tập: **Set up once. Track every day.** Diễn đạt phù hợp hiện trạng: **Lưu số liệu món quen một lần, chọn và chỉnh lượng cho những lần ghi sau.** Chưa thể mô tả bản hiện tại là tự động xây và quản lý công thức món từ nhiều nguyên liệu.

### 4. Technology stack

| Lớp | Công nghệ/bằng chứng | Vai trò và giới hạn |
|---|---|---|
| Frontend | React `19.3.0`, TypeScript `6.0.3`, Vite `8.3.4`; `package.json`, `src/main.tsx`, `src/Root.tsx`, `src/App.tsx` | SPA; dùng state `Page`, không có React Router hay URL riêng cho từng tab. |
| Giao diện | CSS tại `src/styles.css`, `src/ui.css`; Lucide; `design-system/dietdiary/MASTER.md` | Tiếng Việt, nền đen, bề mặt xám, accent xanh dương; responsive sidebar/bottom navigation. |
| Auth | Supabase Auth + Google OAuth, SDK `@supabase/supabase-js` `2.117.3` | Google tạo/đăng nhập tài khoản; không có form đăng ký mật khẩu riêng. |
| Database/API | Supabase hosted PostgreSQL + PostgREST/Data API, RPC và RLS | Frontend gọi API được cấp quyền; không có API server Express/Node.js riêng. |
| Ảnh | Supabase Storage bucket private `food-images` | Tải bằng JWT và Blob URL; không phải ảnh public hay nhận diện ảnh món. |
| AI | Edge Function `food-draft`, Gemini Interactions API | Phân tích/sửa draft; chọn nguồn dùng resolver; AI không tự ghi database. |
| Kiểm tra | Node built-in test runner; PGlite cho SQL/auth context mô phỏng | Không thay thế OAuth/PostgREST/hai thiết bị thật. |
| Android ngoài phạm vi web PA#1 | Capacitor `8.5.3`; APK cá nhân `0.1.2`, native SpeechRecognizer | Dùng lại web assets và backend; chưa phát hành store, chưa nghiệm thu voice mới trên máy thật. |

`package.json` vẫn ghi phiên bản package `0.1.0`; phiên bản APK độc lập nằm ở `android/app/build.gradle`. Không coi đây là bằng chứng APK mới vẫn là 0.1.0.

### 5. Trạng thái hiện tại và mức phù hợp MacroMate

**Kết luận:** prototype web có backend thật và có một luồng cốt lõi tương đối liền mạch; chưa phải MVP MacroMate hoàn chỉnh theo ý tưởng quản lý công thức nhiều nguyên liệu.

| Thành phần của ý tưởng | Mức hỗ trợ thực tế |
|---|---|
| Thư viện riêng theo người dùng | Có. |
| Lưu món cùng kcal/macro, cơ sở lượng và đơn vị | Có. |
| Chọn lại món, chỉnh lượng, ghi ngày và xem tổng | Có trong code; có lịch sử thêm món/nhật ký hosted, chưa nghiệm thu toàn bộ CRUD/hai thiết bị. |
| Nhập nhiều nguyên liệu để tạo một công thức tái sử dụng | Chưa có recipe builder tổng quát hoặc quan hệ món–nguyên liệu. |
| Mục tiêu dinh dưỡng cá nhân | Có tự nhập và gợi ý theo công thức; chưa lưu hồ sơ cơ thể/phương pháp tính để theo dõi lâu dài. |

### 6. Phạm vi kiểm chứng đã thực hiện

- Đọc frontend, domain, repository/store, Edge Function/shared resolver, migrations, tài liệu kiến trúc/dữ liệu/dinh dưỡng, test và assets liên quan.
- Đọc metadata hosted: bốn bảng public bật RLS; chính sách `owned_google_user`; helper kiểm tra `auth.identities`; trigger snapshot/mục tiêu; bucket private và migration history. Không truy xuất nội dung món, nhật ký, email hoặc UUID người dùng để đưa vào báo cáo.
- Hosted `food-draft` đang `ACTIVE`, version `10`, `verify_jwt=true`. Bốn file remote khớp local sau chuẩn hóa CRLF và khoảng trắng cuối file. Điều này chứng minh mã triển khai, không chứng minh request Gemini mới thành công.
- Chạy phép tính thuần trên fixture trong bộ nhớ, không ghi localStorage/database; kết quả ở D/G.
- Chạy mới `npm.cmd run typecheck` ngày rà soát: đạt (`tsc --noEmit`), không tạo bản build hoặc sửa source. Đây là kiểm tra kiểu tĩnh, không phải kiểm thử UI/end-to-end.
- Không chạy lại `npm test`: script audit ghi artifacts. Đọc kết quả lưu sẵn tại `artifacts/test-voice-0.1.2.txt`: bộ thường **184/184**, audit AI **238/251**, tổng **422/435**, còn **13 lỗi**. Đây là kết quả lịch sử, không phải một lần chạy mới ngày 17/10.
- Không có listener trên cổng `5173` lúc kiểm tra. Không mở/chụp UI trong lượt này và không vượt hạn chế browser đã ghi trong `docs/browser-diagnostics.md`.
- Chưa có bằng chứng nghiệm thu hiện hành cho đầy đủ CRUD hosted, cách ly hai tài khoản qua OAuth thật, đồng bộ hai thiết bị hoặc voice Android mới. Rubric chính thức, danh sách nhóm và quy định dùng lại code/AI chưa được cung cấp.

## B. Existing Features Audit

| Feature | Status | Actual behavior | Evidence (file/route) | Limitations |
|---|---|---|---|---|
| 1. Đăng ký/đăng nhập | IMPLEMENTED | Google OAuth; nhận phiên, kiểm tra user và quyền Google trước tải dữ liệu. | `src/Root.tsx::AuthGate/SignedIn`; `src/data/supabase/client.ts`; `/` | Không có email/password registration; OAuth tài khoản thứ hai chưa nghiệm thu. |
| 2. Hồ sơ cân nặng/chiều cao/tuổi/vận động | PARTIAL | Có trường nhập tạm trong bộ tính TDEE; tên/email lấy từ Google metadata để hiển thị. | `src/components/Targets.tsx::body`; `public.profiles` hosted | Không lưu body profile; bảng profiles chỉ có timezone/version/timestamps và user_id, không có các số đo này. |
| 3. Mục tiêu tăng cơ/giảm mỡ/giữ cân | PARTIAL | Bộ tính có `gain/lose/maintain` để điều chỉnh kcal theo mục tiêu cân nặng. | `src/domain/tdee.ts::calculateTdee`; `Targets.tsx` | Tăng cân không đồng nghĩa tăng cơ; không có kế hoạch tập, theo dõi mỡ hoặc lưu nhãn goal trong target. |
| 4. Mục tiêu kcal/macro ngày | IMPLEMENTED | Nhập trực tiếp hoặc chuyển từ TDEE/preset; có ngày hiệu lực và kcal derived/explicit. | `Targets.tsx`; `nutrition.ts::targetForDate`; `nutrition_targets` | Không lưu input TDEE hay method provenance; sửa cùng ngày hiệu lực cập nhật target hiện có. |
| 5. Ingredient database | PARTIAL | Có bảng `foods` cá nhân có thể lưu nguyên liệu như một Food; catalog nguyên liệu chuẩn/chuyên biệt chưa được triển khai. | `src/domain/model.ts::Food`; schema hosted | Không phân biệt ingredient/recipe, không có bảng Ingredient, tìm USDA/FDC thật hoặc mã nguồn dinh dưỡng có cấu trúc. |
| 6. Dinh dưỡng trên từng nguyên liệu | PARTIAL | Mỗi Food có kcal/P/C/F và basis; nguyên liệu nhập như Food sẽ tính được. | `FoodEditor.tsx`; `foods`; `scaleNutrition` | Không tự cung cấp số liệu nguyên liệu hoặc xác minh nguồn; phụ thuộc nhập tay/fixture/ước tính. |
| 7. Tạo món từ nhiều nguyên liệu | PARTIAL | Câu AI có thể tạo nhiều dòng và tổng draft; ví dụ trứng có công thức cố định. | `AiFoodDraft.tsx`; `CreateFood.tsx::eggDemo`; `natural-draft.ts` | Không có recipe builder tổng quát; nhiều dòng nhật ký không phải một recipe được lưu với component quantities/yield. |
| 8. Lưu món vào thư viện riêng | IMPLEMENTED | Lưu một Food có tổng macro, basis, tên/mô tả và ảnh tùy chọn. | `FoodEditor.tsx::submit`; `App.tsx::saveFood`; `repository.ts::saveFood` | Không lưu danh sách thành phần theo quan hệ; có thể nhập món phối hợp bằng số tổng đã biết. |
| 9. Sửa/xóa món đã lưu | IMPLEMENTED | Sửa Food; thao tác biểu tượng thùng rác thực chất `archived=true`, giữ nhật ký cũ. | `App.tsx::runConfirm/saveFood`; `repository.ts::saveFood` | Không phải hard delete; chưa có giao diện khôi phục món đã ẩn. |
| 10. Chọn món đã lưu | IMPLEMENTED | Tìm/lọc thư viện và bấm `Ghi món này`; có picker và quick list. | `App.tsx`, state `library`; `EntryDialog.tsx` | Search thường là lowercase + includes; không phải fuzzy/semantic search ở mọi nơi. |
| 11. Chỉnh lượng/khẩu phần | IMPLEMENTED | Nhập quantity theo đơn vị Food, preset 0,5×/1×/1,5×/2× basis và preview. | `EntryDialog.tsx`; `scaleNutrition` | Không đổi g↔ml hoặc khẩu phần↔g tự động; chưa có bảng chuyển đổi khẩu phần riêng. |
| 12. Ghi nhật ký ngày | IMPLEMENTED | Thêm món vào ngày chọn; sửa lượng/ngày, xóa dòng; thành công mới đóng dialog. | `App.tsx::saveEntry`; `repository.ts::addEntry/editEntry/deleteEntry`; `diary_entries` | Một dòng cần Food đã lưu; `food_id` hosted NOT NULL. |
| 13. Tính kcal/P/C/F tự động | IMPLEMENTED | Scale từ Food snapshot; cộng tổng ngày; kcal suy từ macro khi phù hợp. | `src/domain/nutrition.ts`; trigger `entry_snapshot/target_kcal` | Tính đúng phép toán không bảo đảm số liệu đầu vào đúng; không tự phân rã recipe. |
| 14. Dashboard dinh dưỡng ngày | IMPLEMENTED | Tổng kcal, macro cards, danh sách dòng, chọn ngày và quick add. | `App.tsx`, state `diary` | Không phải dashboard xu hướng dài hạn; tổng được tính phía client sau tải dữ liệu. |
| 15. So sánh lượng ăn với mục tiêu | IMPLEMENTED | Số đã ăn/mục tiêu, còn lại/vượt và progress; không có target vẫn ghi được. | `App.tsx::remaining/percent`; `targetForDate` | Thanh progress được chặn tối đa 100%; phải đọc nhãn vượt để hiểu phần vượt. |
| 16. Đề xuất cá nhân hóa | PARTIAL | Có gợi ý mục tiêu kcal/macro theo công thức và cân nặng. | `tdee.ts`, `macros.ts`, `Targets.tsx` | Không có gợi ý món/bữa/thực đơn theo lượng còn thiếu; quick list chỉ `foods.slice(0,4)`. |
| 17. Lưu qua nhiều phiên | IMPLEMENTED | Online lưu PostgreSQL; demo dùng localStorage riêng; auth persist session. | `Root.tsx`; `repository.ts`; `src/data/storage.ts` | Demo không đồng bộ và có thể bị xóa khi xóa site data; online cần mạng/refetch. |
| 18. Phân quyền/cách ly tài khoản | IMPLEMENTED | Auth UID + Google identity ở database, RLS USING/WITH CHECK trên bốn bảng; Storage theo prefix chủ sở hữu. | hosted policies; migration `allow_google_accounts`; helper `is_google_user` | Mới xác nhận cấu hình/schema và test mô phỏng; chưa đủ kiểm chứng hai account thật. Metadata tên/email không cấp quyền. |
| 19. Ảnh đại diện món | IMPLEMENTED | Chọn/kéo thả/dán ảnh; nén rồi upload private; tải bằng JWT→Blob URL; ảnh hiện ở thư viện/picker/nhật ký. | `PhotoPicker.tsx`; `src/data/image-file.ts`; `photos.ts`; migration `food_images` | Chưa có ảnh riêng từng entry; ảnh nhật ký theo Food hiện tại, còn macro theo snapshot cũ; upload hosted chưa nghiệm thu đầy đủ. |
| 20. AI nhập/sửa câu tự nhiên | PARTIAL | Gemini phân tích, resolver lấy số liệu thư viện, draft chọn/sửa, xác nhận món thư viện qua batch RPC. | `AiFoodDraft.tsx`; Edge `food-draft`; `natural-draft.ts`; RPC `add_library_entries` | 13 audit failures; món mới chỉ preview; chưa có luồng lưu nhật ký trước rồi mời lưu thư viện. |
| 21. Nhập bằng giọng nói | PARTIAL | APK 0.1.2 có native SpeechRecognizer, xin Micro khi bấm; web dùng Web Speech khi hỗ trợ. | `VoiceInput.tsx`; `platform/system-speech.ts`; `DietDiarySpeechPlugin.java` | APK mới chưa nghiệm thu trên iQOO; tính năng nhập chữ, không phải AI nói chuyện hai chiều. |
| 22. Quét nhãn dinh dưỡng | PLANNED | Có thiết kế và benchmark API riêng, chưa nối thao tác quét→sửa→lưu trong app. | `docs/nutrition-label-scan.md`; `scripts/*label-benchmark*`; `docs/nutrition-label-benchmark.md` | Benchmark không phải tính năng sản phẩm; provider/UI/quy trình vẫn chưa chốt. |
| 23. Demo tách dữ liệu thật | IMPLEMENTED | `/?demo=1` bỏ auth, có fixture gắn nhãn; không tự import vào online. | `Root.tsx::Root`; `sample.ts`; `storage.ts` | Không dùng demo để chứng minh OAuth/AI/Storage thật. |
| 24. Chống ghi đè/trùng do retry | IMPLEMENTED | Update theo version; UUID ổn định khi retry; batch trong transaction và snapshot server. | `online-store.ts`; `repository.ts`; migration `add_library_entries` | Hai lần thêm độc lập trên hai thiết bị vẫn là hai dòng; chưa nghiệm thu concurrency thật. |
| 25. Đồng bộ tức thời | NOT IMPLEMENTED | Thiết bị khác lấy dữ liệu mới sau bấm tải lại. | `Root.tsx::refresh`; `App.tsx`; không có subscription Realtime cho dữ liệu | Draft/câu đang nhập không đồng bộ; refresh có thể đóng form sau cảnh báo. |
| 26. Offline production | NOT IMPLEMENTED | Demo local không có hàng đợi/merge dữ liệu thật. | `storage.ts`; README; Capacitor config | APK chứa giao diện sẵn không đồng nghĩa offline diary/sync. |

**Điểm dễ nhầm:** phần `CreateFood` → `Tôi chưa biết macro` vẫn là ví dụ trứng chiên, ghi rõ không phân tích nội dung nhập. Gemini thật nằm ở `EntryDialog` → `Mô tả món ăn`. Hai nhánh chưa được tích hợp hoàn toàn dù ý tưởng sản phẩm muốn dùng chung pipeline.

## C. User Roles and User Stories

### Vai trò thực tế

| Vai trò | Người dùng và nhu cầu | Vấn đề | Cách app hỗ trợ |
|---|---|---|---|
| Khách chưa đăng nhập | Muốn xem sản phẩm hoặc đăng nhập | Chưa có phiên và dữ liệu cá nhân | Google login; tùy chọn mở demo riêng. Không có quyền đọc dữ liệu online người khác. |
| Người dùng Google đã đăng nhập | Muốn quản lý món quen, ghi bữa và mục tiêu của chính mình | Nhập lại tốn thời gian, khó cộng tổng ngày | Thư viện riêng, scale khẩu phần, nhật ký, target và lưu online. |
| Người thử demo | Muốn xem luồng mà không dùng dữ liệu thật | Chưa muốn cấu hình hoặc đăng nhập | Fixture có nhãn, localStorage; không có dữ liệu cloud/AI online. Đây là chế độ trải nghiệm, không phải role database mới. |

Không có role huấn luyện viên, quản trị viên sản phẩm, chuyên gia dinh dưỡng hoặc chia sẻ thư viện giữa người dùng. Người sở hữu dashboard Supabase là người vận hành hạ tầng, không phải một role UI đã triển khai. `app_private.members` là di sản, không còn dùng duyệt từng người.

### Năm user stories bám sát luồng hiện có

1. As a người tập gym thường ăn món quen, I want to lưu tên món, cơ sở lượng và dinh dưỡng một lần, so that tôi không phải nhập lại các con số mỗi ngày.
2. As a người dùng đã có thư viện, I want to chọn món và chỉnh lượng thực tế đã ăn, so that nhật ký phản ánh đúng khẩu phần của tôi.
3. As a người theo dõi mục tiêu dinh dưỡng, I want to xem tổng kcal và từng macro so với mục tiêu ngày, so that tôi biết phần còn lại hoặc đã vượt.
4. As a người ghi chép muộn, I want to chọn ngày và sửa lượng của dòng cũ, so that tôi sửa nhật ký mà không làm sai ngày hiện tại.
5. As a người dùng cả điện thoại và laptop, I want to đăng nhập cùng Google và tải lại dữ liệu đã lưu, so that tôi tiếp tục theo dõi cùng một nhật ký trên hai thiết bị.

Story tạo recipe từ danh sách nguyên liệu là nhu cầu của ý tưởng PA#1 nhưng chưa được đánh dấu là khả năng đã hoàn thành.

## D. Main User Flow Analysis

### Luồng quan trọng nhất được xác nhận bằng code

**Thư viện món → Ghi món này → Chỉnh lượng/ngày và xem preview → Thêm món này → Nhật ký cập nhật.**

Luồng đề xuất của đề bài có trong code đối với **Food đã có số liệu**. Không cần AI hoặc recipe builder để thực hiện luồng này. Không mô tả nó là đã tạo/sửa công thức nguyên liệu.

### Điều kiện trước luồng

- Online: có Google session, project/config hợp lệ và ít nhất một Food của tài khoản chưa archived. Có thể tạo trước bằng `FoodEditor`.
- Demo: mở `/?demo=1`, dùng fixture đã có; không cần auth/backend. Nếu localStorage có dữ liệu cũ, trạng thái có thể khác fixture ban đầu.
- Nên chọn hôm nay trên nhật ký trước khi vào thư viện: `App` giữ `date` hiện chọn và truyền nó vào dialog. Vào thư viện từ một ngày cũ không tự chuyển ngày về hôm nay.
- Mục tiêu không bắt buộc để ghi; nên có target để màn kết quả thể hiện giá trị so sánh.

| Bước | Màn hình/hành động | Dữ liệu và xử lý | Kết quả |
|---|---|---|---|
| 1 | Từ navigation bấm `Thư viện món`; hoặc Nhật ký → `Mở thư viện món` | `setPage('library')`, chỉ hiển thị Food chưa archived. | Thư viện với tên, basis, kcal/P/C/F và ảnh nếu có. |
| 2 | Tìm/lọc, bấm `Ghi món này` trên card | `setEntryAction({ food })`; chưa ghi database. | Mở `EntryDialog` có `initialFood`. |
| 3 | Chỉnh `Lượng đã ăn`, `Ngày ghi nhật ký`, hoặc bấm preset | Default quantity = basis; `scaleNutrition(food, quantity)` tính preview; không chọn đơn vị độc lập với Food. | Thấy dinh dưỡng cho lượng sẽ ghi. |
| 4 | Bấm `Thêm món này` | Form kiểm tra lượng/ngày; gọi `App.saveEntry` với UUID đã tạo trong dialog. | Bắt đầu lưu, chưa coi là thành công khi server chưa trả lời. |
| 5 online | `commit` → `online.save` → `createOnlineStore.save` → `repo.addEntry` | POST Data API `diary_entries`; chỉ gửi `id`, `user_id`, `food_id`, `quantity`, `diary_date`. RLS kiểm tra quyền; trigger server lấy Food chuẩn tạo snapshot. | Server trả entry/version/snapshot; không nhận nutrition client làm nguồn chuẩn. |
| 5 demo | `commit` → `saveState` | Snapshot `makeEntry` và localStorage riêng; không gọi Supabase. | Nếu không lưu được browser storage, app báo chỉ giữ trong phiên. |
| 6 | Thành công: đóng dialog và về Nhật ký | `setDate(selectedDate)`, `setPage('diary')`; `dayTotal` tính lại. | Dòng mới, tổng kcal/P/C/F và tiến độ cập nhật; có toast. |
| Ngoại lệ | Lỗi mạng/quyền/server | `commit` trả false, `SaveFeedback` hiện lỗi; dialog không đóng do kết quả thành công giả. | Giữ nội dung để thử lại; cùng UUID giúp tránh nhân đôi khi mất phản hồi. |

**Nguồn:** `src/App.tsx::saveEntry/commit` (khoảng dòng 147, 253); block thư viện khoảng dòng 784, `Ghi món này` khoảng dòng 847; dialog khoảng dòng 934. `src/components/EntryDialog.tsx::submit`; `src/data/supabase/online-store.ts::save`; `src/data/supabase/repository.ts::addEntry`; SQL `app_private.entry_snapshot`.

### Phép kiểm tra đọc-only đã chạy

Dùng `sampleState` trong bộ nhớ với ngày 17/10/2026, không mở browser, không ghi state:

| Chỉ số | Trước khi thêm | Thêm Mì trứng 150 g | Sau khi thêm |
|---|---:|---:|---:|
| kcal | 1105,71 | 547,5 | 1653,21 |
| Protein g | 55,1012 | 18,75 | 73,8512 |
| Carbs g | 119,2776 | 105 | 224,2776 |
| Fat g | 43,6559 | 6 | 49,6559 |

Food mẫu có basis 100 g với 365 kcal/P12,5/C70/F4; hệ số 150/100 = 1,5. Các giá trị là **fixture minh họa**, không phải kết quả tra dinh dưỡng Mì trứng thật. Sai số biểu diễn float rất nhỏ ở tổng protein được làm tròn khi hiển thị.

### Các bước còn thiếu hoặc cần nghiệm thu

- Không thấy mắt xích code bị thiếu trong happy path đã chọn; chưa chạy lại thao tác click/CRUD hosted trong lượt này.
- Recipe nhiều nguyên liệu không nằm trong luồng đã hoàn thành; không được dùng ảnh chụp form mô tả để chứng minh recipe được lưu.
- Preview Food ở nhánh nhập tay dùng bản đang tải; server tạo snapshot từ Food hiện tại. Nếu Food bị sửa từ thiết bị khác giữa xem và lưu, cần nghiệm thu/đối chiếu preview với kết quả server. Nhánh batch AI có `foodVersion` rõ hơn nhánh thêm đơn.
- Loading/error/concurrency và bàn phím cần kiểm tra trực quan trên bản hiện tại; kết quả prototype cũ không đủ cho giao diện đã đổi màu và thêm chức năng.

## E. Three Recommended Screens for PA#1

**Chọn đúng ba screen states dưới đây, cùng một flow.** Không lấy Login/Settings/About làm một trong ba màn. Màn 2 là modal đã có, không phải route/page độc lập; cần đối chiếu rubric chính thức xem modal state có được tính là một screen hay không. Không tự dựng `/library`, `/log-meal` hoặc `/dashboard` vì các route đó chưa tồn tại.

### Screen 1: Thư viện món ăn

- **Purpose:** tìm và chọn món đã lưu.
- **User goal:** dùng lại số liệu món quen.
- **UI:** navigation, tiêu đề, `Tạo món mới`, tìm tên, số món, lọc Tất cả/g/ml/khẩu phần; card có ảnh/icon, nhãn nguồn, tên, mô tả, kcal/basis, P/C/F.
- **Actions/destinations:** `Ghi món này` → Screen 2; `Tạo món mới` → state `create`; bút chì → modal FoodEditor; thùng rác → xác nhận ẩn; navigation Nhật ký/Mục tiêu → state tương ứng. Bộ lọc và tìm kiếm cập nhật danh sách tại chỗ.
- **Đường đi:** `/` sau login hoặc `/?demo=1` → bấm `Thư viện món`.
- **Component/state:** `src/App.tsx`, `page='library'`; không có direct URL cho state này.
- **Capture đề nghị:** toàn thư viện, làm nổi bật card Mì trứng và nút `Ghi món này`; dữ liệu fixture có nhãn mẫu.

### Screen 2: Thêm vào nhật ký — chỉnh lượng và xác nhận

- **Purpose:** xác nhận khẩu phần/ngày và xem số liệu trước khi ghi.
- **User goal:** nhập lượng thực tế thay vì luôn dùng lượng cơ sở.
- **UI:** modal `Thêm vào nhật ký`, tên/icon/mô tả Food đã chọn; `Đổi món`; lượng theo g/ml/khẩu phần của Food; ngày; bốn preset; preview kcal/P/C/F; Hủy/đóng và `Thêm món này`.
- **Actions/destinations:** nhập/preset → tính lại preview; `Đổi món` → picker trong cùng modal; `Hủy`, dấu X hoặc Escape → trở về Screen 1, chưa ghi; `Thêm món này` thành công → Screen 3. Sai dữ liệu/lỗi server → giữ Screen 2 và hiện lỗi.
- **Đường đi:** Screen 1 → `Ghi món này`; URL không đổi.
- **Component/state:** `src/components/EntryDialog.tsx`, `entryAction.food` trong App.
- **Capture đề nghị:** chọn Mì trứng, nhập 150 g và hôm nay, preview 547,5 kcal/P18,75/C105/F6. Có thể nhìn thấy UI đã làm tròn; số gốc ở D/G.
- Không thêm nút submit giả sang màn kết quả: phải mô tả đúng việc chỉ chuyển sau lưu thành công.

### Screen 3: Nhật ký ngày đã cập nhật

- **Purpose:** xác nhận việc ghi và xem tác động tới mục tiêu ngày.
- **User accomplishment:** món đã xuất hiện trong ngày chọn; tổng phản ánh lượng mới.
- **UI:** ngày, tổng kcal, mục tiêu/còn lại/vượt, progress, ba macro cards, dòng nhật ký với lượng/kcal/P/C/F, tổng ngày, `Thêm món`, thao tác sửa/xóa, quick add.
- **Actions/destinations:** thêm → picker/dialog; sửa dòng → EntryDialog với snapshot cũ; xóa → xác nhận; ngày trước/sau/today/date input → nhật ký ngày khác; mở thư viện → Screen 1; thiết lập mục tiêu → Targets.
- **Đường đi:** `saveEntry` thành công tự về `page='diary'`, `date=selectedDate`; URL không đổi.
- **Component/state:** `src/App.tsx`, `page='diary'`, `dayTotal`, `targetForDate`.
- **Capture đề nghị:** sau ca fixture trên, 5 dòng, khoảng **1653 kcal / 2000 kcal**, P **73,9/125 g**, C **224,3/240 g**, F **49,7/60 g**; còn khoảng 347 kcal. Đây là số minh họa từ fixture, không phải ảnh đã chụp trong lượt rà soát.

### Sơ đồ bố cục để người dựng wireframe bám vào

Các khối sau là mô tả low-fidelity của **UI đã tồn tại**, không phải ba file wireframe xuất nộp hoặc thiết kế mới đã triển khai.

```text
SCREEN 1 — THƯ VIỆN MÓN ĂN
Navigation           Thư viện món ăn            [Tạo món mới]
Nhật ký              [Tìm món ăn___________________________]
Thư viện món         [Tất cả] [g] [ml] [khẩu phần]
Mục tiêu             +-------------------------------------+
                     | [Ảnh/icon] Mì trứng       [Số liệu mẫu]|
                     | 365 kcal / 100 g    P12,5 C70 F4     |
                     | [Ghi món này]           [Sửa] [Ẩn]   |
                     +-------------------------------------+
```

```text
SCREEN 2 — MODAL THÊM VÀO NHẬT KÝ
Thêm vào nhật ký                                        [X]
[Icon] Mì trứng                                  [Đổi món]
Lượng đã ăn (g) [150]    Ngày ghi nhật ký [hôm nay]
[50 g] [100 g] [150 g] [200 g]
Preview: 548 kcal — P18,8 g — C105 g — F6 g
[Hủy]                                     [Thêm món này]
```

```text
SCREEN 3 — NHẬT KÝ NGÀY
Nhật ký hôm nay                                [Thêm món]
[Ngày trước] [Ngày đang chọn] [Ngày sau]         [Hôm nay]
1653 / 2000 kcal                 Còn khoảng 347 kcal
P73,9 / 125 g       C224,3 / 240 g       F49,7 / 60 g
Món đã ăn (5)                       Lượng   P C F   kcal
... 4 dòng fixture ban đầu ...
Mì trứng                             150 g          548
Tổng ngày                           P73,9 C224,3 F49,7
```

Tất cả số lẻ trong wireframe chỉ là hiển thị; phép tính gốc không làm tròn trung gian. Giữ cùng ngày, cùng món và cùng phiên dữ liệu giữa ba màn. Không bắt buộc đưa toàn bộ chức năng phụ vào phạm vi ba wireframe.

## F. Semester Scope (8 Weeks)

Đây là **đề xuất phạm vi học kỳ**, không phải yêu cầu mới đã chốt hoặc phần được triển khai trong lượt này. Với mục tiêu MacroMate đúng mô tả nhiều nguyên liệu, cần bổ sung recipe tối thiểu; với PA#1 trước mắt có thể trình bày trung thực phiên bản Food library hiện tại.

### Building

| Hạng mục thiết yếu | Nền hiện có | Phần học kỳ cần hoàn thiện |
|---|---|---|
| Google login, dữ liệu riêng | Code + backend/RLS có | Nghiệm thu hai account thật; cấu hình demo/triển khai tái lập được. |
| Dữ liệu nguyên liệu cá nhân có basis và nguồn nhập | Food Editor có | Quy ước phân biệt nguyên liệu/món; nhập tay hoặc dataset nhỏ có nguồn kiểm tra được, không cần catalog toàn cầu. |
| Recipe tối thiểu từ nhiều nguyên liệu | Chưa có tổng quát | Chọn nguyên liệu, lượng, tên món, yield/số phần; cộng macro và lưu component snapshots hoặc version strategy được thiết kế rõ. Cần bàn schema trước khi làm. |
| Thư viện món tái sử dụng và nhật ký ngày | Có | Nối recipe tối thiểu vào cùng flow chọn → lượng → nhật ký; giữ snapshot lịch sử và retry an toàn. |
| Mục tiêu tự nhập, tổng ngày và so sánh | Có | Hoàn thiện trạng thái trống/lỗi, lưu ngày hiệu lực; TDEE giữ như công cụ bổ trợ đã có. |
| Responsive, kiểm thử, tài liệu và demo | Có nền | QA ba màn, tính toán/đơn vị/concurrency, bản demo có thể truy cập, AI disclosure theo quy định môn. |

Phân công gợi ý: một người phụ trách UI/wireframe và flow; một người domain/database/repository; một người test/tích hợp/demo/tài liệu. Đây không phải phân công thực tế đã được nhóm xác nhận.

Lộ trình gợi ý: tuần 1 chốt phạm vi/nguồn/quy định; tuần 2 thiết kế recipe và nguyên liệu; tuần 3–4 nối recipe/library; tuần 5 nhật ký/target; tuần 6 QA/phân quyền/đồng bộ; tuần 7 triển khai và thử người dùng; tuần 8 sửa lỗi/tài liệu/demo. Những phần đã có nên tái sử dụng nếu môn học cho phép, không tính lại như sản phẩm nhóm tự viết mới trong học kỳ.

### Not building

1. Phát hành native app lên App Store/Google Play; APK cá nhân hiện có được ghi là nhánh ngoài scope bài web, không giả vờ chưa từng tồn tại.
2. Nhận diện món ăn và ước tính macro từ ảnh đĩa thức ăn.
3. Quét nhãn/OCR như chức năng bắt buộc; benchmark đã có được giữ ở R&D.
4. Barcode và catalog mọi nhãn hàng/món Việt.
5. Smartwatch, Google Fit/Health Connect/Apple Health.
6. Mạng xã hội, chia sẻ công khai, theo dõi bạn bè hoặc marketplace công thức.
7. Tự lập thực đơn tuần, mua sắm và tối ưu chi phí.
8. Tư vấn điều trị/chế độ ăn y khoa hoặc cam kết độ chính xác tuyệt đối.
9. Offline sync, merge xung đột phức tạp và đồng biên tập thời gian thực.
10. Voicechat hai chiều, AI agent tự lưu món hoặc tự quyết định thực đơn.
11. Làm AI/voice thành điều kiện để luồng PA#1 hoạt động; code thử đã có không đồng nghĩa nên mở rộng nó trong MVP học kỳ.

## G. Nutrition Calculation and Data Analysis

### 1–2. Nguồn dinh dưỡng và loại dữ liệu

- **Online nhập tay:** FoodEditor nhận P/C/F, kcal tùy chọn, lượng/đơn vị và mô tả/nguồn dạng text; lưu `public.foods`. Đây là database thật chứa dữ liệu người dùng cung cấp, không phải database nguyên liệu được chuẩn hóa sẵn.
- **Demo:** `src/data/sample.ts` có năm Food và bốn entry minh họa. Nhãn mẫu phân biệt với dữ liệu thật; số liệu không phải kết quả API tra cứu mới.
- **Ví dụ trứng:** `nutrition.ts::eggDemo` có số liệu hardcoded, hệ số ăn được 88% và dầu; UI dẫn USDA FDC 171287. Không có request USDA trong luồng này. Không xác minh lại nguồn khoa học/nhãn sản phẩm trong lượt audit.
- **AI:** `/functions/v1/food-draft` dùng Gemini để phân tích và có thể ước tính món mới; nguồn thư viện được backend đối chiếu để lấy số đã lưu. Nếu source là `ai-estimate`, đó là ước tính, không phải dữ liệu web đã được xác thực.
- **Không có:** tích hợp USDA/FoodData Central tự động, vector database nguyên liệu, tra web có trích dẫn nguồn, hay catalog toàn cầu trong app. Chỉ có tài liệu đề xuất và benchmark nhãn tách rời.

### 3. Basis có cố định 100 g không?

Không. `Food` có `basisQuantity`, `basisUnit: g | ml | serving`, `servingLabel`. Mặc định form là 100 g; có thể là 100 ml hoặc 1 phần/cái/tô. Mọi số macro gắn với chính basis đó. Không tồn tại phép chuyển g/ml hoặc 1 phần→gram tự động cho mọi món; bảng Serving trong tài liệu là thiết kế tương lai, không phải schema hiện hành.

### 4. Sống và chín

Food đã lưu chỉ có tên/mô tả tự do; chưa có cột trạng thái raw/cooked chuẩn hóa. Người dùng phải ghi rõ ở tên/mô tả. AI draft có `preparation` và `preparationOrigin`; resolver dùng thuộc tính và kiểm tra xung đột với tên/mô tả nguồn. Điều này không tương đương catalog nguyên liệu sống/chín có mã chuẩn hoặc tính yield sau nấu. Không được dùng một hệ số bay hơi chung để coi lượng sống bằng lượng chín.

### 5–6. Tính dòng món và scale khẩu phần

`src/domain/nutrition.ts::scaleNutrition`:

```text
factor = quantity / food.basisQuantity
entry[kcal|protein|carbs|fat] = food.nutrition[key] × factor
```

Ví dụ 100 g có 365 kcal/P12,5/C70/F4; ăn 150 g → 547,5 kcal/P18,75/C105/F6. Đây là kiểm tra phép toán trên fixture.

Kcal suy ra khi người dùng để trống kcal hoặc chọn target derived:

```text
derivedKcal = 4 × protein_g + 4 × carbs_g + 9 × fat_g
delta = kcal_entered − derivedKcal
```

Kcal nhập/nguồn được giữ riêng khi explicit, không bị ép bằng 4/4/9. FoodEditor/Targets hiển thị sự khác biệt ở độ chính xác UI; nhãn thực phẩm có thể làm tròn khác nhau. Chưa có thuật toán tổng quát tự cộng thành phần thành Food recipe; tổng nhiều dòng AI/diary không phải recipe lưu lâu dài.

Ví dụ trứng cố định hiện có:

```text
eggFactor = eggCount × gramsWithShell × 0.88 / 100
kcal = 143 × eggFactor + oilGrams × 9
protein = 12.56 × eggFactor
carbs = 0.72 × eggFactor
fat = 9.51 × eggFactor + oilGrams
```

88% là giả định demo được UI nói rõ; không suy rộng thành hệ số ăn được đúng cho mọi trứng hoặc nguyên liệu.

### 7. Tổng ngày, snapshot và thời gian

- `dayTotal(entries,date)` lọc `entry.date === date`, scale **snapshot** từng entry rồi cộng bốn chỉ số. Không cộng số đã làm tròn ở UI.
- Online trigger `app_private.entry_snapshot` lấy Food cùng chủ sở hữu khi INSERT; UPDATE lượng/ngày giữ snapshot cũ và không cho đổi food_id. Sửa/ẩn Food không thay dinh dưỡng lịch sử.
- Ảnh của entry lấy từ Food hiện tại theo snapshot.id; ảnh không phải thành phần snapshot dinh dưỡng.
- `localDate` mặc định `Asia/Ho_Chi_Minh`; nhật ký lưu `date`, timestamps riêng. Dù schema có `profiles.timezone`, chưa thấy repository/UI áp dụng timezone tùy từng profile. Không tuyên bố đang hỗ trợ cấu hình múi giờ cá nhân đầy đủ.

### 8. Tính mục tiêu

Nhánh tự nhập không yêu cầu hồ sơ cơ thể. Nhánh gợi ý tại `src/domain/tdee.ts::calculateTdee` dùng:

```text
REE nam = 10W + 6.25H − 5A + 5
REE nữ = 10W + 6.25H − 5A − 161
TDEE = REE × activityFactor
activityFactor ∈ {1.2, 1.375, 1.55, 1.725, 1.9}
targetKcal = TDEE                 nếu giữ cân
targetKcal = TDEE − adjustment    nếu giảm cân
targetKcal = TDEE + adjustment    nếu tăng cân
```

W tính bằng kg, H bằng cm, A bằng tuổi; adjustment do người dùng nhập. Công thức năng lượng nghỉ được tài liệu dẫn Mifflin–St Jeor 1990, PMID 2305711. Hệ số vận động là preset calculator, không phải phần phương trình gốc. Kiểm tra nhập tuổi 18–120 không chứng minh mô hình được xác nhận khoa học cho toàn dải đó.

`src/domain/macros.ts`, phiên bản `dietdiary-bodyweight-v2`:

| Goal | Protein g/kg | Fat g/kg |
|---|---:|---:|
| lose | 1,8 | 0,85 |
| maintain | 1,8 | 1,0 |
| gain | 1,9 | 1,0 |

```text
P = W × proteinPerKg
F = W × fatPerKg
C = (targetKcal − 4P − 9F) / 4
```

Không làm tròn giữa chừng; nếu kcal không đủ cho P/F, báo lỗi, không trả C âm. Đây là preset do chủ dự án chọn, không phải tỷ lệ chuẩn y khoa hoặc khuyến nghị tăng cơ cá nhân đã được kiểm định. Nhánh tự nhập không bị preset ghi đè.

`targetForDate` lấy target có effectiveFrom gần nhất không sau ngày xem. Input TDEE chỉ nằm trong state form; khi lưu, database nhận kcal/macro/ngày/kcalMode, không nhận hồ sơ cơ thể hoặc nhãn fitness goal/phương pháp gốc. Thay cùng effectiveFrom có thể sửa target đang có; lịch sử được chọn theo ngày hiệu lực, không phải audit trail bất biến của mọi lần sửa.

### 9. Personalized recommendations

- Gợi ý mục tiêu: **rule-based**, chạy các công thức trên ở client, không gửi hồ sơ cơ thể cho Gemini.
- Ước tính/hiểu câu món: **AI-generated draft**, sau đó resolver và phép tính deterministic kiểm soát số liệu nguồn thư viện.
- Gợi ý món/bữa/thực đơn theo lượng còn thiếu, sở thích hoặc lịch sử: **NOT IMPLEMENTED**. Quick list bốn Food đầu không phải recommendation engine.

### 10. Giới hạn độ chính xác

Nhập tay sai; thiếu nhãn/source ID; basis sống/chín lẫn nhau; dầu/sốt và phần ăn được; khẩu phần ước lượng; không có yield recipe; sai số nguồn/nhãn và làm tròn; AI hiểu sai tên/ý định; phiên bản Food thay trong lúc preview; giới hạn số/domain/API không đồng nhất. `Food` đã lưu bắt buộc đủ số, còn draft cho phép thiếu; không lấy thiếu làm 0 để coi tổng hoàn chỉnh. Xem các lỗi đã ghi tại H. Không có bằng chứng ứng dụng hoặc toàn bộ dữ liệu được thẩm định y khoa.

## H. Gaps, Risks, and Recommendations

Các mức bên dưới xét theo mục tiêu **bài PA#1 và MVP 8 tuần**; không tự thay mức ưu tiên trong audit kỹ thuật AI cũ. Không triển khai bất kỳ đề xuất nào trong lượt này.

| Priority | Khoảng thiếu/rủi ro | Tác động | Thay đổi nhỏ nhất được đề xuất |
|---|---|---|---|
| P0 | Chưa chốt tên và lời hứa sản phẩm | Proposal có thể mô tả MacroMate/recipe, UI lại là DietDiary/Food tổng hợp | Nhóm chọn tên dùng cho bài và tách rõ hiện có/tương lai; không đổi brand code chỉ để che khoảng thiếu. |
| P0 | Thiếu đủ ba wireframe liên tiếp và mô tả đích nút | Chưa có bộ nộp đáp ứng yêu cầu được cung cấp | Dựng/chụp đúng E; xác minh modal được tính là screen; dùng cùng một bộ dữ liệu/ngày. |
| P0 | Chưa có smoke test UI hiện hành cho flow thư viện→entry→diary | Có code không đủ chứng minh prototype thao tác được | Người có quyền chạy demo sạch, ghi ca số ở D, thử Hủy/lỗi/lưu/tải lại; không phụ thuộc Gemini. |
| P0 | Thiếu hồ sơ nộp môn học/nguồn lịch sử AI đáng kiểm tra | Có thể thiếu deliverable hoặc khai quá mức đóng góp nhóm | Viết PROPOSAL, AI-LOG, SELF_ASSESSMENT theo rubric; bổ sung MSSV/phân công và quy định dùng lại code/AI. |
| P0 nếu giữ đúng concept nhiều nguyên liệu | Chưa có recipe builder và ingredient relations | Không thực hiện trọn lời hứa thiết lập công thức một lần | Trong PA#1 ghi là đề xuất học kỳ; chỉ thiết kế/triển khai tối thiểu sau khi nhóm chốt scope, không nói đã có. Nếu thu hẹp concept sang lưu Food tổng, phải nói rõ. |
| P1 | Dữ liệu dinh dưỡng thiếu nguồn chuẩn hóa | Người dùng không biết con số từ đâu; khó bảo vệ độ chính xác | Dataset nhỏ có nguồn/đơn vị rõ và trường source provenance tối thiểu; giữ dữ liệu demo gắn nhãn. |
| P1 | Search thư viện thường chỉ includes, khác AI resolver | Cùng một tên có thể dễ tìm ở nhánh này nhưng khó ở nhánh khác | Kiểm tra tên có/không dấu và trạng thái lọc; thống nhất kỳ vọng tìm kiếm trước khi mở rộng thuật toán. |
| P1 | Profile và timezone chỉ có một phần | Proposal dễ nói quá về cá nhân hóa/lịch sử hồ sơ | MVP có thể công khai timezone Việt Nam và chỉ lưu target; nếu cần profile, bổ sung riêng có consent/validation. |
| P1 | Chưa nghiệm thu hosted hai account/hai thiết bị và manual preview concurrency | Có cấu hình RLS/version nhưng chưa đủ bằng chứng end-to-end | Kiểm chứng OAuth, CRUD, refresh, source đổi giữa preview/lưu và retry; báo xung đột rõ. |
| P1 | Chưa có frontend hosting/public demo; server local đang tắt | Người chấm không mở được localhost của nhóm | Chốt một hosting HTTPS hoặc cách chạy tái lập, sau đó kiểm tra OAuth redirect; không publish tự động trong lượt audit. |
| P1 | Migration baseline chưa đồng bộ | Khó dựng database mới bằng thứ tự tên file | Xử lý baseline một việc riêng; không db push/reset trên hosted để thử. |
| P1 | Nhánh CreateFood ví dụ trứng và AI thật khác nhau | Người dùng hiểu nhầm mọi form chưa biết macro đều dùng AI | Trong demo PA#1 đi nhánh thủ công; ghi rõ nhãn/luồng và backlog tích hợp, tránh ưu tiên sửa AI trước core. |
| P1 | 13 audit failures AI chưa xử lý | Draft có thể sai nguồn/số/ý định hoặc lỗi preview | Không dùng AI làm main flow PA#1; nếu đưa vào MVP cần sửa và kiểm thử lại trước quảng bá khả năng. |
| P2 | Voice Android chưa nghiệm thu, có thêm quyền Micro | Tốn thời gian debug OEM, ngoài yêu cầu web chính | Giữ là thử nghiệm ngoài đường demo; không coi test mock là đã chạy được iQOO. |
| P2 | Benchmark OCR/nhãn, natural language và quota phức tạp | Mở rộng scope vượt 8 tuần | Để optional/R&D; không gộp benchmark thành tính năng đã hoàn thành. |
| P2 | Realtime, biểu đồ nâng cao, backup/import/export và khôi phục archive | Có ích lâu dài nhưng không cần cho ba màn | Giữ backlog, ưu tiên sau nghiệm thu core; không biến demo local thành offline sync. |

### Các lỗi AI có bằng chứng và phạm vi ảnh hưởng

`docs/ai-edge-case-audit.md`, `tests/ai-edge-cases.audit.ts` và report artifact ghi chín nhóm sau; đây là lỗi kiểm thử/harness đã quan sát, không tự kết luận thành sự cố hosted thật:

1. Bỏ dấu có thể gộp Bơ/Bò, Cà/Cá, Đỗ/Đỏ và làm sai auto-match.
2. Quantity rất lớn/basis rất nhỏ qua parser rồi làm tính preview throw; chưa tái hiện crash UI bằng browser.
3. Macro ước tính không hợp lý theo khối lượng vẫn có thể được nhận.
4. Intent `clarify` có thể sửa số dù giữ đúng ID.
5. Sửa lượng có thể mất nguồn người dùng đã chọn nếu AI đổi tên ngắn.
6. Retry cache có thể trả preview Food version cũ; commit server vẫn kiểm tra version.
7. Adapter AI có đường `Number(null)` thành 0; schema hosted NOT NULL, chưa thấy null thật trên hosted. Không quy lỗi này cho mọi adapter: repository chính có kiểm tra kiểu số chặt hơn.
8. Một Food hợp lệ theo SQL nhưng vượt ngưỡng draft có thể chặn toàn bộ analysis.
9. Error message dài khiến client mất code/countdown và báo lỗi kết nối chung.

Quota AI hiện là Map theo UID trong bộ nhớ isolate: khoảng cách 5 giây, tối đa 30 lượt/ngày UTC theo isolate, cache 5 phút; chưa phải quota tập trung bền vững. Backend đọc tối đa 501 món để phát hiện thư viện vượt 500. Không hứa mọi thiết bị chia sẻ hạn mức chính xác toàn cục hoặc AI không bao giờ hết quota.

### Mâu thuẫn/độ cũ của tài liệu cần người hoàn thiện bài lưu ý

- `docs/data-model.md` vừa mô tả schema hiện có vừa chứa entity/cột đề xuất như Serving, EstimationDraft, Photo tổng quát, preparation/sources/method inputs. Không lấy bảng thiết kế đó làm schema đã triển khai.
- `docs/nutrition.md` có câu nguồn/AI chưa triển khai và số test cũ; thực tế AI draft đã có deployment/log thật ở nhánh nhập câu, nhưng nhánh tạo món ví dụ trứng vẫn chưa nối Gemini.
- `docs/prototype-validation.md`, `online-validation.md` và ảnh cũ mô tả các mốc trước; không chuyển kết luận QA cũ thành QA bản hiện hành.
- README/rules mới và artifact mới hơn là cơ sở trạng thái test; audit này không sửa các tài liệu cũ theo yêu cầu chỉ phân tích.

## I. PA#1 Deliverable Readiness

Không tìm thấy các file tên chính xác `PROPOSAL.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md` hoặc bộ wireframe trong cây dự án đã kiểm tra. Không truy cập được tài liệu của nhóm ở nơi khác nên đây không phải khẳng định chúng không tồn tại ngoài workspace.

| Deliverable | Current readiness | Available evidence | Missing work |
|---|---|---|---|
| PROPOSAL.md | Chưa có file nộp; nguyên liệu mô tả khá đầy đủ | brief, architecture, report A/F/H | Tên nhóm/MSSV, problem/persona/scope và chính xác mức recipe; cấu trúc theo rubric chính thức; dẫn nguồn/chia phần AI. |
| Three wireframes | Chưa đủ; đã xác định được đúng flow để vẽ | E; App library/diary và EntryDialog; ảnh prototype cũ | Ba hình/file thống nhất phiên bản, liên kết nút, trạng thái và dữ liệu; xác nhận modal là screen hợp lệ. |
| Screen descriptions | Có nội dung dự thảo chi tiết trong E, chưa là hồ sơ nộp riêng | Mục đích, thành phần, hành động/đích và code mapping ở E | Ánh xạ ID màn/nút sang hình cuối; rà rubric, nhóm kiểm tra lại flow. |
| AI-LOG.md | Chưa có; có lịch sử hội thoại và artifacts hỗ trợ một phần | K, docs AI/benchmark, rules/brief | Ghi tool/model/prompts thực có thể xác minh, kết quả chấp nhận/sửa/bỏ, người kiểm tra; không bịa prompt hoặc tác giả. |
| SELF_ASSESSMENT_REPORT.md | Chưa có | Bảng trạng thái, bằng chứng và giới hạn trong báo cáo | Rubric chính thức, tự đánh giá của từng thành viên, vai trò/đóng góp thực tế, rủi ro và khai báo AI. Không chấm điểm cuối trong audit. |

**Mức sẵn sàng:** đủ nền để chuẩn bị PA#1 quanh core Food library trong thời gian còn lại, nhưng chưa phải bộ nộp hoàn chỉnh và không đủ cơ sở chấm điểm. `brief.md`, `design.md` hay report này không tự thay thế các file mà đề chính thức yêu cầu.

## J. Available Screenshots and Project Assets

### Ba màn tốt nhất để capture

| Màn | Route thực và thao tác đến màn | Trạng thái cần có | Asset/capture cần làm |
|---|---|---|---|
| 1. Thư viện món | `/` sau login hoặc `/?demo=1` → nav Thư viện món | Ít nhất một Food, filter all, tìm kiếm rỗng; có Food mẫu Mì trứng nếu dùng fixture | Chụp thư viện hiện hành; chưa thấy ảnh riêng màn này trong artifacts đã kiểm tra. |
| 2. Modal lượng/ngày | Giữ URL → `Ghi món này` | Mì trứng 150 g, cùng ngày với flow, preview hợp lệ | Chụp modal có nút Hủy/Thêm món này; không dùng modal AI chưa chọn nguồn thay thế. |
| 3. Nhật ký sau ghi | Submit thành công → state diary, cùng URL | Baseline và một entry mới, target đã xác định | Chụp dòng mới và tổng; số ví dụ ở D/E. |

### Tài sản hiện có

| Đường dẫn | Đã xem/đọc được gì | Khả năng dùng cho PA#1 |
|---|---|---|
| `artifacts/desktop-preview.jpg` | Ảnh desktop nhật ký bản cũ xanh đậm, 4 dòng fixture, còn khẩu hiệu/khối trang trí | Tư liệu lịch sử; không đại diện palette/copy hiện hành và không đủ ba màn. |
| `artifacts/mobile-preview.jpg` | Ảnh mobile nhật ký cũ tương ứng, bottom nav | Tham khảo responsive cũ, cần chụp lại nếu dùng nộp. |
| `artifacts/google-login-preview.png` | Login cũ còn câu chỉ tài khoản được cấp quyền dùng | Không dùng làm bằng chứng policy hiện tại; không thuộc ba màn flow được chọn. |
| `design.md`, `design-system/dietdiary/MASTER.md` | Mô tả UI/design system; tokens trong `src/ui.css` | Dùng để giữ bố cục/màu nhất quán; không phải wireframe file xuất sẵn. |
| `public/favicon.svg`, Android icon/resources | Nhận diện DietDiary và assets kỹ thuật | Có thể dùng nếu nhóm chốt giữ brand; không tự đổi sang MacroMate. |
| `src/data/sample.ts` | Fixture 5 Food/4 entries/target 2000 kcal | Phù hợp demo có nhãn và tính số nhất quán, không phải dataset dinh dưỡng chuẩn. |
| `artifacts/android/DietDiary-0.1.0.apk`, `0.1.1.apk`, `0.1.2.apk` và checksum | Có APK cá nhân theo lịch sử build | Không thay thế demo web hoặc ba wireframe; 0.1.2 voice cần thử thật. |
| `docs/*validation*`, `docs/ai-edge-case-audit.md`, `artifacts/test-voice-0.1.2.txt` | Kiểm chứng lịch sử và lỗi còn mở | Dẫn làm bằng chứng có giới hạn, không ghi là chạy mới trong audit. |
| `scripts/*label-benchmark*`, `docs/nutrition-label-benchmark.md` | Nghiên cứu API quét nhãn riêng | Chỉ là tài sản R&D, chưa là màn app. |

Không tìm thấy Figma link/file, ba ảnh wireframe liên tiếp hoặc clickable prototype riêng trong phạm vi local đã đọc. Hội thoại có các ảnh do người dùng gửi nhưng không tự coi tất cả ảnh đính kèm trong máy là assets đã được đóng gói nộp.

### Live demo và cách tái lập

- Chưa thấy URL frontend public được chốt. Lúc audit, cổng `5173` không có listener; `http://127.0.0.1:5173/` không phải live demo hiện đang được xác minh chạy. Supabase hosted có schema/function nhưng không thay frontend hosting.
- Người thực hiện capture cần Node/npm, dependencies theo lockfile và chạy `npm.cmd ci` nếu thiếu, sau đó `npm.cmd run dev`. Các lệnh này là hướng dẫn, **không được chạy để thay môi trường trong lượt audit**.
- Demo tại `http://127.0.0.1:5173/?demo=1`; không yêu cầu Google/Secrets. App tự tạo sample nếu chưa có localStorage của demo; dữ liệu cũ có thể đổi màn. Khi cần dữ liệu sạch, dùng môi trường demo được người thử đồng ý hoặc công cụ reset mẫu chỉ trong demo, không đụng online.
- Online tại `/` cần Supabase URL/Publishable key trong môi trường, Google provider và OAuth redirect đúng origin, migrations/grants/RLS/Storage phù hợp. Không đưa key bí mật vào bài nộp.
- Giữ port/origin ổn định khi thử auth. Thư viện/diary/targets là state nội bộ, không có URL riêng; reload có thể về diary và mất form chưa lưu.
- Không chạy `db push/reset` theo tên file hiện tại: initial SQL legacy không cùng baseline hosted. History hosted đọc được chỉ có `food_images` và `add_library_entries`; initial/allow_google_accounts đã được áp dụng theo cách khác trong lịch sử.
- Để tái lập main flow PA#1, không cần Gemini, speech service, camera hoặc Android SDK.

## K. Previous AI Contributions

### Công cụ/model có thể xác nhận

- **OpenAI Codex:** trợ lý lập trình trong hội thoại và tài liệu dự án. Không có metadata đầy đủ chứng minh model/effort cho từng lượt; **Needs confirmation from team**. Không lấy model ở một ảnh giao diện làm model của toàn bộ quá trình.
- **Gemini API:** provider runtime của chức năng draft, backend mặc định `gemini-3.8-flash`; Secret có thể override model nên giá trị runtime ngày audit không được xác nhận bằng cách đọc Secret. Có lịch sử người dùng xác nhận nhận draft thật và log/deployment trước đó; lượt audit không gửi request model mới.
- **GPT-4o mini:** chỉ có bằng chứng từ benchmark đọc nhãn riêng; tài liệu ghi response model `gpt-4o-mini-2024-07-18`. Không đồng nghĩa model này đang chạy NLP diary hoặc là model đã viết toàn bộ app.
- **UI/UX Pro Max:** skill/hướng dẫn thiết kế được người dùng yêu cầu; không phải một dịch vụ LLM hoặc thư viện runtime tự sinh UI trong app.

### Các đóng góp và cách con người định hướng

| Nhóm công việc | Đóng góp AI có bằng chứng | Quyết định/chỉnh sửa từ con người | Trạng thái/nguồn kiểm tra |
|---|---|---|---|
| Làm rõ yêu cầu | Hỏi về auth, đơn vị, mục tiêu, diary, ước tính; soạn brief/rules/tài liệu | Chủ dự án chọn Google, online, tiếng Việt, cá nhân hóa thư viện và cho cập nhật docs khi yêu cầu đổi | Hội thoại; `brief.md`, `AGENTS.md`, docs. |
| Prototype web và tính toán | Hỗ trợ React UI, domain scale/tổng/snapshot/target và test | Người dùng yêu cầu bỏ lời sáo rỗng, thay nền xanh sang đen; chốt hệ số macro cụ thể | `App.tsx`, `ui.css`, `nutrition.ts`, `tdee.ts`, `macros.ts`, design system. |
| Backend và bảo vệ dữ liệu | Hỗ trợ thiết kế/nối Supabase Auth, repository/store, migrations/RLS/Storage | Chủ dự án chọn Supabase thay vì tự dựng Node backend; mở từ một Google account sang mọi Google account với dữ liệu riêng | Migrations, client/repository, hosted metadata. Không gán toàn bộ code cho riêng AI nếu thiếu Git/history tác giả. |
| Ảnh món | Hỗ trợ upload private, resize, picker/drop/paste và hiển thị nhật ký | Người dùng yêu cầu copy/kéo thả, có ảnh trong món đã ăn và thumbnail lớn hơn | PhotoPicker, photos/image-file, food_images migration, hội thoại. |
| NLP/Gemini | Đề xuất pipeline, draft schema/resolver, preview/chọn nguồn/commit món thư viện | Chủ dự án yêu cầu LLM hiểu món mới, chấp nhận lượng mơ hồ; chọn Gemini Free và mọi câu tự nhiên qua AI, bác cách chỉ vá matcher từng ví dụ | Edge/shared code, AiFoodDraft, docs natural-language. Nhiều hạn chế còn mở. |
| Kiểm thử AI | Tạo audit edge cases, replay và chuỗi mock/PGlite | Người dùng phản biện việc báo riêng bộ thường toàn xanh; yêu cầu kiểm tra kỹ tổng thể | `scripts/run-tests.mjs` hiện gồm audit, trả fail nếu còn lỗi; 13 lỗi không bị sửa assertion để che. |
| Log debug | Hỗ trợ ghi file dev được validate/redact | Người dùng muốn tự lưu file trong thư mục thay bảng log trên web | `ai-debug-server.ts`, `src/data/ai-debug-file.ts`, rules. Raw logs không nên nộp nguyên trạng vì có nội dung cá nhân. |
| Android | Hỗ trợ Capacitor, deep link Google, script build và APK | Người dùng yêu cầu APK cá nhân trước, chưa sửa AI; tự cấu hình redirect theo hướng dẫn | Android source, build logs/checksums, docs android-personal. Chưa nghiệm thu mọi tính năng thật. |
| Voice | Hỗ trợ nói thành chữ vào pipeline cũ | Người dùng chọn speech hệ thống thay gửi audio Gemini; báo lỗi trên iQOO Neo 10; chọn đổi sang SpeechRecognizer trong app và xin Micro | 0.1.1 Activity đã được thay ở 0.1.2; 33 test speech mock, chưa xác nhận thu tiếng trên máy. |
| Quét nhãn | Hỗ trợ đánh giá provider/benchmark tách rời | Người dùng chấp nhận ngân sách giới hạn cho quét nhãn, chưa chốt provider/UI production | scripts và báo cáo benchmark; không phải tính năng đã ship trong app. |
| Báo cáo PA#1 này | Đọc code/schema/flows, kiểm tra metadata hosted và phép tính fixture, soạn phân tích A–K | Người dùng đưa task và yêu cầu chỉ phân tích, không sửa ứng dụng | File này; chưa có người trong nhóm xác nhận rubric, phân công hoặc nội dung cuối. |

### Những đề xuất đã bị sửa/thu hẹp hoặc chưa được chốt

- Chỉ một tài khoản Google → đã đổi thành mọi Google account với dữ liệu riêng.
- Xử lý nhập câu chỉ dựa parser/matcher → người dùng yêu cầu LLM cho mọi câu; parser cũ còn module/test, không phải tính năng NLP hiện hành hoàn chỉnh.
- Cố ép biết gram cho mọi khẩu phần → người dùng chấp nhận sai số hợp lý và duyệt draft cuối.
- UI có khẩu hiệu/nền xanh đậm → đã đổi theo chỉ đạo trực tiếp; ảnh cũ không còn đại diện hiện trạng.
- Log trên web → đã chuyển sang file dev local theo yêu cầu.
- Hộp thoại voice ngoài → đã đổi sang nhận ngay trong app theo lựa chọn mới; không được tự suy là đã sửa xong trên thiết bị thật.
- Supabase so với Node backend, vector search/FastAPI/Chroma/Milvus, OTA updater, hosting công khai, recipe schema và provider quét nhãn: nhiều ý được bàn nhưng chưa được phép ghi là triển khai/đã chốt chỉ vì từng được đề xuất.

### Cách chuyển thành AI-LOG.md trung thực

Nhóm nên ghi từng lượt có thể truy xuất: ngày, tool/model nếu xác nhận được, prompt thật hoặc tóm tắt có gắn nhãn, đầu ra, phần chấp nhận/sửa/bỏ, ai kiểm tra và bằng chứng. Không phục dựng prompt giả để lấp lịch sử; mục thiếu ghi **Needs confirmation from team**. Không gán số giờ, tỷ lệ code hay tác giả từng file nếu chưa có bằng chứng. Cần kiểm tra chính sách môn về dùng lại sản phẩm đã phát triển trước PA#1 và mức trợ giúp AI được phép.

### Executive Summary

DietDiary đã có luồng thư viện món → chỉnh lượng → ghi nhật ký → xem tổng kcal/macro, cùng Google Auth, PostgreSQL/RLS, mục tiêu dinh dưỡng và ảnh riêng tư. Tuy nhiên, dữ liệu Food hiện lưu số tổng, chưa có recipe builder nhiều nguyên liệu hoặc catalog nguyên liệu chuẩn; vì vậy mới hỗ trợ một phần concept MacroMate. AI/voice là phần mở rộng, còn thiếu kiểm chứng và có 13 audit failures AI đã ghi nhận. Audit đọc metadata hosted, đối chiếu Edge Function với source và kiểm tra phép tính fixture trong bộ nhớ; không sửa ứng dụng hoặc dữ liệu thật. Server local hiện không chạy, ảnh có sẵn là UI cũ, chưa đủ bộ nộp. PA#1 nên chọn thư viện → modal khẩu phần → nhật ký cập nhật; cần chốt tên/scope, dựng ba wireframe liền mạch, kiểm tra flow hiện hành và hoàn thiện tài liệu/AI disclosure theo rubric chính thức.

### The best main flow for PA#1

**Chọn một món có số liệu đã lưu trong thư viện → xác nhận lượng/ngày và preview → ghi nhật ký → thấy tổng ngày/mục tiêu cập nhật.** Không phụ thuộc AI hoặc voice; recipe nhiều nguyên liệu phải ghi là phần tương lai nếu nhóm giữ concept đó.

### The three recommended screens

1. **Thư viện món ăn** — `App`, `page='library'`.
2. **Thêm vào nhật ký: lượng/ngày và preview** — `EntryDialog`, modal đã có.
3. **Nhật ký ngày sau khi thêm** — `App`, `page='diary'`.

### Top five missing items, prioritized

1. **P0:** rubric chính thức, tên/định vị MacroMate–DietDiary và phạm vi được nhóm xác nhận.
2. **P0:** bộ ba wireframe/hình cùng flow, kèm đích đầy đủ của các nút và xác nhận modal hợp lệ.
3. **P0:** smoke test UI hiện hành với dữ liệu/ngày nhất quán và cách mở demo cho người chấm.
4. **P0:** PROPOSAL.md, AI-LOG.md, SELF_ASSESSMENT_REPORT.md cùng thông tin/phân công thực tế của nhóm.
5. **P0 cho concept recipe / P1 nếu thu hẹp thành Food library:** thiết kế/triển khai món gồm nhiều nguyên liệu và nguồn số liệu đáng kiểm tra; hiện chưa có.

### Questions the development team must answer

1. Tên nộp chính thức là MacroMate hay DietDiary? Có giữ lời hứa tạo công thức từ nguyên liệu, hay thu hẹp thành thư viện món có số liệu tổng?
2. Rubric/đề chính thức đầy đủ nằm ở đâu? Modal có được tính là một trong ba screen? Yêu cầu định dạng/hình/link prototype cụ thể thế nào?
3. Môn học có cho dùng lại code đã phát triển trước bài và mức trợ giúp AI hiện tại không? Nhóm cần khai báo thế nào?
4. Thành viên/MSSV và đóng góp thực tế của từng người là gì? Ai chịu trách nhiệm kiểm chứng từng phần, không chỉ tạo code?
5. MVP có bắt buộc recipe builder, lưu hồ sơ cơ thể và data source chuẩn không? Nếu có, dữ liệu nguyên liệu/yield/source lấy từ đâu và quản lý đơn vị thế nào?
6. Dùng fixture có nhãn hay một tài khoản demo riêng cho ba màn? Ai thực hiện capture và kiểm tra tổng số khi chưa có browser QA hiện hành?
7. Có bắt buộc public demo/hosting HTTPS không? Nhóm chọn cách triển khai nào và ai giữ cấu hình/Secrets?
8. AI, voice và OCR có được coi là ngoài scope đánh giá core để dành thời gian hoàn thiện flow thư viện không?
9. Những tài liệu nộp đã có ở ngoài workspace chưa? Tool/model và các prompt AI còn thiếu metadata có thể xác nhận từ lịch sử nào?

Các câu hỏi này dành cho người hoàn thiện bài; không cản việc dùng báo cáo phân tích hiện trạng. Không có thay đổi sản phẩm hoặc điểm số cuối được tự chốt trong báo cáo.
