# Thử luồng ghi món — 2026-10-13

## Mục đích và giới hạn

Thử cách hỏi, chọn dữ liệu và trình bày giả định trước khi xây UI. Đây là mô phỏng trong hội thoại, không phải nhật ký đã lưu hoặc phép thử Gemini/API AI miễn phí. USDA được truy cập thật cho số liệu trứng. Không có số liệu thư viện mì/ham trong repo.

## 1. Trứng chiên

Người dùng cung cấp: 3 trứng gà, mỗi quả 50 g tính cả vỏ (đã xác nhận), chiên bằng khoảng một thìa ăn cơm dầu, ăn hết cả ba.

Dữ liệu USDA “Egg, whole, raw, fresh”, FDC 171287, trên 100 g phần ăn được:

| Kcal | Protein (g) | Carbs (g) | Fat (g) |
| --- | --- | --- | --- |
| 143 | 12.56 | 0.72 | 9.51 |

Nguồn: [USDA FoodData Central API](https://api.nal.usda.gov/fdc/v1/food/171287?api_key=DEMO_KEY), đọc thật ngày 2026-10-13; DEMO_KEY là khóa ví dụ công khai, không dùng làm cấu hình production.

Tạm giả định phần ăn được bằng 88% khối lượng cả vỏ (hệ số tham khảo, không phải khối lượng được cân cho ba quả thực tế): 150 × 0.88 = 132 g. Tổng trứng trước dầu là 188.76 kcal, P=16.5792 g, C=0.9504 g, F=12.5532 g. Cho người dùng sửa hệ số hoặc khối lượng sau bỏ vỏ nếu biết.

“Một thìa ăn cơm” chưa xác định được gram dầu và lượng thực sự ăn. Để minh họa bản nháp có thể tạm đặt 10 g dầu thực sự ăn, coi là 10 g fat và suy ra 90 kcal theo quy tắc 4/4/9 của dự án. Đây là giả định demo, không phải quy đổi thìa đo được hay bảng kcal của một nhãn dầu.

Với hai giả định trên, bản nháp mới hiển thị khoảng 279 kcal, P=16.6 g, C=1.0 g, F=22.6 g. Kết quả 305 kcal trước đó được thay thế vì đã xác nhận khối lượng tính cả vỏ. Thay lượng dầu thì tính lại; không vừa dùng số liệu trứng chiên có dầu vừa cộng dầu thêm lần nữa.

Chưa được người dùng xác nhận, không tạo món đã lưu.

## 2. Mì trứng và ham

Người dùng cung cấp: hai thành phần đã có trong thư viện, ăn 100 g mì trứng sống và 70 g ham.

App thật phải đọc bản ghi thư viện, kiểm tra cơ sở và tính theo lượng. Nếu số liệu mỗi thành phần trên 100 g, vector dinh dưỡng tổng = vector mì + 0.7 × vector ham. Không cần tra AI cho hai thành phần này.

Trong lượt thử hiện tại chưa có kcal/P/C/F của hai bản ghi, nên chưa đưa tổng số. “Mì sống” cần khớp loại tươi/khô trong thư viện; chỉ hỏi bổ sung khi metadata thiếu. Dầu/sốt thêm là câu hỏi có điều kiện, không mặc định bằng 0 nếu đang ước tính cả món chế biến.

Đề xuất: chọn nhiều món trong một lượt; tùy chọn lưu tổ hợp thường ăn là ý tưởng chưa chốt, không bắt người dùng tạo tổ hợp để ghi nhật ký.

## 3. Bánh bao FamilyMart

Người dùng cung cấp và xác nhận: nhân thịt heo với hai trứng cút, ăn một bánh cỡ thường. Chưa biết khối lượng hoặc nhãn dinh dưỡng.

Đã tìm trên web và xem [website FamilyMart Việt Nam](https://famima.vn/), nhưng chưa tìm được bảng kcal/macro chính thức khớp sản phẩm. Không suy ra sản phẩm đã xác định chỉ từ mô tả và không mượn số liệu thương hiệu khác rồi gắn nhãn FamilyMart.

Để thử bước xem lại mà không tiếp tục bắt người dùng đo mọi thành phần, chọn công thức đại diện sau. Tất cả lượng nguyên liệu là giả định của bản nháp, không phải thành phần FamilyMart công bố:

| Nguyên liệu đại diện | Lượng | Kcal | Protein (g) | Carbs (g) | Fat (g) |
| --- | --- | --- | --- | --- | --- |
| Bột mì đa dụng khô | 50 g | 182 | 5.165 | 38.155 | 0.49 |
| Thịt heo xay sống | 35 g | 92.05 | 5.908 | 0 | 7.4165 |
| Hai trứng cút, phần ăn được giả định | 18 g | 28.44 | 2.349 | 0.0738 | 1.9962 |
| Đường | 8 g | 30.96 | 0 | 7.9984 | 0 |
| Dầu/mỡ giả định là fat | 3 g | 27 | 0 | 0 | 3 |
| Tổng công thức đại diện | Một bánh | 360.45 | 13.422 | 46.2272 | 12.9027 |

Khối lượng bánh hấp đại diện có thể ghi tạm 160 g, trong đó lượng nước sau hấp là giả định để khớp khẩu phần. Không chuyển thành giá trị trên 100 g đáng tin cậy khi chưa xác nhận khối lượng thành phẩm. Mặc định lưu cơ sở một bánh đại diện nếu người dùng chấp nhận bản nháp.

Số liệu dinh dưỡng nguyên liệu được đọc thật qua USDA FoodData Central ngày 2026-10-13:

- [Bột mì, FDC 168894](https://api.nal.usda.gov/fdc/v1/food/168894?api_key=DEMO_KEY): trên 100 g, 364 kcal, P=10.33, C=76.31, F=0.98.
- [Thịt heo xay sống, FDC 167902](https://api.nal.usda.gov/fdc/v1/food/167902?api_key=DEMO_KEY): trên 100 g, 263 kcal, P=16.88, C=0, F=21.19.
- [Trứng cút sống, FDC 172191](https://api.nal.usda.gov/fdc/v1/food/172191?api_key=DEMO_KEY): trên 100 g, 158 kcal, P=13.05, C=0.41, F=11.09.
- [Đường, FDC 169655](https://api.nal.usda.gov/fdc/v1/food/169655?api_key=DEMO_KEY): trên 100 g, 387 kcal, P=0, C=99.98, F=0.

Đây là công thức đơn giản hóa, chưa phản ánh chắc chắn nấm, hành, lạp xưởng, gia vị hoặc tỉ lệ nhân/vỏ thực tế. Bản nháp hiển thị khoảng 360 kcal, P=13.4 g, C=46.2 g, F=12.9 g, nhãn “Ước tính theo công thức đại diện — chưa có số liệu chính thức FamilyMart”. Sự thiếu chính xác chính nằm ở công thức/khẩu phần, không phải phép cộng. Người dùng chưa xác nhận số liệu cuối, chưa tạo món đã lưu.

## Các thay đổi rút ra cho sản phẩm

- Hỏi thích ứng: bỏ qua câu hỏi đã có đáp án trong thư viện, chỉ hỏi khoảng trống ảnh hưởng phép tính.
- Phân biệt số liệu tra thật, dữ liệu thư viện và giả định người dùng chưa xác nhận.
- Không ép đo chính xác mọi thứ; hỗ trợ lựa chọn lượng ước chừng và sửa trực tiếp trên bản nháp.
- Sau một vòng hỏi nên cho xem phần đã tính được và giả định, tránh hỏi tiếp vô tận.
- Luồng chỉ hoàn tất khi người dùng xác nhận bản cuối; chưa có bằng chứng tích hợp AI miễn phí thực tế.
