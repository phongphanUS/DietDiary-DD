# Chẩn đoán công cụ trình duyệt

Ngày 2026-10-13. Không thay đổi quyền hoặc cấu hình app.

## Bằng chứng hiện tại

- Người dùng mở DietDiary bình thường. Ảnh Settings xác nhận Browsing mặc định và ngoại lệ http://127.0.0.1:5173 đều Always allow.
- Inventory từ cua.getState(): trình duyệt IAB id 2 nhận một tab tiêu đề “This site can't be reached”, URL thực tế bắt đầu data:text/html. Trang lỗi chứa ERR_CONNECTION_REFUSED và failedUrl là địa chỉ DietDiary. Không điều khiển/đọc trang data: bằng một cơ chế khác.
- Lần getTab gần nhất báo URL protocol không được phép, chỉ cho http:/https:. Điều này phù hợp với việc công cụ đang nhận URL data: của trang lỗi thay vì HTTP của app.
- Get-NetTCPConnection xác nhận hiện có listener tại 127.0.0.1:5173. Không có bằng chứng server đang tắt tại thời điểm kiểm tra.

## Kết luận và giới hạn

Thông báo giao thức mới nhất được giải thích bằng tab lỗi data: mà công cụ nhận. Có thể tab hoặc metadata vẫn giữ trang lỗi từ lúc server chưa chạy; chưa xác nhận cơ chế giữ trạng thái đó. Không coi thông báo này là HTTP của DietDiary bị cấm hoặc quyền người dùng đặt sai.

Các thông báo trước đó về saved permission chưa có nguyên nhân xác nhận. Không tiếp tục yêu cầu người dùng mở rộng quyền khi ảnh đã cho phép đúng origin.

Sau khi người dùng nhập lại địa chỉ và Enter: inventory đã có tab mới tiêu đề DietDiary với URL HTTP đúng. getTab vẫn bị từ chối bởi saved user permission. Vì vậy trang lỗi data: chỉ giải thích lỗi giao thức trước đó, không giải thích toàn bộ tình trạng chặn. Điểm chặn hiện tại là access check của công cụ dù giao diện Settings cho phép đúng origin; chưa xác định nguyên nhân sâu hơn. Không lặp lại bước cấp quyền/khởi động lại hoặc chuyển kênh để truy cập nội dung bị chặn.

Người dùng có thể tự nhập lại địa chỉ HTTP và Enter trong tab DietDiary của trình duyệt tích hợp để mở trang app hiện đang chạy. Chỉ tiếp tục QA qua API trình duyệt khi access checks cho phép. Không thay host/port, dùng raw CDP, terminal automation hoặc điều khiển qua kênh khác để vượt chặn.
