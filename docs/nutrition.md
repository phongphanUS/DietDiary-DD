# Quy tắc dinh dưỡng và ước tính

Ngày cập nhật: 2026-10-14. Yêu cầu sản phẩm nằm trong brief.md; tài liệu này phân biệt quy tắc tính với lựa chọn phương pháp chưa chốt.

## 1. Mục tiêu người dùng tự nhập

- Chỉ hỏi protein/carbs/fat và kcal tùy chọn. Không bắt tuổi, cân nặng hoặc mục tiêu tăng/giảm cân cho nhánh này.
- Tính kcal suy ra bằng 4P + 4C + 9F, cho nhập kcal riêng và hiện chênh lệch. Đây là quy tắc đã được người dùng chọn.
- Không tự sửa macro để khớp kcal. Lưu phương thức nhập và ngày hiệu lực.

## 2. TDEE — đã triển khai

Theo yêu cầu dùng công thức thông dụng: Mifflin–St Jeor dạng rút gọn, phiên bản mifflin-st-jeor-1990/activity-v1 trong src/domain/tdee.ts. Công thức gốc ước tính năng lượng nghỉ REE (calculator thường ghi BMR); đây chưa phải calories tiêu hao cả ngày.

- Nam: REE = 10 × cân nặng kg + 6,25 × chiều cao cm − 5 × tuổi + 5.
- Nữ: REE = 10 × cân nặng kg + 6,25 × chiều cao cm − 5 × tuổi − 161.
- TDEE = REE × hệ số vận động. Không cộng thêm calories tập luyện vào kết quả để tránh đếm hai lần.

Nguồn phương trình: [Mifflin và cộng sự, 1990](https://pubmed.ncbi.nlm.nih.gov/2305711/). Hệ số là preset thông dụng từ calculator, không phải kết quả của bài nghiên cứu này; tham khảo bảng của [Pearson](https://www.pearson.com/channels/calculators/calorie-deficit-calculator): ít vận động 1,2; nhẹ 1,375; vừa 1,55; nhiều 1,725; rất nhiều 1,9. UI mô tả mức tập và hiện hệ số để chọn.

Luồng: nhập tuổi, cm, kg, giới tính và mức vận động → Tính TDEE → xem REE/TDEE và macro → Dùng calories và macro này → chỉnh số liệu và ngày áp dụng → Lưu mục tiêu. Giữ cân dùng TDEE; giảm/tăng cân trừ/cộng lượng kcal người dùng nhập, không tự đặt 300/500 kcal. Thay đầu vào xóa kết quả cũ để tránh áp dụng nhầm. Bấm tính/chuyển kết quả chưa ghi database.

Giữ số lẻ khi tính và chuyển sang form mục tiêu; chỉ làm tròn ở hiển thị. Kết quả được lưu như kcal explicit cùng macro người dùng xác nhận; giữ báo chênh lệch 4/4/9. Tuổi/chiều cao/cân nặng chỉ giữ trong form, không gửi AI và chưa lưu hồ sơ vào database. Schema hiện chưa lưu provenance/inputs của phép tính; nếu cần xem lại công thức theo lịch sử phải bàn và bổ sung model riêng.

Validation kỹ thuật: tuổi nguyên 18–120, chiều cao 50–300 cm, cân nặng 10–500 kg; không nhận enum trống, NaN/Infinity hoặc kcal mục tiêu ngoài (0,100000]. Các giới hạn nhập không phải phạm vi xác nhận khoa học. Bài nghiên cứu gốc khảo sát người khỏe mạnh 19–78 tuổi; bộ tính là ước tính cho người lớn, không cung cấp mục tiêu riêng cho trẻ em, thai kỳ/cho con bú hoặc điều trị. Phần nhật ký và nhập mục tiêu thủ công vẫn dùng độc lập.

### Macro theo cân nặng — preset của DietDiary

Theo lựa chọn của chủ dự án và sửa hệ số fat ngày 2026-10-13; đây là preset sản phẩm, không phải chuẩn chung. Phiên bản `dietdiary-bodyweight-v2`, hàm thuần tại src/domain/macros.ts. Mục tiêu đã lưu giữ nguyên; công thức mới áp dụng cho lần tính tiếp theo.

| Mục tiêu | Protein (g/kg) | Fat (g/kg) |
| --- | --- | --- |
| Giảm cân | 1,8 | 0,85 |
| Giữ cân | 1,8 | 1,0 |
| Tăng cân | 1,9 | 1,0 |

Protein/fat = hệ số × cân nặng kg. Carbs (g) = (kcal mục tiêu − 4P − 9F) / 4. Dùng kcal sau cộng/trừ mục tiêu, không lấy TDEE giữ cân khi đã điều chỉnh. Không làm tròn trung gian. Nếu kcal mục tiêu dưới 4P + 9F, báo không đủ calories và cho chỉnh mức điều chỉnh hoặc nhập macro thủ công; không trả carbs âm hoặc âm thầm giảm protein/fat. Đúng bằng 4P + 9F thì carbs bằng 0.

Kết quả hiện cả kcal/P/C/F; bấm “Dùng calories và macro này” chuyển sang form xem/chỉnh, chỉ “Lưu mục tiêu” mới ghi dữ liệu. Nhánh tự nhập không yêu cầu cân nặng và không bị preset ghi đè. Nếu sửa kcal riêng trong form cuối, giữ macro và báo chênh lệch như trước.

tests/tdee.test.ts và tests/macros.test.ts kiểm tra công thức, số lẻ, ba mục tiêu, thiếu calories và đầu vào lỗi; tổng bộ kiểm thử có 85 ca.

## 3. Ước tính món

- Yêu cầu 2026-11-12: mỗi món có nhiều khẩu phần cá nhân do người dùng đặt tên/lượng, dùng cho cả nhãn và nhập tay. Ví dụ cơ sở 100 g, gói 30/68/150 g → nhân dinh dưỡng nguồn với 0,3/0,68/1,5; 2 gói 68 g → 136 g, nhân 1,36. Không lưu một bản macro đã làm tròn riêng cho từng cỡ. Sửa/xóa khẩu phần không sửa lịch sử. Food.servings JSONB và UI đã triển khai, hosted schema đã áp dụng; đã có bản cài mới, còn cần kiểm chứng thiết bị.

- Dữ liệu nhập tay/nhãn món: giữ kcal và macro nguồn; ghi cơ sở trên 100 g/100 ml/khẩu phần.
- Phân biệt khối lượng cả vỏ/xương với phần ăn được. Nếu dùng hệ số hao hụt, hiện rõ là hệ số tham khảo và cho sửa; không coi 50 g trứng cả vỏ là 50 g phần trứng ăn được.
- Dữ liệu tra cứu: lưu nguồn, mã thực phẩm nếu có, thời điểm lấy và sự tương ứng sống/chín/cách nấu.
- Công thức món: cộng dinh dưỡng nguyên liệu theo lượng, kể cả dầu/sốt/đường; chia theo tổng khối lượng thành phẩm hoặc số khẩu phần được biết.
- Nước hấp thụ/bay hơi làm đổi khối lượng thành phẩm; không tự dùng khối lượng nguyên liệu sống làm khối lượng món chín.
- Chủ dự án chấp nhận độ chính xác tương đối khi không cân đo. Với “một đĩa”, “nửa bát”, “lưng bát” hoặc thiếu lượng dầu/nguyên liệu, ưu tiên dùng khẩu phần/công thức đại diện theo món/ngữ cảnh và hiện bản nháp có nhãn ước tính, giả định ngắn, cho sửa. Không bắt cân/nhập gram hoặc xác nhận riêng từng giả định mới tiếp tục; xác nhận draft cuối là đủ. Chỉ hỏi thêm khi thiếu thông tin quyết định loại món hoặc có mâu thuẫn lớn. Không bịa độ tin cậy định lượng.
- Lượng do người dùng cung cấp và lượng suy ra để ước tính phải được phân biệt. Giữ đúng số gram/ml đã nhập; không dùng khẩu phần đại diện ghi đè. Quy đổi khẩu phần ước tính phải gắn với món/ngữ cảnh, không coi một khối lượng chung cho mọi “bát” là phép đo thật.
- Chỉ biết tên món: có thể đưa khẩu phần đại diện, nhưng phải trình bày là giả định/ước tính; không giả vờ biết chính xác công thức người dùng ăn.
- Người dùng có quyền sửa con số hoặc mô tả; mọi kết quả cuối phải được họ xác nhận trước khi tạo Food.

## 4. Giải pháp miễn phí và giới hạn thực tế

Ngoại lệ đã chốt 2026-10-27: OCR nhãn dùng GPT-5.6 Luna trả phí theo yêu cầu riêng, 20 lượt/ngày và600/tháng toàn app; không thay chính sách miễn phí của nhập câu Gemini. Giữ kcal in trên nhãn; chỉ kJ thì đổi bằng kJ/4.184, thiếu kcal/kJ giữ trống, không suy ra bằng4/4/9. Xem [triển khai nhãn](nutrition-label-implementation.md).

- Kho Tra cứu dùng tệp tải xuống USDA FoodData Central. Lô ngày 2026-12-07 ưu tiên nguyên liệu thịt, thủy sản và tinh bột, có thêm một số mẫu món Việt từ FNDDS. Xem [nguồn và bộ lọc xuất bản](nutrition-catalog.md).
- Gemini Developer API có free tier cho một số model và hạn mức. Khả năng tài khoản/khu vực, model, quota và công cụ search cần kiểm tra lúc triển khai, không khóa model theo trí nhớ.
- Tra dữ liệu có nguồn và AI ước tính là hai khả năng khác nhau. Provider không có web search thì không được hiện “đã tìm trên mạng”.
- Thiết kế hội thoại và validation dùng được với provider thay thế; chỉ chọn provider sau khi thử vài món thường ăn, tình huống thiếu thông tin và vòng sửa nhiều lần.
- Không bật billing; khi quota hết thì giữ draft và báo tình trạng. Không dùng tự động hóa giao diện chatbot tiêu dùng để giả làm API miễn phí.
- Free tier có điều kiện dữ liệu riêng: chỉ gửi thông tin món cần thiết; ảnh minh họa không tự gửi AI và hồ sơ cơ thể không đi kèm câu hỏi món ăn.
- Ước tính mục tiêu bằng hàm tính có nguồn ở ứng dụng; không cần gửi tuổi/cân nặng lên AI.

## 5. Nguồn tham khảo

- [Nghiên cứu Mifflin–St Jeor, 1990](https://pubmed.ncbi.nlm.nih.gov/2305711/): nguồn phương trình năng lượng nghỉ đã triển khai.
- [Pearson — Calorie & Deficit Calculator](https://www.pearson.com/channels/calculators/calorie-deficit-calculator): nguồn tham khảo preset hệ số vận động; không coi preset là đo lường tiêu hao thật của từng người.
- [USDA — Macronutrients và tài liệu DRI](https://www.nal.usda.gov/human-nutrition-and-food-safety/food-composition/macronutrients): nguồn tham khảo macro, không khẳng định một preset chung.
- [NIDDK — Body Weight Planner](https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner): ví dụ về bộ tính mục tiêu năng lượng và phạm vi người lớn; không phải bằng chứng cho hệ số vận động của phương pháp khác.
- [USDA FoodData Central API Guide](https://fdc.nal.usda.gov/api-guide/): truy cập, key, quota và nguồn dữ liệu.
- [Gemini Developer API pricing](https://ai.google.dev/gemini-api/docs/pricing): free tier, paid tier và điều kiện dữ liệu theo tier.

Các nguồn được tra ngày 2026-10-13. TDEE và preset macro chạy bằng hàm thuần cục bộ, có kiểm thử; nguồn tra món/AI vẫn chưa triển khai thật. Các nguồn bên trên không được dùng để gán nhãn khoa học cho preset macro riêng của DietDiary.
