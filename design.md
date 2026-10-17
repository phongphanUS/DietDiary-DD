# DietDiary — Thiết kế giao diện

Ngày cập nhật: 2026-10-15. Đã xây lại giao diện bằng hướng dẫn UI/UX Pro Max theo yêu cầu chủ dự án. Quy chuẩn hiện tại: design-system/dietdiary/MASTER.md.

## Mục tiêu trải nghiệm

- Ưu tiên ghi món quen nhanh, xem lượng đã ăn và sửa được ngày trước.
- Tiếng Việt, giao diện tối, ít nhiễu, không dùng biểu đồ lịch sử phức tạp.
- Laptop có sidebar; điện thoại/tablet <=960 px có ba mục điều hướng dưới. Mỗi màn hình ưu tiên số liệu và hành động chính.

## Hướng thị giác

- Nền đen #000000, panel #121212, bề mặt nổi #1e1e1e; chữ chính #f5f5f5, chữ phụ #b0b0b0. Nhấn xanh dương dịu #8ab4f8 cho nút/focus/trạng thái đang chọn. Preview calories/TDEE cũng dùng panel trung tính, không phủ xanh cả khối.
- Protein tím nhạt #c4b5fd, carbs cyan #67e8f9, fat cam nhạt #fdba74; luôn có nhãn và số, không chỉ dựa vào màu.
- Font hệ thống Segoe UI/Arial; không phụ thuộc tải font ngoài. Icon SVG từ lucide-react, không dùng ảnh stock làm ảnh bữa ăn của người dùng.
- Khoảng trống rõ giữa khu vực; calories lớn, tổng macro và số liệu dòng dễ so sánh.
- Responsive: bố cục <=1350/960/700/380 px; hàng nhật ký điện thoại tách tên/lượng, kcal, macro và nút sửa/xóa. Input 16 px, vùng bấm tối thiểu 44 px; form xếp dọc khi cần.
- Focus bàn phím rõ; modal dùng dialog native, Escape để đóng và focus được đưa lại về trang.
- Hiển thị tên Google hoặc Gmail thay “Bạn”. Header mở hộp tài khoản đầy đủ; sidebar có tên/email. Avatar chữ đầu, không tải ảnh ngoài. Không dùng tên/email để cấp quyền.
- Đã tính contrast bảng màu mới: chữ chính 17,18:1, chữ phụ 7,69:1, CTA 9,03:1, viền input 3,52:1. Chưa kiểm tra trực quan hoặc danh tính thật trong giao diện mới do quyền trình duyệt localhost bị chặn; cần QA desktop/375 px, form, modal và bàn phím khi quyền được mở lại.

## Các màn hình

Ảnh đại diện thư viện: form tạo/sửa có thumbnail 144 px, nút Chọn/Đổi/Gỡ ảnh, input tùy chọn và lỗi cạnh vùng chọn. Thư viện/picker dùng ảnh trong vị trí icon, giữ kích thước để tránh nhảy bố cục; thiếu/tải lỗi thì icon dự phòng. Ảnh không thay tên món hoặc số liệu.

1. Nhật ký: chọn ngày, tổng kcal, tiến độ macro, từng dòng món và lối thêm nhanh từ thư viện.
2. Thư viện: tìm theo tên, lọc đơn vị g/ml/khẩu phần, tạo/sửa/ẩn món.
3. Thêm món: nhập tay hoặc chưa biết macro; bản nháp có thể chỉnh và chỉ lưu khi xác nhận.
4. Mục tiêu: nhập macro/kcal và ngày hiệu lực; tab Tính TDEE nhập thông tin cơ thể, xem kết quả rồi chuyển calories sang form mục tiêu để xác nhận lưu. Macro tính từ cân nặng và calories mục tiêu, cho chỉnh trước khi lưu.

## Bản mẫu local hiện tại

- React + TypeScript + Vite; UI nối Google Auth/repository. Đã xác nhận thêm món/nhật ký hosted, chưa kiểm chứng đầy đủ CRUD/hai thiết bị. src/ui.css nạp sau styles.css để thay giao diện prototype.
- Trang / dùng Google login và lưu online qua Supabase. Quyết định hiện tại: mọi tài khoản Google vào được, mỗi người có dữ liệu riêng, không có màn hình chờ duyệt UUID. Demo tại ?demo=1 lưu localStorage khóa dietdiary.prototype.v1, giữ riêng dữ liệu trải nghiệm. Không tự import demo lên online; chưa realtime.
- Chỉ demo có fixture trong src/data/sample.ts để xem giao diện. Thư viện demo có “Bắt đầu trống” và “Tải lại mẫu”, kèm xác nhận vì thay trạng thái thử hiện tại. Tài khoản online mới bắt đầu trống.
- Mì/ham/sữa fixture không phải số liệu thư viện thật chủ dự án cung cấp. Mọi fixture có nhãn mẫu.
- Nhánh chưa biết macro thu thập thông tin, có ví dụ trứng chiên để thử tính/chỉnh/xác nhận; không phân tích nội dung tự do, không có gọi AI hay tra web trực tiếp.
- Bộ tính TDEE dùng Mifflin–St Jeor × hệ số vận động, có kiểm thử số học và validation; dùng preset macro theo cân nặng do chủ dự án chọn. Bỏ sidebar-note, daily-note và target-note chứa khẩu hiệu. “Món quen của bạn” đổi thành “Thêm từ thư viện”, bỏ mô tả thao tác thừa.
- Ảnh chưa triển khai. Không có nút login/upload giả dẫn người dùng hiểu nhầm tích hợp đã hoạt động.
- Demo có hoàn tác thay đổi gần nhất trong phiên hiện tại; nút vẫn hiện sau khi toast hết thời gian, chưa lưu lịch sử hoàn tác qua reload. Online lưu từng bản ghi, có trạng thái đang lưu/lỗi và nút tải lại dữ liệu.

## Những gì cần lấy phản hồi

- Độ dễ đọc của chữ và số trên điện thoại, mật độ thông tin nhật ký.
- Cách chọn lượng g/ml/khẩu phần và thêm món quen.
- Người dùng có muốn màn hình nhật ký đơn giản hơn hoặc ẩn bớt khu vực món quen không.
- Nội dung giả định của bản ước tính có đủ rõ trước khi bấm lưu không.
