# Kiểm chứng bản mẫu local

Ngày: 2026-10-13. Phạm vi: frontend prototype, không phải nghiệm thu MVP đầy đủ.

## Kiểm tra tự động

- npm.cmd run build: thành công, bao gồm tsc --noEmit và Vite build.
- npm.cmd run lint: thành công, không còn warning.
- npm.cmd test: 9 test thành công.
- Test bao phủ scale g/ml/khẩu phần, giữ kcal nguồn, snapshot nhật ký, tổng đúng ngày và độ chính xác, mục tiêu 4/4/9 và ngày hiệu lực, ngày Asia/Ho_Chi_Minh ở mốc UTC, lượng/ngày sai, ví dụ trứng có vỏ, validation dữ liệu lưu.

## Kiểm tra trình duyệt

Thực hiện trong tab riêng với origin localhost:5173, tách localStorage khỏi tab trải nghiệm 127.0.0.1:5173 của người dùng.

- Thêm sữa 250 ml: 152.5 kcal nội bộ, hiển thị 153 kcal; P=8 g, C=12 g, F=8.25 g.
- Chuyển dòng sang ngày trước: đúng ngày 2026-10-12, tổng ngày mới cập nhật.
- Tạo món 200 kcal/P10/C20/F8 trên 100 g; ăn 150 g: 300 kcal/P15/C30/F12.
- Sửa món thư viện lên 220 kcal/100 g: dòng nhật ký cũ vẫn 300 kcal.
- Nhập mục tiêu P100/C200/F60, kcal explicit=1800: hiện kcal suy ra 1740 và chênh lệch 60, giữ nguyên macro.
- Reload: dữ liệu món, nhật ký và mục tiêu vẫn còn; ngày trước không tự nhận mục tiêu có hiệu lực từ hôm nay.
- Xóa dòng thử: tổng giảm đúng; hoàn tác khôi phục dòng và tổng.
- Luồng ví dụ trứng: giảm dầu 10 → 5 g làm giảm 45 kcal; sửa trực tiếp tên/P/kcal rồi xác nhận lưu đúng bản cuối, chỉ có một nút lưu hiệu lực trong chế độ sửa trực tiếp.
- Màn hình nhật ký ở viewport 1440, 800 và 360 px không có tràn ngang. Đã xem bằng ảnh ở laptop và điện thoại.
- Đã khôi phục fixture trong tab QA sau kiểm tra; không sửa dữ liệu trải nghiệm trong origin 127.0.0.1.

Lỗi phát hiện và sửa: input ngày hiển thị giá trị mới nhưng state chưa cập nhật trong thao tác nhập trực tiếp trên trình duyệt kiểm tra. Thêm xử lý onInput cho trường ngày ở nhật ký/form món/mục tiêu, rồi xác minh chuyển dòng sang đúng ngày trước.

Ảnh local trong artifacts/desktop-preview.jpg và artifacts/mobile-preview.jpg (artifact QA, không đưa vào bundle app).

## Chưa kiểm chứng hoặc chưa triển khai

- Điện thoại thật, Google OAuth, phân quyền backend, đồng bộ nhiều thiết bị, hosting.
- Provider AI miễn phí, tra nguồn trực tiếp trong app và chất lượng ước tính món thực tế.
- Bộ tính mục tiêu tự động, upload ảnh và khôi phục dữ liệu bằng file.
- Đây không phải kiểm chứng độ chính xác của số liệu món mẫu hoặc đề xuất dinh dưỡng cá nhân.
