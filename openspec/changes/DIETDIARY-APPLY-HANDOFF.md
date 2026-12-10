# Bàn giao triển khai ghi món và tra cứu dinh dưỡng

## Phạm vi

- `log-food-directly` thêm chế độ nhập trực tiếp trong hộp ghi món. Món chỉ nằm trong nhật ký, có đủ kcal, protein, carbs và fat. Số 0 được chấp nhận khi người dùng nhập rõ.
- `add-nutrition-catalog` thêm tab **Tra cứu** vào điều hướng chính trên web, Windows và Android. Kho chung cho phép tạo bản sao để chỉnh trong **Thư viện món** hoặc ghi độc lập vào ngày đã chọn.
- Đọc tám file trong hai thư mục change. Cập nhật từng mục trong `tasks.md` sau khi có kết quả kiểm tra tương ứng.

## Phần đã triển khai

| Phần | Điểm vào |
| --- | --- |
| Ghi trực tiếp | `src/components/DirectEntryForm.tsx`, `src/components/EntryDialog.tsx`, `src/domain/direct-entry.ts` |
| Tab và xác nhận tra cứu | `src/components/CatalogPage.tsx`, `src/components/CatalogEstimate.tsx`, `src/App.tsx` |
| Lưu online và đồng bộ dữ liệu đã xác nhận | `src/data/supabase/repository.ts`, `src/data/supabase/online-store.ts`, `src/Root.tsx` |
| Kho, RPC, seed | Ba migration ngày 2026-12-06 bên dưới |
| Lô nguồn và cách nhập | [nutrition-catalog.md](../../docs/nutrition-catalog.md) |
| Kiểm thử trọng tâm | `tests/direct-entry.test.ts`, `tests/nutrition-catalog.test.ts`, `tests/online-store.test.ts` |

- Dòng độc lập có `food_id = null`. Snapshot vẫn có đủ trường `Food` để bộ đọc cũ tính được. Bản sao catalog giữ nguồn riêng trong `foods.catalog_origin`. Khi ghi từ catalog, snapshot giữ nguồn và phiên bản lúc xác nhận.
- Catalog dùng chung có năm bản ghi USDA đã đối chiếu. Hai biến thể ức gà có dữ liệu riêng. Phở bò tái và Oishi bí đỏ chưa có kết quả phù hợp.
- Cả hai thao tác từ catalog dùng mã thử lại ổn định. RPC trả lỗi `P0002` khi nguồn đổi hoặc bị ẩn. App giữ hộp thoại và cho tải dữ liệu mới để xác nhận lại.
- Repo có nhiều sửa đổi từ trước đợt này. Giữ các thay đổi hiện tại khi tiếp tục.

## Đã xác minh ngày 2026-12-06

- `npm.cmd run build`, `npm.cmd run typecheck` và `npm.cmd run lint` đạt. `npm.cmd test` có bộ thường 249/249 đạt và audit AI 238/251 đạt, tổng 487/500. Lệnh trả mã 1 do 13 ca audit đã biết. Trình chạy đã đặt rõ định dạng báo cáo để tổng hợp đúng cả khi Node chọn định dạng khác theo terminal.
- PGlite kiểm tra hai tài khoản Google mô phỏng cùng tìm trong kho và lưu bản sao, ghi vào nhật ký riêng, đọc lại đúng dữ liệu sau khi kết thúc giao dịch. Kiểm tra tài khoản thiếu Google bị từ chối, kho chỉ đọc, chỉ mục GIN, lô vượt 1.000 dòng bị từ chối, truy vấn giới hạn 24 kết quả, nhập lặp, tăng phiên bản, bỏ dòng thiếu macro, giữ số 0 và thử lại sau mất phản hồi hoặc thay đổi nguồn.
- Web ở 1.280 px và 360 px đã kiểm tra bốn mục điều hướng, tab đang chọn, trạng thái tải/lỗi/trống, giữ đơn vị, lượng và ngày khi lỗi mạng hoặc khi yêu cầu xem lại nguồn. Web demo đã kiểm tra cả phần đã ăn, ghi 150 g ức gà ra 180 kcal, tạo và chỉnh bản sao, sửa lượng, đổi ngày, xóa dòng và tải lại. Dòng liên kết lấy ảnh thư viện. Dòng độc lập dùng biểu tượng dự phòng ngay cả khi trùng mã với một món có ảnh.
- Bản web mới và phần giao diện trích từ bản Windows cài đặt 0.1.2 và APK 0.1.8 đều tải cùng dữ liệu qua API mô phỏng và hiển thị đúng ba dòng, lượng tương ứng 100 g, 50 g và 150 g, tổng 490 kcal. Đã chạy thêm mã đóng gói của Windows 0.1.2 trong Electron với hồ sơ demo cô lập và đối chiếu cùng kết quả.
- Đối chiếu cả năm mã, tên gốc và bốn chỉ tiêu với CSV USDA SR Legacy tháng 4/2018. Tạo lại SQL seed từ JSON cho kết quả khớp. Xem [nguồn và quy trình nhập](../../docs/nutrition-catalog.md).

## Thứ tự migration

1. `supabase/migrations/20261206080000_direct_diary_entries.sql`
2. `supabase/migrations/20261206090000_nutrition_catalog.sql`
3. `supabase/migrations/20261206091000_seed_nutrition_catalog.sql`

Áp dụng sau schema đang có, gồm quyền Google, ảnh, RPC ghi theo nhóm, khẩu phần và kiểm tra đơn vị khẩu phần. Repo có tên migration legacy lệch thứ tự lịch sử. Xem thứ tự bootstrap trong `tests/fixtures/diary-db.ts`. Dùng ba migration mới cho môi trường đã có các migration nền.

## Hoàn tất nghiệm thu ngày 2026-12-07

- Chủ dự án xác nhận bộ nhật ký của tài khoản A trên DietDiary QA Windows. Ngày 29/11/2026 khớp giữa web, Windows và Android với ba dòng lịch sử, thư viện và nhập trực tiếp. Lượng tương ứng là 100 g, 50 g và 150 g. Năng lượng tương ứng là 90, 100 và 300 kcal, tổng 490 kcal.
- `log-food-directly` hoàn thành 9/9 mục. `add-nutrition-catalog` hoàn thành 10/10 mục.

## Triển khai bản chính ngày 2026-12-07

- Đã áp dụng đúng ba migration đã nghiệm thu lên Supabase chính theo thứ tự đã ghi. Các mã lịch sử tương ứng là `20261207023730`, `20261207023732` và `20261207023734`. Kho có năm bản ghi xuất bản. Đã xác minh tài khoản Google tra được hai biến thể ức gà và RPC ghi trực tiếp hoạt động bằng giao dịch hoàn tác. Khách không đăng nhập không có quyền tra cứu hoặc ghi trực tiếp.
- Windows 0.1.4 đã cài đè bằng NSIS. Tệp chương trình và ASAR ở thư mục cài khớp bản đóng gói có cấu hình Supabase chính. Smoke Electron đạt trên hồ sơ riêng. Build, typecheck, lint và 249/249 ca kiểm thử thường đạt. Audit AI vẫn 238/251, với 13 ca đã ghi nhận.
- APK Android 0.1.9/versionCode10 đã đóng gói, xác minh chữ ký trùng 0.1.8 và đối chiếu giao diện trong APK với build dùng Supabase chính. Lượt đầu dừng ở bước chấp thuận trên iQOO Neo10. Sau khi chủ dự án sẵn sàng bấm Cài đặt, đã gửi lại qua USB, xác nhận cài đè thành công từ 0.1.8 lên 0.1.9 và mở ứng dụng.

## Cập nhật giao diện trên hai thiết bị ngày 2026-12-07

- Windows 0.1.5 và Android 0.1.10/versionCode11 gồm giao diện bớt nhãn, ô ảnh và biểu tượng cùng kích thước, thẻ Tra cứu có khoảng cách với nút và đã bỏ liên kết USDA. Hai gói chứa đúng giao diện đã kiểm tra và dùng Supabase chính.
- Đã cài đè Windows 0.1.4 bằng NSIS, đối chiếu SHA256 của tệp chương trình và ASAR đã cài với bản build rồi mở ứng dụng. Đã cài đè Android 0.1.9 qua USB sau khi chủ dự án chấp thuận và xác nhận DietDiary mở trên iQOO Neo10. Chứng thư ký APK trùng bản trước.
- Build, lint, smoke Electron và bộ thường 249/249 đạt. Audit AI vẫn 238/251 với đúng 13 ca lỗi cũ. Lượt cập nhật dùng bộ cài trên thiết bị cá nhân, không phát hành qua updater.

## Mở rộng dữ liệu Tra cứu ngày 2026-12-07

- Đã bổ sung 1.000 bản ghi USDA lên Supabase QA và chính, ưu tiên nhóm thịt, cá và tinh bột. Cả hai kho có 1.005 bản ghi xuất bản. Bộ lọc kcal và macro đã chặn một dòng kiểm thử sai trong lô hỗn hợp và ẩn năm dòng cám ngoài ngưỡng. Lô cuối dùng năm biến thể tinh bột thay thế. Đã đối chiếu bản nhập và thử từ khóa với quyền đọc của tài khoản Google trên kho chính. Xem [dữ liệu và bộ lọc](../../docs/nutrition-catalog.md).

## Tra cứu riêng ngày 2026-12-07

- Đã bật quyền kho riêng trên Supabase chính cho đúng tài khoản Google được chỉ định. QA có hai phiên mô phỏng để thử đọc, ghi và sao chép món riêng trong giao dịch hoàn tác. Kho chính có 1.005 bản ghi chung và 0 món riêng. Lô Viện Dinh dưỡng chờ xác nhận quyền dùng.
- Kiểm tra giao diện với dữ liệu thử ở 1280 px và 390 px. Bộ thường 251/251 đạt, audit AI 238/251 với 13 ca lỗi cũ. Đã cài đè Windows 0.1.6 và Android 0.1.11/versionCode12, đọc lại đúng phiên bản và mở cả hai ứng dụng. Nghiệm thu tab bằng phiên Google thật còn chờ. Windows dừng ở màn tải nhật ký trong lúc kiểm tra. Android khóa lại trước khi xem được tab. Xem [Tra cứu riêng](../../docs/nutrition-catalog.md#tra-cứu-riêng).

## Tìm kiếm và tải thêm kết quả ngày 2026-12-07

- Đã áp dụng tìm kiếm ưu tiên đúng tên, hỗ trợ một số tên vùng miền và gợi ý lỗi gõ nhỏ trên Supabase QA và chính. Mã lịch sử chính `20261207072257`. Đã thử dưới vai trò tài khoản Google, gồm trang thứ hai, lọc kho riêng, tên vùng miền, gợi ý gần đúng và đường gọi từ bản cài cũ. Kho chung có 1.005 bản ghi.
- Giao diện mới hiện tổng và có **Xem thêm**. Thử ở 1280 px và 390 px bằng dữ liệu giao diện thử, gồm thao tác bàn phím, tìm tự động, lỗi và thử lại, kho riêng trống và nhãn gần đúng. Kiểm thử thường 252/252 đạt, audit AI 238/251 đạt với 13 ca lỗi đã ghi nhận. Xem [xếp hạng tra cứu](../../docs/nutrition-catalog.md#xếp-hạng-tìm-kiếm).
- Đã đóng gói Windows 0.1.7 và Android 0.1.12/versionCode13, đối chiếu nội dung giao diện trong gói với bản build và xác minh chữ ký APK. Hai bản này chưa cài đè.

## Phân trang và phản hồi tìm kiếm ngày 2026-12-07

- Giao diện Tra cứu dùng trang tối đa 24 món, có nút lùi, tiến và chọn số trang ở đầu và cuối danh sách. Đổi kho hoặc từ khóa sẽ về trang đầu. App tìm khi ngừng gõ khoảng 200 ms, hủy yêu cầu đã cũ và lưu ngắn hạn các trang kho chung đã xem.
- Đã áp dụng migration tối ưu lên Supabase QA và chính. Mã lịch sử chính là `20261207075557`. Đã kiểm tra trang đầu, trang cuối, kho riêng, từ vùng miền và gợi ý lỗi gõ với vai trò Google trên kho chính.
- Đo trung vị 12 lần trên Supabase QA với 1.005 dòng và một lần làm nóng mỗi truy vấn. Trang đầu từ 22,28 xuống 3,06 ms. Trang cuối từ 26,60 xuống 5,11 ms. `khoia lang luoc` từ 78,77 xuống 22,41 ms. `xyzabc` từ 99,38 xuống 16,60 ms. Đây là thời gian chạy trong cơ sở dữ liệu, chưa gồm mạng hoặc hiển thị.
- Đã thử trực tiếp nhảy trang, lùi bằng bàn phím, đổi từ khóa nhanh, đặt lại trang và kho riêng trên trình duyệt ở 1280 px và 390 px. Kiểm thử thường 252/252 đạt. Audit AI còn 13 ca lỗi đã ghi nhận.
- Đã đóng gói và đối chiếu giao diện trong Windows 0.1.8 và Android 0.1.13/versionCode14. APK có chữ ký v2 hợp lệ. Theo yêu cầu thử Windows trước, đã cài đè 0.1.8, kiểm tra phiên bản và tệp đã cài rồi mở app. Android 0.1.13 chưa cài đè.

## Chuẩn bị nghiệm thu trên Supabase thử

- Ngày 2026-12-06, chủ dự án yêu cầu chuẩn bị môi trường thử trước và báo khi cần thao tác đăng nhập hoặc kết nối Android. Dùng dự án Free riêng, schema khởi tạo theo thứ tự trong `tests/fixtures/diary-db.ts` và lô USDA năm bản ghi. Chỉ dùng dữ liệu nghiệm thu tạo mới.
- Bản web thử dùng `http://127.0.0.1:4187/`. Bản Windows thử dùng dữ liệu giao diện từ 0.1.2 và hồ sơ riêng, với callback `com.dietdiary.staging.windows://auth/callback`. Bản Android thử giữ giao diện APK 0.1.8, có mã cài riêng `com.dietdiary.staging` và callback `com.dietdiary.staging.android://auth/callback`. Các bản thử nằm trong `artifacts/dietdiary-staging` và phải trỏ tới dự án thử trước khi đăng nhập.
- Đã tạo [DietDiary QA](https://supabase.com/dashboard/project/vfzqdujvihvhbudrfrmk) trong tổ chức DietDiary gói Free. Đã áp dụng sáu migration nền và ba migration của change. Kho có năm bản ghi, năm bảng ứng dụng bật RLS và truy vấn kho từ khách chưa đăng nhập trả HTTP 401. Kiểm tra lưu hai tài khoản mô phỏng ngay trên PostgreSQL thử đã đạt. Giao dịch được hoàn tác, số tài khoản thử lưu lại bằng 0.
- Web thử trả HTTP 200 ở cổng 4187. Đã build lại cả ba bản hướng đến Supabase QA, xác minh chữ ký APK v2 và kiểm tra mã giao diện chỉ gọi dự án QA. APK là `artifacts/dietdiary-staging/DietDiary-QA-Android-0.1.8.apk`.
- Đã lưu Site URL `http://127.0.0.1:4187/` và bốn địa chỉ quay về gồm web A ở cổng 4187, web B ở cổng 4188, Windows và Android. Hai cổng web có phiên đăng nhập riêng.
- Đã tạo OAuth client **DietDiary QA** với callback `https://vfzqdujvihvhbudrfrmk.supabase.co/auth/v1/callback` và bật Google trong Supabase QA. Kiểm tra Supabase chuyển web, Windows và Android tới đúng dịch vụ Google với callback QA, trang đăng nhập Google trả HTTP 200.
- Tài khoản Google A đã tìm `uc ga`, lưu bản sao ức gà sống còn mã nguồn USDA 171077, và ghi 150 g vào ngày 30/11/2026 với 180 kcal. Ngày 29/11/2026 có ba dòng lịch sử, thư viện và nhập trực tiếp, tổng 490 kcal sau khi tải lại. Đã đối chiếu số dòng, tổng kcal và nguồn trên Supabase QA.
- Ngày 2026-12-07, cả hai phiên Google thật cùng tìm được hai biến thể ức gà. Tài khoản A ghi 150 g, 180 kcal. Tài khoản B ghi 50 g, 60 kcal. Sau khi tải lại ngày 30/11/2026, mỗi phiên chỉ thấy dòng và bản sao cá nhân của mình. Supabase QA xác nhận cả hai bản sao và cả hai dòng nhật ký giữ mã nguồn USDA 171077.
- Sau khi chủ dự án bật Gỡ lỗi USB, đã cài thành công và mở **DietDiary QA** 0.1.8/versionCode9 (`com.dietdiary.staging`) trên iQOO Neo10. ADB xác nhận bản thường 0.1.8 (`com.dietdiary.app`) cũng có trên máy. Ngày 2026-12-07, chủ dự án đăng nhập tài khoản A và xác nhận nhật ký ngày 29/11 hiển thị đúng trên Android. Giao diện Android có 3 dòng và tổng 490 kcal, khớp với web và Supabase QA.
