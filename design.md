# DietDiary — Thiết kế giao diện

Ngày cập nhật 2026-12-08. Quy chuẩn giao diện tại [MASTER.md](design-system/dietdiary/MASTER.md).

## Mục tiêu trải nghiệm

- Ưu tiên ghi món quen nhanh, xem lượng đã ăn và sửa được ngày trước.
- Tiếng Việt, giao diện tối, ít nhiễu, không dùng biểu đồ lịch sử phức tạp.
- Laptop có sidebar. Điện thoại và tablet trên màn hình rộng tối đa 960 px có thanh điều hướng dưới. Mỗi màn hình ưu tiên số liệu và hành động chính.

## Hướng thị giác

- Nền đen #000000, panel #121212, bề mặt nổi #1e1e1e. Chữ chính #f5f5f5, chữ phụ #b0b0b0. Xanh dương dịu #8ab4f8 dùng cho nút chính, focus và trạng thái đang chọn. Preview calories/TDEE dùng bề mặt xám trung tính.
- Protein tím nhạt #c4b5fd, carbs cyan #67e8f9, fat cam nhạt #fdba74; luôn có nhãn và số, không chỉ dựa vào màu.
- Font hệ thống Segoe UI/Arial; không phụ thuộc tải font ngoài. Icon SVG từ lucide-react, không dùng ảnh stock làm ảnh bữa ăn của người dùng.
- Khoảng trống rõ giữa khu vực; calories lớn, tổng macro và số liệu dòng dễ so sánh.
- Dùng chữ thường cho thông tin phụ. Nếu cả danh sách là món mẫu, ghi một lần ở số món. Trong danh sách có nhiều nguồn, món mẫu và số liệu ước tính có ghi chú riêng. Nhóm chọn chế độ và lượng có gạch chân ở lựa chọn đang dùng. Thư viện có một menu lọc đơn vị bên cạnh ô tìm món.
- Nhật ký gom kcal, mục tiêu và ba macro vào cùng một khối. Thanh kcal và phần trăm mục tiêu hiển thị cả trên điện thoại. Mức phần trăm vẫn phản ánh đúng số liệu khi vượt mục tiêu.
- Laptop có sidebar, màn hẹp có thanh điều hướng dưới và hàng tài khoản phía trên. Hàng nhật ký điện thoại tách tên/lượng, kcal, macro và nút sửa/xóa. Input 16 px, vùng bấm tối thiểu 44 px, form xếp dọc khi cần.
- Focus bàn phím rõ; modal dùng dialog native, Escape để đóng và focus được đưa lại về trang.
- Nút tài khoản hiển thị tên Google hoặc Gmail và mở thông tin, tải lại dữ liệu, đăng xuất và cập nhật. Bản native có mục cập nhật ngay ở trang đăng nhập. Avatar dùng chữ đầu của tên tài khoản.
- Tương phản theo cặp token sRGB của chữ chính trên panel đạt 17,18:1, chữ phụ trên bề mặt nổi đạt 7,69:1, chữ nút chính đạt 9,03:1 và viền input trên bề mặt nổi đạt 3,52:1.

## Các màn hình

Form tạo/sửa bắt đầu bằng tên, lượng cơ sở và macro. Khẩu phần, ghi chú và ảnh đại diện nằm tiếp sau. Thư viện và trình chọn món dùng ảnh hoặc icon dự phòng.

1. Nhật ký: chọn ngày, tổng kcal, tiến độ macro, từng dòng món và lối thêm nhanh từ thư viện.
2. Thư viện: tìm theo tên, lọc đơn vị, xem số kết quả và xóa bộ lọc khi tìm không thấy. Mỗi thẻ có tên, cơ sở dinh dưỡng, macro và nút ghi/sửa/ẩn món.
3. Ghi món: chọn từ thư viện hoặc mô tả cho AI tạo bản nháp. Lượng đã chọn hoặc số khẩu phần quyết định phần xem trước. Tạo món trong thư viện có nhập thủ công, đọc nhãn và ví dụ trứng chiên. Nhập tay và quét nhãn giữ bản nháp khi chuyển chế độ.
4. Tra cứu: xem tên, biến thể và dinh dưỡng. Mỗi thẻ có nút **Ghi vào ngày** và hành động chữ **Thêm vào thư viện**. Tài khoản được cấp quyền có hai lựa chọn **Tra cứu chung** và **Tra cứu riêng** theo kiểu gạch chân hiện có.
5. Mục tiêu: nhập macro/kcal và ngày hiệu lực; tab Tính TDEE nhập thông tin cơ thể, xem kết quả rồi chuyển calories sang form mục tiêu để xác nhận lưu. Macro tính từ cân nặng và calories mục tiêu, cho chỉnh trước khi lưu.

## Kết quả rà soát 2026-12-01

| Khu vực | Vấn đề tìm thấy | Thay đổi |
| --- | --- | --- |
| Nhật ký | Lặp tổng ngày và hành động thêm món. Vòng kcal biến mất ở màn hẹp. | Một khối dinh dưỡng và một nút Ghi món chính. Hiện phần trăm bằng chữ và giữ hướng dẫn đặt mục tiêu khi chưa có. |
| Thư viện và trình chọn món | Kết quả trống do lọc dẫn đến tạo món mới. Thẻ món có nhãn Đã lưu lặp lại. | Báo số kết quả, cho xóa tìm kiếm hoặc bộ lọc. Đưa tên và ảnh lên đầu mỗi thẻ. |
| Tạo món, ảnh và nhãn | Ảnh tùy chọn đứng trước trường bắt buộc. Đổi cách nhập làm mất form. Ví dụ ước tính từng yêu cầu dữ liệu nó chưa dùng. | Ưu tiên tên, lượng và nutrition. Giữ form nhập tay và nháp nhãn khi đổi chế độ. Ví dụ chỉ hỏi dữ liệu dùng để tính. |
| Khẩu phần và mục tiêu | Preview lượng chưa hợp lệ hiển thị 0. Một số nút chuyển chế độ chỉ báo chọn bằng màu. | Hiện hướng dẫn nhập lượng và đưa trạng thái chọn vào accessibility tree. |
| Đăng nhập, tài khoản và cập nhật | Tải lại và đăng xuất phân tán. Phải mở được nhật ký mới tìm thấy cập nhật. | Một hộp tài khoản. Bản native có thêm cập nhật và phiên bản đang dùng ngay ở trang đăng nhập. |
| Hộp thoại và bàn phím | Bấm ra ngoài có thể đóng form đang sửa. Trường nhập và tiêu điểm dễ bị mất khi mở hoặc đóng. | Chọn trường bắt đầu, trả focus về nút mở và bỏ đóng khi bấm ra ngoài form. |

## Bản mẫu local hiện tại

- React + TypeScript + Vite; UI nối Google Auth/repository. Đã xác nhận thêm món/nhật ký hosted, chưa kiểm chứng đầy đủ CRUD/hai thiết bị. src/ui.css nạp sau styles.css để thay giao diện prototype.
- Trang / dùng Google login và lưu online qua Supabase. Quyết định hiện tại: mọi tài khoản Google vào được, mỗi người có dữ liệu riêng, không có màn hình chờ duyệt UUID. Demo tại ?demo=1 lưu localStorage khóa dietdiary.prototype.v1, giữ riêng dữ liệu trải nghiệm. Không tự import demo lên online; chưa realtime.
- Chỉ demo có fixture trong src/data/sample.ts để xem giao diện. Thư viện demo có “Bắt đầu trống” và “Tải lại mẫu”, kèm xác nhận vì thay trạng thái thử hiện tại. Tài khoản online mới bắt đầu trống.
- Mì/ham/sữa fixture không phải số liệu thư viện thật chủ dự án cung cấp. Mọi fixture có nhãn mẫu.
- Ví dụ trứng chiên tính từ số trứng và dầu. Phân tích câu tự nhiên dùng Gemini trong hộp Ghi món của nhật ký khi có phiên online.
- Bộ tính TDEE dùng Mifflin–St Jeor × hệ số vận động, có kiểm thử số học và validation; dùng preset macro theo cân nặng do chủ dự án chọn. Bỏ sidebar-note, daily-note và target-note chứa khẩu hiệu. “Món quen của bạn” đổi thành “Thêm từ thư viện”, bỏ mô tả thao tác thừa.
- Ảnh đại diện hỗ trợ chọn, kéo thả và dán ảnh với giới hạn định dạng/dung lượng trong form. Demo giữ ảnh riêng cùng dữ liệu mẫu.
- Demo có hoàn tác thay đổi gần nhất trong phiên hiện tại; nút vẫn hiện sau khi toast hết thời gian, chưa lưu lịch sử hoàn tác qua reload. Online lưu từng bản ghi, có trạng thái đang lưu/lỗi và nút tải lại dữ liệu.

## Áp dụng thử năm quy tắc giao diện

Thực hiện ngày 2026-12-08 theo yêu cầu chủ dự án, ưu tiên bo góc và khoảng cách.

- **Bo góc đồng tâm.** Vùng ảnh có góc ngoài 24 px, khoảng lùi 12 px và viền 1 px, cho góc ảnh 11 px. Cụm phân trang có góc 16 px, khoảng lùi 4 px và viền 1 px, cho góc điều khiển 11 px. [Apple](https://developer.apple.com/documentation/swiftui/edge/corner/style/concentric)
- **Khoảng cách theo bước 4 px.** Nhóm gần nhau dùng 8–12 px. Padding thẻ món 20 px trên desktop và 16 px trên điện thoại. Các nhóm trường và phần nội dung chính cách nhau 16–24 px. [Carbon Design System](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview)
- **Ba tầng và độ nổi bề mặt.** Nền đen, panel xám đậm và hộp thoại xám sáng hơn. Viền trung tính và lớp phủ sau hộp thoại làm rõ tầng đang thao tác. [Material Design](https://m2.material.io/design/color/dark-theme.html/)
- **60–30–10.** Nền đen chiếm phần lớn, xám phân nhóm nội dung, xanh dương dịu nhấn thao tác chính và trạng thái chọn. Tỷ lệ linh hoạt theo từng màn hình. [Adobe](https://www.adobe.com/uk/creativecloud/design/discover/color-palette.html)

Đã xem Nhật ký ở 1280 px, hộp thoại và Tra cứu ở 390 px. Đã đo góc lồng nhau của ô ảnh và phân trang, thử chuyển trang, mở hộp thoại bằng phím Enter và trả focus khi đóng bằng Escape.

## Những gì cần lấy phản hồi

- Độ dễ đọc của chữ và số trên điện thoại, mật độ thông tin nhật ký.
- Cách chọn lượng g/ml/khẩu phần và thêm món quen.
- Người dùng có muốn màn hình nhật ký đơn giản hơn hoặc ẩn bớt khu vực món quen không.
- Nội dung giả định của bản ước tính có đủ rõ trước khi bấm lưu không.
