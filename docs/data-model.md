# Mô hình dữ liệu đề xuất

## Ghi độc lập và kho tra cứu

Ngày 2026-12-07. Ba migration đã được nghiệm thu với hai tài khoản Google trên Supabase QA và áp dụng lên Supabase chính. Đã xác minh quyền tra cứu, năm bản ghi xuất bản và RPC ghi trực tiếp bằng giao dịch hoàn tác. Xem [bàn giao](../openspec/changes/DIETDIARY-APPLY-HANDOFF.md).

- `diary_entries.food_id` có thể null cho món nhập trực tiếp hoặc món ghi từ **Tra cứu**. Các dòng liên kết tiếp tục dùng FK `(user_id, food_id)` và trigger tạo snapshot từ món của chính tài khoản.
- RPC tạo snapshot độc lập với tên, cơ sở, đơn vị và đủ bốn chỉ tiêu. Trường `snapshot.id` vẫn có giá trị để tương thích bộ đọc cũ. Cột `quantity` cùng đơn vị với `snapshot.basisUnit`. Chỉ ngày và lượng thay đổi khi sửa một dòng đã lưu.
- `nutrition_catalog` là tập dữ liệu dùng chung, có khóa nguồn FDC, phiên bản, chỉ mục tìm kiếm và cờ phát hành. Tài khoản Google được đọc các dòng phát hành. Chỉ người vận hành có quyền nhập lô. Từ 2026-12-07, bản ghi xuất bản phải vượt qua bộ lọc chênh lệch kcal và kiểm tra tổng khối lượng macro.
- Bản ghi USDA của kho chung có `owner_user_id` rỗng. Bản ghi của Viện Dinh dưỡng thuộc kho riêng với `source_provider = 'nin'` và ID chủ sở hữu. Khóa lô gồm nguồn, mã món và chủ sở hữu. `app_private.nutrition_catalog_access` kiểm soát quyền kho riêng. Ràng buộc đọc và hai thao tác tạo snapshot cùng kiểm tra quyền trên máy chủ.
- Bản sao cá nhân lưu nguồn trong `foods.catalog_origin`. Dòng ghi trực tiếp từ kho lưu nguồn trong `snapshot.catalogOrigin`. Bản sao và nhật ký dùng số liệu đã xác nhận khi kho cập nhật. Xem [luồng nguồn và cách nhập](nutrition-catalog.md).

Cập nhật yêu cầu 2026-11-12: nhiều Serving cho mỗi Food đã được chủ dự án yêu cầu, không còn chỉ là ý tưởng tương lai. Đã triển khai Food.servings JSONB cùng hàng Food, validator/CHECK và snapshot mới; không có bảng Serving riêng; xem [cập nhật và khẩu phần](updates-and-servings.md). Mô tả OCR tự sinh được bỏ khỏi luồng mới; không tiếp tục dùng mô tả làm nơi lưu provenance. Source enum vẫn giữ tương thích client cũ.

Mốc 2026-10-27: OCR đã thêm hai bảng private label_scan_policy/label_scan_requests và RPC backend-only để giữ chỗ hạn mức 20/ngày,600/tháng toàn app. Không có ảnh/nội dung OCR trong ledger. Food nhãn đã xác nhận vẫn dùng schema cũ, source_kind manual để giữ tương thích APK/Windows cũ; snapshot không đổi. Xem [triển khai OCR](nutrition-label-implementation.md).

Ngày cập nhật: 2026-10-14. Đây là mô hình tổng thể cho yêu cầu trong brief.md. Schema bước đầu tại supabase/migrations/202610130001_initial.sql đã được kiểm thử PostgreSQL cục bộ và kiểm tra tồn tại trên Supabase hosted. Legacy initial/allow_google_accounts chưa baseline; migration food_images đã có history khớp file. Không chạy lại initial SQL. Serving hiện là phần tử trong Food.servings; EstimationDraft và Photo tổng quát vẫn là thiết kế tương lai.

Schema có public.profiles, public.foods, public.diary_entries, public.nutrition_targets và bảng app_private.members cũ. Quyết định mới: bỏ duyệt membership; migration allow_google_accounts kiểm tra Google identity và auth.uid() = user_id trên mọi bảng public. Bảng members giữ lại, không còn quyết định quyền. Diary snapshot được trigger tạo từ món của chính chủ sở hữu, giữ bất biến khi sửa lượng/ngày. Sửa đồng thời dùng version do database tăng và điều kiện version trong repository. Đã xác nhận thêm món/dòng nhật ký trên hosted, chưa kiểm chứng đầy đủ CRUD/hai thiết bị. Xem docs/architecture.md.

## Các thực thể

Ảnh đại diện thư viện hiện triển khai bằng foods.photo_path nullable và bucket private food-images; không tạo bảng Photo riêng. Path gắn với user_id/food_id, server kiểm tra ownership và object tồn tại. Không lưu path/data URL ảnh vào snapshot nhật ký. Bảng Photo tổng quát, photo_id và ảnh dòng nhật ký bên dưới vẫn là thiết kế tương lai. Xem [ảnh thư viện](food-images.md).

Bộ tính TDEE hiện chỉ giữ thông tin cơ thể trong form. Sau xác nhận, lưu DailyTarget/NutritionTarget hiện có (kcal explicit, macro và ngày hiệu lực); không tạo Profile cơ thể hay gửi AI. Phương pháp/đầu vào tính không được lưu trong schema bước đầu; các cột provenance bên dưới vẫn là thiết kế tương lai.

| Thực thể | Nội dung chính |
| --- | --- |
| Profile | user_id từ Google Auth, timezone; mặc định đề xuất Asia/Ho_Chi_Minh |
| Food | id, user_id, name, basis_quantity, basis_unit, kcal, protein_g, carbs_g, fat_g, preparation, source_kind, sources, assumptions, photo_id, archived_at, version |
| Serving (Food.servings) | id, label, quantity theo basis_unit; danh sách JSONB thuộc hàng foods, quyền và version cùng Food; ví dụ một ly = 250 ml |
| EstimationDraft | id, user_id, thông tin món đã nhập, nguyên liệu, cách nấu, giả định, kết quả hiện tại, revision, trạng thái và thời điểm xác nhận |
| DiaryEntry | id, user_id, diary_date, food_id tùy chọn, quantity, unit, snapshot dinh dưỡng/tên/cơ sở/quy đổi/nguồn, photo_id, version, created_at, updated_at |
| NutritionTarget | id, user_id, effective_from, kcal_target, protein_g, carbs_g, fat_g, kcal_mode, derived_kcal, method, method_version, inputs khi cần |
| Photo | id, user_id, storage_path riêng tư, MIME, kích thước, liên kết món hoặc dòng nhật ký |

## Cơ sở và đơn vị

- Food.basis_quantity > 0; basis_unit là g hoặc ml. Khẩu phần chưa biết g/ml có thể dùng basis_unit = serving, nhưng phải ghi rõ định nghĩa; không tự quy đổi vật lý.
- Ví dụ trên 100 g: basis_quantity=100, basis_unit=g. Macro là lượng dinh dưỡng cho chính 100 g đó.
- Cùng món có thể có khẩu phần quy đổi: một hộp = 180 g. Quy đổi riêng theo món, không dùng chung cho mọi hộp/tô/ly.
- Nếu chỉ biết macro cho một tô, cho nhập 0.5 hoặc 1.5 tô; không cho hiển thị giá trị trên 100 g khi chưa biết khối lượng.
- Khối lượng sống và chín là hai cơ sở khác nhau; lưu preparation/ghi chú để tránh dùng sai.
- Một loại chất lỏng không mặc định có 1 ml = 1 g. Chỉ đổi khi có hệ số mật độ riêng và cơ sở phù hợp.

## Tính dòng nhật ký

Sau khi đổi đơn vị hợp lệ về cơ sở món:

```text
factor = consumed_quantity / basis_quantity
entry_kcal = food_kcal * factor
entry_protein_g = food_protein_g * factor
entry_carbs_g = food_carbs_g * factor
entry_fat_g = food_fat_g * factor
```

Lưu snapshot đủ để tái tính dòng khi sửa lượng, không phụ thuộc vào phiên bản Food mới nhất. Không scale tiếp từ số đã làm tròn của lần sửa trước.

Tổng ngày = tổng các dòng của user_id và diary_date. Chỉ làm tròn ở UI; đề xuất kcal nguyên và macro một chữ số thập phân. Không tự làm tròn từng dòng trước khi cộng.

### Món có nhiều thành phần đã lưu

- Ví dụ 100 g mì trứng sống + 70 g ham: scale mỗi Food bằng cơ sở tương ứng rồi cộng kcal/P/C/F. Nếu cả hai có cơ sở 100 g thì tổng = dinh dưỡng mì + 0.7 × dinh dưỡng ham.
- 100 g mì tươi/sống không đồng nghĩa 100 g mì khô; dùng mô tả bản ghi, không chỉ dựa từ “sống”. Nếu basis/preparation không khớp, hỏi lại cơ sở trước khi tính.
- Dầu/sốt bổ sung được ghi riêng, tránh cộng thêm nếu đã nằm trong số liệu món lưu.
- MVP có thể dùng hai DiaryEntry, không cần schema công thức mới. Nếu bổ sung tổ hợp sau, lưu component snapshot và tránh cộng cả dòng tổng lẫn thành phần vào tổng ngày.

## Calories và macro

```text
derived_kcal = 4 * protein_g + 4 * carbs_g + 9 * fat_g
delta_kcal = entered_kcal - derived_kcal
```

- Mục tiêu có kcal_mode = derived hoặc explicit. Derived được tính tự động; explicit giữ kcal người dùng nhập và hiện chênh lệch.
- Hiển thị số chênh lệch khi khác nhau ở độ chính xác đang hiển thị; ngưỡng cảnh báo nổi bật có thể điều chỉnh sau. Chênh lệch không tự chặn lưu.
- Với món ăn, giữ kcal nhập/nguồn; không bắt bằng 4/4/9. Nhãn thực phẩm có thể có làm tròn và yếu tố năng lượng khác.
- Các giá trị số phải hữu hạn, không âm; lượng ăn phải dương. Cho macro bằng 0 khi người dùng/nguồn xác định thật sự bằng 0.
- Null = chưa biết. Không cộng tổng thiếu như thể hoàn chỉnh; để draft hoặc báo thiếu cho người dùng.

## Ngày và lịch sử

- diary_date lưu ngày lịch dạng YYYY-MM-DD; timestamp lưu riêng. Không suy lại ngày lịch từ UTC mỗi lần render.
- Đổi timezone không tự dời các dòng đã gắn ngày. Khi ghi mới dùng timezone hiện tại.
- Thay mục tiêu tạo phiên bản có effective_from. Mục tiêu của một ngày là phiên bản gần nhất có effective_from <= ngày đó.
- Mặc định áp dụng mục tiêu mới từ hôm nay, không hồi tố. Sửa ngày hiệu lực phải là hành động rõ ràng.
- Food sửa hoặc archive không cascade xóa DiaryEntry; snapshot giữ nhật ký đọc được.

## Bản nháp ước tính

```text
collecting -> estimating -> review -> confirmed
review -> collecting/estimating/review (bổ sung hoặc sửa)
collecting/estimating/review -> cancelled
```

- Lỗi provider trả về trạng thái có thể thử lại và giữ input/revision trước đó, không tự confirmed.
- Chỉ confirmed tạo Food; xử lý xác nhận idempotent để bấm hai lần/retry không tạo hai món.
- Response cũ không được ghi đè revision mới. Hiện rõ khi kết quả đang tính dựa trên nội dung trước lần chỉnh gần nhất.
- Sau khi thay input, kết quả cũ phải được đánh dấu chưa cập nhật; không cho lưu nhầm như bản cuối.
- Có thể lưu draft riêng để tránh mất khi lỗi; chính sách giữ hội thoại lâu dài chưa chốt, không mặc định lưu mọi nội dung vô hạn.

## Đồng bộ và quyền

- Server là nguồn dữ liệu chính ở bản online; tải lại/refetch là mức đồng bộ tối thiểu, realtime chưa bắt buộc.
- Dùng version/updated_at cho kiểm tra xung đột khi hai thiết bị cùng sửa. Không âm thầm ghi đè bản mới hơn.
- Mọi query/mutation phải được kiểm tra quyền sở hữu; foreign key không được nối món/ảnh của tài khoản khác.
- Cache bản nháp và món riêng phải tách theo người dùng và xóa khỏi phiên thiết bị khi đăng xuất.
- Ảnh dùng storage riêng tư, URL có thời hạn hoặc cơ chế tương đương; không public bucket chứa nhật ký.

## Ví dụ kiểm chứng tối thiểu

- Món trên 100 g, ăn 150 g → nhân tất cả dinh dưỡng với 1.5.
- Nước trên 100 ml, uống 250 ml → nhân 2.5, không suy ra gram.
- Một khẩu phần = 180 g, ăn 0.5 khẩu phần → 90 g; thiếu quy đổi thì không cho chọn g.
- Sửa Food từ 200 thành 220 kcal/100 g không thay dòng cũ 150 g = 300 kcal; dòng mới dùng 330 kcal.
- Đổi diary_date chuyển dòng và cập nhật tổng cả ngày cũ lẫn ngày mới.
- P=100, C=200, F=60 → 1740 kcal; explicit=1800 giữ 1800 và hiện +60 kcal.
