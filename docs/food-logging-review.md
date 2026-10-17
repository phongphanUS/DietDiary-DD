# Rà soát luồng nhập món bằng câu

Cập nhật: 2026-10-15. Đây là bản rà soát trước refactor. Chủ dự án đã chốt mọi câu tự nhiên qua AI; phần đã triển khai và giới hạn hiện hành ở [natural-language-implementation.md](natural-language-implementation.md). Những phần về món mới/schema/đánh giá model thật vẫn chưa hoàn thành.

## Hiện trạng và khoảng thiếu

| Phần | Hiện có | Chưa đủ |
| --- | --- | --- |
| Hiểu câu | Parser quy tắc ở Nhập nhanh; Gemini ở Thử AI | Hai đường xử lý độc lập, nhiều cách nói chưa hiểu |
| Tìm món | Đối chiếu từ ở frontend; resolver tên riêng ở backend | Không có lựa chọn món gần tên, kết quả hai nhánh có thể khác nhau |
| Chọn món | Dropdown toàn thư viện ở nhánh nhanh | Chưa gợi ý vài món liên quan hoặc giải thích vì sao chưa chọn |
| Sửa bản nháp | Form/sửa lượng ở nhánh nhanh; câu sửa ở AI | Không có trạng thái bản nháp dùng chung; parser khó hiểu tham chiếu/xóa/sửa nhiều dòng |
| Tính toán | Scale từ cơ sở nguồn bằng code, có kiểm tra đơn vị | Cần giữ điều này trong luồng chung; LLM không được thay số thư viện |
| Xác nhận | RPC atomic cho món thư viện; AI chỉ preview | Chưa nối xác nhận món AI khớp thư viện; món mới độc lập còn cần quyết định schema |
| Debug | File local chỉ ghi request AI | Chưa log extraction/candidates/lựa chọn của nhánh thư viện |
| Chất lượng | 121 test code, gồm 30 test parser | Chưa có đánh giá end-to-end theo nhóm cách diễn đạt và model thật |

“121 test đạt” không đồng nghĩa hiểu tiếng Việt đã tốt. Test từ một ví dụ là ca hồi quy; cần kiểm tra thêm cách diễn đạt khác và trường hợp dễ chọn sai.

Rà soát bổ sung bằng fixture cục bộ, không ghi dữ liệu thật:

- Nhập “150g cơm trắng” khi chỉ có “Cơm trắng với thịt heo” vẫn tự chọn: điều kiện các từ nằm trong tên nguồn chưa phân biệt thuộc tính có thể bỏ qua với nguyên liệu làm đổi món. Cần trạng thái gợi ý/cần chọn, không chỉ thêm từ đồng nghĩa.
- Draft “70g ham” chưa chọn nguồn, sau đó sửa “Ham sửa thành 50g” với Ham có trong thư viện tạo hai dòng: amendLibraryDraft ưu tiên ID nguồn ở lần sửa nhưng dòng trước chưa có ID đó. Cần cùng item ID và thao tác sửa rõ ràng, không chỉ khớp lại tên/foodId.
- Nhánh thư viện không gọi record log AI, nên file debug hiện không giúp điều tra hai lỗi này. Luồng chung cần log từng bước và trạng thái thay đổi, không chỉ đáp án model.

## Luồng đề xuất

Một ô mô tả → hiểu món/lượng/thao tác → tìm ứng viên thư viện → chọn đúng nguồn hoặc hỏi → tính bằng code → xem/sửa draft → xác nhận.

- Đã chốt dùng LLM cho nhập câu tự nhiên; không hỏi lại provider hay thay bằng một danh sách regex ngày càng dài. Parser chỉ có thể là đường tối ưu cho mẫu đơn giản nếu chính sách gọi AI được thống nhất, không dùng nó để báo NLP hoàn thành.
- Dùng một bộ resolver chung cho preview và backend; không giữ hai thuật toán tên khác nhau. Thư viện vẫn riêng theo tài khoản; backend kiểm tra ID/version/quyền. Phần UI gợi ý không thay thế kiểm tra server.
- LLM bóc tách tên, lượng, đơn vị, thuộc tính, ngày và ý định thêm/sửa/xóa trong draft hiện hành. Chỉ gửi mô tả/draft cần thiết; không gửi toàn bộ thư viện/nhật ký hoặc identity.
- Resolver lấy ứng viên bằng tên chuẩn hóa, thuộc tính và so tên gần nhau. So gần chỉ tạo gợi ý, không tự biến hai thực phẩm khác nhau thành đồng nghĩa. Chưa cần vector database để sửa các khoảng thiếu này.
- Khớp rõ một nguồn thì dùng ID và số liệu đã lưu. Khác tên/thiếu thuộc tính thì hiện vài lựa chọn với tên, ảnh và cơ sở lượng; người dùng chọn ngay trên dòng, giữ lượng đã nhập.
- LLM không được bịa số liệu thay món thư viện. Khi cần hỗ trợ hiểu quan hệ tên, chỉ gửi tên/thuộc tính của ít ứng viên sau khi cùng thống nhất dữ liệu gửi; không gửi macro, ảnh hoặc thư viện đầy đủ.
- Số liệu tính từ Food tại cơ sở g/ml/serving, giữ kcal nguồn riêng. Khẩu phần tương đối có thể ước tính với giả định, không coi là quy đổi đã đo hoặc lấy basis dinh dưỡng làm khối lượng một gói.
- Sửa bằng câu hoặc form đều cập nhật cùng draft, giữ ID, tính lại và không tạo dòng trùng. Response cũ không ghi đè sửa mới. Xác nhận cuối mới ghi nhật ký.
- Một cách ghi món bằng câu ở sản phẩm; nút chọn/+ từ thư viện vẫn không gọi AI. Còn gộp hai tab hiện tại và chính sách gọi AI tự động cần chốt.

## Trạng thái kết quả cần rõ

- Đã chọn nguồn thư viện: hiện đúng tên/ảnh/cơ sở và số tính từ nguồn.
- Cần chọn món: giữ tên người dùng nhập và lượng; hiện gợi ý liên quan, không trả tổng hoàn chỉnh cho dòng này.
- Món mới: tạo draft ước tính có giả định nếu có thể; người dùng chỉnh/duyệt. Nguồn chưa rõ vẫn thiếu, không bằng 0.
- Cần làm rõ lượng: giữ mô tả; có thể dùng khẩu phần đại diện có nhãn khi người dùng không cân. Lượng cụ thể/bao gói có mâu thuẫn phải được làm rõ.
- Lỗi hoặc quota: giữ câu/draft; không retry vô hạn hoặc trả phí.

## Ba lượt mẫu để review

1. “1 gói Oishi bí đao 68g”: hiểu 68 g; tìm được tên gần “Oishi Bí đỏ màu cam” thì hỏi “Bạn muốn chọn Oishi Bí đỏ màu cam?” với ảnh. Chưa chọn thì dòng vẫn thiếu nguồn. Không hardcode bí đao=bí đỏ; bí đao có thể là một món khác.
2. “150g đùi tỏi gà phi lê không da”: tìm được món sống trong thư viện nếu chỉ có một ứng viên phù hợp, hiển thị rõ tên món sống và lượng 150 g; tính đúng Food, không hỏi lại macro. Nếu có cả sống/chín thì cho chọn.
3. “Đổi gà còn 100g, bỏ dòng Oishi”: cập nhật đúng dòng gà, bỏ dòng Oishi trong draft và tính lại; không sửa dữ liệu đã lưu hay thêm một bản gà thứ hai.

## Thứ tự triển khai đề xuất

1. Hoàn thiện đầu-cuối cho món đã có thư viện: resolver chung, gợi ý ứng viên, chọn/sửa draft, xác nhận qua RPC hiện có và log đầy đủ. Không cần đổi schema lưu nhật ký để làm nhóm này.
2. Nối LLM extraction và câu sửa vào cùng draft, giữ đường chọn món trực tiếp nhanh. Kiểm chứng Gemini thật với các nhóm câu bên dưới, báo độ trễ/lỗi thật.
3. Chốt schema snapshot độc lập cho món mới, sau đó mới nối lưu món mới → lời mời lưu thư viện. Không tự tạo Food ẩn hoặc báo toàn bộ tính năng đã hoàn thành trước bước này.

## Bộ tiêu chí kiểm chứng

| Nhóm | Ví dụ | Hành vi mong đợi |
| --- | --- | --- |
| Dấu/thứ tự/cách viết | “150g đùi tỏi gà phile không da” | Đúng nguồn thư viện, lượng và cơ sở |
| Cách nói dài | “trưa tôi vừa ăn…” | Không để từ kể chuyện trở thành tên món |
| Tên gần hoặc gõ sai | “Oishi bí đao”, “Oish bí đỏ” | Gợi ý để chọn, không tự đổi loại thực phẩm |
| Biến thể | Hai màu Oishi; có/không da; sống/chín | Chỉ dùng thuộc tính đã hiểu; không đoán khi nhiều nguồn |
| Bao gói | “2 gói, mỗi gói 68g”; “tổng 136g” | 136g, không nhân hai lần hoặc lấy basis làm một gói |
| Thiếu cân đo | “nửa bát cơm”, “một phần phở” | Draft ước tính có nhãn/giả định để sửa |
| Sửa/thêm/xóa | “gà còn 100g”, “thêm ham”, “bỏ Oishi” | Giữ ID/thao tác đúng dòng, không nhân đôi |
| Nhiều dòng tương tự | Hai dòng gà khác nhau | Hỏi dòng cần sửa, không sửa cả hai |
| Ngày/ý định | “hôm qua”; “chưa ăn”; “định ăn” | Không ghi nhầm ngày hoặc món chưa ăn |
| Nguồn/tổng | Món khớp thư viện dù AI sinh số khác | Dùng số thư viện; tổng từ code; phần thiếu không thành 0 |
| Lỗi/version/retry | Timeout; Food đổi sau preview | Giữ draft, yêu cầu xem lại hoặc retry an toàn |
| Quyền | Hai tài khoản có tên món giống nhau | Chỉ ứng viên/snapshot của tài khoản đang dùng |

Log phát triển nên ghi extraction, ứng viên và lý do chưa chọn, lựa chọn đã xác nhận, nguồn/cơ sở/tổng, revision và lỗi. Chỉ ở máy dev, bỏ credential/identity và không đưa nội dung món vào cloud log. Không ghi mỗi phím gõ hoặc dùng log của tài khoản khác làm dữ liệu nguồn.

## Quyết định sau rà soát

Đã chốt gộp hai tab và dùng Gemini cho mọi câu tự nhiên. Chọn/+ trực tiếp không gọi AI; chọn nguồn trong draft qua backend resolve không dùng Gemini. Không dùng parser làm fallback NLP. Refactor đã nối món thư viện; schema cho món mới, UI thật/model thật và quota bền vững còn cần làm tiếp, không coi toàn bộ NLP đã nghiệm thu.
