# Tra cứu dinh dưỡng

## Luồng sử dụng

- Mở **Tra cứu** trên thanh điều hướng. Màn hình hiện tổng số món trong phạm vi đã chọn và tối đa 24 món trên một trang. Dùng mũi tên để lùi hoặc tiến, hoặc chọn số trang để đến thẳng trang đó. Đổi từ khóa hoặc kho sẽ về trang đầu.
- Gõ tên hoặc cách chế biến để tìm sau khi ngừng gõ khoảng 200 ms, hoặc nhấn **Tìm** để gửi ngay. App hủy yêu cầu đang chờ khi chuyển sang từ khóa, kho hoặc trang khác. Tối đa 12 trang kho chung đã xem được giữ 30 giây trong màn hình hiện tại để thao tác quay lại phản hồi nhanh.
- Thẻ món hiển thị kcal, protein, carbs và fat cùng lượng cơ sở và đơn vị. Khẩu phần đại diện sẽ có nhãn **Ước tính** và mô tả giả định. Từ 2026-12-07, thông tin nguồn được lưu cùng bản ghi và không còn hiện thành liên kết trong app.
- **Thêm vào thư viện** mở bản xem trước rồi tạo một bản sao. Sau khi thêm, app mở **Thư viện món**. Chủ sở hữu có thể sửa tên, dinh dưỡng và khẩu phần của bản sao.
- **Ghi vào ngày** cho chọn ngày và lượng trong đơn vị cơ sở của bản ghi. Ví dụ 150 g từ dữ liệu trên 100 g được tính theo hệ số 1,5. Nút xác nhận chỉ ghi vào nhật ký.
- Nếu nguồn đổi trước khi lưu, dùng **Tải và xem lại số liệu**, kiểm tra lượng, ngày và số liệu mới rồi xác nhận. App giữ lượng khi đơn vị vẫn khớp. Nếu nguồn bị ẩn, món chưa thể lưu từ kho. Nếu kết nối bị gián đoạn, thử lại cùng nội dung trong hộp thoại để dùng mã thao tác cũ.
- Khi chưa có kết quả phù hợp, chọn **Nhập trực tiếp** nếu có đủ kcal, protein, carbs và fat.

## Xếp hạng tìm kiếm

- Từ khóa có dấu và không dấu tìm trên cùng một kho. Tên trùng được ưu tiên, sau đó đến tên chứa từ khóa, tên kèm biến thể và từ khóa nguồn. Có thể đổi thứ tự từ như `song uc ga` hoặc gõ dở từ cuối như `khoai lang luo`. Một số cách gọi vùng miền có từ tương đương như `ba chi lon` → `Ba chỉ heo` và `dau phu chien` → `Đậu hũ · Chiên`.
- Khi tìm chính xác không có kết quả, hệ thống có thể sửa một lỗi chữ nhỏ trong một từ đủ dài. Các từ còn lại vẫn phải khớp với tên hoặc biến thể. Ví dụ `khoia lang luoc` có thể gợi ý khoai lang luộc. App hiện **kết quả gần đúng** và để người dùng chọn biến thể.
- Kho chung và kho riêng tính kết quả theo quyền hiện tại. API phân trang có thứ tự ổn định và tổng số món phù hợp. Bản cài cũ dùng cùng thứ tự ưu tiên cho tối đa 24 kết quả và chỉ hiện các kết quả theo từ khóa.
- PostgreSQL chuẩn bị trước tên và biến thể đã chuẩn hóa. Tìm gần đúng dùng chỉ mục từ khóa để lọc theo các từ còn lại và ký tự đầu trước khi so lỗi gõ. Khi duyệt kho, máy chủ lấy trang theo chỉ mục sắp xếp và chỉ chuyển dữ liệu của trang đó sang JSON. [Chỉ mục tìm kiếm của PostgreSQL](https://www.postgresql.org/docs/17/textsearch-indexes.html) · [Thứ tự khi phân trang](https://www.postgresql.org/docs/17/queries-limit.html)

## Lô dữ liệu ban đầu

Nguồn là USDA FoodData Central, bộ SR Legacy tháng 4/2018. USDA công bố dữ liệu theo CC0 1.0. Tên và từ khóa tiếng Việt được thêm để tra cứu. Mỗi bộ số dưới đây tính trên 100 g phần ăn được. Ngày 2026-12-06 đã đối chiếu cả năm mã và bốn chỉ tiêu với bản CSV gốc. [Tải dữ liệu USDA](https://fdc.nal.usda.gov/download-datasets/) · [Giấy phép dữ liệu](https://fdc.nal.usda.gov/api-guide/#licensing)

Supabase chính đã nhận lô đầu gồm năm bản ghi ngày 2026-12-07. Kho chỉ trả các bản ghi đã rà soát và phát hành. Độ phủ sẽ tăng khi các lô tiếp theo có nguồn, biến thể, cơ sở, đủ bốn chỉ tiêu và từ khóa tiếng Việt phù hợp.

| Món | kcal | Protein (g) | Carbs (g) | Fat (g) | Bản ghi USDA |
| --- | ---: | ---: | ---: | ---: | --- |
| Ức gà sống bỏ da, bỏ xương | 120 | 22,5 | 0 | 2,62 | [FDC 171077](https://fdc.nal.usda.gov/food-details/171077/nutrients) |
| Ức gà chín nướng, phần thịt | 165 | 31,02 | 0 | 3,57 | [FDC 171477](https://fdc.nal.usda.gov/food-details/171477/nutrients) |
| Cơm trắng hạt dài, đã nấu | 130 | 2,69 | 28,17 | 0,28 | [FDC 168878](https://fdc.nal.usda.gov/food-details/168878/nutrients) |
| Trứng gà luộc chín | 155 | 12,58 | 1,12 | 10,61 | [FDC 173424](https://fdc.nal.usda.gov/food-details/173424/nutrients) |
| Chuối tươi | 89 | 1,09 | 22,84 | 0,33 | [FDC 173944](https://fdc.nal.usda.gov/food-details/173944/nutrients) |

## Mở rộng kho ngày 2026-12-07

Supabase chính và QA đều có **1.005 bản ghi xuất bản** trên 100 g phần ăn được. [Lô mở rộng](../supabase/seed-data/usda-ingredients-2026-12-07.json) có 995 bản ghi SR Legacy và 5 bản ghi FNDDS 2021–2023. Lô ưu tiên 630 bản ghi thịt, gia cầm và thủy sản, rồi đến 170 bản ghi tinh bột và 200 bản ghi đậu hạt, rau củ quả, trứng, sữa và món tham khảo. Số liệu được đối chiếu cả bốn chỉ tiêu theo từng mã trong tệp gốc. [Bộ dữ liệu USDA](https://fdc.nal.usda.gov/download-datasets/)

Kho có hai mẫu phở có thịt và không thịt, gỏi cuốn, bánh tráng gạo và nước mắm từ FNDDS. Phở và gỏi cuốn có nhãn **Ước tính** theo công thức đại diện trong khảo sát. Các từ khóa như `ức gà sống`, `ba chỉ lợn`, `ca hoi dai tay duong nuoi song`, `khoai lang luoc` và `chao yen mach` đã được kiểm tra trên kho chính qua quyền tra cứu của tài khoản Google.

### Kiểm tra trước khi xuất bản

- So sánh kcal gốc với `4 × protein + 4 × carbs + 9 × fat`. Loại dòng nếu chênh lệch tuyệt đối vượt cả 25% kcal gốc và mức dung sai 20 kcal trên mỗi 100 g, 100 ml hoặc một khẩu phần. Với bản ghi tính bằng g, tổng gram của ba macro tối đa bằng 102% lượng cơ sở để dung sai làm tròn.
- Giữ nguyên kcal nguồn cho dòng đạt. Chất xơ và hệ số Atwater riêng có thể giải thích chênh lệch thật. Năm bản ghi cám có chênh lệch lớn đã được ẩn và thay bằng năm bản ghi tinh bột khác. [Tài liệu USDA về cách tính năng lượng](https://fdc.nal.usda.gov/faq/)
- Kho bắt buộc kiểm tra khi xuất bản. Lô thông thường trả `rejected` cho dòng lỗi và tiếp tục dòng đạt. Chế độ seed hủy cả giao dịch nếu có dòng bị loại. Migration bộ lọc đã áp dụng lên kho chính với mã lịch sử `20261207031403`.

### Nguồn món Việt đã đánh giá

- Kho có 0 dòng từ SupVN và Tu Farm. SupVN đã loại khỏi danh sách nguồn theo yêu cầu. Tu Farm có các dòng ghi khẩu phần và đủ cột, nhưng bài viết ghi nguồn tổng hợp chung, thiếu tài liệu đối chiếu theo món và có số liệu lệch ngưỡng.
- Bộ **Giá trị dinh dưỡng 500 món ăn thông dụng** của Viện Dinh dưỡng Quốc gia do Nhà xuất bản Y học phát hành năm 2016. Phần phở nêu định lượng nguyên liệu và có đủ kcal, đạm, béo, bột đường cho từng biến thể. [Thư mục Quốc gia](https://nlv.gov.vn/dmdocuments/tmqg-03-2017.pdf#page=50) · [Tài liệu nhóm phở](https://chuyentrang.viendinhduong.vn/FileUpload/Documents/500%20mon%20an%20thong%20dung/%2814%29%20Pho.PDF)
- Kiểm tra ngày 2026-12-07. Cổng tra cứu ghi thông báo bản quyền của Viện. Chưa tìm thấy điều khoản công khai cho phép số hóa và đưa dữ liệu của cả bộ vào kho dùng chung. Điều 15 và Điều 22 Luật Sở hữu trí tuệ phân biệt số liệu riêng lẻ với cách tuyển chọn, sắp xếp có tính sáng tạo của một bộ dữ liệu. Đã gửi email xin xác nhận phạm vi sử dụng và cách ghi nguồn theo chấp thuận của chủ dự án. Đang chờ Viện trả lời trước khi nhập. [Cổng tra cứu của Viện](https://viendinhduong.vn/vi/cong-cu-va-tien-ich/gia-tri-dinh-duong-mon-an) · [Luật Sở hữu trí tuệ](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/10/160-vbhn-vpqh.signed.pdf)
- Khi có căn cứ tái sử dụng, chỉ lấy các biến thể có đủ kcal, đạm, béo, bột đường trên cùng khẩu phần và qua bộ lọc của kho. Ghi khẩu phần như trong nguồn, kèm định lượng nguyên liệu khi cần để phân biệt biến thể. Chỉ dùng cơ sở trên 100 g khi tài liệu xác định khối lượng phần ăn. Giữ nguyên kcal nguồn, trang hoặc mã bản ghi và nhãn **Ước tính** cho suất đại diện. Cách lưu nguồn Việt cần tương thích với các bản app hiện hành.

## Tra cứu riêng

Ngày 2026-12-07. Supabase chính đã bật **Tra cứu → Tra cứu riêng** cho đúng một tài khoản Google đã xác minh do chủ dự án chỉ định. Tab hiển thị khi dùng bản app hỗ trợ quyền mới. Kho riêng đang trống trong lúc Viện xác nhận phạm vi được dùng. Kho chung có 1.005 bản ghi USDA đã xuất bản.

- Quyền gắn với ID tài khoản xác thực trong `app_private.nutrition_catalog_access`. Máy chủ kiểm tra quyền khi tìm kiếm, đọc theo ID, sao chép vào thư viện và ghi vào nhật ký. Các bản app trước vẫn dùng tìm kiếm kho chung.
- Migration `20261207045814_private_nutrition_catalog.sql` đã có trên QA và Supabase chính. Mã lịch sử trên kho chính là `20261207050306`. QA kiểm tra hai tài khoản mô phỏng trong giao dịch hoàn tác. Trên kho chính đã kiểm tra đúng một quyền, kho riêng trống và truy vấn chung vẫn trả dữ liệu.
- Sau khi Viện xác nhận, lô riêng dùng các trường nhập hiện có, thêm `source_reference_url` từ trang chính thức của Viện và giữ mã ổn định của từng biến thể. Món tính theo suất ghi `basis_quantity: 1`, `basis_unit: "serving"`, `serving_label` và `estimate_note` dựa trên tài liệu. Cơ sở tính trên khối lượng chỉ dùng khi nguồn xác định lượng phần ăn. Bộ lọc bốn chỉ tiêu và chênh lệch kcal áp dụng cho cả kho riêng.

## Nhập dữ liệu

1. Với lô SR Legacy, tra tên gốc theo `fdc_id` trong `food.csv`. Đối chiếu `amount` theo cùng `fdc_id` trong `food_nutrient.csv`: `1008` cho kcal, `1003` cho protein, `1005` cho carbs và `1004` cho fat. Giữ nguyên năng lượng nguồn và các giá trị 0. Giữ những dòng thiếu chỉ tiêu ngoài lô xuất bản.
2. Chuẩn bị tệp JSON theo [mẫu lô đã đối chiếu](../src/data/nutrition-catalog-seed.json), tối đa 1.000 dòng mỗi lô. Dùng `published: true` sau khi rà soát. Để ẩn một dòng đã xuất bản, nhập lại bản ghi đủ trường với `published: false`. Nguồn tính theo khẩu phần cần có `serving_label` và `estimate_note`.
3. Chạy `node scripts/nutrition-catalog-import.mjs duong-dan.json` để xuất SQL. Chạy SQL bằng vai trò vận hành trên cơ sở dữ liệu thử đã có migration catalog. Đọc cột `result` và `detail` để kiểm tra dòng chèn, cập nhật, giữ nguyên và bị loại. Một dòng lỗi được báo riêng, các dòng hợp lệ vẫn được xử lý.
4. Đối chiếu trước khi nhập ở môi trường đích. Nhập lại cùng mã và cùng nội dung giữ nguyên ID, số dòng và phiên bản. Sửa thông tin nguồn, macro hoặc trạng thái xuất bản sẽ tăng phiên bản. Tìm kiếm dùng chỉ mục GIN trên các dòng đã xuất bản để lọc từ khóa.

Nhập lô riêng bằng `app_private.import_nutrition_catalog(p_items, p_owner_user_id)` với ID tài khoản đã cấp quyền. Nhánh một đối số tiếp tục dành cho dữ liệu USDA của kho chung.

Migration seed ban đầu tái tạo bằng `node scripts/nutrition-catalog-import.mjs --strict-seed`. Lô mặc định có năm dòng và cũng được dùng trong demo. Để chuẩn bị SQL cho lô mở rộng, chạy `node scripts/nutrition-catalog-import.mjs supabase/seed-data/usda-ingredients-2026-12-07.json --strict-seed` sau khi cơ sở dữ liệu có bảng kho và bộ lọc.
