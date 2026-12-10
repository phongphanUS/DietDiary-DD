# DietDiary — Quy chuẩn giao diện

Cập nhật 2026-12-08. Áp dụng cho giao diện React trên web, Windows và Android.

Theo yêu cầu chủ dự án ngày 2026-12-08, bản thử ưu tiên nhất quán bo góc và khoảng cách, dùng xanh dương dịu cho hành động chính. Chi tiết năm quy tắc và ví dụ nằm trong [thiết kế giao diện](../../design.md#áp-dụng-thử-năm-quy-tắc-giao-diện).

## Hướng thiết kế

- Giao diện tối, phẳng, ưu tiên số liệu và thao tác ghi món; ít nội dung trang trí.
- Ba tầng trung tính gồm nền đen, thẻ xám đậm và hộp thoại xám sáng hơn. Dùng viền và lớp phủ phía sau để nhận biết hộp thoại. Màu xanh dương dịu dùng cho nút chính, focus, điều hướng đang chọn và chi tiết dữ liệu.
- Văn bản chỉ phục vụ thao tác: tên màn hình, nhãn trường, số liệu, lỗi/hướng dẫn cần thiết. Không dùng khẩu hiệu, câu động viên hoặc panel chỉ chứa lời sáo rỗng. Đã bỏ sidebar-note/daily-note/target-note; mục thêm nhanh ghi “Thêm từ thư viện”.
- Một kiểu chữ hệ thống Segoe UI/system-ui, hỗ trợ tiếng Việt; không tải font ngoài. Số dùng tabular-nums.
- Dùng một dòng chữ phụ cho thông tin chung của danh sách. Dùng gạch chân cho chế độ và lượng đang chọn. Giữ khung cho ô nhập và các nút cần nổi bật.
- Dùng bộ SVG Lucide hiện có, không thêm thư viện icon hoặc ảnh minh họa giả.
- Dùng thanh tiến độ kcal và macro trong khối dinh dưỡng ngày. Phần trăm và lượng còn lại đọc được bằng chữ.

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
| Bo góc                         | Panel 16 px, hộp thoại 24 px, nút và ô nhập 12 px. Khung ảnh và phân trang tính góc trong theo khoảng lùi và viền. |
| Khoảng cách                    | 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 64 px                                 |
| Typography                     | Body/input 16 px, nhãn 14 px, trợ giúp 12–14 px, h1 26–32 px, kcal 40–48 px |

Tương phản sRGB theo cặp token gồm chữ trên panel 17,18:1, chữ phụ trên bề mặt nổi 7,69:1, màu nhấn trên bề mặt nổi 7,91:1, chữ nút chính 9,03:1 (pressed 6,92:1) và viền input trên bề mặt nổi 3,52:1. Cả ba màu macro trên panel đạt trên 10:1. Viền panel dùng để phân tách bề mặt, ô nhập có viền riêng.

## Bố cục và thao tác

- Desktop: sidebar 240 px có nút tài khoản, nội dung tối đa 1440 px.
- Từ 1180 px trở xuống, nhật ký một cột với khu vực thêm nhanh phía dưới. Thư viện dùng hai cột từ 1350 px trở xuống.
- Từ 960 px trở xuống, dùng ba mục điều hướng dưới và nút tài khoản trên header, có khoảng trống theo safe-area.
- Từ 700 px trở xuống, mỗi dòng nhật ký có hàng tên/lượng và kcal, hàng macro và vùng sửa/xóa riêng. Form ba trường chuyển dọc và thư viện dùng một cột.
- Nút/icon có vùng bấm ít nhất 44 px, khoảng cách 8 px giữa thao tác sửa/xóa. Input 16 px để tránh zoom khi focus trên iOS.
- Focus rõ, modal native, Escape để đóng; hỗ trợ prefers-reduced-motion. Giữ input khi lưu lỗi và thông báo đang lưu hiện có.
- Ảnh đại diện món: thumbnail vuông có kích thước cố định, object-fit cover, icon dự phòng. Form chọn/xem trước/đổi/gỡ ảnh có nhãn tùy chọn và lỗi cạnh vùng chọn; ảnh không bắt buộc và không thay tên món. Input file qua nút có nhãn rõ, giữ vùng bấm tối thiểu 44 px. Xem docs/food-images.md.

## Danh tính

- Lấy full_name/name từ phiên Google để hiển thị; thiếu tên dùng email; thiếu cả hai dùng “Tài khoản Google”.
- Hộp tài khoản hiển thị email đầy đủ, tải lại dữ liệu, đăng xuất và cập nhật trên bản native. Header có thể rút gọn tên bằng ellipsis và vẫn cung cấp tên đầy đủ cho trình đọc màn hình.
- Avatar dùng chữ đầu tên/email, không tải ảnh Google ngoài. Demo ghi rõ “Bản demo”, không giả tên người thật.
- user_metadata chỉ phục vụ hiển thị. Quyền truy cập vẫn do RLS và Google identity ở database.

Code thực hiện trong src/ui.css (tokens và lớp giao diện, nạp sau src/styles.css), App.tsx và Root.tsx. CSS cũ đã chuyển màu ghi cứng sang cùng tokens, gồm hover, icon dự phòng, đường viền và thông báo. Khi sửa màn hình, đọc file này và design.md trước; tiếp tục dùng tokens thay vì thêm màu tùy ý. Token legacy --accent-dark hiện là xám #1e1e1e dùng cho control đang chọn.
