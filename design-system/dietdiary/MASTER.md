# DietDiary — Quy chuẩn giao diện

Cập nhật 2026-10-15. Áp dụng cho React web, tiếng Việt, laptop và điện thoại.

Được biên soạn theo yêu cầu sản phẩm và hướng dẫn UI/UX Pro Max. Tìm design-system vẫn trả layout marketing/bảng màu sáng không phù hợp nhật ký, nên không lưu output đó làm thiết kế chuẩn. Bảng màu hiện dùng kết quả style dark-mode-oled (nền #000000, thẻ #121212), Quick Reference về màu theo vai trò/contrast và yêu cầu nền đen của chủ dự án. Chọn xanh dương dịu cho thao tác, màu macro riêng; không dùng glow hoặc thêm font/biểu đồ. Chưa kiểm tra trực quan vì quyền trình duyệt localhost đang bị chặn.

## Hướng thiết kế

- Giao diện tối, phẳng, ưu tiên số liệu và thao tác ghi món; ít nội dung trang trí.
- Nền trang đen tuyệt đối; thẻ, modal, preview calories/TDEE và bề mặt nổi là xám trung tính, không phủ xanh lên các khối lớn. Màu nhấn chỉ dùng cho nút chính, focus, điều hướng đang chọn và chi tiết dữ liệu.
- Văn bản chỉ phục vụ thao tác: tên màn hình, nhãn trường, số liệu, lỗi/hướng dẫn cần thiết. Không dùng khẩu hiệu, câu động viên hoặc panel chỉ chứa lời sáo rỗng. Đã bỏ sidebar-note/daily-note/target-note; mục thêm nhanh ghi “Thêm từ thư viện”.
- Một kiểu chữ hệ thống Segoe UI/system-ui, hỗ trợ tiếng Việt; không tải font ngoài. Số dùng tabular-nums.
- Dùng bộ SVG Lucide hiện có, không thêm thư viện icon hoặc ảnh minh họa giả.
- Chỉ giữ vòng tiến độ ngày và thanh macro đã có; không thêm biểu đồ lịch sử.

## Tokens

| Vai trò                        | Giá trị                                                                     |
| ------------------------------ | --------------------------------------------------------------------------- |
| Nền                            | #000000                                                                     |
| Panel                          | #121212                                                                     |
| Bề mặt nổi / nền đang chọn     | #1e1e1e                                                                     |
| Chữ chính                      | #f5f5f5                                                                     |
| Chữ phụ                        | #b0b0b0                                                                     |
| Hành động chính / chữ trên nút | #8ab4f8 / #101010                                                           |
| Nút hover / pressed            | #a8c7ff / #709bf0                                                           |
| Protein / carbs / fat          | #c4b5fd / #67e8f9 / #fdba74                                                 |
| Viền panel / input             | #333333 / #737373                                                           |
| Lỗi / cảnh báo / nền cảnh báo  | #fca5a5 / #fbbf24 / #272116                                                 |
| Bo góc                         | Panel 20 px, input/nút 10–12 px, modal 24 px                                |
| Khoảng cách                    | 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 px                                      |
| Typography                     | Body/input 16 px; nhãn 14 px; trợ giúp 12–14 px; h1 28–38 px; kcal 48–68 px |

Đã tính contrast sRGB: chữ/panel 17,18:1; chữ phụ/bề mặt nổi 7,69:1; màu nhấn/bề mặt nổi 7,91:1; CTA 9,03:1 (pressed 6,92:1); viền input/bề mặt nổi 3,52:1. Cả ba màu macro trên panel đạt trên 10:1; lỗi/cảnh báo đạt trên 9:1. Đây là kiểm tra cặp token, không thay thế audit mọi trạng thái trình duyệt; viền card là phân tách trang trí, không dùng làm viền input.

## Bố cục và thao tác

- Desktop: sidebar 240 px; header có danh tính tài khoản, tải lại, đăng xuất; nội dung tối đa 1440 px.
- <=1350 px: nhật ký một cột chính, món quen phía dưới; thư viện hai cột.
- <=960 px: thay sidebar bằng ba mục điều hướng dưới, chừa safe-area và khoảng trống cho nội dung cuối trang.
- <=700 px: chữ/nút không thu nhỏ như prototype; macro ba thẻ; mỗi dòng món có tên/lượng, kcal, macro và nút sửa/xóa riêng. Form ba trường chuyển dọc, thư viện một cột.
- <=380 px: thu gọn breadcrumb/vòng tiến độ, giữ số liệu và danh tính tài khoản.
- Nút/icon có vùng bấm ít nhất 44 px, khoảng cách 8 px giữa thao tác sửa/xóa. Input 16 px để tránh zoom khi focus trên iOS.
- Focus rõ, modal native, Escape để đóng; hỗ trợ prefers-reduced-motion. Giữ input khi lưu lỗi và thông báo đang lưu hiện có.
- Ảnh đại diện món: thumbnail vuông có kích thước cố định, object-fit cover, icon dự phòng. Form chọn/xem trước/đổi/gỡ ảnh có nhãn tùy chọn và lỗi cạnh vùng chọn; ảnh không bắt buộc và không thay tên món. Input file qua nút có nhãn rõ, giữ vùng bấm tối thiểu 44 px. Xem docs/food-images.md.

## Danh tính

- Lấy full_name/name từ phiên Google để hiển thị; thiếu tên dùng email; thiếu cả hai dùng “Tài khoản Google”.
- Email đầy đủ trong sidebar và hộp tài khoản; chuỗi dài được wrap. Header có thể rút gọn bằng ellipsis, nút có accessible name đầy đủ và mở hộp tài khoản.
- Avatar dùng chữ đầu tên/email, không tải ảnh Google ngoài. Demo ghi rõ “Bản demo”, không giả tên người thật.
- user_metadata chỉ phục vụ hiển thị. Quyền truy cập vẫn do RLS và Google identity ở database.

Code thực hiện trong src/ui.css (tokens và lớp giao diện, nạp sau src/styles.css), App.tsx và Root.tsx. CSS cũ đã chuyển màu ghi cứng sang cùng tokens, gồm hover, icon dự phòng, đường viền và thông báo. Khi sửa màn hình, đọc file này và design.md trước; tiếp tục dùng tokens thay vì thêm màu tùy ý. Token legacy --accent-dark hiện là xám #1e1e1e dùng cho control đang chọn.
